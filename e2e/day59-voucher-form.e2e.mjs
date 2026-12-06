// Suite Ngày 59 P4 — form admin voucher với múi giờ trình duyệt khác VN.
//   Trình duyệt chạy ở America/Los_Angeles (UTC-8, lệch VN 15 giờ):
//   tạo mã với hạn 23:59 giờ VN, lưu, mở lại form sửa và kiểm vẫn
//   hiện 23:59; trang liệt kê hiện giờ VN; phía khách áp mã được và
//   thông báo áp mã không lộ giờ hết hạn.
// Playwright KHÔNG có trong repo (harness e2e dùng CDP thô, không
// thêm phụ thuộc): timezoneId đặt bằng CDP Emulation.setTimezoneOverride
// — đúng cơ chế Playwright dùng dưới nắp (cùng lệnh CDP).
// Không có trang khách nào hiện giờ hết hạn của mã (đã rà code:
// chỉ trang liệt kê admin + form sửa hiện giờ này) nên check phía
// khách là: áp mã ở checkout thành công (mã còn hiệu lực đúng như
// giờ VN đã nhập) và thông báo áp mã không chứa giờ.
// Mã mang tiền tố E2E để cleanup cuối của runner dọn; không đặt đơn
// nên không cần dọn đơn.

const TZ = "America/Los_Angeles";
let code = null;
let expiresInput = ""; // "YYYY-MM-DDT23:59" giờ VN
let expiresDateVn = ""; // "dd/MM/yyyy" giờ VN

async function addFirstProductToCart(ctx) {
  await ctx.nav("/hoa-tuoi");
  const slug = await ctx.eval(`(() => {
    const a = [...document.querySelectorAll('main a[href*="/hoa-tuoi/"]')].find(x => x.getAttribute('href').split('/').length === 3);
    return a ? a.getAttribute('href').split('/').pop() : null;
  })()`);
  if (!slug) throw new Error("không lấy được slug SP");
  await ctx.nav(`/hoa-tuoi/${slug}`);
  await ctx.click('[data-testid="add-to-cart"]');
  // P3 Ngày 64: chờ có điều kiện thay chờ cứng 1000ms.
  await ctx.waitFor(`document.body.innerText.includes('✓ Đã thêm') || document.body.innerText.includes('Đã thêm vào giỏ hàng')`, { timeoutMs: 10000, label: "thêm vào giỏ xong" });
}

