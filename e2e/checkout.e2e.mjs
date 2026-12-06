// Suite checkout — giỏ → sửa số lượng → xóa + hoàn tác →
// thanh toán lỗi (tiêu điểm, giá trị còn nguyên) → đặt COD →
// trang cảm ơn → admin thấy đơn → dọn đơn.
// Đơn mang tên người gửi "E2E ..." để cleanup nhận diện được.
import { sleep } from "./lib/cdp.mjs";

const SENDER = "E2E Khach Test";
let orderCode = null;

async function addFirstProductToCart(ctx, qty = 1) {
  await ctx.nav("/hoa-tuoi");
  const slug = await ctx.eval(`(() => {
    const a = [...document.querySelectorAll('main a[href*="/hoa-tuoi/"]')].find(x => x.getAttribute('href').split('/').length === 3);
    return a ? a.getAttribute('href').split('/').pop() : null;
  })()`);
  if (!slug) throw new Error("không lấy được slug SP");
  await ctx.nav(`/hoa-tuoi/${slug}`);
  for (let i = 1; i < qty; i++) {
    await ctx.click('button[aria-label="Tăng số lượng"]');
  }
  await ctx.click('[data-testid="add-to-cart"]');
  // P3 Ngày 64: chờ có điều kiện thay chờ cứng 1000ms.
  await ctx.waitFor(`document.body.innerText.includes('✓ Đã thêm') || document.body.innerText.includes('Đã thêm vào giỏ hàng')`, { timeoutMs: 10000, label: "thêm vào giỏ xong" });
  return slug;
}

