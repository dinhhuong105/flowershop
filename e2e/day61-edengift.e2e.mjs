// Suite Ngày 61 P2 — hàng EdenGift chờ duyệt: admin thấy, shop
// không thấy, sitemap không thấy.
//
// Gieo 2 SP chờ duyệt (needsReview=true, isActive=false, nguồn
// edengift-hoa-tuoi) qua e2e-db seed-edengift-pending, rồi kiểm:
//   1. /admin/products?source=review liệt kê cả 2 SP (tên hiện).
//   2. Trang danh mục công khai /hoa-tuoi không có link tới 2 SP.
//   3. Mở thẳng /hoa-tuoi/<slug> → trang "Không tìm thấy trang".
//   4. /sitemap.xml không chứa 2 slug.
// Dọn 2 SP qua e2e-db cleanup-edengift (finally) — không đụng SP
// thật, không tạo đơn, không chạm dữ liệu thật.
export async function run(ctx) {
  const { checks, log } = ctx;
  const slugs = ["e2e-eden-mot", "e2e-eden-hai"];
  const names = ["E2E Kệ Hoa Eden Một", "E2E Giỏ Hoa Eden Hai"];

  const seed = await ctx.e2edb("seed-edengift-pending");
  checks.check("gieo 2 SP EdenGift chờ duyệt", seed.ok && seed.out.includes("e2e-eden-mot"), seed.out);
  if (!seed.ok) return;

  try {
    // 0. P4: trang tổng quan admin hiện mục đang hoãn (mục A).
    const pw = ctx.shared.adminPassword;
    const afterLogin = await ctx.loginAdmin(pw);
    checks.check("đăng nhập admin vào được /admin", afterLogin.startsWith("/admin"), afterLogin);
    await ctx.nav("/admin");
    const dashboardText = await ctx.eval(`document.body.innerText`);
    checks.check("trang /admin hiện mục 'Mục đang hoãn'", dashboardText.includes("Mục đang hoãn"), "");
    checks.check("mục hoãn liệt kê diễn tập khôi phục (mục A)", dashboardText.includes("Diễn tập khôi phục sao lưu (mục A)"), "");
    checks.check("mục A ghi hoãn từ 05/12/2026", dashboardText.includes("05/12/2026"), "");
    checks.check("mục A ghi chặn go-live", dashboardText.includes("Chặn go-live"), "");

    // 1. Admin thấy hàng chờ duyệt.
    await ctx.nav("/admin/products?source=review");
    const reviewText = await ctx.eval(`document.body.innerText`);
    for (const name of names) {
      checks.check(`admin thấy SP chờ duyệt "${name}"`, reviewText.includes(name), "");
    }

    // 2. Trang danh mục công khai không liệt kê SP chờ duyệt.
    await ctx.nav("/hoa-tuoi");
    const links = await ctx.eval(
      `[...document.querySelectorAll('a[href*="/hoa-tuoi/"]')].map(a => a.getAttribute("href")).join("\\n")`,
    );
    for (const slug of slugs) {
      checks.check(`trang /hoa-tuoi không có link tới ${slug}`, !links.includes(slug), "");
    }

    // 3. Mở thẳng trang SP chờ duyệt → 404.
    for (const slug of slugs) {
      await ctx.nav(`/hoa-tuoi/${slug}`);
      const text = await ctx.eval(`document.body.innerText`);
      checks.check(
        `mở thẳng /hoa-tuoi/${slug} → Không tìm thấy trang`,
        text.includes("Không tìm thấy trang"),
        "",
      );
    }

    // 4. Sitemap không chứa SP chờ duyệt (fetch phía Node như suite admin).
    const sitemap = await (await fetch(`${ctx.shared.base}/sitemap.xml`)).text();
    for (const slug of slugs) {
      checks.check(`sitemap không chứa ${slug}`, !sitemap.includes(slug), "");
    }
  } finally {
    const cleaned = await ctx.e2edb("cleanup-edengift");
    log(`day61edengift: dọn SP EdenGift e2e: ${cleaned.out}`);
  }
}
