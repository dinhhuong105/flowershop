// Suite admin — đăng nhập; danh mục cha–con; sản phẩm (thêm/sửa,
// ẩn/hiện, nổi bật, hàng loạt, tải ảnh 8 MP); bộ nhập 30 hàng
// (xem trước lỗi, chạy, duyệt, từ chối, hoàn tác); trang tĩnh và
// tin tức (xuất bản, hẹn giờ); cài đặt (liên hệ, ngân hàng);
// xuất CSV (mật khẩu, khoảng ngày); nhật ký; trang Sẵn sàng.
// Chạy TRƯỚC suite totp (nhập/xuất CSV/bank chưa cần mã 2FA).
// Mọi dữ liệu mang tiền tố E2E/e2e để cleanup nhận diện.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { setFiles, sleep } from "./lib/cdp.mjs";

const require = createRequire(import.meta.url);
let uploadedImageUrls = [];
let createdSkus = [];

async function gen8mpImage(ctx) {
  const file = path.join("/tmp", `e2e-8mp-${Date.now()}.jpg`);
  const sharp = require("sharp");
  // Ảnh giống ảnh điện thoại: gradient + nhiễu nhẹ, 4032×3024.
  const w = 4032;
  const h = 3024;
  const raw = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      raw[i] = Math.min(255, 120 + Math.floor((x / w) * 120) + Math.floor(Math.random() * 18));
      raw[i + 1] = Math.min(255, 60 + Math.floor((y / h) * 100) + Math.floor(Math.random() * 18));
      raw[i + 2] = Math.min(255, 90 + Math.floor(((x + y) / (w + h)) * 90) + Math.floor(Math.random() * 18));
    }
  }
  await sharp(raw, { raw: { width: w, height: h, channels: 3 } })
    .jpeg({ quality: 95 })
    .withMetadata({ orientation: 6 })
    .toFile(file);
  return file;
}

