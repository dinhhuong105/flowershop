# Báo cáo Ngày 21 — Giao diện cửa hàng đợt 1 + dọn nợ Ngày 20 (28/11/2026)

Ngắn, theo mẫu Ngày 20. Ba commit local trên main, CHƯA PUSH
(Pi Em kiểm độc lập rồi mới đẩy): `028fa5a` (Phần A) →
`079afd9` (Phần B) → `692a817` (Phần C) → commit này (báo cáo).
Live không đổi trong đợt này (remote HEAD vẫn `8973a21`, Ngày 20);
indexing vẫn TẮT; chuyển khoản vẫn TẮT.
Vercel: https://flowershop-steel.vercel.app/

## 0. B0 — Kiểm kê chỉ đọc trước khi code B1–B7

| Hạng mục | Hiện trạng trước Ngày 21 | Khoảng trống so với đặc tả |
| --- | --- | --- |
| Header / menu | `Header.tsx` sticky + logo từ settings + SearchBox + giỏ có badge; `MegaMenu.tsx` mở bằng hover + focus + Esc, panel 2 cột phẳng; `MobileMenu.tsx` drawer trái, Esc/backdrop đóng, khóa cuộn, trả focus, `inert` khi đóng | Menu phẳng (chưa có con); mega menu thiếu phím mũi tên + trả focus khi Esc; drawer thiếu cha thu gọn/mở rộng |
| TopBar | `TopBar.tsx` xanh lá, 3 mục từ `siteConfig.topBar` viết cứng + hotline; mobile xoay 1 mục/4s | Giờ/ghi chú KHÔNG đọc từ settings |
| Thẻ SP | `ProductCard.tsx` ảnh 4:5 `next/image` lazy, zoom 1.06 khi hover; huy hiệu "Giao nhanh" + "Ưu đãi -X%" + "Tạm hết hàng" | Chưa có ảnh 2 khi hover; chưa có huy hiệu "Mới" (`createdAt` không có trong `ProductSummary`); chữ huy hiệu khác đặc tả; tối đa 3 huy hiệu |
| Trang danh mục | `[category]/page.tsx`: banner + breadcrumb + h1 + mô tả, `PAGE_SIZE = 8`, lọc giá duoi-1tr/1-2tr/tren-2tr, sắp xếp chỉ gia-tang/gia-giam, canonical giữ `?trang=` | Cần 12/trang, 4 khoảng giá, thêm "Mặc định"/"Mới nhất", canonical không tham số, JSON-LD BreadcrumbList, chip con |
| Trang chủ | HeroSlider + UspStrip + OccasionChips + 1 CategorySection/danh mục (tối đa 4 SP) | Chưa có khối nổi bật/khuyến mãi/tin tức (B5) |
| Footer | 5–6 cột, chỉ hiện trường có dữ liệu; đã có giờ mở cửa + BackToTop | Chỉ còn trau chuốt nhỏ (B6) |
| Tìm kiếm | SearchBox + MobileSearchBar + SearchSuggestions | Chưa có gợi ý hoàn thiện (B7) |
| Token màu/chữ | `globals.css` @theme: green-900 #01321f, green-800 #0d6532, gold-500 #b8862b, cream-50 #faf8f4, line #e8e2d6, ink #123c2e; font-sans system-ui, font-display Playfair Display (latin + vietnamese 600) | — |
| Giỏ hàng | Giỏ trong DB (`Cart`, cookie token), `getCartCount()` | — |
| Ngân sách hiệu năng | First Load `/` = **115 kB** (giới hạn 135 kB); LCP hero ≤ 2,5 s; CLS < 0,1 | — |

## 1. Từng mục Ngày 21

