// Suite shop — cửa hàng: menu/Xem thêm, danh mục (sắp xếp, lọc giá),
// trang sản phẩm (thư viện ảnh, số lượng, thanh mua mobile),
// tìm kiếm + gợi ý, tin tức, trang tĩnh, 404.
// Không tạo dữ liệu nên không cần dọn (cleanup rỗng).
import fs from "node:fs";
import { collectPerf, armPerfObserver, drainConsoleErrors, armConsoleWatch } from "./lib/cdp.mjs";
import { sleep } from "./lib/cdp.mjs";
import { filterShopConsoleErrors } from "./lib/shop-console-filter.mjs";
import { armStickyDiag, STICKY_DIAG_SNAPSHOT } from "./lib/shop-sticky-diag.mjs";

export async function run(ctx) {
  const { checks } = ctx;

  // Seed dữ liệu riêng của suite: 8 danh mục phụ (đủ nhiều để menu
  // tràn vào "Xem thêm") + 1 bài tin đã xuất bản (seed gốc có 0 bài).
  const seeded = await ctx.e2edb("seed-shop");
  checks.check("seed dữ liệu shop (8 danh mục + 1 bài tin)", seeded.ok, seeded.out.slice(-120));

  await ctx.viewport(1440, 1000);
  const page = ctx.sessionId;
  await armConsoleWatch(ctx.cdp, page);

  // --- Trang chủ ---
  await ctx.nav("/");
  let t = await ctx.text();
  checks.check("trang chủ có nội dung (tên shop / hero)", /Hoa Tươi/i.test(t), (await ctx.title()).slice(0, 60));
  const homeOverflow = await ctx.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth");
  checks.check("trang chủ 1440 không tràn ngang", homeOverflow <= 1, `overflow=${homeOverflow}`);
  await ctx.screenshot("shop-home-1440");

  // --- Menu nhiều danh mục + "Xem thêm" ---
  const navInfo = await ctx.eval(`(() => {
    const header = document.querySelector('header');
    const links = [...document.querySelectorAll('header nav a, header a')].map(a => a.textContent.trim()).filter(Boolean);
    const more = [...document.querySelectorAll('header button')].find(b => b.textContent.includes('Xem thêm'));
    return { links: [...new Set(links)], hasMore: !!more };
  })()`);
  checks.check("header có link danh mục", navInfo.links.length >= 3, navInfo.links.slice(0, 8).join(" | "));
  checks.check("1440: menu nhiều danh mục tràn vào nút Xem thêm", navInfo.hasMore, navInfo.links.slice(0, 8).join(" | "));
  if (navInfo.hasMore) {
    await ctx.eval(`(() => {
      const b = [...document.querySelectorAll('header button')].find(x => x.textContent.includes('Xem thêm'));
      b?.click();
    })()`);
    // P3 Ngày 64: chờ menu mở thay chờ cứng 600ms.
    await ctx.waitFor(`!!document.querySelector('[data-testid="more-menu"], [aria-label="Danh mục khác"]')`, { timeoutMs: 10000, label: "menu Xem thêm mở" });
    const moreText = await ctx.eval(`(() => {
      const dd = document.querySelector('[data-testid="more-menu"], [aria-label="Danh mục khác"]');
      return (dd ? dd.innerText : document.body.innerText).slice(0, 400);
    })()`);
    checks.check("1440: bấm Xem thêm mở danh sách danh mục", /E2E Menu|Hoa/.test(moreText), moreText.slice(0, 120));
    await ctx.screenshot("shop-more-menu-1440");
  }
  // Thu hẹp tới 1024: menu tràn phải chui vào "Xem thêm" (Ngày 25 A1).
  await ctx.viewport(1024, 900);
  await ctx.nav("/");
  const more1024 = await ctx.eval(`(() => {
    const b = [...document.querySelectorAll('header button')].find(x => x.textContent.includes('Xem thêm'));
    if (!b) return { has: false };
    b.click();
    return { has: true };
  })()`);
  // P3 Ngày 64: chờ menu mở thay chờ cứng 600ms.
  if (more1024.has) await ctx.waitFor(`!!document.querySelector('[data-testid="more-menu"], [aria-label="Danh mục khác"]')`, { timeoutMs: 10000, label: "menu Xem thêm mở (1024)" });
  if (more1024.has) {
    const moreText = await ctx.eval(`(() => {
      const dd = document.querySelector('[data-testid="more-menu"], [aria-label="Danh mục khác"]');
      return (dd ? dd.innerText : document.body.innerText).slice(0, 400);
    })()`);
    checks.check("1024: bấm Xem thêm mở danh sách danh mục", /E2E Menu|Hoa/.test(moreText), moreText.slice(0, 120));
    await ctx.screenshot("shop-more-menu-1024");
  } else {
    checks.check("1024: có nút Xem thêm khi menu tràn", false, "không thấy nút Xem thêm");
  }
  // Mobile 390: nút mở menu.
  await ctx.viewport(390, 844);
  await ctx.nav("/");
  const mobileMenu = await ctx.eval(`(() => {
    const b = [...document.querySelectorAll('header button')].find(x => /menu|danh mục/i.test(x.getAttribute('aria-label') || x.textContent));
    if (!b) return false;
    b.click(); return true;
  })()`);
  // P3 Ngày 64: chờ menu mobile hiện chữ Hoa thay chờ cứng 600ms.
  if (mobileMenu) await ctx.waitFor(`/Hoa/.test(document.body.innerText)`, { timeoutMs: 10000, label: "menu mobile hiện danh mục" });
  t = await ctx.text();
  checks.check("390: mở menu mobile thấy danh mục", mobileMenu && /Hoa/.test(t));
  await ctx.screenshot("shop-mobile-menu-390");
  await ctx.viewport(1440, 1000);

  // --- Danh mục: sắp xếp + lọc giá ---
  await ctx.nav("/hoa-tuoi");
  t = await ctx.text();
  checks.check("trang danh mục /hoa-tuoi có sản phẩm", /₫/.test(t));
  // Đọc GIÁ HIỆN TẠI của từng thẻ SP (span text-lg font-bold);
  // giá gốc gạch ngang (line-through) không tính — nó xen vào làm
  // hỏng thứ tự sắp xếp.
  const readPrices = `[...document.querySelectorAll('main span')].filter(s => s.className.includes('text-lg') && s.className.includes('font-bold') && /₫/.test(s.textContent)).map(s => Number(s.textContent.replace(/[^\\d]/g, '')))`;
  await ctx.nav("/hoa-tuoi?sx=gia-tang");
  let prices = await ctx.eval(readPrices);
  const sortedAsc = prices.length >= 2 && prices.every((v, i) => i === 0 || v >= prices[i - 1]);
  checks.check("sắp xếp giá tăng dần đúng thứ tự", sortedAsc, `n=${prices.length} đầu=${prices.slice(0, 4).join(",")}`);
  await ctx.nav("/hoa-tuoi?sx=gia-giam");
  prices = await ctx.eval(readPrices);
  const sortedDesc = prices.length >= 2 && prices.every((v, i) => i === 0 || v <= prices[i - 1]);
  checks.check("sắp xếp giá giảm dần đúng thứ tự", sortedDesc, `n=${prices.length} đầu=${prices.slice(0, 4).join(",")}`);
  await ctx.nav("/hoa-tuoi?gia=duoi-500k");
  prices = await ctx.eval(readPrices);
  checks.check("lọc giá dưới 500k chỉ còn SP < 500.000", prices.length > 0 && prices.every((v) => v < 500000), `n=${prices.length} max=${Math.max(...prices, 0)}`);
  // Đổi sắp xếp bằng select UI (không chỉ query param).
  await ctx.nav("/hoa-tuoi");
  // P2 Ngày 65 đính chính — ĐẦU cửa sổ sắp xếp: marker chỉ số vào
  // cdp.events; chỉ "Connection closed" trong cửa sổ này mới được
  // bỏ qua ở check console cuối suite (xem lib/shop-console-filter.mjs).
  const sortStart = ctx.cdp.events.length;
  await ctx.fill("#sx", "gia-tang");
  await ctx.eval(`document.querySelector('#sx')?.closest('form')?.requestSubmit()`);
  // P3 Ngày 64: chờ URL đổi sang sx=gia-tang thay chờ cứng 1200ms.
  // (waitUrl chỉ kiểm pathname nên KHÔNG dùng được cho query param —
  // lần 1 rớt đúng chỗ này; chờ location.href.)
  await ctx.waitFor(`location.href.includes('sx=gia-tang')`, { timeoutMs: 10000, label: "URL chứa sx=gia-tang" });
  const u = await ctx.url();
  prices = await ctx.eval(readPrices);
  checks.check("select Sắp xếp đổi URL + thứ tự", u.includes("sx=gia-tang") && prices.length >= 2 && prices.every((v, i) => i === 0 || v >= prices[i - 1]), u);
  await ctx.screenshot("shop-category-1440");
  // P2 Ngày 65 đính chính — chờ stream RSC của bước sắp xếp chảy
  // xong TRƯỚC khi navigation tiếp theo (ctx.nav("/hoa-tuoi") ngay
  // sau) có cơ hội hủy nó. LƯU Ý (probe 07/12, /tmp/probe-sort-rsc.mjs):
  // SortForm là <form method="get"> thuần (src/components/catalog/SortForm.tsx),
  // requestSubmit() gây FULL navigation, KHÔNG phải router navigation —
  // nên KHÔNG có resource RSC fetch nào chứa 'sx=gia-tang'
  // (performance resource entries chỉ có các prefetch ?_rsc= của link).
  // Stream RSC của bước này CHÍNH LÀ document response: chờ navigation
  // entry của document sx=gia-tang có responseEnd > 0 (response nhận
  // đủ byte cuối = stream đóng). Vẫn giữ nhánh resource làm fallback
  // nếu hành vi đổi. Timeout thì CHỈ ghi log, không fail suite vì
  // riêng bước chờ này (prefetch chạy nền liên tục nên không chờ mọi stream).
  const sortSettled = await ctx.eval(`(async () => {
    const t0 = Date.now();
    while (Date.now() - t0 < 10000) {
      const navDone = performance.getEntriesByType('navigation')
        .some((n) => n.name.includes('sx=gia-tang') && n.responseEnd > 0);
      const rscDone = performance.getEntriesByType('resource')
        .some((r) => r.name.includes('sx=gia-tang') && r.responseEnd > 0);
      if (navDone || rscDone) return true;
      await new Promise((r) => setTimeout(r, 200));
    }
    return false;
  })()`, true);
  if (sortSettled) ctx.log("shop: stream RSC sx=gia-tang đã settle trước navigation tiếp theo");
  else ctx.log("shop: chờ settle RSC sx=gia-tang timeout 10s (chỉ ghi log, không fail)");
  // Sau bước settle: trang KHÔNG được hiện boundary lỗi toàn cục.
  // Chỉ kiểm tiêu đề non-skew "Có lỗi xảy ra" (src/app/global-error.tsx);
  // "Trang đã được cập nhật" là đường skew-reload, không liên quan race này.
  const bodyAfterSort = await ctx.text();
  checks.check(
    "sau sắp xếp: không hiện trang lỗi toàn cục (global-error)",
    !bodyAfterSort.includes("Có lỗi xảy ra"),
    bodyAfterSort.slice(0, 120).replace(/\n/g, " "),
  );
  // P2 Ngày 65 đính chính — CUỐI cửa sổ sắp xếp (trước ctx.nav tiếp theo).
  const sortEnd = ctx.cdp.events.length;

  // --- Trang sản phẩm (lấy slug từ thứ tự mặc định, không phải sau khi sắp xếp) ---
  await ctx.nav("/hoa-tuoi");
  const slug = await ctx.eval(`(() => {
    const a = [...document.querySelectorAll('main a[href*="/hoa-tuoi/"]')].find(x => x.getAttribute('href').split('/').length === 3);
    return a ? a.getAttribute('href').split('/').pop() : null;
  })()`);
  checks.check("lấy được slug sản phẩm từ danh mục", !!slug, slug || "");
  if (slug) {
    await armPerfObserver(ctx.cdp, page);
    await ctx.nav(`/hoa-tuoi/${slug}`);
    // P3 Ngày 64: chờ trang SP có giá + nút mua thay chờ cứng 1500ms.
    await ctx.waitFor(`/₫/.test(document.body.innerText) && /thêm vào giỏ/i.test(document.body.innerText)`, { timeoutMs: 10000, label: "trang SP có giá + nút mua" });
    t = (await ctx.text()).replace(/\s+/g, " ");
    // innerText phản ánh text-transform: uppercase của CSS nên so
    // khớp không phân biệt hoa/thường.
    checks.check("trang SP có tên + giá + nút mua", /₫/.test(t) && /thêm vào giỏ/i.test(t));
    const gallery = await ctx.eval(`(() => {
      const main = document.querySelector('main img');
      const thumbs = document.querySelectorAll('main [aria-label="Ảnh sản phẩm"] button, main button[aria-label*="ảnh"], main img').length;
      return { mainSrc: main ? (main.currentSrc || main.src) : null, w: main?.naturalWidth || 0, count: thumbs };
    })()`);
    checks.check("trang SP có ảnh chính", !!gallery.mainSrc && gallery.w > 0, `${gallery.w}px ${gallery.mainSrc?.slice(-40)}`);
    // Bấm ảnh nhỏ thứ 2 (nếu có) → ảnh chính đổi.
    const switched = await ctx.eval(`(async () => {
      const btns = [...document.querySelectorAll('[aria-label="Ảnh sản phẩm"] button')];
      if (btns.length < 2) return 'one-image';
      const before = document.querySelector('main img')?.currentSrc;
      btns[1].click();
      await new Promise(r => setTimeout(r, 600));
      const after = document.querySelector('main img')?.currentSrc;
      return before !== after ? 'switched' : 'same';
    })()`, true);
    checks.check("thư viện ảnh: bấm ảnh nhỏ đổi ảnh chính (hoặc chỉ 1 ảnh)", switched !== "same", switched);
    // Số lượng: tăng/giảm.
    const qty = await ctx.eval(`(async () => {
      const inc = document.querySelector('button[aria-label="Tăng số lượng"]');
      const input = document.querySelector('input[aria-label="Số lượng"]');
      if (!inc || !input) return 'missing';
      const before = input.value;
      inc.click();
      await new Promise(r => setTimeout(r, 400));
      return before + '->' + input.value;
    })()`, true);
    checks.check("tăng số lượng trên trang SP", qty.endsWith("->2"), qty);
    // Thanh mua mobile (sticky buy bar) ở 390 sau khi cuộn qua hộp mua.
    // Bar hiện qua IntersectionObserver + transition nên poll thay vì
    // đo một lần (từng rớt 1 lần ở full run do đo quá sớm).
    // Ngày 70 P1: chẩn đoán có điều kiện qua cờ SHOP_STICKY_DIAG=1 —
    // chỉ ghi log, không đổi logic check; cờ tắt mặc định.
    const stickyDiag = process.env.SHOP_STICKY_DIAG === "1";
    if (stickyDiag) await armStickyDiag(ctx.cdp, page);
    await ctx.viewport(390, 844);
    await ctx.nav(`/hoa-tuoi/${slug}`);
    await ctx.eval("window.scrollTo(0, document.body.scrollHeight)");
    let sticky = "hidden";
    let stickyPoll = 0;
    for (let i = 0; i < 10; i++) {
      await sleep(500);
      sticky = await ctx.eval(`(() => {
        const bar = document.querySelector('[data-testid="sticky-buy-bar"]');
        if (!bar) return 'missing';
        const r = bar.getBoundingClientRect();
        return r.bottom <= innerHeight + 1 && r.top >= 0 ? 'visible' : 'hidden';
      })()`);
      stickyPoll = i + 1;
      if (sticky === "visible") break;
    }
    if (stickyDiag) {
      const snap = await ctx.eval(STICKY_DIAG_SNAPSHOT);
      const line = JSON.stringify({ run: process.env.SHOP_STICKY_DIAG_RUN || null, ts: new Date().toISOString(), verdict: sticky, poll: stickyPoll, ...snap });
      fs.appendFileSync(process.env.SHOP_STICKY_DIAG_FILE || "e2e/shots/shop-sticky-diag.jsonl", line + "\n");
      if (sticky !== "visible") await ctx.screenshot("shop-sticky-diag-fail");
    }
    checks.check("390: thanh mua mobile (sticky buy bar) hiện khi cuộn", sticky === "visible", sticky);
    await ctx.screenshot("shop-product-390");
    await ctx.viewport(1440, 1000);
    const perf = await collectPerf(ctx.cdp, page);
    checks.check("trang SP CLS < 0,1", perf.cls < 0.1, `cls=${perf.cls}`);
  }

  // --- Tìm kiếm + gợi ý ---
  await ctx.nav("/search?q=hồng");
  t = await ctx.text();
  checks.check("tìm 'hồng' trả kết quả", /hồng/i.test(t) && /₫/.test(t));
  await ctx.nav("/");
  await ctx.eval(`(() => { const i = document.querySelector('header input[name="q"]'); i?.focus(); })()`);
  await ctx.fill('header input[name="q"]', "hồng");
  // Ngày 63 P3: chờ có điều kiện (gợi ý hiện, tối đa 10s) thay cho
  // chờ cứng 2s — lần 3b Ngày 62 rớt vì dropdown chưa kịp hiện.
  await ctx.waitFor(
    `(() => { const dd = document.querySelector('[data-testid="search-suggestions"]'); return !!dd && /hồng/i.test(dd.innerText); })()`,
    { timeoutMs: 10000, label: "gợi ý tìm kiếm hiện" },
  );
  const sugg = await ctx.eval(`(() => {
    const dd = document.querySelector('[data-testid="search-suggestions"]');
    return dd ? dd.innerText.slice(0, 200) : '';
  })()`);
  checks.check("gõ tìm kiếm hiện gợi ý", /hồng/i.test(sugg), sugg.slice(0, 100));
  await ctx.screenshot("shop-search-suggest-1440");

  // --- Tin tức ---
  await ctx.nav("/tin-tuc");
  t = await ctx.text();
  const newsLink = await ctx.eval(`(() => {
    const a = [...document.querySelectorAll('main a[href*="/tin-tuc/"]')][0];
    return a ? a.getAttribute('href') : null;
  })()`);
  checks.check("trang tin tức liệt kê bài", !!newsLink, newsLink || t.slice(0, 80));
  if (newsLink) {
    await ctx.nav(newsLink);
    t = await ctx.text();
    checks.check("mở được bài tin tức", t.length > 100, newsLink);
  }

  // --- Trang tĩnh ---
  for (const [p, needle] of [
    ["/about", /Hoa Tươi|Về chúng tôi/i],
    ["/contact", /Liên hệ|Hotline/i],
    ["/faq", /Câu hỏi|FAQ/i],
    ["/policy", /Giao hàng|Thanh toán|Chính sách/i],
  ]) {
    await ctx.nav(p);
    t = await ctx.text();
    checks.check(`trang tĩnh ${p} có nội dung`, needle.test(t), t.slice(0, 60).replace(/\n/g, " "));
  }

  // --- 404 ---
  const r404 = await fetch(`${ctx.shared.base}/e2e-khong-co-trang-nay-404`);
  checks.check("URL lạ trả 404", r404.status === 404, `status=${r404.status}`);
  await ctx.nav("/e2e-khong-co-trang-nay-404");
  t = await ctx.text();
  checks.check("trang 404 hiển thị thông báo", /không tìm thấy|404/i.test(t));

  // --- Không lỗi console trong suốt suite shop ---
  // (kiểm TRƯỚC khi cố tình vào URL 404 — request 404 đó tự nó
  // ghi một log.error "Failed to load resource" là đúng hành vi).
  // P2 Ngày 65 đính chính — allowlist HẸP theo bước (verdict Claude
  // Ngày 65): chỉ "Connection closed" của React flight parser NẰM
  // TRONG cửa sổ bước sắp xếp mới được bỏ qua (xem
  // ~/workspace/day65-shots/pi-p2-flake65.md + lib/shop-console-filter.mjs).
  // "[global-error]" ở BẤT CỨ đâu vẫn FAIL — lần 2 trong lịch sử lỗi
  // đã chạm tới error boundary thật (người dùng thấy trang lỗi);
  // "Connection closed" ngoài cửa sổ cũng FAIL như cũ.
  // Cửa sổ = drain(từ sortStart) trừ hậu tố drain(từ sortEnd);
  // các lần drain chạy đồng bộ liên tiếp nên events không đổi giữa chừng.
  const strip404 = (e) => !e.includes("e2e-khong-co-trang-nay-404");
  const rawErrs = drainConsoleErrors(ctx.cdp).filter(strip404);
  const fromSortStart = drainConsoleErrors(ctx.cdp, { since: sortStart });
  const afterSortWindow = drainConsoleErrors(ctx.cdp, { since: sortEnd });
  const windowErrs = fromSortStart
    .slice(0, Math.max(0, fromSortStart.length - afterSortWindow.length))
    .filter(strip404);
  const consoleErrs = filterShopConsoleErrors(rawErrs, windowErrs);
  checks.check("shop: không lỗi console/exception", consoleErrs.length === 0, consoleErrs.slice(0, 3).join(" | "));
}

export async function cleanup(ctx) {
  // Dọn dữ liệu seed của suite (8 danh mục + 1 bài tin E2E).
  const r = await ctx.e2edb("cleanup");
  ctx.log(`shop cleanup: ${r.out}`);
}