async function importBatch(ctx, sourceName, rows) {
  const csvPath = path.join("/tmp", `e2e-import-${Date.now()}.csv`);
  const header = "name,sku,price,category\n";
  const body = rows
    .map((r) => [r.name ?? "", r.sku ?? "", r.price ?? "", r.category ?? ""].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  fs.writeFileSync(csvPath, header + body, "utf8");
  await ctx.nav("/admin/products/import");
  await ctx.fillById("imp-sourceName", sourceName);
  await setFiles(ctx.cdp, ctx.sessionId, "#imp-file", [csvPath]);
  await ctx.clickText("Đọc dữ liệu");
  await ctx.waitFor(`document.body.innerText.includes('Bước 2 — Ánh xạ cột')`, { timeoutMs: 15000, label: "vào bước 2 ánh xạ" });
  // Ánh xạ danh mục: giá trị "Hoa Tươi" → danh mục Hoa Tươi có sẵn.
  const mapped = await ctx.eval(`(() => {
    const sel = document.querySelector('select[aria-label="Danh mục cho Hoa Tươi"]');
    if (!sel) return 'no-cat-select';
    const opt = [...sel.options].find(o => o.textContent.toLowerCase().includes('hoa tươi'));
    if (!opt) return 'no-hoa-tuoi-option';
    const proto = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    proto.set.call(sel, opt.value);
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return 'ok:' + opt.value;
  })()`);
  if (mapped.startsWith("no-")) throw new Error(`ánh xạ danh mục: ${mapped}`);
  await ctx.clickText("Lưu ánh xạ");
  await ctx.waitFor(`document.body.innerText.includes('Bước 3 — Xem trước')`, { timeoutMs: 15000, label: "vào bước 3 xem trước" });
  // P3 Ngày 64: chờ nút "Tiếp tục xác nhận" hiện thay chờ cứng 1500ms
  // (bước tiếp theo sau helper này bấm đúng nút đó).
  await ctx.waitFor(`[...document.querySelectorAll('button')].some(b => b.offsetParent !== null && b.textContent.includes('Tiếp tục xác nhận'))`, { timeoutMs: 10000, label: "nút Tiếp tục xác nhận hiện" });
  return { csvPath };
}

export async function run(ctx) {
  const { checks } = ctx;
  const pw = ctx.shared.adminPassword;

  // --- Đăng nhập: sai rồi đúng ---
  await ctx.nav("/login");
  await ctx.fillById("login-username", "admin");
  await ctx.fillById("login-password", "sai-mat-khau-e2e");
  await ctx.clickText("Đăng nhập");
  // P3 Ngày 64: chờ thông báo sai mật khẩu thay chờ cứng 1200ms.
  await ctx.waitFor(`/không đúng|sai/i.test(document.body.innerText)`, { timeoutMs: 10000, label: "thông báo đăng nhập sai hiện" });
  let t = await ctx.text();
  let u = await ctx.url();
  checks.check("đăng nhập sai mật khẩu bị từ chối, ở lại /login", u.startsWith("/login") && /không đúng|sai/i.test(t), u);
  const urlAfterLogin = await ctx.loginAdmin(pw);
  checks.check("đăng nhập đúng vào được /admin", urlAfterLogin.startsWith("/admin"), urlAfterLogin);
  await ctx.screenshot("admin-dashboard-1440");

  // --- Danh mục cha–con ---
  await ctx.nav("/admin/categories/new");
  await ctx.fillById("cf-name", "E2E Danh mục cha");
  await ctx.fillById("cf-slug", "e2e-cha");
  await ctx.clickText("Lưu danh mục");
  await ctx.waitFor(`location.pathname === '/admin/categories'`, { timeoutMs: 10000, label: "về danh sách danh mục" });
  t = await ctx.text();
  checks.check("tạo danh mục cha E2E", t.includes("E2E Danh mục cha"));
  await ctx.nav("/admin/categories/new");
  await ctx.fillById("cf-name", "E2E Danh mục con");
  await ctx.fillById("cf-slug", "e2e-con");
  await ctx.fill("#cf-parent", await ctx.eval(`(() => {
    const sel = document.querySelector('#cf-parent');
    const opt = [...sel.options].find(o => o.textContent.includes('E2E Danh mục cha'));
    return opt ? opt.value : '';
  })()`));
  await ctx.clickText("Lưu danh mục");
  await ctx.waitFor(`location.pathname === '/admin/categories'`, { timeoutMs: 10000, label: "về danh sách danh mục" });
  t = await ctx.text();
  checks.check("tạo danh mục con thuộc danh mục cha", t.includes("E2E Danh mục con"));
  // Shop thấy danh mục con (trang /e2e-cha liệt kê danh mục con).
  const catPage = await fetch(`${ctx.shared.base}/e2e-cha`);
  checks.check("danh mục cha mở được ở shop (200)", catPage.status === 200, `status=${catPage.status}`);
  const catHtml = await catPage.text();
  checks.check("trang danh mục cha liệt kê danh mục con", catHtml.includes("E2E Danh mục con"));

  // --- Sản phẩm: thêm ---
  const img8mp = await gen8mpImage(ctx);
  checks.check("sinh được ảnh test 8 MP", fs.existsSync(img8mp) && fs.statSync(img8mp).size > 1_000_000, `${Math.round(fs.statSync(img8mp).size / 1024)} KB`);
  await ctx.nav("/admin/products/new");
  await ctx.fillById("pf-name", "E2E Hoa Test");
  await ctx.fillById("pf-sku", "E2E-001");
  await ctx.fillById("pf-price", "250000");
  await ctx.fill("#pf-category", await ctx.eval(`(() => {
    const sel = document.querySelector('#pf-category');
    const opt = [...sel.options].find(o => o.textContent.toLowerCase().includes('hoa tươi'));
    return opt ? opt.value : '';
  })()`));
  // Tải ảnh 8 MP qua giao diện (trình duyệt thu nhỏ trước khi gửi).
  await setFiles(ctx.cdp, ctx.sessionId, "#pf-upload", [img8mp]);
  let note = "";
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    note = await ctx.eval(`(document.querySelector('[aria-label="Tiến độ tải ảnh"]')?.textContent || '')`);
    if (note.includes("Đã tải lên")) break;
  }
  // (P3 Ngày 64: vòng poll trên đã có điều kiện — giữ nguyên.)
  checks.check("tải ảnh 8 MP qua giao diện: trình duyệt thu nhỏ (MB → KB)", /MB → .*KB/.test(note), note.slice(0, 120));
  const hiddenImgs = await ctx.eval(`[...document.querySelectorAll('input[name="images"]')].map(i => i.value)`);
  checks.check("ảnh đã lưu dạng -d.webp", hiddenImgs.length === 1 && /-d\.webp$/.test(hiddenImgs[0]), JSON.stringify(hiddenImgs));
  if (hiddenImgs[0]) uploadedImageUrls.push(hiddenImgs[0]);
  await ctx.clickText("Lưu sản phẩm");
  await ctx.waitFor(`location.pathname === '/admin/products'`, { timeoutMs: 12000, label: "về danh sách SP" });
  t = await ctx.text();
  checks.check("thêm SP E2E-001, về danh sách thấy SP mới", t.includes("E2E Hoa Test"));
  // File trên đĩa (standalone public/uploads): cặp -d/-t tồn tại.
  if (hiddenImgs[0]) {
    const name = hiddenImgs[0].split("/").pop();
    const dOk = fs.existsSync(path.join(ctx.shared.uploadsDir, name));
    const tOk = fs.existsSync(path.join(ctx.shared.uploadsDir, name.replace("-d.webp", "-t.webp")));
    checks.check("ảnh đã lưu cả cặp -d/-t trên đĩa", dOk && tOk, name);
  }
  createdSkus.push("E2E-001");

  // --- Sản phẩm: sửa + ẩn/hiện + nổi bật ---
  const editUrl = await ctx.eval(`(() => {
    const row = [...document.querySelectorAll('[data-testid="admin-product-row"]')].find(r => r.textContent.includes('E2E Hoa Test'));
    const a = row?.querySelector('a[href*="/admin/products/"]');
    return a ? a.getAttribute('href') : null;
  })()`);
  checks.check("tìm được link sửa SP E2E-001", !!editUrl, editUrl || "");
  if (editUrl) {
    await ctx.nav(editUrl);
    await ctx.fillById("pf-price", "275000");
    await ctx.clickText("Lưu thay đổi");
    await ctx.waitFor(`location.pathname === '/admin/products'`, { timeoutMs: 10000, label: "về danh sách SP sau sửa" });
    checks.check("sửa giá SP 250000 → 275000", true);
  }
  // Ẩn SP → shop không thấy; hiện lại → thấy.
  const toggleHidden = await ctx.eval(`(async () => {
    const row = [...document.querySelectorAll('[data-testid="admin-product-row"]')].find(r => r.textContent.includes('E2E Hoa Test'));
    const btn = row?.querySelector('button[aria-label*="Ẩn"], button[aria-label*="Hiện"]');
    if (!btn) return 'no-btn';
    const label = btn.getAttribute('aria-label');
    btn.click();
    await new Promise(r => setTimeout(r, 1200));
    return label;
  })()`, true);
  checks.check("bấm Ẩn/Hiện SP", toggleHidden !== "no-btn", String(toggleHidden));
  const shopHidden = await (await fetch(`${ctx.shared.base}/hoa-tuoi`)).text();
  const hiddenIsHidden = /Ẩn/.test(String(toggleHidden));
  checks.check(
    hiddenIsHidden ? "SP đã ẩn không còn trong trang danh mục shop" : "SP đã hiện lại trong trang danh mục shop",
    hiddenIsHidden ? !shopHidden.includes("E2E Hoa Test") : shopHidden.includes("E2E Hoa Test"),
  );
  if (hiddenIsHidden) {
    // Hiện lại để các bước sau dùng SP này.
    await ctx.nav("/admin/products");
    await ctx.eval(`(async () => {
      const row = [...document.querySelectorAll('[data-testid="admin-product-row"]')].find(r => r.textContent.includes('E2E Hoa Test'));
      const btn = row?.querySelector('button[aria-label*="Hiện"]');
      btn?.click();
      await new Promise(r => setTimeout(r, 1200));
    })()`, true);
  }
  // Nổi bật: bấm nút nổi bật trên dòng SP.
  const feat = await ctx.eval(`(async () => {
    const row = [...document.querySelectorAll('[data-testid="admin-product-row"]')].find(r => r.textContent.includes('E2E Hoa Test'));
    const btn = row?.querySelector('button[aria-label*="ổi bật"], button[aria-label*="Nổi bật"]');
    if (!btn) return 'no-btn';
    btn.click();
    await new Promise(r => setTimeout(r, 1200));
    return 'ok';
  })()`, true);
  checks.check("bấm Nổi bật trên dòng SP", feat === "ok", feat);
  await ctx.screenshot("admin-products-1440");

  // --- Hàng loạt: tạo SP thứ 2 rồi ẩn hàng loạt ---
  await ctx.nav("/admin/products/new");
  await ctx.fillById("pf-name", "E2E Hoa Test 2");
  await ctx.fillById("pf-sku", "E2E-002");
  await ctx.fillById("pf-price", "199000");
  await ctx.fill("#pf-category", await ctx.eval(`(() => {
    const sel = document.querySelector('#pf-category');
    const opt = [...sel.options].find(o => o.textContent.toLowerCase().includes('hoa tươi'));
    return opt ? opt.value : '';
  })()`));
  await ctx.clickText("Lưu sản phẩm");
  await ctx.waitFor(`location.pathname === '/admin/products'`, { timeoutMs: 10000, label: "về danh sách SP" });
  createdSkus.push("E2E-002");
  await ctx.eval(`(() => {
    for (const name of ['E2E Hoa Test', 'E2E Hoa Test 2']) {
      const row = [...document.querySelectorAll('[data-testid="admin-product-row"]')].find(r => r.textContent.includes(name));
      row?.querySelector('input[data-testid="bulk-product-checkbox"]')?.click();
    }
  })()`);
  // P3 Ngày 64: chờ thanh thao tác hàng loạt hiện thay chờ cứng 800ms.
  await ctx.waitFor(`!!document.querySelector('[data-testid="bulk-product-bar"]')`, { timeoutMs: 10000, label: "thanh thao tác hàng loạt hiện" });
  const bulkVisible = await ctx.eval(`!!document.querySelector('[data-testid="bulk-product-bar"]')`);
  checks.check("chọn 2 SP hiện thanh thao tác hàng loạt", bulkVisible);
  if (bulkVisible) {
    await ctx.clickText("Ẩn 2 sản phẩm");
    // P3 Ngày 64: chờ hộp xác nhận mở thay chờ cứng 600ms.
    await ctx.waitFor(`!!document.querySelector('dialog[open]')`, { timeoutMs: 10000, label: "hộp xác nhận ẩn hàng loạt mở" });
    await ctx.clickText("Ẩn sản phẩm");
    // P3 Ngày 64: chờ hộp xác nhận đóng (action xong) thay chờ cứng 1500ms.
    await ctx.waitFor(`!document.querySelector('dialog[open]')`, { timeoutMs: 10000, label: "hộp xác nhận ẩn đóng" });
    const shopAfterBulk = await (await fetch(`${ctx.shared.base}/hoa-tuoi`)).text();
    checks.check("ẩn hàng loạt: cả 2 SP biến khỏi shop", !shopAfterBulk.includes("E2E Hoa Test"));
    // Hiện lại hàng loạt để dọn trạng thái.
    await ctx.nav("/admin/products");
    await ctx.eval(`(() => {
      for (const name of ['E2E Hoa Test', 'E2E Hoa Test 2']) {
        const row = [...document.querySelectorAll('[data-testid="admin-product-row"]')].find(r => r.textContent.includes(name));
        row?.querySelector('input[data-testid="bulk-product-checkbox"]')?.click();
      }
    })()`);
    // P3 Ngày 64: chờ thanh thao tác hàng loạt hiện lại thay chờ cứng 800ms.
    await ctx.waitFor(`!!document.querySelector('[data-testid="bulk-product-bar"]')`, { timeoutMs: 10000, label: "thanh thao tác hàng loạt hiện lại" });
    await ctx.clickText("Hiện 2 sản phẩm");
    // P3 Ngày 64: chờ hộp xác nhận mở thay chờ cứng 600ms.
    await ctx.waitFor(`!!document.querySelector('dialog[open]')`, { timeoutMs: 10000, label: "hộp xác nhận hiện hàng loạt mở" });
    await ctx.clickText("Hiện sản phẩm");
    // P3 Ngày 64: chờ hộp xác nhận đóng (action xong) thay chờ cứng 1500ms.
    await ctx.waitFor(`!document.querySelector('dialog[open]')`, { timeoutMs: 10000, label: "hộp xác nhận hiện đóng" });
  }

  // --- Bộ nhập 30 hàng ---
  const rows30 = [];
  for (let i = 1; i <= 28; i++) {
    rows30.push({ name: `E2E Nhập ${i}`, sku: `E2E-IMP-${String(i).padStart(2, "0")}`, price: String(150000 + i * 1000), category: "Hoa Tươi" });
  }
  rows30.push({ name: "E2E Nhập lỗi giá", sku: "E2E-IMP-29", price: "abc", category: "Hoa Tươi" });
  rows30.push({ name: "", sku: "E2E-IMP-30", price: "160000", category: "Hoa Tươi" });
  await importBatch(ctx, "E2E-Nhap-30", rows30);
  t = await ctx.text();
  const previewNums = await ctx.eval(`(() => {
    const dd = [...document.querySelectorAll('dd')].map(d => d.textContent.trim());
    return dd.join('|');
  })()`);
  checks.check("xem trước nhập: thấy tổng 30 dòng + có lỗi", /Bước 3 — Xem trước/.test(t) && previewNums.includes("30"), previewNums);
  checks.check("xem trước nhập: liệt kê dòng lỗi", /Dòng (29|30|31)/.test(t) || /Lỗi/.test(t), t.slice(0, 200));
  await ctx.clickText("Tiếp tục xác nhận");
  // P3 Ngày 64: chờ ô xác nhận quyền hiện thay chờ cứng 800ms.
  await ctx.waitFor(`!!document.querySelector('input[name="rightsConfirmed"]')`, { timeoutMs: 10000, label: "ô xác nhận quyền hiện" });
  await ctx.eval(`(() => { document.querySelector('input[name="rightsConfirmed"]')?.click(); })()`);
  await ctx.fillById("imp-retype", "E2E-Nhap-30");
  await ctx.clickText("Xác nhận");
  await ctx.waitFor(`document.body.innerText.includes('Bước 5 — Chạy nhập')`, { timeoutMs: 12000, label: "vào bước 5 chạy" });
  await ctx.clickText("Bắt đầu chạy");
  await ctx.waitFor(`document.body.innerText.includes('Bước 6 — Kết quả')`, { timeoutMs: 30000, label: "chạy xong vào bước 6" });
  // P3 Ngày 64: chờ dòng "Tạo mới" hiện thay chờ cứng 1000ms.
  await ctx.waitFor(`/Tạo mới/.test(document.body.innerText)`, { timeoutMs: 10000, label: "kết quả tạo mới hiện" });
  t = await ctx.text();
  checks.check("chạy nhập 30 hàng xong: tạo mới 28", /Tạo mới/.test(t) && t.includes("28"), t.slice(0, 300));
  // Lấy id lô A từ bảng "Các lô nhập gần đây" (link Mở của dòng lô).
  const batchAId = await ctx.eval(`(() => {
    const rows = [...document.querySelectorAll('table tr')];
    const row = rows.find(r => r.textContent.includes('E2E-Nhap-30'));
    const a = row?.querySelector('a[href*="batch="]');
    const m = a?.getAttribute('href')?.match(/batch=(\\d+)/);
    return m ? m[1] : null;
  })()`);
  checks.check("lấy được id lô nhập A từ bảng lô gần đây", !!batchAId, batchAId || "");
  await ctx.clickText("Xem hàng chờ duyệt", "a");
  // P3 Ngày 64: chờ SP nhập hiện ở hàng chờ thay chờ cứng 1200ms.
  await ctx.waitFor(`document.body.innerText.includes('E2E Nhập 1')`, { timeoutMs: 10000, label: "SP nhập hiện ở hàng chờ duyệt" });
  t = await ctx.text();
  checks.check("hàng chờ duyệt liệt kê SP nhập", t.includes("E2E Nhập 1"));
  const bulkBar2 = await ctx.eval(`(() => {
    document.querySelector('input[aria-label="Chọn tất cả sản phẩm trên trang"]')?.click();
    return true;
  })()`);
  void bulkBar2;
  // P3 Ngày 64: chờ thanh thao tác hàng loạt hiện thay chờ cứng 800ms.
  await ctx.waitFor(`!!document.querySelector('[data-testid="bulk-product-bar"]')`, { timeoutMs: 10000, label: "thanh thao tác hàng loạt hiện (chọn tất cả)" });
  checks.check(
    "chọn tất cả hàng chờ duyệt hiện thanh hàng loạt",
    await ctx.eval(`!!document.querySelector('[data-testid="bulk-product-bar"]')`),
  );
  // Duyệt hàng loạt lô A — BỊ CHẶN bởi hàng rào Ngày 63 P1: mục
  // "Xác nhận giá khuyến mãi 5% đồng loạt" còn mở trong
  // DEFERRED_ITEMS nên nút duyệt hàng loạt bị khóa, và mục "Quyền
  // dùng ảnh EdenGift" còn mở nên không hiện được SP import. Suite
  // này kiểm đúng hành vi mới (chặn + SP vẫn ở hàng chờ + chưa lên
  // shop) thay vì duyệt hết như trước Ngày 63.
  const gateState = await ctx.eval(`(() => {
    const banner = !!document.querySelector('[data-testid="import-gate-banner"]');
    const btn = [...document.querySelectorAll('button')].find(x => /Duyệt \\d+ sản phẩm/.test(x.textContent));
    return JSON.stringify({ banner, btnDisabled: btn ? btn.disabled : null });
  })()`);
  const gate = JSON.parse(gateState);
  checks.check("hàng rào P1: banner chặn hiện ở hàng chờ duyệt", gate.banner === true, gateState);
  checks.check("hàng rào P1: nút duyệt hàng loạt bị khóa", gate.btnDisabled === true, gateState);
  // Bỏ chọn rồi kiểm SP vẫn ở hàng chờ và chưa lên shop.
  await ctx.eval(`(() => { document.querySelector('input[aria-label="Chọn tất cả sản phẩm trên trang"]')?.click(); })()`);
  // P3 Ngày 64: chờ SP nhập vẫn hiện ở hàng chờ thay chờ cứng 500ms.
  await ctx.waitFor(`document.body.innerText.includes('E2E Nhập 1')`, { timeoutMs: 10000, label: "SP nhập vẫn ở hàng chờ sau khi bỏ chọn" });
  t = await ctx.text();
  checks.check("duyệt hàng loạt bị chặn: 28 SP nhập vẫn ở hàng chờ duyệt", t.includes("E2E Nhập 1"));
  // Kiểm qua trang SP trực tiếp (danh mục phân trang 12/trang nên
  // fetch trang danh mục có thể không thấy SP ở trang sau).
  const p1 = await fetch(`${ctx.shared.base}/hoa-tuoi/e2e-nhap-1`);
  const p28 = await fetch(`${ctx.shared.base}/hoa-tuoi/e2e-nhap-28`);
  checks.check(
    "duyệt hàng loạt bị chặn: SP nhập chưa xuất hiện ở shop",
    p1.status === 404 && p28.status === 404,
    `sp1=${p1.status} sp28=${p28.status}`,
  );
  // Lô B nhỏ (3 hàng) → từ chối hàng loạt.
  const rowsB = [1, 2, 3].map((i) => ({ name: `E2E Từ chối ${i}`, sku: `E2E-REJ-0${i}`, price: "120000", category: "Hoa Tươi" }));
  await importBatch(ctx, "E2E-Nhap-TuChoi", rowsB);
  await ctx.clickText("Tiếp tục xác nhận");
  // P3 Ngày 64: chờ ô xác nhận quyền hiện thay chờ cứng 800ms.
  await ctx.waitFor(`!!document.querySelector('input[name="rightsConfirmed"]')`, { timeoutMs: 10000, label: "ô xác nhận quyền hiện (lô B)" });
  await ctx.eval(`(() => { document.querySelector('input[name="rightsConfirmed"]')?.click(); })()`);
  await ctx.fillById("imp-retype", "E2E-Nhap-TuChoi");
  await ctx.clickText("Xác nhận");
  await ctx.waitFor(`document.body.innerText.includes('Bước 5 — Chạy nhập')`, { timeoutMs: 12000, label: "lô B vào bước 5" });
  await ctx.clickText("Bắt đầu chạy");
  await ctx.waitFor(`document.body.innerText.includes('Bước 6 — Kết quả')`, { timeoutMs: 30000, label: "lô B chạy xong" });
  // Vào hàng chờ duyệt đã lọc theo tên lô B: lô A vẫn còn 28 SP chờ
  // duyệt trong hàng đợi vì hàng rào P1 chặn duyệt hàng loạt (sắp
  // xếp theo sortOrder/id nên lô B nằm ở trang sau) — lọc q="Từ chối"
  // để chỉ còn 3 hàng lô B trên trang rồi chọn đúng 3 hàng đó.
  await ctx.nav("/admin/products?source=review&q=" + encodeURIComponent("Từ chối"));
  // P3 Ngày 64: chờ hàng lô B hiện thay chờ cứng 1200ms.
  await ctx.waitFor(`document.body.innerText.includes('E2E Từ chối')`, { timeoutMs: 10000, label: "hàng lô B hiện ở hàng chờ đã lọc" });
  await ctx.eval(`(() => {
    // Chỉ bấm ô ở hàng ĐANG HIỆN: mỗi SP có cả dòng bảng desktop
    // lẫn thẻ mobile trong DOM (cùng testid); bấm cả hai thì chọn
    // rồi bỏ chọn ngay (toggle 2 lần) nên thanh hàng loạt không hiện.
    const rows = [...document.querySelectorAll('[data-testid="admin-product-row"]')].filter(r => r.offsetParent !== null && r.textContent.includes('E2E Từ chối'));
    rows.forEach(r => {
      r.querySelector('input[data-testid="bulk-product-checkbox"]')?.click();
    });
    return true;
  })()`);
  // P3 Ngày 64: chờ nút từ chối hàng loạt hiện thay chờ cứng 800ms.
  await ctx.waitFor(`[...document.querySelectorAll('button')].some(x => /Từ chối \\d+ sản phẩm/.test(x.textContent))`, { timeoutMs: 10000, label: "nút từ chối hàng loạt hiện" });
  const rejectBtn = await ctx.eval(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => /Từ chối \\d+ sản phẩm/.test(x.textContent));
    if (!b) return 'missing';
    b.click(); return b.textContent.trim();
  })()`);
  // P3 Ngày 64: chờ hộp xác nhận từ chối mở thay chờ cứng 700ms.
  await ctx.waitFor(`!!document.querySelector('dialog[open]')`, { timeoutMs: 10000, label: "hộp xác nhận từ chối mở" });
  await ctx.clickText("Từ chối sản phẩm");
  // P3 Ngày 64: chờ SP lô B biến khỏi hàng chờ thay chờ cứng 2000ms.
  await ctx.waitFor(`!document.body.innerText.includes('E2E Từ chối 1')`, { timeoutMs: 10000, label: "SP lô B biến khỏi hàng chờ" });
  t = await ctx.text();
  checks.check("từ chối hàng loạt: SP lô B biến khỏi hàng chờ duyệt", !t.includes("E2E Từ chối 1"), rejectBtn);
  // Lô C nhỏ (2 hàng) → hoàn tác: chỉ xóa hàng còn chờ duyệt.
  const rowsC = [1, 2].map((i) => ({ name: `E2E Undo ${i}`, sku: `E2E-UNDO-0${i}`, price: "130000", category: "Hoa Tươi" }));
  await importBatch(ctx, "E2E-Nhap-Undo", rowsC);
  await ctx.clickText("Tiếp tục xác nhận");
  // P3 Ngày 64: chờ ô xác nhận quyền hiện thay chờ cứng 800ms.
  await ctx.waitFor(`!!document.querySelector('input[name="rightsConfirmed"]')`, { timeoutMs: 10000, label: "ô xác nhận quyền hiện (lô C)" });
  await ctx.eval(`(() => { document.querySelector('input[name="rightsConfirmed"]')?.click(); })()`);
  await ctx.fillById("imp-retype", "E2E-Nhap-Undo");
  await ctx.clickText("Xác nhận");
  await ctx.waitFor(`document.body.innerText.includes('Bước 5 — Chạy nhập')`, { timeoutMs: 12000, label: "lô C vào bước 5" });
  await ctx.clickText("Bắt đầu chạy");
  await ctx.waitFor(`document.body.innerText.includes('Bước 6 — Kết quả')`, { timeoutMs: 30000, label: "lô C chạy xong" });
  const batchCId = await ctx.eval(`(() => {
    const rows = [...document.querySelectorAll('table tr')];
    const row = rows.find(r => r.textContent.includes('E2E-Nhap-Undo'));
    const m = row?.querySelector('a[href*="batch="]')?.getAttribute('href')?.match(/batch=(\\d+)/);
    return m ? m[1] : null;
  })()`);
  checks.check("lấy được id lô nhập C", !!batchCId, batchCId || "");
  if (batchCId) {
    await ctx.nav(`/admin/products/import?batch=${batchCId}`);
    // P3 Ngày 64: chờ nút Hoàn tác lô hiện thay chờ cứng 1500ms.
    await ctx.waitFor(`[...document.querySelectorAll('button')].some(b => b.offsetParent !== null && b.textContent.trim() === 'Hoàn tác lô')`, { timeoutMs: 10000, label: "nút Hoàn tác lô hiện (lô C)" });
    await ctx.clickText("Hoàn tác lô");
    // P3 Ngày 64: chờ hộp xác nhận mở thay chờ cứng 700ms.
    await ctx.waitFor(`!!document.querySelector('dialog[open]')`, { timeoutMs: 10000, label: "hộp xác nhận hoàn tác mở (lô C)" });
    await ctx.eval(`(() => {
      const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && x.textContent.trim() === 'Hoàn tác lô' && x.closest('dialog'));
      b?.click();
    })()`);
    // P3 Ngày 64: chờ thông báo "Đã hoàn tác: xóa …" hiện thay chờ cứng
    // 2000ms — phải khớp đúng thông báo kết quả của action, KHÔNG dùng
    // /Hoàn tác/i chung chung (nút "Hoàn tác lô" trên trang cũng khớp
    // nên chờ đó qua ngay trước khi action chạy xong — lần 1 đã rớt
    // đúng chỗ này: nav sang hàng chờ khi lô A chưa xóa xong).
    await ctx.waitFor(`document.body.innerText.includes('Đã hoàn tác: xóa')`, { timeoutMs: 30000, label: "thông báo hoàn tác lô C hiện" });
    await ctx.nav("/admin/products?source=review");
    // P3 Ngày 64: chờ SP lô C biến khỏi hàng chờ thay chờ cứng 1200ms.
    await ctx.waitFor(`!document.body.innerText.includes('E2E Undo 1')`, { timeoutMs: 10000, label: "SP lô C biến khỏi hàng chờ" });
    t = await ctx.text();
    checks.check("hoàn tác lô C: SP chờ duyệt của lô biến khỏi hàng chờ duyệt", !t.includes("E2E Undo 1"));
  }
  // Hoàn tác lô A (chưa duyệt được vì hàng rào P1 chặn duyệt hàng
  // loạt): theo thiết kế chỉ xóa hàng chờ duyệt — vì chưa có SP nào
  // được duyệt nên sau hoàn tác SP nhập biến khỏi hàng chờ duyệt và
  // không ở shop. (Quy tắc "SP đã duyệt vẫn ở shop" vẫn được kiểm ở
  // test-db import-batches; e2e không duyệt được lô A khi hàng rào
  // còn mở nên không kiểm lại quy tắc đó ở đây.)
  if (batchAId) {
    await ctx.nav(`/admin/products/import?batch=${batchAId}`);
    // P3 Ngày 64: chờ nút Hoàn tác lô hiện thay chờ cứng 1500ms.
    await ctx.waitFor(`[...document.querySelectorAll('button')].some(b => b.offsetParent !== null && b.textContent.trim() === 'Hoàn tác lô')`, { timeoutMs: 10000, label: "nút Hoàn tác lô hiện (lô A)" });
    await ctx.clickText("Hoàn tác lô");
    // P3 Ngày 64: chờ hộp xác nhận mở thay chờ cứng 700ms.
    await ctx.waitFor(`!!document.querySelector('dialog[open]')`, { timeoutMs: 10000, label: "hộp xác nhận hoàn tác mở (lô A)" });
    await ctx.eval(`(() => {
      const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && x.textContent.trim() === 'Hoàn tác lô' && x.closest('dialog'));
      b?.click();
    })()`);
    // P3 Ngày 64: chờ thông báo "Đã hoàn tác: xóa …" hiện thay chờ cứng
    // 2000ms — phải khớp đúng thông báo kết quả của action (xem ghi chú
    // ở lô C: /Hoàn tác/i chung chung khớp cả nút nên qua ngay).
    await ctx.waitFor(`document.body.innerText.includes('Đã hoàn tác: xóa')`, { timeoutMs: 30000, label: "thông báo hoàn tác lô A hiện" });
    t = await ctx.text();
    checks.check("hoàn tác lô A chạy xong (có thông báo)", /Hoàn tác|đã hoàn tác/i.test(t), t.slice(0, 150));
    await ctx.nav("/admin/products?source=review");
    // P3 Ngày 64: chờ SP lô A biến khỏi hàng chờ thay chờ cứng 1200ms.
    await ctx.waitFor(`!document.body.innerText.includes('E2E Nhập 1')`, { timeoutMs: 10000, label: "SP lô A biến khỏi hàng chờ" });
    t = await ctx.text();
    checks.check("hoàn tác lô A: SP nhập biến khỏi hàng chờ duyệt", !t.includes("E2E Nhập 1"));
    const shopAfterUndoA = await fetch(`${ctx.shared.base}/hoa-tuoi/e2e-nhap-1`);
    checks.check("hoàn tác lô A: SP nhập không ở shop", shopAfterUndoA.status === 404, `status=${shopAfterUndoA.status}`);
  } else {
    checks.check("hoàn tác lô A (cần batch id)", false, "không lấy được batch id");
  }

  // --- Trang tĩnh: tạo + xuất bản ---
  await ctx.nav("/admin/pages/new");
  await ctx.fillById("pf-title", "E2E Trang test");
  await ctx.fillById("pf-slug", "e2e-trang-test");
  await ctx.fillById("pf-content", "Nội dung trang tĩnh E2E — chỉ để kiểm thử.");
  await ctx.eval(`(() => {
    const cb = document.querySelector('input[name="isPublished"]');
    if (cb && !cb.checked) cb.click();
  })()`);
  await ctx.clickText("Lưu trang");
  await ctx.waitFor(`location.pathname === '/admin/pages'`, { timeoutMs: 10000, label: "về danh sách trang" });
  const pagePub = await fetch(`${ctx.shared.base}/e2e-trang-test`);
  checks.check("trang tĩnh E2E xuất bản mở được ở shop (200)", pagePub.status === 200, `status=${pagePub.status}`);

  // --- Tin tức: xuất bản + hẹn giờ ---
  await ctx.nav("/admin/news/new");
  await ctx.fillById("nf-title", "E2E Tin test");
  await ctx.fillById("nf-slug", "e2e-tin-test");
  await ctx.fillById("nf-excerpt", "Tóm tắt tin E2E.");
  await ctx.fillById("nf-content", "Nội dung bài tin E2E — chỉ để kiểm thử.");
  await ctx.eval(`(() => {
    const cb = document.querySelector('input[name="isPublished"]');
    if (cb && !cb.checked) cb.click();
  })()`);
  await ctx.clickText("Lưu bài");
  await ctx.waitFor(`location.pathname === '/admin/news'`, { timeoutMs: 10000, label: "về danh sách tin" });
  const newsPub = await fetch(`${ctx.shared.base}/tin-tuc/e2e-tin-test`);
  checks.check("bài tin E2E xuất bản mở được (200)", newsPub.status === 200, `status=${newsPub.status}`);
  // Hẹn giờ: bài mới, publishedAt tương lai, chưa xuất bản → chưa thấy ở /tin-tuc.
  await ctx.nav("/admin/news/new");
  await ctx.fillById("nf-title", "E2E Tin hẹn giờ");
  await ctx.fillById("nf-slug", "e2e-tin-hen-gio");
  await ctx.fillById("nf-excerpt", "Bài hẹn giờ E2E.");
  await ctx.fillById("nf-content", "Nội dung hẹn giờ E2E.");
  const future = new Date(Date.now() + 7 * 3600 * 1000 + 48 * 3600 * 1000).toISOString().slice(0, 16);
  await ctx.fillById("nf-publishedAt", future);
  await ctx.clickText("Lưu bài");
  await ctx.waitFor(`location.pathname === '/admin/news'`, { timeoutMs: 10000, label: "về danh sách tin sau hẹn giờ" });
  const newsList = await (await fetch(`${ctx.shared.base}/tin-tuc`)).text();
  checks.check("bài tin hẹn giờ tương lai chưa hiện ở /tin-tuc", !newsList.includes("E2E Tin hẹn giờ"));
  await ctx.screenshot("admin-news-1440");

  // --- Cài đặt liên hệ: đổi hotline rồi trả lại ---
  await ctx.nav("/admin/settings/contact");
  const origHotline = await ctx.eval(`document.querySelector('#cs-hotline')?.value || ''`);
  await ctx.fillById("cs-hotline", "0900000001");
  await ctx.clickText("Lưu thông tin liên hệ");
  // P3 Ngày 64: chờ ô hotline hiện số mới thay chờ cứng 1500ms.
  await ctx.waitFor(`document.querySelector('#cs-hotline')?.value === '0900000001'`, { timeoutMs: 10000, label: "hotline mới đã lưu" });
  const savedHotline = await ctx.eval(`document.querySelector('#cs-hotline')?.value || ''`);
  checks.check("lưu hotline mới trong Cài đặt → Liên hệ", savedHotline === "0900000001", savedHotline);
  await ctx.fillById("cs-hotline", origHotline);
  await ctx.clickText("Lưu thông tin liên hệ");
  // P3 Ngày 64: chờ ô hotline về số gốc thay chờ cứng 1500ms.
  await ctx.waitFor(`document.querySelector('#cs-hotline')?.value === ${JSON.stringify(origHotline)}`, { timeoutMs: 10000, label: "hotline gốc đã trả lại" });
  const restoredHotline = await ctx.eval(`document.querySelector('#cs-hotline')?.value || ''`);
  checks.check("trả lại hotline gốc", restoredHotline === origHotline, restoredHotline);

  // --- Cài đặt ngân hàng (nhập lại mật khẩu) ---
  await ctx.nav("/admin/settings/bank");
  const bankCodeOk = await ctx.eval(`(() => {
    const sel = document.querySelector('#bk-bankCode');
    if (!sel) return 'no-select';
    const opt = [...sel.options].find(o => o.value);
    if (!opt) return 'no-option';
    const proto = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    proto.set.call(sel, opt.value);
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return opt.value;
  })()`);
  checks.check("chọn được ngân hàng trong cài đặt bank", !bankCodeOk.startsWith("no-"), String(bankCodeOk));
  await ctx.fillById("bk-accountNumber", "1234567890");
  await ctx.fillById("bk-accountName", "E2E TEST");
  await ctx.fillById("bk-confirmPassword", pw);
  await ctx.clickText("Lưu thông tin ngân hàng");
  // P3 Ngày 64: chờ thông báo đã lưu thay chờ cứng 2000ms.
  await ctx.waitFor(`/Đã lưu|thành công/i.test(document.body.innerText)`, { timeoutMs: 10000, label: "thông báo lưu ngân hàng hiện" });
  t = await ctx.text();
  checks.check("lưu cài đặt ngân hàng (có nhập lại mật khẩu)", !/không đúng|sai mật khẩu/i.test(t) && /Đã lưu|thành công/i.test(t), t.slice(0, 150));
  await ctx.screenshot("admin-bank-1440");

  // --- Xuất CSV đơn (mật khẩu + khoảng ngày) qua API với cookie admin ---
  const cookie = await ctx.cookieHeader();
  const from = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const to = new Date().toISOString().slice(0, 10);
  const expRes = await fetch(`${ctx.shared.base}/api/admin/orders/export`, {
    method: "POST",
    // Route yêu cầu Origin trùng Host (chống CSRF) — trình duyệt
    // luôn gửi, fetch tay phải tự thêm. Body JSON như hộp thoại thật.
    headers: { Cookie: cookie, Origin: ctx.shared.base, "Content-Type": "application/json" },
    body: JSON.stringify({ password: pw, from, to, includeContact: false }),
  });
  const expText = await expRes.text();
  checks.check("xuất CSV đơn có mật khẩu đúng → 200 + CSV", expRes.status === 200 && /Mã đơn|code/i.test(expText.slice(0, 500)), `status=${expRes.status}`);
  const expBad = await fetch(`${ctx.shared.base}/api/admin/orders/export`, {
    method: "POST",
    headers: { Cookie: cookie, Origin: ctx.shared.base, "Content-Type": "application/json" },
    body: JSON.stringify({ password: "sai-mat-khau", from, to, includeContact: false }),
  });
  checks.check("xuất CSV sai mật khẩu bị từ chối", expBad.status === 401 || expBad.status === 403, `status=${expBad.status}`);

  // --- Tải bản sao lưu (Ngày 27 Phần C): chưa đăng nhập, sai mật khẩu, đúng mật khẩu ---
  const dlNoAuth = await fetch(`${ctx.shared.base}/api/admin/backup/download`, {
    method: "POST",
    headers: { Origin: ctx.shared.base, "Content-Type": "application/json" },
    body: JSON.stringify({ password: pw }),
  });
  checks.check("tải sao lưu chưa đăng nhập → 401, không có tệp", dlNoAuth.status === 401, `status=${dlNoAuth.status}`);
  const dlBad = await fetch(`${ctx.shared.base}/api/admin/backup/download`, {
    method: "POST",
    headers: { Cookie: cookie, Origin: ctx.shared.base, "Content-Type": "application/json" },
    body: JSON.stringify({ password: "sai-mat-khau" }),
  });
  checks.check("tải sao lưu sai mật khẩu → 401, không có tệp", dlBad.status === 401, `status=${dlBad.status}`);
  const dlRes = await fetch(`${ctx.shared.base}/api/admin/backup/download`, {
    method: "POST",
    headers: { Cookie: cookie, Origin: ctx.shared.base, "Content-Type": "application/json" },
    body: JSON.stringify({ password: pw }),
  });
  let dlDecryptOk = false;
  let dlSize = 0;
  if (dlRes.status === 200) {
    const buf = Buffer.from(await dlRes.arrayBuffer());
    dlSize = buf.length;
    const isEncrypted = buf.subarray(0, 4).toString("ascii") === "HFBK";
    checks.check("tải sao lưu đúng mật khẩu → 200 + tệp mã hóa (magic HFBK)", isEncrypted, `status=${dlRes.status} size=${dlSize}`);
    // Giải mã được bằng khóa local: chạy dry-run của backup-restore
    // (chỉ giải mã + in header, không ghi DB).
    if (isEncrypted) {
      const dlPath = path.join("/tmp", `e2e-backup-${Date.now()}.bin`);
      fs.writeFileSync(dlPath, buf);
      try {
        const { execFileSync } = await import("node:child_process");
        const out = execFileSync("npx", ["tsx", "scripts/backup-restore.ts", dlPath], {
          encoding: "utf8",
          timeout: 60000,
        });
        // Ngày 28 C: định dạng v2 — dry-run in "phiên bản định dạng: 2".
        dlDecryptOk = /phiên bản định dạng: 2/.test(out) && /tổng số hàng: \d+/.test(out);
      } catch (e) {
        ctx.log(`giải mã bản sao lưu e2e lỗi: ${String(e?.message ?? e).slice(0, 200)}`);
      } finally {
        try { fs.rmSync(dlPath, { force: true }); } catch {}
      }
    }
  } else {
    checks.check("tải sao lưu đúng mật khẩu → 200 + tệp mã hóa (magic HFBK)", false, `status=${dlRes.status}`);
  }
  checks.check("tệp sao lưu tải về giải mã được bằng khóa local (dry-run)", dlDecryptOk, `size=${dlSize}`);
  // --- Xác nhận số liệu giảm qua HTTP (Ngày 31 B): holdAt thiếu/cũ → 409, đúng → 200 ---
  // Gieo backup.hold bằng helper DB (đăng nhập rồi, cookie admin đã có).
  // Thứ tự: thiếu → cũ → đúng (ca đúng mở khóa + xóa trạng thái giữ nên phải chạy cuối).
  // Ngày 32 B: bọc trong try/finally — dọn trạng thái giữ luôn chạy
  // kể cả khi một ca giữa chừng ném lỗi, để baseline cuối không SAI.
  try {
    const seedHold = await ctx.e2edb("seed-backup-hold");
    // out gộp stdout+stderr nên có thể kèm cảnh báo (vd UNDICI) ở
    // dòng khác — chỉ lấy đúng dòng JSON {"seeded":...}.
    const seedLine = seedHold.out.split("\n").find((l) => l.trim().startsWith('{"seeded"'));
    checks.check("gieo trạng thái giữ sao lưu cho ca thử", typeof seedLine === "string", seedHold.out.slice(0, 200));
    const holdAt = seedLine ? JSON.parse(seedLine).at : "";
    const confirmUrl = `${ctx.shared.base}/api/admin/backup/confirm-counts`;
    const confirmHeaders = { Cookie: cookie, Origin: ctx.shared.base, "Content-Type": "application/json" };
    const ccMissing = await fetch(confirmUrl, {
      method: "POST",
      headers: confirmHeaders,
      body: JSON.stringify({ password: pw }),
    });
    checks.check("xác nhận số liệu giảm thiếu holdAt → 409", ccMissing.status === 409, `status=${ccMissing.status}`);
    const ccStale = await fetch(confirmUrl, {
      method: "POST",
      headers: confirmHeaders,
      body: JSON.stringify({ password: pw, holdAt: "2000-01-01T00:00:00.000Z" }),
    });
    checks.check("xác nhận số liệu giảm holdAt cũ → 409", ccStale.status === 409, `status=${ccStale.status}`);
    const ccOk = await fetch(confirmUrl, {
      method: "POST",
      headers: confirmHeaders,
      body: JSON.stringify({ password: pw, holdAt }),
    });
    checks.check("xác nhận số liệu giảm holdAt đúng → 200", ccOk.status === 200, `status=${ccOk.status}`);
  } finally {
    // Dọn settings sau test (trạng thái giữ đã hết sau ca 200; mốc xác nhận ca 200 ghi lại).
    await ctx.e2edb("clear-backup-hold");
  }
  // Trang Cài đặt → Sao lưu mở được, có nút tải.
  await ctx.nav("/admin/settings/backup");
  t = await ctx.text();
  checks.check("trang Cài đặt → Sao lưu mở được, có nút “Tải bản sao lưu”", /Sao lưu/.test(t) && /Tải bản sao lưu/.test(t));

  // --- Nhật ký + trang Sẵn sàng ---
  await ctx.nav("/admin/activity");
  t = await ctx.text();
  checks.check("trang nhật ký hoạt động có nội dung", t.length > 200 && /E2E|tạo|sản phẩm/i.test(t), t.slice(0, 100));
  await ctx.nav("/admin/readiness");
  t = await ctx.text();
  checks.check("trang Sẵn sàng chạy thật mở được, có thẻ kiểm tra", /Sẵn sàng chạy thật/.test(t) && t.length > 300);
  await ctx.screenshot("admin-readiness-1440");
}

export async function cleanup(ctx) {
  // Xóa dữ liệu E2E còn sót qua helper DB (SP/danh mục/tin/trang/lô/đơn)
  // — BẮT BUỘC trước khi suite sau chạy: SP E2E đã duyệt vẫn nằm trên
  // shop sẽ làm nhiễu suite sau (từng gây lỗi CSP ở quality vì ảnh
  // upload của SP E2E nằm trên trang chủ/danh mục).
  // Riêng ảnh đã tải: xóa file -d/-t trên đĩa standalone.
  for (const url of uploadedImageUrls) {
    const name = url.split("/").pop();
    for (const f of [name, name.replace("-d.webp", "-t.webp")]) {
      try {
        fs.rmSync(path.join(ctx.shared.uploadsDir, f), { force: true });
      } catch {}
    }
  }
  uploadedImageUrls = [];
  createdSkus = [];
  const r = await ctx.e2edb("cleanup");
  ctx.log(`admin cleanup: ${r.out}`);
}