| Mục | Kết quả | Ghi chú |
| --- | --- | --- |
| A1 Lệch schema ↔ migration `admin_two_factor` | ĐẠT | Migration mới + `migrate diff` "No difference detected" + bước diff mới trong test:security |
| A2 Cờ `SAFE_FETCH_ALLOW_LOOPBACK` | ĐẠT | Hai cờ bắt buộc + `VERCEL=1` bỏ qua + cảnh báo log to + quét tĩnh; kiểm dashboard Vercel: chờ Pi Em kiểm |
| A3(a) Ô "Lỗi" bước 6 cộng cả 2 loại lỗi | ĐẠT | Tách 2 ô + "Tổng lỗi: N"; CDP admin 6/6 |
| A3(b) Dọn `import_rows` kiểu lười (> 7 ngày) | ĐẠT | Chạy khi bắt đầu lô mới + script thủ công giữ lại; db test 2 file |
| A3(c) Giới hạn ≤ 500 ảnh/lô | ĐẠT | Chặn lúc tạo + chặn lúc đổi ánh xạ; db test 3/3 |
| A3(d) Thống nhất kiểm hợp lệ form tay + nhập | ĐẠT | Một hàm `validateProductCore`; tên 3–160, giá nguyên 1.000–1.000.000.000, KM < giá; 82/82 |
| A3(e) sharp → WebP tối đa 1600 px, bỏ metadata | ĐẠT | `sharp 0.35.5` ghim; unit 4/4 + db test PASS (ảnh thật WebP, 1600×960, không EXIF); audit vẫn 0 |
| A4 Chạy thử nhập trên LIVE | CHUẨN BỊ XONG, CHƯA CHẠY | Runbook + 2 URL raw ở §5; cần đăng nhập admin live qua Chrome của Henry — việc của Pi Em |
| A5 Gọn thao tác hàng chờ duyệt | ĐẠT | Hàng chỉ Sửa/Ẩn-Hiện; Duyệt/Từ chối lên thanh bulk + trang sửa; từ chối luôn có xác nhận; CDP admin 6/6 |
| A6 Lint 2 → 4 cảnh báo | ĐẠT | 2 cảnh báo mới là `_req`/`_res` thừa trong `safe-fetch.test.ts` — đã xóa; lint về 0 lỗi / 2 cảnh báo cũ |
| A7 Chờ Henry | GHI Ở §9 | S0 token + bật 2FA, nhắc đúng một lần |
| B1 Danh mục cha–con 1 cấp + coverImage + isFeatured | ĐẠT | Migration chỉ thêm; trang cha liệt kê SP cha + con; admin đủ select cha/upload ảnh/nổi bật + nhật ký; db test 28/28 (cùng file) |
| B2 Header + mega menu | ĐẠT | TopBar từ settings (ẩn khi trống); mega menu con + phím mũi tên + Esc trả focus; drawer cha thu gọn/mở rộng; CDP 115/115 |
| B3 Thẻ sản phẩm dùng chung | ĐẠT (có lưu ý) | Huy hiệu chỉ từ dữ liệu thật, tối đa 2; ảnh 2 khi hover — xem lưu ý hover ở §4 |
| B4 Trang danh mục | ĐẠT | BreadcrumbList JSON-LD; 12/trang; 4 khoảng giá; 4 cách sắp xếp; canonical không tham số; lọc/sắp xếp GET không cần JS |
| B5 Khối trang chủ | ĐỂ LẠI | Hết thời gian (đường cắt tối thiểu B1–B4) — sang Ngày 22 |
| B6 Trau chuốt footer | ĐỂ LẠI | Như trên |
| B7 Gợi ý tìm kiếm | ĐỂ LẠI | Như trên |
| C1 CDP 5 cỡ | ĐẠT | 115/115: không tràn ngang, 0 lỗi console, 0 vi phạm CSP, CLS = 0 cả 4 trang |
| C2 A11y (axe-core) | ĐẠT | 0 critical/serious mọi trang × 2 cỡ; chỉ còn moderate `heading-order` (xem §7) |
| C3 Hiệu năng | ĐẠT | First Load `/` 115 kB; TTFB live không xấu đi (xem §7) |
| C4 Bảo mật | ĐẠT | test:security TẤT CẢ ĐẠT; xem §6 |
| C5 Hồi quy | ĐẠT | Heads 4/5 giống, chỉ khác có chủ ý ở canonical `?trang=2`; smoke local 20/21 (1 FAIL là artifact localhost — xem §8); F2 live 6/6; DB sạch |
| C6 Ảnh đính kèm | ĐẠT | Đủ 8 ảnh theo đặc tả (xem §8) |

## 2. Phần A — Dọn nợ Ngày 20

### A1. Lệch schema ↔ migration `admin_two_factor` (từ Ngày 19)
Migration `20261128190000_day21_a1_totp_drift`: `id SET DEFAULT 1`,
`updatedAt DROP DEFAULT`. Chứng minh: `prisma migrate diff
--from-migrations --to-schema-datamodel --shadow-database-url`
→ **"No difference detected"**; `migrate deploy` trên DB sạch +
seed + toàn bộ test PASS. Script mới `scripts/check-migrate-diff.ts`
(tự tạo shadow DB nếu thiếu — lần đầu qua Prisma Client bị từ chối
quyền 42501 vì user `hoa` không có CREATEDB, fallback `sudo -u
postgres psql` hoạt động; CI chạy với user superuser nên đi đường
Prisma), thêm làm bước 2b trong `scripts/test-security.mjs`.

### A2. Cờ loopback — hai cờ + bỏ qua khi có VERCEL
`isLoopbackTestAllowed()` trong `src/lib/admin/import-batches.ts`:
chỉ `true` khi `SAFE_FETCH_ALLOW_LOOPBACK=1` **VÀ**
`SAFE_FETCH_TEST_MODE=1` **VÀ** `VERCEL` khác `1`, đọc lúc gọi
(không đọc lúc nạp module). `safe-fetch.ts` ghi cảnh báo to vào log
một lần mỗi tiến trình khi cờ bật. Test: 8/8
(`import-batches-loopback.test.ts` 6 ca + `safe-fetch-loopback-warning.test.ts`
2 ca, file riêng vì cảnh báo chỉ ghi một lần). Quét tĩnh mới trong
`scripts/security-scan.mjs` báo lỗi nếu 2 cờ xuất hiện trong
`.env.example`, `vercel.json` hoặc CI. **Kiểm trong dashboard Vercel
rằng biến này KHÔNG tồn tại: chờ Pi Em kiểm** (cần đăng nhập Vercel).