export async function run(ctx) {
  const { checks } = ctx;

  // --- Thêm giỏ ---
  await addFirstProductToCart(ctx, 2);
  await ctx.nav("/cart");
  let t = await ctx.text();
  checks.check("thêm 2 SP vào giỏ, trang giỏ thấy dòng hàng", /₫/.test(t) && !/đang trống/i.test(t));
  const subtotal1 = await ctx.eval(`(() => {
    const el = document.querySelector('[data-testid="cart-subtotal"]');
    return el ? el.textContent : '';
  })()`);
  checks.check("giỏ có tổng tiền", /₫/.test(subtotal1), subtotal1);

  // --- Sửa số lượng → tổng đổi (bấm nút + trong giỏ) ---
  await ctx.click('button[aria-label^="Tăng số lượng"]');
  // P3 Ngày 64: chờ tổng tiền đổi thay chờ cứng 1800ms.
  await ctx.waitFor(`(() => { const el = document.querySelector('[data-testid="cart-subtotal"]'); return !!el && el.textContent !== ${JSON.stringify(subtotal1)}; })()`, { timeoutMs: 10000, label: "tổng tiền giỏ đổi sau khi tăng số lượng" });
  const subtotal2 = await ctx.eval(`(() => {
    const el = document.querySelector('[data-testid="cart-subtotal"]');
    return el ? el.textContent : '';
  })()`);
  const vnd = (s) => Number(String(s).replace(/[^\d]/g, "")) || 0;
  checks.check("sửa số lượng 2 → 3 làm tổng tăng", vnd(subtotal2) > vnd(subtotal1), `${subtotal1} → ${subtotal2}`);

  // --- Xóa + hoàn tác (chờ nút hết disabled rồi mới bấm) ---
  const clickRemove = async () => {
    for (let i = 0; i < 20; i++) {
      const done = await ctx.eval(`(() => {
        const btn = document.querySelector('button[aria-label^="Xóa "]');
        if (!btn || btn.disabled) return false;
        btn.click();
        return true;
      })()`);
      if (done) return true;
      await sleep(500);
    }
    return false;
  };
  const removed = await (async () => {
    if (!(await clickRemove())) return "no-btn";
    for (let i = 0; i < 10; i++) {
      await sleep(500);
      const hasToast = await ctx.eval(`document.body.innerText.includes('Hoàn tác')`);
      if (hasToast) return "toast-ok";
    }
    return "no-toast";
  })();
  checks.check("xóa dòng hàng hiện toast Hoàn tác", removed === "toast-ok", removed);
  await ctx.clickText("Hoàn tác");
  // P3 Ngày 64: chờ giỏ có hàng lại thay chờ cứng 1500ms.
  await ctx.waitFor(`/₫/.test(document.body.innerText) && !/đang trống/i.test(document.body.innerText)`, { timeoutMs: 10000, label: "hoàn tác thêm lại dòng hàng" });
  t = await ctx.text();
  checks.check("Hoàn tác thêm lại đúng dòng hàng", /₫/.test(t) && !/đang trống/i.test(t));
  // Xóa lần 2, để toast hết hạn → giỏ trống.
  // P3 Ngày 64: GIỮ chờ cứng 6500ms — chờ toast HẾT HẠN là chờ thời
  // gian thật, không có điều kiện DOM nào thay thế được (toast phải
  // tự biến mất sau ~5-6 giây thì giỏ mới trống).
  await clickRemove();
  await sleep(6500);
  await ctx.nav("/cart");
  t = await ctx.text();
  checks.check("xóa lần 2 (không hoàn tác) → giỏ trống", /đang trống/i.test(t));

  // --- Thanh toán lỗi: tiêu điểm + giá trị còn nguyên ---
  await addFirstProductToCart(ctx, 1);
  await ctx.nav("/checkout");
  await ctx.fillById("field-senderName", SENDER);
  await ctx.fillById("field-senderPhone", "0901234567");
  // Chưa điền địa chỉ/ngày giao → gửi → phải báo lỗi, focus trường lỗi đầu.
  await ctx.clickText("Tiến hành đặt hàng");
  // P3 Ngày 64: chờ thông báo lỗi hiện thay chờ cứng 1200ms.
  await ctx.waitFor(`!!document.querySelector('[role="alert"]')`, { timeoutMs: 10000, label: "thông báo lỗi checkout hiện" });
  const errState = await ctx.eval(`(() => {
    const active = document.activeElement;
    return {
      activeId: active?.id || active?.tagName,
      hasAlert: !!document.querySelector('[role="alert"]'),
      nameKept: document.querySelector('#field-senderName')?.value === ${JSON.stringify(SENDER)},
      phoneKept: document.querySelector('#field-senderPhone')?.value === '0901234567',
      url: location.pathname,
    };
  })()`);
  checks.check("gửi thiếu thông tin → ở lại /checkout + có báo lỗi", errState.url === "/checkout" && errState.hasAlert, JSON.stringify(errState));
  checks.check("trường lỗi đầu được focus", /field-/.test(errState.activeId), `focus=${errState.activeId}`);
  checks.check("giá trị đã nhập còn nguyên sau lỗi", errState.nameKept && errState.phoneKept, JSON.stringify(errState));
  await ctx.screenshot("checkout-errors-1440");

  // --- Đặt COD ---
  await ctx.fillById("field-address", "E2E 123 Đường Test, Quận 1");
  const zoneVal = await ctx.eval(`(() => {
    const sel = document.querySelector('#field-zoneId');
    if (!sel || sel.options.length < 2) return '';
    return sel.options[1].value;
  })()`);
  checks.check("chọn được khu vực giao hàng", zoneVal !== "", zoneVal);
  if (zoneVal) await ctx.fill("#field-zoneId", zoneVal);
  // Phương thức giao: SCHEDULED (hẹn ngày giờ) rồi mới chọn ngày/khung.
  await ctx.eval(`(() => {
    document.querySelector('input[name="deliveryMethod"][value="SCHEDULED"]')?.click();
  })()`);
  // P3 Ngày 64: chờ ô ngày giao sẵn sàng thay chờ cứng 500ms.
  await ctx.waitFor(`(() => { const el = document.querySelector('#field-deliveryDate'); return !!el && !el.disabled; })()`, { timeoutMs: 10000, label: "ô ngày giao sẵn sàng" });
  // Ngày giao = ngày mai (giờ VN = UTC+7).
  const tomorrow = new Date(Date.now() + 7 * 3600 * 1000 + 24 * 3600 * 1000).toISOString().slice(0, 10);
  await ctx.fillById("field-deliveryDate", tomorrow);
  // P3 Ngày 64: chờ khung giờ giao hiện thay chờ cứng 600ms.
  await ctx.waitFor(`[...document.querySelectorAll('input[name="deliverySlot"]')].some(r => !r.disabled)`, { timeoutMs: 10000, label: "khung giờ giao hiện" });
  const slotOk = await ctx.eval(`(() => {
    const radios = [...document.querySelectorAll('input[name="deliverySlot"]')].filter(r => !r.disabled);
    if (!radios.length) return 'no-slot';
    radios[0].click();
    return radios[0].value;
  })()`);
  checks.check("chọn được khung giờ giao", slotOk !== "no-slot", String(slotOk));
  // COD là mặc định khi chỉ có một phương thức; bấm chắc radio COD nếu có.
  await ctx.eval(`(() => {
    const cod = document.querySelector('input[name="paymentMethod"][value="COD"]');
    cod?.click();
  })()`);
  await ctx.clickText("Tiến hành đặt hàng");
  await ctx.waitFor(`location.pathname.startsWith('/order/')`, { timeoutMs: 15000, label: "về trang cảm ơn /order/<mã>" });
  // P3 Ngày 64: chờ tiêu đề cảm ơn hiện thay chờ cứng 800ms.
  await ctx.waitFor(`document.body.innerText.includes('Đặt hàng thành công')`, { timeoutMs: 10000, label: "trang cảm ơn hiện" });
  const thankUrl = await ctx.url();
  orderCode = thankUrl.split("/order/")[1]?.split("?")[0] ?? null;
  t = await ctx.text();
  checks.check("đặt COD xong về trang cảm ơn có mã đơn", !!orderCode && /^[0-9A-Z]{10}$/.test(orderCode) && /Đặt hàng thành công/.test(t), thankUrl);
  checks.check("trang cảm ơn hiện tên người gửi E2E", t.includes(SENDER));
  await ctx.screenshot("checkout-thankyou-1440");

  // --- Admin thấy đơn ---
  await ctx.loginAdmin(ctx.shared.adminPassword);
  await ctx.nav("/admin/orders");
  // P3 Ngày 64: chờ mã đơn hiện ở danh sách thay chờ cứng 1000ms.
  await ctx.waitFor(`document.body.innerText.includes(${JSON.stringify(orderCode || "")})`, { timeoutMs: 10000, label: "đơn mới hiện ở danh sách đơn" });
  t = await ctx.text();
  checks.check("admin thấy đơn mới trong danh sách đơn", !!orderCode && t.includes(orderCode), orderCode || "");
  if (orderCode) {
    await ctx.nav(`/admin/orders/${orderCode}`);
    // P3 Ngày 64: chờ tên người gửi hiện ở chi tiết đơn thay chờ cứng 800ms.
    await ctx.waitFor(`document.body.innerText.includes(${JSON.stringify(SENDER)})`, { timeoutMs: 10000, label: "chi tiết đơn hiện tên người gửi" });
    t = await ctx.text();
    checks.check("admin mở được chi tiết đơn (tên + tổng tiền)", t.includes(SENDER) && /₫/.test(t));
  }
  // Giỏ đã trống sau khi đặt (cookie giỏ mới).
  await ctx.nav("/cart");
  t = await ctx.text();
  checks.check("sau khi đặt, giỏ hàng trống", /đang trống/i.test(t));
}

export async function cleanup(ctx) {
  // Xóa đơn E2E của suite (DB) — admin không có nút xóa đơn.
  if (!orderCode) return;
  const r = await ctx.e2edb("delete-order", orderCode);
  ctx.log(`checkout cleanup: xóa đơn ${orderCode}: ${r.out}`);
  orderCode = null;
}
