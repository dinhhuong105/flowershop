// Suite quality — tắt JS (mọi trang chính có nội dung, trừ 404
// đã biết), CLS < 0,1, axe 0 critical/serious ở 360/390/768/1024/
// 1440, không tràn ngang, không lỗi console, không vi phạm CSP.
import {
  armConsoleWatch,
  armPerfObserver,
  collectPerf,
  drainConsoleErrors,
  evaljs,
  runAxe,
  setJsEnabled,
} from "./lib/cdp.mjs";
import { sleep } from "./lib/cdp.mjs";

const WIDTHS = [360, 390, 768, 1024, 1440];

export async function run(ctx) {
  const { checks } = ctx;
  const page = ctx.sessionId;
  await armConsoleWatch(ctx.cdp, page);
  // Lỗi console/exception được kiểm theo từng đoạn (kèm URL trang gây
  // lỗi) thay vì một lần cuối suite — lỗi hydration #418 từng xuất
  // hiện nhưng không tái hiện được khi probe tay, nên cần biết nó
  // rơi vào đoạn nào.
  let mark = ctx.cdp.events.length;
  function checkConsole(section) {
    const errs = drainConsoleErrors(ctx.cdp, { since: mark });
    checks.check(`không lỗi console/exception — ${section}`, errs.length === 0, errs.slice(0, 3).join(" | "));
    mark = ctx.cdp.events.length;
  }

  // Lấy slug SP mẫu từ danh mục.
  await ctx.viewport(1440, 1000);
  await ctx.nav("/hoa-tuoi");
  const slug = await ctx.eval(`(() => {
    const a = [...document.querySelectorAll('main a[href*="/hoa-tuoi/"]')].find(x => x.getAttribute('href').split('/').length === 3);
    return a ? a.getAttribute('href').split('/').pop() : null;
  })()`);

  // --- Tắt JS: mọi trang chính vẫn có nội dung ---
  const noJsPage = await ctx.cdp.newPage();
  await ctx.cdp.send("Page.enable", {}, noJsPage);
  await setJsEnabled(ctx.cdp, noJsPage, false);
  // Ngưỡng độ dài theo từng trang: /login chỉ có form nhỏ (~92 ký tự
  // khi tắt JS) nhưng vẫn đủ nội dung — ngưỡng chung 150 sai ở đó.
  const noJsChecks = [
    ["/", /Hoa Tươi/i, 150],
    ["/hoa-tuoi", /₫/, 150],
    ...(slug ? [[`/hoa-tuoi/${slug}`, /₫/, 150]] : []),
    ["/search?q=hồng", /hồng/i, 150],
    ["/tin-tuc", /Tin tức/i, 150],
    ["/about", /Hoa Tươi|Về chúng tôi/i, 150],
    ["/contact", /Liên hệ|Hotline/i, 150],
    ["/faq", /Câu hỏi|FAQ/i, 150],
    ["/cart", /Giỏ hàng/i, 150],
    ["/login", /Đăng nhập/i, 50],
  ];
  for (const [p, needle, minLen] of noJsChecks) {
    try {
      await ctx.cdp.send("Page.navigate", { url: `${ctx.shared.base}${p}` }, noJsPage);
      await sleep(1800);
      const bodyText = await evaljs(ctx.cdp, noJsPage, "document.body.innerText");
      checks.check(`tắt JS: ${p} vẫn có nội dung`, bodyText.length > minLen && needle.test(bodyText), `len=${bodyText.length}`);
    } catch (err) {
      checks.check(`tắt JS: ${p} vẫn có nội dung`, false, String(err).slice(0, 200));
    }
  }
  // 404 đã biết: chỉ kiểm trạng thái, không đòi nội dung đầy đủ.
  const r404 = await fetch(`${ctx.shared.base}/e2e-khong-co-trang-nay-404`);
  checks.check("tắt JS: URL lạ vẫn trả 404 (ngoại lệ đã biết)", r404.status === 404, `status=${r404.status}`);
  try {
    await ctx.cdp.closePage(noJsPage);
  } catch {}

  // --- CLS < 0,1 (390 mobile + 1440 desktop) ---
  for (const [p, w] of [
    ["/", 390],
    ["/hoa-tuoi", 390],
    [`/hoa-tuoi/${slug}`, 390],
    ["/", 1440],
    ["/hoa-tuoi", 1440],
  ]) {
    if (!slug && p.includes("/hoa-tuoi/") && p !== "/hoa-tuoi") continue;
    await ctx.viewport(w, w < 768 ? 844 : 1000);
    await armPerfObserver(ctx.cdp, page);
    await ctx.nav(p);
    await sleep(2000);
    await ctx.eval(`(async () => { const h = document.body.scrollHeight;
      for (let y = 0; y <= h; y += 400) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); }
      window.scrollTo(0, 0); })()`, true);
    await sleep(1200);
    const perf = await collectPerf(ctx.cdp, page);
    checks.check(`CLS < 0,1 — ${p} @${w}`, perf.cls < 0.1, `cls=${perf.cls}`);
  }
  checkConsole("vòng CLS");

  // --- axe 0 critical/serious ở 5 cỡ màn hình ---
  const axePages = ["/", "/hoa-tuoi", ...(slug ? [`/hoa-tuoi/${slug}`] : [])];
  for (const w of WIDTHS) {
    await ctx.viewport(w, w < 768 ? 844 : 1000);
    for (const p of axePages) {
      await ctx.nav(p);
      await sleep(1200);
      let violations = [];
      try {
        violations = await runAxe(ctx.cdp, page, ctx.repoRoot);
      } catch (err) {
        checks.check(`axe ${p} @${w}: chạy được`, false, String(err).slice(0, 200));
        continue;
      }
      checks.check(`axe 0 critical/serious — ${p} @${w}`, violations.length === 0, violations.slice(0, 4).join("; "));
      const overflow = await ctx.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth");
      checks.check(`không tràn ngang — ${p} @${w}`, overflow <= 1, `overflow=${overflow}`);
    }
    if (w === 390) await ctx.screenshot("quality-390-home");
    if (w === 1440) await ctx.screenshot("quality-1440-home");
  }
  checkConsole("vòng axe");

  // --- CSP header + không vi phạm CSP ---
  const res = await fetch(`${ctx.shared.base}/`);
  const csp = res.headers.get("content-security-policy") || "";
  checks.check(
    "CSP header có default-src 'self' + object-src 'none'",
    /default-src 'self'/.test(csp) && /object-src 'none'/.test(csp),
    csp.slice(0, 160),
  );
  const cspHeaders = ["x-content-type-options", "referrer-policy", "permissions-policy"];
  for (const h of cspHeaders) {
    checks.check(`header bảo mật ${h} hiện diện`, !!res.headers.get(h), res.headers.get(h) || "");
  }
  checks.check("không có header X-Powered-By", !res.headers.get("x-powered-by"));

  // --- Không lỗi console / exception trong suốt suite quality ---
  // (các đoạn trên đã kiểm riêng; đây là kiểm cuối cho phần còn lại)
  checkConsole("cuối suite");
}

export async function cleanup() {
  // Suite quality không tạo dữ liệu.
}