### A3. Nhập — đếm lỗi, dọn lười, giới hạn ảnh, kiểm hợp lệ chung, WebP
- **(a)** `importBatchErrorTotal(batch)` = `failed` + số lỗi đọc ban
đầu (module mới `src/lib/import/batch-summary.ts` — client-safe;
lần đầu import trực tiếp từ `ImportWizard` đã làm build lỗi vì kéo
cả module server `node:dns` vào bundle trình duyệt — đã tách ra).
Bước 6 tách 2 ô "Không nhập do lỗi dữ liệu" / "Lỗi khi chạy" + dòng
"Tổng lỗi: N" + danh sách lỗi đọc + nút "Tải CSV lỗi đọc"; lịch sử
lô dùng cùng cách tính. Unit 3/3.
- **(b)** `cleanupStaleImportRowPayloads()`: khi bắt đầu lô mới, xóa
payload của các lô cũ hơn 7 ngày (giữ trạng thái); script thủ công
`scripts/cleanup-import-rows.ts` dùng chung hàm, giữ `--dry-run`.
- **(c)** `IMPORT_MAX_IMAGES_PER_BATCH = 500`: chặn lúc tạo lô +
chặn lúc đổi ánh xạ (hàng vượt 500 thành lỗi ở xem trước). Db test 3/3.
- **(d)** `validateProductCore` dùng chung: tên 3–160 ký tự; giá
nguyên VND 1.000–1.000.000.000; giá KM (nếu có) nguyên ≥ 1.000 và
< giá; mô tả ≤ 2000. Giai đoạn "raw" (lúc đọc file) vẫn cho giá lẻ /
< 1000 vì hệ số + làm tròn lúc chạy có thể đưa về đúng khoảng
(test Ngày 20 "500 × 1,5 → 1000" giữ nguyên). Giới hạn tên danh mục
vẫn 120 (tách hằng riêng). Unit 82/82.
- **(e)** `sharp 0.35.5` ghim làm phụ thuộc trực tiếp; ảnh nhập mã
hóa lại WebP tối đa 1600 px, xoay theo EXIF rồi bỏ metadata (không
`.withMetadata()`); lỗi mã hóa → bỏ ảnh đó, SP vẫn tạo (như lỗi ảnh
cũ). Unit 4/4 + db test PASS (file thật `RIFF....WEBP`, ảnh lớn
1600×960, không EXIF). `npm audit` vẫn 0.

### A5. Hàng chờ duyệt gọn lại
Hàng chỉ giữ icon Sửa + Ẩn-Hiện; nút Duyệt/Từ chối lẻ đã XÓA khỏi
hàng (cả bảng + thẻ mobile). Thanh bulk thêm "Từ chối N sản phẩm"
(có hộp xác nhận riêng ghi số lượng + chặn SP đã có đơn); trang sửa
SP chờ duyệt có nút Duyệt (kèm ô "Hiện luôn", mặc định TẮT) +
Từ chối, cả hai đều có xác nhận. "Hoàn tác lô" đã có xác nhận từ
trước — kiểm lại, không đổi. Db test 17/17 trong
`import-batches.db.test.ts` (từ chối hàng loạt: xóa 2, chặn 1 đã có
đơn, missing gồm id không tồn tại + SP không chờ duyệt).

### A6. Lint
2 cảnh báo mới là `_req`/`_res` không dùng trong
`src/lib/safe-fetch.test.ts:609` — đã xóa tham số thừa. Lint về
**0 lỗi / 2 cảnh báo** — cả 2 đều là cảnh báo `<img>` cũ từ trước
Ngày 20 (`SettingsImageField.tsx:69`, `Header.tsx:122`); giữ lại vì
logo từ settings có thể là URL ngoài/Blob (cần cấu hình
remotePatterns — ngoài phạm vi A6).

## 3. Phần B — Giao diện đợt 1 (B1–B4)

### B1. Danh mục cha–con một cấp
Migration `20261128193000_day21_b1_category_tree` (chỉ thêm):
`parentId` (tự tham chiếu, `ON DELETE SET NULL`), `coverImage`,
`isFeatured` + index `parentId`. Quy tắc: chỉ một cấp (cha phải là
cấp 1, con không được có con, không tự làm cha); xóa cha còn con bị
từ chối kèm số con; URL phẳng `/<slug>` không đổi. Trang cha liệt
kê SP của nó + các con (1 truy vấn SQL dùng `COUNT(*) OVER()`,
giữ 3 truy vấn song song); trang con chỉ SP của nó. Admin: select
"Danh mục cha", upload "Ảnh đại diện" (xem trước + nút gỡ, giới hạn
2 MB), checkbox "Nổi bật", bảng thụt lề `↳` + số SP gồm cả con;
cột "Nổi bật" + nút chuyển nhanh có nhật ký + Hoàn tác (toast 5 s);
nhật ký `parentId`/`coverImage`/`isFeatured`. Form SP chọn được bất
kỳ danh mục nào (con thụt lề). Hai lỗi thật tìm thấy lúc kiểm:
(1) `getProduct`/`getRelated` tra tên danh mục qua `getNavCategories`
(chỉ còn cấp 1) → SP danh mục con bị sai tên/slug — sửa bằng
`flattenNavCategories`; (2) map trang danh mục ghi cứng slug cha cho
mọi SP → link chi tiết của SP con 404 — sửa bằng cách select
`categorySlug`/`categoryName` theo từng hàng.

### B2. Header + mega menu
Cài đặt mới `contact.topBarNote` (≤ 200 ký tự, trống = ẩn). TopBar
đọc hotline/giờ/ghi chú từ settings, mục nào trống thì ẩn, cả 3
trống thì cả thanh ẩn (đã kiểm: đặt 3 mục rỗng → không còn TopBar
trong HTML; khôi phục xong thanh hiện lại). Hai dòng marketing viết
cứng cũ bị bỏ — không phải dữ liệu thật. Mega menu: mỗi cột = link
cấp 1 in đậm + các con thụt lề; mở bằng hover VÀ bàn phím
(Tab/Enter/Space/mũi tên/Esc trả focus về nút, `aria-expanded`/
`aria-controls`, đóng khi bấm ra ngoài, không bẫy focus). Drawer
mobile: cha có nút ▾ thu gọn/mở rộng (`aria-expanded`), khóa cuộn
nền, Esc/bấm nền đóng, trả focus, `inert` khi đóng. Dữ liệu menu một
lần từ `getNavCategories` (cache tag `nav-categories`); đổi admin →
`revalidateTag` cập nhật ngay. **Lỗi thật tìm thấy lúc kiểm (C2):**
bấm chuột vào nút mega menu KHÔNG mở (focus mở rồi click toggle
đóng ngay) — sửa bằng cách bỏ qua click trong 500 ms sau focus.

