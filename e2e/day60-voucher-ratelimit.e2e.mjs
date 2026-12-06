// Suite Ngày 60 P3 — rate-limit xem trước mã giảm giá qua HTTP thật.
//
// Qua form checkout trên Chrome headless thật (CDP, hạ tầng e2e sẵn
// có): nhập một mã KHÔNG tồn tại rồi bấm "Áp dụng" 11 lần. 10 lần
// đầu máy chủ trả lỗi mã không hợp lệ (mỗi lần ghi 1 sự kiện
// rate-limit); lần 11 bị chặn và hiện đúng câu "Bạn đã thử mã giảm
// giá quá nhiều lần, vui lòng thử lại sau." — kiểm hành vi qua HTTP
// thật, điều P3 Ngày 59 (stub request) chưa kiểm.
//
// IP làm khóa: Chrome nối tới server standalone trên localhost từ
// 127.0.0.1; Next.js standalone tự thêm `x-forwarded-for` bằng
// địa chỉ remote của socket (127.0.0.1) → clientIpFromHeaders
// (TRUSTED_PROXY_HOPS=1, lấy phần tử cuối) trả "127.0.0.1" → khóa
// rate-limit là `voucher-preview:ip:<sha256("127.0.0.1")>`.
// (Giả thiết đầu "unknown" — không có XFF — đã SAI: lần chạy đầu
// ghi khóa sha256("127.0.0.1"), đã xác nhận bằng băm trực tiếp.)
// Suite đọc thẳng bảng rate_limit_events (test DB) sau lần 11 để
// xác nhận khóa + số sự kiện, rồi tự dọn các sự kiện đó để lần
// chạy sau / suite sau bắt đầu sạch (cửa sổ trượt chỉ 60 giây).
// Không tạo mã giảm giá, không đặt đơn, không chạm dữ liệu thật.
import { createHash } from "node:crypto";

const WRONG_CODE = "E2EWRONG99"; // mã không tồn tại, không bao giờ được tạo
const INVALID_ERROR = "Mã giảm giá không hợp lệ hoặc đã hết hạn.";
const LIMITED_ERROR = "Bạn đã thử mã giảm giá quá nhiều lần, vui lòng thử lại sau.";
// sha256("127.0.0.1") — IP clientIpFromHeaders trả khi Chrome nối
// từ localhost tới server standalone (xem src/lib/admin/ip.ts).
const EXPECTED_KEY =
  "voucher-preview:ip:" + createHash("sha256").update("127.0.0.1").digest("hex");

async function addFirstProductToCart(ctx) {
  await ctx.nav("/hoa-tuoi");
  const slug = await ctx.eval(`(() => {
    const a = [...document.querySelectorAll('main a[href*="/hoa-tuoi/"]')].find(x => x.getAttribute('href').split('/').length === 3);
    return a ? a.getAttribute('href').split('/').pop() : null;
  })()`);
  if (!slug) throw new Error("không lấy được slug SP");
  await ctx.nav(`/hoa-tuoi/${slug}`);
  await ctx.click('[data-testid="add-to-cart"]');
  // P3 Ngày 64: chờ có điều kiện (nút hiện "✓ Đã thêm" / toast) thay
  // chờ cứng 1000ms — nút chỉ hiện ~1,2 giây nên poll 400ms bắt được.
  await ctx.waitFor(`document.body.innerText.includes('✓ Đã thêm') || document.body.innerText.includes('Đã thêm vào giỏ hàng')`, { timeoutMs: 10000, label: "thêm vào giỏ xong" });
}

async function voucherErrorText(ctx) {
  return ctx.eval(`(() => {
    const el = document.querySelector('#voucher-error');
    return el ? el.textContent.trim() : '';
  })()`);
}