export async function run(ctx) {
  const { checks } = ctx;

  // --- Hạn 23:59 ngày mai theo GIỜ VN (cộng tay 7h như các suite khác) ---
  const tomorrowVn = new Date(Date.now() + 7 * 3600 * 1000 + 24 * 3600 * 1000)
    .toISOString()
    .slice(0, 10);
  expiresInput = `${tomorrowVn}T23:59`;
  const [y, m, d] = tomorrowVn.split("-");
  expiresDateVn = `${d}/${m}/${y}`;
  code = `E2ETZ${String(Date.now()).slice(-6)}`;

  // --- Đặt múi giờ trình duyệt sang Los Angeles TRƯỚC mọi điều hướng ---
  await ctx.cdp.send("Emulation.setTimezoneOverride", { timezoneId: TZ }, ctx.sessionId);
  const tz = await ctx.eval(`(() => ({
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    offsetMin: new Date().getTimezoneOffset(),
    nowStr: new Date().toString(),
  }))()`);
  checks.check(
    "trình duyệt đang ở múi giờ America/Los_Angeles (khác VN)",
    tz.tz === TZ,
    `Intl tz=${tz.tz} offset=${tz.offsetMin}phút now=${tz.nowStr}`,
  );

  // --- Đăng nhập admin ---
  const afterLogin = await ctx.loginAdmin(ctx.shared.adminPassword);
  checks.check("đăng nhập admin thành công", afterLogin.startsWith("/admin"), afterLogin);

  // --- Tạo mã với hạn 23:59 giờ VN ---
  await ctx.nav("/admin/vouchers/new");
  await ctx.fillById("field-code", code);
  await ctx.fill("#field-type", "PERCENT");
  await ctx.fillById("field-value", "10");
  await ctx.fillById("field-expiresAt", expiresInput);
  await ctx.clickText("Tạo mã giảm giá");
  await ctx.waitFor(`document.body.innerText.includes('Đã lưu mã giảm giá')`, {
    timeoutMs: 10000,
    label: "hiện 'Đã lưu mã giảm giá'",
  });
  checks.check("tạo mã với hạn 23:59 giờ VN lưu thành công", true, `${code} hạn ${expiresInput}`);

  // --- Trang liệt kê: dòng của mã mới phải hiện 23:59 + đúng ngày VN ---
  await ctx.nav("/admin/vouchers");
  // P3 Ngày 64: chờ dòng mã mới hiện thay chờ cứng 800ms.
  await ctx.waitFor(`[...document.querySelectorAll('tbody tr')].some(x => x.textContent.includes(${JSON.stringify(code)}))`, { timeoutMs: 10000, label: "dòng mã mới hiện ở trang liệt kê" });
  const row = await ctx.eval(`(() => {
    const rows = [...document.querySelectorAll('tbody tr')];
    const r = rows.find(x => x.textContent.includes(${JSON.stringify(code)}));
    if (!r) return { text: '', href: '' };
    const a = [...r.querySelectorAll('a')].find(x => x.textContent.trim() === ${JSON.stringify(code)});
    return { text: r.textContent.replace(/\\s+/g, ' ').trim(), href: a ? a.getAttribute('href') : '' };
  })()`);
  checks.check(
    "trang liệt kê hiện hạn 23:59 (giờ VN) cho mã mới",
    row.text !== "" && row.text.includes("23:59"),
    row.text,
  );
  checks.check(
    "trang liệt kê hiện đúng ngày hết hạn VN cho mã mới",
    row.text !== "" && row.text.includes(expiresDateVn),
    row.text,
  );
  checks.check("mã mới có link vào form sửa", row.href.startsWith("/admin/vouchers/"), row.href);

  // --- Mở lại form sửa: ô datetime-local vẫn hiện đúng 23:59 ngày mai VN ---
  await ctx.nav(row.href);
  // P3 Ngày 64: chờ ô hạn có giá trị thay chờ cứng 800ms.
  await ctx.waitFor(`(document.querySelector('#field-expiresAt')?.value || '').length > 0`, { timeoutMs: 10000, label: "ô hạn đã có giá trị" });
  const back = await ctx.eval(`(() => {
    const el = document.querySelector('#field-expiresAt');
    return el ? el.value : '';
  })()`);
  checks.check(
    "mở lại form sửa vẫn hiện 23:59 giờ VN",
    back === expiresInput,
    `ô hạn=${back} (mong ${expiresInput})`,
  );

  // --- Phía khách: áp mã ở checkout thành công, thông báo không lộ giờ ---
  await addFirstProductToCart(ctx);
  await ctx.nav("/checkout");
  await ctx.fillById("field-voucherCode", code);
  await ctx.clickText("Áp dụng");
  await ctx.waitFor(`document.body.innerText.includes('Đã áp dụng mã ${code}')`, {
    timeoutMs: 10000,
    label: `hiện 'Đã áp dụng mã ${code}'`,
  });
  const appliedPara = await ctx.eval(`(() => {
    const p = [...document.querySelectorAll('p')].find(x => x.textContent.includes('Đã áp dụng mã'));
    return p ? p.textContent.trim() : '';
  })()`);
  checks.check("khách áp mã mới ở checkout được giảm giá", appliedPara !== "", appliedPara);
  checks.check(
    "phía khách: thông báo áp mã không lộ giờ hết hạn",
    appliedPara !== "" && !/23:59|Hết hạn/.test(appliedPara),
    appliedPara,
  );
}