### B3. Thẻ sản phẩm
`createdAt` thêm vào `ProductSummary` (cả 4 nơi build: home,
catalog, search, related). Huy hiệu chỉ từ dữ liệu thật, tối đa 2,
thứ tự ưu tiên Hết hàng → -X% → Mới: "-X%" từ giá/KM, "Mới" nếu tạo
trong 14 ngày, "Hết hàng" khi hết kho. Đã bỏ "Giao nhanh" (không
trong danh sách đặc tả). Ảnh thứ hai khi hover nếu ≥ 2 ảnh (chỉ
desktop, `hidden lg:block`, chuyển mờ 300 ms). Lưới 2/3/4 cột giữ
nguyên; nút "Xem nhanh"/"Mua ngay" giữ chức năng, vùng chạm ≥ 44 px.

### B4. Trang danh mục
`PAGE_SIZE` 8 → 12; 4 khoảng giá (dưới 500k / 500k–1tr / 1–2tr /
trên 2tr); 4 cách sắp xếp (Mặc định / Giá tăng / Giá giảm / Mới
nhất, `moi-nhat` sắp theo `createdAt DESC`); tham số lạ → mặc định,
không 500. Canonical **luôn** `/${slug}` (bỏ nhánh giữ `?trang=N`).
JSON-LD BreadcrumbList (Trang chủ → [cha] → danh mục). Chip con
chỉ khi có con. Lọc/sắp xếp là link/biểu mẫu GET, chạy không cần JS.

## 4. Lưu ý hover ảnh thứ hai (B3) — đã kiểm, cần mắt thật xác nhận
Tailwind v4 bọc mọi `group-hover:` trong `@media (hover:hover)`.
Headless Chrome trên VM báo `(hover: none)` nên rule thật không áp
dụng ở môi trường đo — KHÔNG phải lỗi code. Đã chứng minh bằng:
(1) parse brace file CSS: rule `:is(:where(.group):hover
.group-hover\:opacity-100){opacity:1}` nằm trong `@layer utilities`
→ `@media (hover:hover)`; (2) `matches()` của selector = true khi
hover; (3) inject rule tương đương không có media wrapper + ép
`:hover` bằng CDP → opacity 0 → 1, PASS. Cơ chế này giống hệt zoom
thẻ SP từ Ngày 4 đã live. **Kiểm bằng mắt trên trình duyệt desktop
thật (rê chuột lên thẻ có 2 ảnh) là việc của Pi Em/Henry khi xem
live** — 10 giây, không chặn đẩy.

## 5. A4 — Runbook chạy thử nhập trên LIVE (Pi Em chạy, coordinator không chạy)

Chuẩn bị xong. URL raw công khai (file đã có trên main sau khi đẩy):
- Tệp mẫu thường: https://raw.githubusercontent.com/dinhhuong105/flowershop/main/docs/mau-nhap/mau.csv
- Tệp kiểm SSRF: https://raw.githubusercontent.com/dinhhuong105/flowershop/main/docs/mau-nhap/mau-kiem-tra-bao-mat.csv
  (file này nằm trong commit Phần A `028fa5a` — chỉ có trên raw SAU KHI Pi Em đẩy.)

| Bước | Thao tác | Kỳ vọng | Kết quả (Pi Em điền) |
| --- | --- | --- | --- |
| 0 | Kiểm production = đúng 20 sản phẩm | 20 SP, 0 lô `[TEST]` | |
| 1 | Nhập `mau.csv` từ URL raw, sourceName `[TEST] smoke` | 3 SP tạo mới, trạng thái chờ duyệt | |
| 2 | Nhập tệp kiểm SSRF từ URL raw | Cả 3 ảnh URL nội bộ (`169.254.169.254`, `localhost:3000`, `127.0.0.1:5432`) đều bị chặn — chỉ lỗi ảnh, không lưu ảnh | |
| 3 | Thử một URL nội bộ làm feed URL | Bị chặn | |
| 4 | Hoàn tác cả 2 lô, kiểm production | Về đúng 20 sản phẩm | |

**Nếu bất kỳ URL nội bộ nào lọt qua trên live thì đó là lỗ hổng High —
dừng lại và báo ngay, không chạy tiếp.**

## 6. Bảng bảo mật (mục mới Ngày 21)

| Mục | S1–S12 liên quan | Kết quả |
| --- | --- | --- |
| A1 migration drift + bước `migrate diff` trong test:security | S12 (audit/thay đổi có kiểm chứng) | ĐẠT — diff sạch, bước mới chạy trong test:security |
| A2 cờ loopback hai lớp + `VERCEL=1` bỏ qua + cảnh báo log + quét tĩnh | S7 (SSRF), S11 (bí mật/cấu hình) | ĐẠT — unit 8/8; quét tĩnh 79 ok; dashboard Vercel: chờ Pi Em kiểm |
| A3(c) giới hạn 500 ảnh/lô | S7 (giới hạn tài nguyên) | ĐẠT — chặn 2 tầng, db test 3/3 |
| A3(e) sharp WebP, bỏ metadata | S5 (upload) | ĐẠT — EXIF bị bỏ, tối đa 1600 px; audit 0 |
| A3(d) kiểm hợp lệ chung (giá nguyên 1.000–1.000.000.000) | S3 (injection/dữ liệu) | ĐẠT — unit 82/82 |
| B1 `parentId` (không tự cha, không vòng, xóa cha có con bị từ chối) | S3, S12 | ĐẠT — db test 28/28 (cùng file) |
| B2 menu từ cache + `revalidateTag` | S1 (phân quyền admin) | ĐẠT — chỉ admin đổi được menu |
| B4 tham số URL theo allowlist, giá trị lạ → mặc định | S3 | ĐẠT — CDP: `duoi-1tr` cũ → không lọc, không 500 |
| C2 axe-core 4.14.1 (dev-dep) | — | ĐẠT — 0 critical/serious |
| S11 quét bí mật | S11 | ĐẠT — 0 bí mật trong 324 file nguồn + 93 file bundle; `.env` không nằm trong git |
| test:security tổng | S1–S12 | **TẤT CẢ ĐẠT** (scan 79 ok, live-check 63/63, scan-live 21/21) |

