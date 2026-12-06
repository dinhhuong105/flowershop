// Suite Ngày 58 — 3 luồng mới:
//   (b) áp mã giảm giá ở checkout rồi đặt đơn thành công (tổng sau
//       giảm đúng: tiền hàng + ship − giảm = tổng; trang cảm ơn và
//       chi tiết đơn admin đều hiện dòng giảm giá);
//   (a) tra cứu sai SĐT → không thấy dữ liệu đơn;
//   (c) đổi khoảng ngày ở /admin/revenue → số liệu đổi đúng.
// Đơn mang tên người gửi "E2E ..." để cleanup nhận diện được; mã
// E2E10 do e2e-db seed-voucher gieo (giảm 10%, không giới hạn).

const SENDER = "E2E Day58 Khach";
const SENDER_PHONE = "0901234567";
const RECEIVER_PHONE = "0912345678";
const WRONG_PHONE = "0999999999";
const VOUCHER = "E2E10";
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

  // --- Gieo mã E2E10 ---
  const seed = await ctx.e2edb("seed-voucher");
  checks.check("gieo mã E2E10", seed.ok && seed.out.includes("E2E10"), seed.out);

  // --- (b) Áp mã ở checkout rồi đặt đơn ---
  await addFirstProductToCart(ctx, 1);
  await ctx.nav("/checkout");
  await ctx.fillById("field-senderName", SENDER);
  await ctx.fillById("field-senderPhone", SENDER_PHONE);
  await ctx.fillById("field-address", "E2E 123 Đường Test, Quận 1");
  const zoneVal = await ctx.eval(`(() => {
    const sel = document.querySelector('#field-zoneId');
    if (!sel || sel.options.length < 2) return '';
    return sel.options[1].value;
  })()`);
  checks.check("chọn được khu vực giao hàng", zoneVal !== "", zoneVal);
  if (zoneVal) await ctx.fill("#field-zoneId", zoneVal);
  await ctx.eval(`(() => {
    document.querySelector('input[name="deliveryMethod"][value="SCHEDULED"]')?.click();
  })()`);
  // P3 Ngày 64: chờ ô ngày giao sẵn sàng thay chờ cứng 500ms.
  await ctx.waitFor(`(() => { const el = document.querySelector('#field-deliveryDate'); return !!el && !el.disabled; })()`, { timeoutMs: 10000, label: "ô ngày giao sẵn sàng" });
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
  await ctx.eval(`(() => {
    const cod = document.querySelector('input[name="paymentMethod"][value="COD"]');
    cod?.click();
  })()`);

  // Áp mã giảm giá, chờ báo đã áp dụng kèm số tiền giảm.
  await ctx.fillById("field-voucherCode", VOUCHER);
  await ctx.clickText("Áp dụng");
  await ctx.waitFor(`document.body.innerText.includes('Đã áp dụng mã ${VOUCHER}')`, {
    timeoutMs: 10000,
    label: "hiện 'Đã áp dụng mã E2E10'",
  });
  const appliedText = await ctx.eval(`(() => {
    const m = document.body.innerText.match(/Đã áp dụng mã ${VOUCHER} — giảm ([\\d.]+) ₫/);
    return m ? m[1] : '';
  })()`);
  checks.check("áp mã E2E10 hiện số tiền giảm", appliedText !== "", appliedText);

  await ctx.clickText("Tiến hành đặt hàng");
  await ctx.waitFor(`location.pathname.startsWith('/order/')`, { timeoutMs: 15000, label: "về trang cảm ơn /order/<mã>" });
  // P3 Ngày 64: chờ tiêu đề cảm ơn hiện thay chờ cứng 800ms.
  await ctx.waitFor(`document.body.innerText.includes('Đặt hàng thành công')`, { timeoutMs: 10000, label: "trang cảm ơn hiện" });
  const thankUrl = await ctx.url();
  orderCode = thankUrl.split("/order/")[1]?.split("?")[0] ?? null;
  let t = await ctx.text();
  checks.check("đặt đơn có mã xong về trang cảm ơn có mã đơn", !!orderCode && /^[0-9A-Z]{10}$/.test(orderCode) && /Đặt hàng thành công/.test(t), thankUrl);
  // Đọc các dòng tiền trên trang cảm ơn: Tạm tính / Phí giao /
  // Giảm giá (mã E2E10) / Tổng cộng — dòng sau nhãn là số tiền.
  const money = await ctx.eval(`(() => {
    const lines = document.body.innerText.split('\\n').map(s => s.trim());
    const amountAfter = (pred) => {
      const i = lines.findIndex(pred);
      if (i < 0 || i + 1 >= lines.length) return null;
      const m = lines[i + 1].match(/^[−\\-]?([\\d.]+) ₫$/);
      return m ? Number(m[1].replace(/\\./g, '')) : null;
    };
    return {
      subtotal: amountAfter(l => l === 'Tạm tính'),
      shipping: amountAfter(l => l.startsWith('Phí giao hàng')),
      discount: amountAfter(l => l.startsWith('Giảm giá (mã ${VOUCHER})')),
      total: amountAfter(l => l === 'Tổng cộng'),
    };
  })()`);
  checks.check(
    "trang cảm ơn hiện dòng giảm giá mã E2E10 (> 0)",
    money.discount !== null && money.discount > 0,
    JSON.stringify(money),
  );
  checks.check(
    "tổng tiền sau giảm đúng: tiền hàng + ship − giảm = tổng",
    money.subtotal !== null &&
      money.shipping !== null &&
      money.discount !== null &&
      money.total !== null &&
      money.subtotal + money.shipping - money.discount === money.total,
    JSON.stringify(money),
  );
  await ctx.screenshot("day58-thankyou-voucher-1440");

  // --- Admin thấy dòng giảm giá trên chi tiết đơn (P1.1, mức e2e) ---
  await ctx.loginAdmin(ctx.shared.adminPassword);
  await ctx.nav(`/admin/orders/${orderCode}`);
  // P3 Ngày 64: chờ dòng giảm giá hiện thay chờ cứng 800ms.
  await ctx.waitFor(`document.body.innerText.includes(${JSON.stringify(`Giảm giá (mã ${VOUCHER})`)})`, { timeoutMs: 10000, label: "dòng giảm giá hiện ở chi tiết đơn" });
  t = await ctx.text();
  checks.check("admin chi tiết đơn hiện dòng giảm giá mã E2E10", t.includes(`Giảm giá (mã ${VOUCHER})`), "");

  // --- (a) Tra cứu sai SĐT → không thấy dữ liệu đơn ---
  await ctx.nav("/tra-cuu-don-hang");
  await ctx.fillById("field-code", orderCode);
  await ctx.fillById("field-phone", WRONG_PHONE);
  await ctx.clickText("Tra cứu đơn hàng");
  // P3 Ngày 64: chờ thông báo không tìm thấy thay chờ cứng 1200ms.
  await ctx.waitFor(`document.body.innerText.includes('Không tìm thấy đơn hàng')`, { timeoutMs: 10000, label: "thông báo không tìm thấy hiện" });
  t = await ctx.text();
  checks.check("tra cứu sai SĐT → báo không tìm thấy", /Không tìm thấy đơn hàng/.test(t), "");
  const hasResult = await ctx.eval(`!!document.querySelector('[data-testid="lookup-result"]')`);
  checks.check("tra cứu sai SĐT → không hiện kết quả tra cứu", !hasResult, String(hasResult));
  checks.check("tra cứu sai SĐT → không lộ tên người đặt", !t.includes(SENDER), "");

  // --- Hoàn tất đơn để có doanh thu hôm nay (chuẩn bị cho (c)) ---
  await ctx.nav(`/admin/orders/${orderCode}`);
  const statusLabels = ["Xác nhận đơn", "Bắt đầu giao", "Hoàn tất giao"];
  for (let si = 0; si < statusLabels.length; si++) {
    const label = statusLabels[si];
    const clicked = await ctx.eval(`(() => {
      const b = document.querySelector('button[aria-label=${JSON.stringify(label)}]');
      if (!b) return 'missing';
      b.click();
      return 'ok';
    })()`);
    checks.check(`đổi trạng thái: bấm '${label}'`, clicked === "ok", clicked);
    // P3 Ngày 64: chờ nút trạng thái kế tiếp (hoặc huy hiệu 'Đã giao'
    // ở bước cuối) thay chờ cứng 1500ms — nút chỉ xuất hiện sau khi
    // máy chủ cập nhật + trang render lại.
    if (si < statusLabels.length - 1) {
      await ctx.waitFor(`!![...document.querySelectorAll('button[aria-label]')].find(b => b.getAttribute('aria-label') === ${JSON.stringify(statusLabels[si + 1])})`, { timeoutMs: 15000, label: `nút trạng thái kế tiếp (${statusLabels[si + 1]}) hiện` });
    } else {
      await ctx.waitFor(`document.body.innerText.includes('Đã giao')`, { timeoutMs: 15000, label: "huy hiệu 'Đã giao' hiện" });
    }
  }
  t = await ctx.text();
  checks.check("đơn đã hoàn tất (huy hiệu 'Đã giao')", /Đã giao/.test(t), "");

  // --- (c) Đổi khoảng ngày ở /admin/revenue ---
  const todayVn = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  // Đọc "Tổng doanh thu" qua DOM (nhãn <p> → phần tử kế tiếp),
  // KHÔNG regex innerText: Chrome chèn dòng trống giữa nhãn và số
  // ("Tổng doanh thu\n\n745.900 ₫") nên regex 1 \n rớt cả hai lần.
  // Ngày 59 P5: khi trả null thì chụp màn hình + log chi tiết
  // (check nào, selector nào, nội dung trang/JSON nhận được) để
  // chẩn đoán 3 null ở run 1 Ngày 58 — KHÔNG tự kết luận là flake.
  const readTotal = async (from, to, tag) => {
    await ctx.nav(`/admin/revenue?from=${from}&to=${to}`);
    // P3 Ngày 64: chờ nhãn tổng doanh thu hiện thay chờ cứng 800ms.
    await ctx.waitFor(`[...document.querySelectorAll('p')].some(p => p.textContent.trim() === 'Tổng doanh thu')`, { timeoutMs: 10000, label: "nhãn tổng doanh thu hiện" });
    const res = await ctx.eval(`(() => {
      const ps = [...document.querySelectorAll('p')];
      const label = ps.find(p => p.textContent.trim() === 'Tổng doanh thu');
      const alertEl = document.querySelector('[role="alert"]');
      return {
        url: location.pathname + location.search,
        title: document.title,
        readyState: document.readyState,
        labelFound: !!label,
        pCount: ps.length,
        nextText: label && label.nextElementSibling ? label.nextElementSibling.textContent.trim() : null,
        alert: alertEl ? alertEl.textContent.trim().slice(0, 200) : null,
        head: document.body.innerText.slice(0, 1200),
        total: (() => {
          if (!label || !label.nextElementSibling) return null;
          const m = label.nextElementSibling.textContent.match(/([\\d.]+)/);
          return m ? Number(m[1].replace(/\\./g, '')) : null;
        })(),
      };
    })()`);
    if (res.total === null) {
      const shotName = `day58-revenue-null-${tag}-${Date.now()}`;
      const shotFile = await ctx.screenshot(shotName);
      ctx.log(`P5-NULL [day58] check doanh thu '${tag}' (${from} → ${to}) trả null — selector: p[textContent.trim()==='Tổng doanh thu'] → nextElementSibling — url=${res.url} title=${res.title} readyState=${res.readyState} labelFound=${res.labelFound} pCount=${res.pCount} nextText=${JSON.stringify(res.nextText)} alert=${JSON.stringify(res.alert)} shot=${shotFile}`);
      ctx.log(`P5-NULL [day58] JSON nhận được (${tag}): ${JSON.stringify(res)}`);
      return { total: null, diag: `label:${res.labelFound ? "có" : "KHÔNG"} next:${JSON.stringify(res.nextText)} alert:${JSON.stringify(res.alert)} shot:${shotName}.png` };
    }
    return { total: res.total, diag: "" };
  };
  const todayR = await readTotal(todayVn, todayVn, "hom-nay");
  const todayTotal = todayR.total;
  const noteOk = await ctx.eval(`document.body.innerText.includes('chưa trừ giảm giá')`);
  const janR = await readTotal("2025-01-01", "2025-01-31", "thang-01-2025");
  const janTotal = janR.total;
  checks.check("trang revenue ghi rõ top SP chưa trừ giảm giá", noteOk === true, String(noteOk));
  checks.check(
    "doanh thu hôm nay > 0 (có đơn vừa hoàn tất)",
    todayTotal !== null && todayTotal > 0,
    todayTotal === null ? `null — ${todayR.diag}` : String(todayTotal),
  );
  checks.check(
    "doanh thu 01/2025 = 0 (không có đơn hoàn tất)",
    janTotal === 0,
    janTotal === null ? `null — ${janR.diag}` : String(janTotal),
  );
  checks.check(
    "đổi khoảng ngày làm số liệu đổi đúng",
    todayTotal !== null && janTotal !== null && todayTotal !== janTotal,
    todayTotal === null || janTotal === null
      ? `${todayTotal} vs ${janTotal} — hôm nay: ${todayR.diag || "ok"}; 01/2025: ${janR.diag || "ok"}`
      : `${todayTotal} vs ${janTotal}`,
  );
}

export async function cleanup(ctx) {
  if (!orderCode) return;
  const r = await ctx.e2edb("delete-order", orderCode);
  ctx.log(`day58 cleanup: xóa đơn ${orderCode}: ${r.out}`);
  orderCode = null;
}