export async function run(ctx) {
  const { checks, log } = ctx;

  // Cách ly ngân sách rate-limit của suite này (Ngày 60 fix):
  // các suite chạy trước trong cùng lần chạy đều ghi sự kiện vào
  // CÙNG khóa voucher-preview:ip:<sha256("127.0.0.1")> vì cùng IP
  // 127.0.0.1 — day58: 1 lần xem trước mã E2E10 + 1 lần đặt đơn
  // kèm mã (placeOrder cũng kiểm giới hạn này), day59voucher: 1
  // lần xem trước mã mới — và cửa sổ trượt chỉ 60 giây nên trong
  // battery đầy đủ cả 3 sự kiện đó vẫn còn hiệu lực khi suite này
  // bắt đầu: lần 8 đã bị chặn (run1c: 11 PASS, 4 FAIL). Xóa các
  // sự kiện cũ TRƯỚC 11 lần thử để suite đo đúng ngân sách
  // 10 lần/phút của chính nó. Chỉ dọn DB test (helper đã chặn
  // DB không phải localhost); không đổi hành vi production,
  // không đổi ngưỡng 10 lần/phút.
  const cleared = await ctx.e2edb("clear-voucher-preview-limits");
  log(`day60ratelimit: xóa sự kiện voucher-preview trước suite: ${cleared.out}`);

  await addFirstProductToCart(ctx);
  await ctx.nav("/checkout");
  await ctx.fillById("field-voucherCode", WRONG_CODE);

  // 11 lần thử mã sai, liên tiếp trong cửa sổ 60 giây: mỗi lần bấm
  // là một server action previewVoucherAction qua HTTP thật.
  const t0 = Date.now();
  const seen = [];
  for (let i = 1; i <= 11; i++) {
    await ctx.clickText("Áp dụng");
    await ctx.waitFor(
      `!document.body.innerText.includes('Đang kiểm') && !!document.querySelector('#voucher-error')`,
      { timeoutMs: 15000, label: `lần ${i}: hiện lỗi mã sau khi bấm Áp dụng` },
    );
    const err = await voucherErrorText(ctx);
    seen.push(err);
    const expected = i <= 10 ? INVALID_ERROR : LIMITED_ERROR;
    checks.check(
      `lần ${i}/11 thử mã sai: hiện đúng thông báo (${i <= 10 ? "mã không hợp lệ" : "quá nhiều lần"})`,
      err === expected,
      `lần ${i}: "${err}" (mong "${expected}")`,
    );
    log(`day60ratelimit: lần ${i}/11 — "${err}" (${Date.now() - t0}ms từ lần 1)`);
  }
  checks.check(
    "11 lần thử nằm trong một cửa sổ 60 giây (không trượt cửa sổ)",
    Date.now() - t0 < 60 * 1000,
    `${Date.now() - t0}ms cho 11 lần`,
  );
  checks.check(
    "10 lần đầu đều là lỗi mã không hợp lệ (không lần nào bị chặn sớm)",
    seen.slice(0, 10).every((e) => e === INVALID_ERROR),
    seen.slice(0, 10).join(" | "),
  );

  await ctx.screenshot("day60-voucher-ratelimit-blocked");

  // --- Xác nhận khóa IP trong DB test (trước khi runner dọn cuối) ---
  const r = await ctx.e2edb("rate-limit-events");
  let events = [];
  try {
    const m = /\{[\s\S]*\}/.exec(r.out);
    events = JSON.parse(m[0]).events ?? [];
  } catch {}
  const preview = events.filter((e) => e.key.startsWith("voucher-preview:"));
  log(`day60ratelimit: rate_limit_events (voucher-preview): ${JSON.stringify(preview)}`);
  checks.check(
    "DB test ghi đúng 1 khóa voucher-preview với 10 sự kiện (lần 11 bị chặn không ghi)",
    preview.length === 1 && preview[0].count === 10,
    JSON.stringify(preview),
  );
  checks.check(
    "khóa rate-limit là voucher-preview:ip:<sha256('127.0.0.1')> — IP test là 127.0.0.1 (Chrome nối từ localhost; Next.js standalone thêm x-forwarded-for bằng địa chỉ remote của socket)",
    preview.length === 1 && preview[0].key === EXPECTED_KEY,
    preview.length === 1 ? preview[0].key : "(không có khóa)",
  );
}

export async function cleanup(ctx) {
  // Dọn các sự kiện rate-limit do suite này tạo để suite sau /
  // lần chạy sau không bị chặn oan (cửa sổ chỉ 60 giây nhưng dọn
  // ngay vẫn sạch hơn). Không tạo đơn/mã nên không còn gì khác.
  const r = await ctx.e2edb("clear-voucher-preview-limits");
  ctx.log(`day60ratelimit: dọn rate-limit sau suite: ${r.out}`);
}