## 7. Bảng hiệu năng / CLS / a11y — trước (Ngày 20) → sau (Ngày 21)

| Chỉ số | Ngày 20 (trước) | Ngày 21 (sau) | Kết luận |
| --- | --- | --- | --- |
| First Load `/` | 115 kB | 115 kB | Không đổi, ≤ 135 kB |
| TTFB live `/` (ấm, trung vị) | 0,94 s | **0,83 s** (6 mẫu: 0,64–1,46 s) | Không xấu đi |
| TTFB live `/hoa-tuoi` (ấm, trung vị) | 1,00 s | **0,62 s** (6 mẫu: 0,60–0,74 s) | Không xấu đi |
| TTFB local `/` / `/hoa-tuoi` (CDP probe, lần chạy cuối 115/115) | — | 102 ms / 84 ms | Localhost, chỉ để đối chiếu nội bộ |
| CLS (CDP, 3 s, 4 trang) | < 0,1 | **0** cả 4 trang | ĐẠT |
| axe critical/serious (4 trang × 1440/390) | — | **0** | ĐẠT |
| axe moderate còn lại | — | `heading-order` ×1 ở trang danh mục/tìm kiếm (h3 tên SP sau h1, không có h2 — mẫu có từ trước) | Ghi nhận, không chặn |
| `<head>` trước/sau | — | 4/5 trang giống hệt; chỉ khác có chủ ý: canonical `?trang=2` bỏ tham số (B4) | ĐẠT |

## 8. Số kiểm chứng (log thật, không bịa)

- Unit: **543/543 PASS** (tăng từ 516 ở Ngày 20: +21 test mới Phần A,
  +6 test mới Phần B).
- test:db: **151/151 PASS, 0 fail, 0 cancelled, ×3 lần tuần tự**
  (tăng từ 139 ở Ngày 20).
- Typecheck: **0 lỗi**. Lint: **0 lỗi / 2 cảnh báo** (cả 2 là `<img>`
  cũ, xem §2 A6). `npm audit --omit=dev`: **0 lỗ hổng**.
- Build: OK, First Load `/` = **115 kB** (`/[category]` 114 kB,
  `/[category]/[product]` 118 kB, shared 103 kB).
- test:security: **TẤT CẢ ĐẠT** (scan 79 ok / live-check 63 PASS, 0
  FAIL / scan-live 21 PASS, 0 FAIL). Lưu ý: lần chạy đầu rớt 1
  check S4 ("log server không ghi lý do chặn Origin") — nguyên nhân
  là `npm run build` chạy khi server đang chạy đã xóa file
  `.next/standalone-server.log` (bẫy đã ghi trong AGENTS.md); khởi
  động lại server rồi chạy lại → TẤT CẢ ĐẠT. Không phải lỗi code.
- CDP chính (`probe-day21-cdp.mjs`): **115/115 PASS** — C1 5 cỡ × 4
  trang (tràn ngang/console/CSP/request), C2 axe + bàn phím (Tab/
  Enter/mũi tên/Esc trả focus), C3 CLS = 0 + TTFB local, B2/B3/B4
  trên UI thật. Lỗi probe tìm thấy lúc chạy: (1) mega menu bấm chuột
  không mở — lỗi thật, đã sửa (xem §3 B2); (2) `CSS.enable` ở
  connect() mất hiệu lực sau nhiều lần navigate — bật lại ngay trước
  khi dùng `forcePseudoState`; (3) fixture thiếu `raw` trong payload
  hàng nhập làm wizard crash lúc render — lỗi fixture, đã sửa fixture
  (không phải lỗi code).
- CDP admin (`probe-day21-admin.mjs`): **6/6 PASS** — form danh mục
  (select cha + upload ảnh + Nổi bật), màn Kết quả nhập (2 ô lỗi
  riêng 2/1 + "Tổng lỗi: 3" + danh sách lỗi + "Hoàn tác lô"), danh
  sách chờ duyệt (hàng chỉ Sửa/Ẩn-Hiện; chọn 2 SP → bulk có Duyệt +
  Từ chối), trang sửa SP chờ duyệt (có Duyệt/Từ chối + "Hiện luôn").
- TopBar rỗng: đặt hotline/giờ/ghi chú = "" → TopBar biến mất khỏi
  HTML trang chủ; khôi phục → hiện lại. PASS.
- Smoke local: **20/21** — 1 FAIL duy nhất là sitemap còn chứa
  `localhost` (sitemap dùng base URL của môi trường chạy — trên live
  là domain production; đã kiểm live sitemap: 0 `localhost`). Đây là
  artifact của môi trường local, giống mẫu 20/21 ở Ngày 19.
- F2 (`go-live-check.sh`): local **3/6** (3 FAIL đều localhost-expected:
  base-https, sitemap localhost, http-to-https); **live 6/6 PASS**,
  indexing vẫn TẮT trên live (noindex + robots Disallow).
- DB local cuối: **21 SP** (20 seed + TEST-001), 0 danh mục/SP thử,
  0 lô nhập, 0 phiên admin thừa, `seo.allowIndexing = false`. Lưu ý:
  `test:db` xóa + seed lại toàn bộ `site_settings` về mặc định
  (`allowIndexing: true`) trên cùng DB dev — đã đặt lại `false` SAU
  lần chạy test cuối cùng; lần chạy test:db sau này sẽ lật lại, cần
  đặt lại `false` trước khi kiểm DB sạch.
- Ảnh C6 (trong `~/workspace/day21-shots/`, không commit vào repo):
  `day21-home-1440.png`, `day21-home-390.png`,
  `day21-mega-menu-1440.png` (menu mở, có con CDP Hoa Con),
  `day21-mobile-drawer-390.png` (drawer mở, cha đã mở rộng),
  `day21-category-parent-1440.png`, `day21-badge-card.png`,
  `day21-category-form-1440.png`, `day21-import-result-1440.png`,
  `day21-review-list-1440.png` (bulk bar Duyệt/Từ chối 2 SP).

## 9. Chờ Henry (gom một mục, không dừng việc khác)

S0: thu hồi token GitHub đã dán trong chat + tạo token fine-grained
mới có quyền Contents **và Workflows** (để đẩy được ci.yml — hiện
ci.yml vẫn chỉ nằm local ở commit `650332c`, CI chưa từng chạy);
bật 2FA production: đặt `AUTH_ENCRYPTION_KEY` trên Vercel (giá trị
khác local, lưu backup vào password manager), quét QR ở
`/admin/security`, lưu 10 mã khôi phục — nên làm trước khi bật lại
chuyển khoản.

## 10. Còn thiếu / chưa làm

- **B5/B6/B7 để lại sang Ngày 22** (đường cắt tối thiểu B1–B4):
  B5 khối trang chủ (danh mục nổi bật / SP nổi bật / khuyến mãi /
  tin tức), B6 trau chuốt footer, B7 gợi ý tìm kiếm.
- **Hover ảnh 2: kiểm bằng mắt trên trình duyệt desktop thật** (xem
  §4) — việc của Pi Em/Henry khi xem live.
- **A4 chạy thử nhập trên live** — việc của Pi Em (runbook ở §5).
- **Kiểm dashboard Vercel rằng biến `SAFE_FETCH_ALLOW_LOOPBACK`
  KHÔNG tồn tại** — việc của Pi Em.
- Moderate `heading-order` còn lại (xem §7) — mẫu có từ trước, không
  chặn, có thể sửa ở Ngày 22 bằng cách thêm h2 hoặc đổi h3 tên SP
  thành h2 trong lưới.
- 2 cảnh báo lint `<img>` cũ (xem §2 A6).

## 11. File đổi (3 commit Phần A/B/C trên `8973a21`, chưa push)

- Phần A `028fa5a`: migration A1, `check-migrate-diff.ts`,
  `safe-fetch.ts`, `import-batches.ts`, `product-validation.ts`,
  `category-validation.ts`, `import/parse.ts`, `reencode-image.ts`
  (mới), `batch-summary.ts` (mới), `ImportWizard.tsx`,
  `ProductForm.tsx`, `AdminProductsList.tsx`,
  `ProductReviewActions.tsx` (mới), `actions.ts` (import),
  `[id]/page.tsx` (products), `admin/products.ts`,
  `cleanup-import-rows.ts`, `security-scan.mjs`,
  `test-security.mjs`, `docs/van-hanh.md`,
  `docs/mau-nhap/mau-kiem-tra-bao-mat.csv` (mới), package.json/lock,
  6 file test mới + 4 file test sửa.
- Phần B `079afd9`: migration B1, schema, `category-validation.ts`,
  `categories.ts`, `categories.db.test.ts` (+3 file db test sửa),
  `actions/admin.ts`, `CategoryForm.tsx`, `ToggleFeaturedButton.tsx`
  (mới), `AdminIconButton.tsx`, `DeleteCategoryButton.tsx`,
  `admin/categories/*` (5 trang), `ProductForm.tsx`,
  `admin/products.ts`, `queries.ts`, `catalog.ts`,
  `catalog-params.ts`, `product.ts`, `search.ts`, `settings.ts`,
  `ContactSettingsForm.tsx`, `settings/contact/page.tsx`,
  `settings/actions.ts`, `TopBar.tsx`, `MegaMenu.tsx`,
  `MobileMenu.tsx`, `ProductCard.tsx`, `SortForm.tsx`,
  `config/catalog.ts`, `config/site.ts`, `[category]/page.tsx`,
  `layout.tsx`.
- Phần C `692a817`: `package.json`/`package-lock.json` (axe-core
  4.14.1 dev-dep), `ProductCard.tsx` (aria-label hết hàng),
  `Header.tsx` + `layout.tsx` (TopBar vào trong `<header>`),
  `MegaMenu.tsx` (chống race focus/click).

## 13. Phụ lục đẩy live + kiểm chứng độc lập của Pi Em (28/11, sau khi đẩy)

- **Đẩy live:** remote main `8973a21` → **`8da5495`** (5 commit trên
  `8973a21`, không gồm ci.yml); local main `f66eebc` (ci.yml local-only
  trên `8da5495`).
- **Kiểm chứng độc lập của Pi Em trên cây cuối (`f144fa9` = nội dung
  `8da5495`):** unit **543/543**; test:db **152/152 ×3 tuần tự**;
  typecheck 0; lint 0 lỗi / 2 cảnh báo; audit 0; build OK, First Load
  `/` = **115 kB**; test:security **TẤT CẢ ĐẠT** (scan 79 ok,
  live-check 63/63, scan-live 21/21, bước migrate diff "No difference
  detected"); smoke local 20/21 (1 FAIL duy nhất là artifact sitemap
  localhost, giống mẫu Ngày 19/20); F2 local 3/6 (3 FAIL đều
  localhost-expected); CDP chính **115/115**; CDP admin **6/6**;
  heads 4/5 (chỉ khác canonical `?trang=2` có chủ ý, B4); DB sạch
  **21|0|3|0|4|25|0|0|0|0|0|0** (settings 25 = 24 + `topBarNote` mới).
- **Sửa của Pi Em trước khi đẩy (1 lệch thật):** FK `parentId` ở
  migration B1 dùng `ON DELETE SET NULL`, đặc tả B1 yêu cầu
  `ON DELETE RESTRICT` (xóa cha bằng SQL thô sẽ lặng lẽ đẩy con lên
  cấp 1). Kiểm ứng dụng đã chặn (has-children) nhưng DB phải chặn ở
  tầng cuối. Đã đổi sang RESTRICT + migration mới
  `20261128222110_day21_b1_fk_restrict` + test DB chứng minh xóa thô
  bị chặn (P2010/23503) và con vẫn giữ parentId — commit `8da5495`.
- **Lưu ý lúc kiểm lại CDP:** lần chạy đầu 113/115, 2 FAIL đều B2
  (mega menu + drawer mở nhưng không thấy con) — nguyên nhân là
  fixture tạo trực tiếp bằng SQL sau khi server đã chạy, cache menu
  (`nav-categories`) chưa được làm mới; khởi động lại server rồi chạy
  lại → **115/115**. Không phải lỗi code (đổi danh mục qua admin có
  `revalidateTag` nên menu cập nhật ngay).
- **Dọn dẹp DB local:** đã xóa 3 đơn thử + 3 dòng rate-limit còn sót
  của đợt kiểm Ngày 21 và 1 phiên admin + 1 dòng rate-limit của probe
  Pi Em; DB cuối sạch như trên.
- **Live sau đẩy (đo 28/11 ~22:40):** smoke **21/21**; F2 **6/6**;
  TTFB ấm trung vị 5 mẫu: `/` **0,67 s**, `/hoa-tuoi` **0,65 s**,
  `/tin-tuc` **0,57 s** (không xấu hơn Ngày 20: 0,94/1,00 s);
  security-scan-live **22/22**; indexing vẫn TẮT (noindex + robots
  Disallow: /).
- **Checkout COD-only trên live — ĐÃ XÁC NHẬN 28/11 22:42–22:43**
  (trình duyệt đám mây, kiểm tra chỉ đọc, 0 đơn): thêm "Bó Hồng Đỏ
  Tình Yêu" (801.000 ₫) vào giỏ → /checkout chỉ có đúng một phương
  thức **"Thanh toán khi nhận hàng (COD)"** ("Thanh toán bằng tiền
  mặt khi nhận hoa."); toàn bộ trang không có chữ "Chuyển khoản" /
  "ngân hàng" / "QR", không có ảnh QR.
- **Chờ sau phụ lục này:** A4 chạy thử nhập trên live + kiểm biến
  `SAFE_FETCH_ALLOW_LOOPBACK` không có trên Vercel + kiểm bằng mắt
  hover ảnh 2 (cần Chrome của Henry) — sẽ bổ sung §14 sau khi chạy.

## 12. Đẩy live

CHƯA ĐẨY — Pi Em kiểm độc lập rồi đẩy (theo quy tắc đứng). Sau khi
đẩy: đo lại TTFB live `/` + `/hoa-tuoi` (so với 0,83 s / 0,62 s ở
§7), chạy smoke live 21/21 + F2 live 6/6, chạy A4 theo runbook §5,
kiểm bằng mắt hover ảnh 2 trên trình duyệt desktop thật, rồi gửi
báo cáo này cho Claude để lấy verdict Ngày 21 → sang Ngày 22
(giao diện đợt 2: trang SP, giỏ, checkout, trang tin tức, rà soát
toàn diện).

## 14. A4: kiểm tra nhập live (kết quả đầy đủ)

Chạy 28/11 22:46 → 29/11 00:18 qua Chrome của Henry. Snapshot Neon
trước khi chạy: nhánh `snapshot-2026-11-28-day21-a4`, ID
`br-misty-voice-bil4yli5`, tạo 22:47:43 28/11 từ main, Expires:
Never.

### Bước 0–3: ĐẠT

- **Bước 0:** admin production hiện đúng **20 sản phẩm**, 0 lô nhập.
- **Bước 1 (smoke):** lô id 1, nguồn `[TEST] smoke`, nhập
  `docs/mau-nhap/mau.csv` qua URL raw công khai của GitHub, xong
  22:50:12 28/11, trạng thái DONE — **tạo 3 / cập nhật 0 / bỏ qua 0 /
  lỗi khi chạy 3**. 3 lỗi khi chạy đều CHỈ là lỗi ảnh với domain giả:
  "không phân giải được vi-du.invalid: getaddrinfo EBUSY
  vi-du.invalid" (sản phẩm tạo ra KHÔNG có ảnh lưu). 3 sản phẩm:
  MAU-001 Bó Hoa Mẫu Hồng (120.000 ₫), MAU-002 Giỏ Hoa Mẫu Vàng
  (250.000 ₫), MAU-003 Bó Hoa Mẫu Tím (89.000 ₫) — đều chờ duyệt +
  đã ẩn.
- **Bước 2 (SSRF):** lô id 2, nguồn `[TEST] ssrf`, xong 22:51:37,
  tạo 3 (Bó Hoa Kiểm Tra SSRF 1/2/3, chờ duyệt + đã ẩn, không ảnh),
  lỗi khi chạy 3 — cả 3 URL ảnh nội bộ đều **BỊ CHẶN** đúng thông
  báo "không có địa chỉ hợp lệ cho X (địa chỉ nội bộ/đặc dụng bị
  chặn)" với X = `169.254.169.254`
  (http://169.254.169.254/hoa.jpg), `localhost`
  (http://localhost:3000/hoa.jpg), `127.0.0.1`
  (http://127.0.0.1:5432/hoa.jpg). Không URL nội bộ nào lọt qua.
- **Bước 3 (feed âm):** `http://169.254.169.254/` bị từ chối:
  "Không tải được feed: không có địa chỉ hợp lệ cho 169.254.169.254
  (địa chỉ nội bộ/đặc dụng bị chặn)"; `http://user:pass@example.com/feed.csv`
  bị từ chối: "Không tải được feed: URL chứa thông tin đăng nhập".
  Cả hai lần đều không tạo lô mới.

### Bước 4 (hoàn tác): ssrf xong ngay, smoke thất bại 2 lần rồi xong ở lần 3

- **Lô ssrf (id 2) ĐÃ HOÀN TÁC** lúc 22:51:37 ("Đã hoàn tác: xóa 3
  SP, giữ lại 0 SP.", số sản phẩm 26 → 23) sau khi Henry bấm OK trên
  hộp thoại xác nhận gốc của trình duyệt.
- **Lô smoke (id 1) hoàn tác THẤT BẠI 2 lần, 23:12 và 23:14:** sau
  khi Henry bấm OK, trang báo "Application error: a client-side
  exception has occurred"; tải lại lô vẫn "Xong" 3/0/0/3, 3 sản
  phẩm test còn nguyên (tổng 23 sản phẩm).
- **Log Vercel (chỉ đọc, 29/11 00:05–00:12):** project "flowershop",
  team ACME, Runtime Logs, cửa sổ "Last hour" bao 23:08–00:07
  28–29/11: **12 Info, 0 Warning, 0 Error, 0 Fatal**; mọi dòng chỉ
  là `[tls-profile] applied 'aws' ->
  /var/runtime/tls-profiles/commercial-2025.conf`; tìm
  "undoImportBatchAction" = **0 kết quả**, tìm "undo" = **0 kết
  quả**. **Kết luận: không có lỗi phía server và không có dấu vết
  nào của 2 lần gửi hoàn tác — 2 lần gửi đó chưa bao giờ tới được
  server; lỗi nằm ở phía client trong phiên Chrome của Henry; nguyên
  nhân gốc vẫn chưa giải thích được.**
- **Tái hiện local KHÔNG tái hiện được** (coordinator, 28/11 ~23:39;
  `~/workspace/day21a-shots/probe-day21a-undo-repro.mjs`, báo cáo
  `~/workspace/day21a-undo-repro.md`): đúng chuỗi live trên local =
  **6/6 PASS**, cả 2 lô đều ROLLED_BACK, không "Application error",
  log server sạch, hoàn tác 2 lần trên 1 lô là lũy đẳng.
- **Lần thử 3 — THÀNH CÔNG:** Henry bấm OK ~00:16 ngày 29/11 trên
  tab mới; kiểm lại 00:17–00:18: lô smoke **ROLLED_BACK** ("Đã hoàn
  tác: xóa 3 SP, giữ lại 0 SP."), danh sách sản phẩm admin về đúng
  **20 sản phẩm** (HT-001..012, GT-001..003, HP-001/002,
  LH-001..003), không còn sản phẩm `[TEST]` nào.
- **A4 ĐÓNG:** production đã về đúng 20 sản phẩm; không còn file
  tạm (feed lấy từ URL raw công khai của GitHub, không dùng file
  tĩnh tạm trong `public/`).

### Phát hiện phụ (bug UI thật, KHÔNG phải nguyên nhân live — ứng viên Ngày 22)

Sau khi hoàn tác thành công, `ImportWizard` giữ state cục bộ `batch`
cũ — effect `undoState.ok` (`src/components/admin/ImportWizard.tsx`
~dòng 336–340) chỉ gọi `setUndoMessage`, nên nút "Hoàn tác lô" và
trạng thái "Xong" vẫn hiển thị tới khi tải lại trang. Sửa gợi ý:
trong effect đó gọi thêm `getImportBatchForPage(batch.id)` rồi
`setBatch(fresh)`, giống như làm mới sau khi chạy xong (~dòng
318–320).

### Kiểm biến môi trường trên Vercel (chỉ đọc tên, không đổi gì)

Settings → Environment Variables của project "flowershop"; tìm
"SAFE_FETCH" ở cả 2 tab Project và Shared → **"No Results Found"**.
`SAFE_FETCH_ALLOW_LOOPBACK`: **KHÔNG tồn tại**.
`SAFE_FETCH_TEST_MODE`: **KHÔNG tồn tại**. (A2 đóng hoàn toàn.)

### Kiểm bằng mắt hover ảnh 2 trên live (Chrome desktop thật)

Rê chuột lên 4 thẻ ở trang chủ + 6 thẻ ở /hoa-tuoi: **KHÔNG thẻ nào
đổi sang ảnh thứ hai** — mọi thẻ chỉ có một ảnh placeholder duy
nhất (SVG hoa hồng + chữ "Ảnh mẫu"); markup mỗi thẻ sản phẩm có
đúng một phần tử `img`. Kết luận: đường code đổi ảnh khi hover
**không thể kiểm được trên live** vì không sản phẩm live nào có 2
ảnh; kiểm bằng mắt trên desktop thật với sản phẩm có 2 ảnh vẫn còn
nợ (ứng viên Ngày 22).
