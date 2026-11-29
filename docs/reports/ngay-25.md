# Báo cáo Ngày 25 — Menu nhiều danh mục (A) + Sẵn sàng (B) + Xuất CSV (C) + Chữ thanh toán (D) + Kiểm thử tải (E) + Ghi chú nonce (F) + Cổng chất lượng (G) (29/11/2026)

> BẢN NHÁP — Cốt Đơ viết sau khi xong code + cổng chất lượng.
> Base: remote HEAD `2733174` (Ngày 24 live); code local trên main.
> **KHÔNG push** (theo quy tắc — parent kiểm chứng độc lập rồi mới đẩy).
> Live: bản deploy Ngày 25 (đã đẩy 29/11 ~18:43, remote `98ba844`) — kiểm chứng live xem §16.

## 0. Tóm tắt từng mục

| Mục | Kết quả | Bằng chứng |
|---|---|---|
| A menu nhiều danh mục | ĐẠT | `c561746`; unit `nav-bar.test.ts` 7/7; CDP 1024/1280/1440/390 |
| B trang Sẵn sàng | ĐẠT | `3de8b11`; B1 thẻ mobile + B2 thứ tự ưu tiên theo phụ thuộc; B3 điều tra: ghi chú email checkout **có render** |
| C xuất CSV cần nhập lại mật khẩu | ĐẠT (+ 1 sửa ở G: chuyển endpoint sang `/api/...`, xem §5) | `263af4b` + `e71c62d`; test:db export 16/16; live-check 71 PASS, 0 FAIL |
| D chữ về thanh toán | ĐẠT | `c7215df`; test thuần 2 mới; CDP innerText tắt/bật cả 3 mặt shop |
| E kiểm thử tải | ĐẠT — 1 nút thắt thật đã sửa (giới hạn import) | `31999d4`; bảng §6; nhập 500 hàng một lần 9,8s |
| F ghi chú nonce | ĐẠT (chỉ nghiên cứu, không code) | `58e702a`; `docs/ghi-chu-nonce-shop.md`; kết luận giữ nguyên |
| G cổng chất lượng | ĐẠT | verify-g2: typecheck/lint/unit/test:db/build PASS; test:security exit 0 (sau 1 sửa C + 1 flake §8) |

## 1. Phần A — Menu ngang chịu nhiều danh mục — ĐẠT

- `src/lib/nav-bar.ts`: `splitNavBarCategories()` thuần (hiện 6, link thứ 7 chỉ ở ≥1440px, còn lại vào mega menu + `restCount`) + `src/lib/nav-bar.test.ts` 7/7.
- `Header.tsx`: link 1 dòng (`truncate` + `title` đầy đủ, `shrink-0`); nút mega menu `shrink-0 whitespace-nowrap`; panel `max-h-[70vh] overflow-y-auto`.
- `globals.css`: giới hạn rộng link bằng media query CSS thường (120px @1024 / 140px @1280 / 130px @1440); hiện/ẩn link thứ 6/7 trong `@layer utilities` — **bài học đo được 29/11:** `display:none` ở `@layer components` THUA `.flex` của Tailwind (utilities sau trong cascade, layer thắng specificity); cùng layer thì `a.nav-bar-link-6th` (0,1,1) thắng `.flex` (0,1,0). `min-[1440px]:max-w-[132px]` cũng thua `xl:max-w-[140px]` nên không dùng arbitrary variant cho mốc 1440.
- CDP: 8 link thanh @1440 (home+6+7), 7 @1280, 6 @1024 (5 danh mục — "tối đa 6" cho phép ít hơn; tránh cắt tên ngắn thật như "Hộp trái cây" ở 1024); cao nav 56px (trước 348px); không tràn ngang ở 1024/1280/1440/390; mega menu chuột + bàn phím (focus vào link đầu "Hoa tươi", 24 link trong panel, cuộn được 931>628); drawer mobile cuộn được (1458>775), khóa body, 0 target <44px.
- Ảnh: `~/workspace/day25-shots/a-header-after2-*.png`, `a-mega-open-*.png`, `a-mobile-drawer-390.png`.
- Commit `c561746`.

## 2. Phần B — Trang Sẵn sàng — ĐẠT

- B1: thẻ dưới 768px (`<ul className="mt-6 space-y-4 md:hidden">`, mẫu từ trang đơn hàng), bảng `hidden md:block`; CDP 360/390 (13 thẻ, bảng ẩn, không tràn) và 1440 (bảng hiện, 0 thẻ).
- B2: `PRIORITY_ORDER` trong `src/lib/admin/readiness.ts` = storage → site-name → contact → logo-favicon → zones → products → policy-pages → seo → domain → totp → bank → test-data (test-data cuối: không nằm trong chuỗi đặc tả, dọn cuối độc lập); ưu tiên đi theo thứ tự phụ thuộc bất kể mức fail/warn. 6 test thuần mới (kể cả warn-trước-fail theo phụ thuộc); test base-input cũ cập nhật theo thứ tự đầy đủ mới.
- B3 (điều tra, **không đổi code**): ghi chú mục đích email checkout ("Để shop liên hệ về đơn hàng khi cần; không dùng để gửi quảng cáo.") **CÓ render**. Bằng chứng 29/11: CDP innerText nguyên văn `/checkout` local chứa câu đó (`Email (không bắt buộc)\n\nĐể shop…`); `<p id="hint-senderEmail">` hiển thị 862×16, 12px; code `src/components/checkout/PersonFields.tsx:91-93` (báo cáo Ngày 24 ghi nhầm `src/components/ui/PersonFields.tsx`); commit deploy `2733174` dòng 92 chứa câu đó. Khẳng định của Claude (ghi chú thiếu trong ảnh chụp) không tái hiện được — nhiều khả năng ảnh chụp bị cắt / deploy cũ / giỏ trống nên bị chuyển hướng. **Chưa kiểm chứng:** innerText live (cần phiên giỏ trên trình duyệt — xem §9).
- Ảnh: `b-readiness-360/390/1440.png`, `b3-checkout-email-1440.png`, `b3-checkout-email-closeup-1440.png`.
- Commit `3de8b11`.

## 3. Phần C — Xuất CSV đơn hàng cần nhập lại mật khẩu + tối thiểu hóa — ĐẠT

- Chỉ `POST /api/admin/orders/export` (xem lệch §5); GET → 405 sau kiểm phiên (401 khi chưa đăng nhập, giữ kiểm S1). Luồng POST: kiểm Origin → 403; `authorizeExportDownload` (phiên + giới hạn 10 lần/giờ) → nhập lại mật khẩu → kiểm khoảng ngày → xuất.
- Nhập lại (`verifyExportReauth`, `src/lib/admin/export.ts`) theo mẫu lưu ngân hàng: `checkAdminLoginLimit` + `recordAdminLoginAttempt` (bộ đếm đăng nhập chung, 5 sai/15 phút, lỗi → ĐÓNG), `verifyAdminPassword`; khi 2FA bật, TOTP qua `verifyTotpOrRecoveryCode` với bộ đếm riêng `totp:export:ip:<hash>` (5/15 phút, lỗi → ĐÓNG).
- Tối thiểu hóa: 8 cột (Mã đơn, Ngày tạo, Ngày giao, Trạng thái, Phương thức, Tổng tiền, Tên người nhận, Khu vực); SĐT + Địa chỉ chỉ khi tick "Gồm thông tin liên hệ" (mặc định tắt); from/to bắt buộc, tối đa 31 ngày; tối đa 2.000 hàng (SP giữ 5.000); tên file không đổi (không PII); header thêm `X-Content-Type-Options: nosniff`. Đã bỏ: tên/SĐT người đặt, ghi chú, mặt hàng, tạm tính/phí, trạng thái thanh toán, khung giờ giao.
- Nhật ký mở rộng (khoảng ngày + cờ liên hệ); thất bại xác thực cũng ghi (`writeExportAuthFailureAudit`, khóa `export:orders`).
- Hộp thoại mới `src/components/admin/ExportOrdersDialog.tsx` (native `<dialog>`, mẫu ConfirmDialog; mặc định ngày = hôm nay VN−30d → hôm nay; xóa mật khẩu sau mỗi lần gửi), nối vào `src/app/admin/orders/page.tsx` (bỏ link GET `exportHref` cũ; truyền `isTotpLoginRequired()` làm prop).
- Test: thuần `export.test.ts` (+5: khoảng ngày + CSV tối thiểu/có-liên-hệ); db `export.db.test.ts` 16/16 (fixture `DBEXP00003`, tên người nhận mở đầu bằng công thức `=Kẻ Tấn Công`, SĐT `+84900000093`, địa chỉ `@địa chỉ độc`; `verifyExportReauth` mật khẩu đúng/sai/5-sai→429 + nhánh TOTP với secret trong DB + `totpCodeAt`); `security-live-check.ts` viết lại (GET 405, POST chưa-phiên 401, Origin lạ 403 với 0 lần đăng nhập, sai mật khẩu 401 → lần 6 429, SP GET cho giới hạn 10/giờ chung: 10×200 rồi 429).
- CDP (đường thành công, server mật khẩu tạm): hộp thoại mở (`c-dialog-1440.png`); sai mật khẩu → "Mật khẩu không đúng.", không tải file; khoảng 32 ngày → lỗi 31 ngày, không tải file; đúng mật khẩu → tải `don-hang-20261129-1714.csv`, 63 hàng, BOM, 8 cột, 0 SĐT, hộp thoại đóng, trạng thái "Đã tải don-hang-20261129-1714.csv."; tick liên hệ → 10 cột gồm SĐT/Địa chỉ, 63 SĐT (bản sao `c-export-contact.csv`); header trong trang: 200, `attachment`, `no-store`, `nosniff`, BOM. Nhánh TOTP của nhập-lại **chưa** kiểm CDP (2FA local TẮT, hộp thoại không có ô TOTP) — chỉ có test db.
- Commit `263af4b` (+ sửa G `e71c62d`, xem §5).

## 4. Phần D — Chữ về thanh toán theo cài đặt ngân hàng — ĐẠT

- Quy tắc: chuyển khoản chỉ được nhắc khi ngân hàng đã cấu hình VÀ bật (`isBankConfiguredFromSettings` — cùng vị ngữ checkout/USP/Footer dùng).
- `src/lib/payment-copy.ts` (mới, 3 hàm thuần) + `payment-copy.test.ts` (2 test): bước đặt hàng trang SP, câu trả lời FAQ, mục Thanh toán trang chính sách.
- Nối: `orderSteps(name, shop, bankEnabled)` → `ProductAdvice` nhận `bankEnabled` từ PDP (settings đã tải sẵn); `/faq` và `/policy` tính câu từ cài đặt. Đã kiểm: UspStrip + Footer đã có cổng H-5; JSON-LD không nhắc thanh toán; checkout/BankTransferBox đã có cổng B4; câu trên trang đơn hàng/bản in là theo phương thức thật của đơn, không đổi; `telegram.ts:40` là nhãn thông báo admin, không phải chữ mặt shop.
- CDP innerText nguyên văn local — TẮT (bank.enabled=false): PDP "Thanh toán khi nhận hàng (COD), không cần đăng nhập hay tạo tài khoản." / FAQ "Thanh toán khi nhận hàng (COD)." / Policy "Shop nhận thanh toán khi nhận hàng (COD)."; BẬT (ngân hàng mẫu tạm, đã khôi phục về tắt): cả 3 nhắc chuyển khoản + mã QR như câu cũ. Ảnh: `d-pdp-off/on-1440.png`.
- Unit 635 pass (633 + 2 mới), typecheck + lint sạch, build OK.
- Commit `c7215df`.

## 5. Lệch khỏi đặc tả (ghi rõ để Claude duyệt)

1. **C — đường dẫn endpoint xuất CSV:** đặc tả ghi `POST /admin/orders/export`; thực tế chuyển sang `POST /api/admin/orders/export` (commit `e71c62d`). Lý do: quét tĩnh C7 trong `test:security` cấm component client `fetch` route ngoài `/api/...` — hộp thoại xuất gọi `fetch("/admin/orders/export")` nên FAIL (84 ok, 1 FAIL). Cùng handler, cùng hành vi (POST + nhập lại mật khẩu/TOTP, GET → 405 sau kiểm phiên, Origin → 403, giới hạn 10 lần/giờ); hộp thoại + `security-live-check.ts` đổi theo. Không đổi hành vi, chỉ đổi tiền tố đường dẫn.
2. **E — sửa giới hạn import** (xem §6): khối chạy nhập CSV không còn đếm vào giới hạn thao tác nhập 30 lần/10 phút. Đây là sửa hành vi (nhỏ, có lý do bảo mật ghi trong commit) — cần Claude duyệt.
3. **B3 — đường dẫn file trong báo cáo Ngày 24:** ghi chú email ở `src/components/checkout/PersonFields.tsx`, không phải `src/components/ui/PersonFields.tsx` như báo cáo Ngày 24 ghi.

## 6. Phần E — Kiểm thử tải thực tế — ĐẠT

Dữ liệu: `scripts/seed-stress.ts` — 14 danh mục L1 (3 có con = 20), 150 SP, 30 tin, 5 trang, 60 đơn; DB lúc đo: 171 SP / 63 đơn / 24 danh mục / 30 tin. Đo local, server standalone cổng 3000, TTFB trung vị 5 lần + HTML + số truy vấn DB mỗi lần tải (pg_stat_statements, reset trước mỗi trang; 6 lần tải gồm 1 lần đo kích thước).

### E2 — Trang công khai

| Trang | TTFB trung vị | HTML | Truy vấn/lần tải | Tổng thời gian DB/lần tải |
|---|---|---|---|---|
| `/` | 0,059s | 147.198 B | ~5 | ~0,7 ms |
| `/hoa-tuoi` | 0,037s | 144.283 B | ~4 | ~0,4 ms * |
| `/stress-hoa-hong-do` (9 SP) | 0,029s | 114.098 B | ~4 | ~0,4 ms |
| + `sx=gia-tang` | 0,026s | 114.337 B | ~4 | ~0,4 ms |
| + `gia=duoi-500k` | 0,025s | 84.881 B | ~4 | ~0,4 ms |
| SP stress | 0,036s | 112.556 B | ~3 | ~0,2 ms |
| SP seed | 0,027s | 113.325 B | ~3 | ~0,4 ms * |
| `/search?q=hoa` | 0,029s | 139.072 B | ~9 | ~7 ms |
| `/search?q=hoa&trang=2` | 0,030s | 142.879 B | ~9 | ~2,6 ms |
| `/api/search/suggest?q=hoa` | 0,015s | 932 B | ~8 | ~2,3 ms |
| `/tin-tuc` | 0,022s | 81.518 B | ~4 | ~0,2 ms |
| `/sitemap.xml` | 0,030s | 196 URL | — | — |

\* Hai cửa sổ đo bị nhiễm 1 câu truy vấn lạ từ tiến trình khác chạy cùng lúc (bộ kiểm e2e của parent: `TRUNCATE ...` 15,1 ms trong cửa sổ `/hoa-tuoi`; `INSERT INTO users` 1,0 ms trong cửa sổ SP seed) — đã trừ khi tính cột DB/lần tải; TTFB trung vị không bị ảnh hưởng.
Log đầy đủ: `~/workspace/day25-shots/e2-measure.txt`.

### E2 — Trang quản trị

| Trang | TTFB trung vị | HTML | Truy vấn/lần tải | Tổng thời gian DB/lần tải |
|---|---|---|---|---|
| `/admin/products` (150 SP) | 0,075s | 313.463 B | ~13 | ~0,9 ms |
| `/admin/products?page=2` | 0,064s | 316.317 B | ~13 | ~1,9 ms |
| `/admin/products?q=ST-` | 0,048s | 317.184 B | ~14 | ~2,9 ms |
| `/admin/products?status=inactive` | 0,041s | 313.513 B | ~13 | ~1,1 ms |
| `/admin/orders` (60 đơn) | 0,089s | 247.360 B | ~16 | ~1,0 ms |
| `/admin/orders?page=2` | 0,056s | 245.983 B | ~14 | ~0,9 ms |
| `/admin/activity` | 0,032s | 71.972 B | ~13 | ~0,9 ms |
| `/admin/readiness` | 0,028s | 97.355 B | ~16 | ~2,3 ms |

Log đầy đủ: `~/workspace/day25-shots/e2-admin.txt`.

### E2 — Nhập CSV 500 hàng: nút thắt thật + cách sửa

- Wizard 6 bước qua trình duyệt: B1 đọc file 1,1s; B2 ánh xạ 17 danh mục 0,6s; B3 xem trước ~0s (500 hợp lệ, 0 lỗi); B4 xác nhận 0,5s; B5 **dừng ở 270/500** với lỗi "Bạn thao tác nhập quá nhiều lần trong thời gian ngắn" — **không phải chậm**: mỗi khối chỉ ~0,3s/10 dòng ở tầng lib (DB ~15ms; `renormalizeRows` 500 dòng chỉ 13 ms). Nguyên nhân: mọi thao tác nhập chung một giới hạn 30 lần/10 phút (`import:ip`, `checkImportLimit` trong `runImportChunkAction`); wizard cần ~50 lần gọi khối + 3 lần tạo/ánh xạ/xác nhận = 53 > 30. Đã đủ đúng 30 sự kiện trong 6 giây (10:29:39–10:29:45) thì dừng.
- Cách sửa (commit `31999d4`): khối chạy không còn đếm vào giới hạn 30/10 phút — khối chạy là phần tiếp theo của lô đã tạo + đã xác nhận quyền, đã bị giới hạn bởi `IMPORT_CHUNK_MAX_MS` (8s) + khóa một-lô-chạy + tự hủy sau 20 phút; lô DONE thì gọi tiếp trả lỗi ngay. Giới hạn 30/10 phút vẫn áp dụng cho tạo lô/ánh xạ/xác nhận/hủy/hoàn tác.
- Test: `import-batches.db.test.ts` thêm test "lô 25 dòng chạy 3 khối tới DONE" (25 tạo mới; `createdAt` của lô lùi 2 giờ để không ăn vào ngân sách 5 lô/giờ của các test B9/B3/B11 trong cùng file — **bài học:** test mới làm rớt B9/B3/B11 ở lần chạy đầu vì tạo thêm 1 lô trong giờ; đã sửa bằng cách lùi `createdAt`, chạy riêng file 18/18 PASS). Action không gọi được trong test DB (`requireAdmin` cần request scope) nên mức action kiểm chứng bằng chạy thật.
- Kiểm chứng sau sửa (CDP, lô mới, một lần chạy): B1 0,5s + B2 0,6s + B3 0,0s + B4 0,6s + B5 **8,1s cho 500 dòng** = tổng 9,8s; tạo 500, cập nhật 0, bỏ qua 0, lỗi 0, trạng thái DONE; 500 SP đều `isActive=false`, `needsReview=true` (ẩn khỏi shop đúng như thiết kế). Ảnh `e-import-step6-1440.png`.
- Kết luận: không có N+1; số truy vấn mỗi lần tải không tăng theo số bản ghi (phân trang giới hạn); truy vấn đắt nhất là tìm kiếm SP (`COUNT(*) OVER()`, ~7 ms/lần tải) — chấp nhận được, không sửa.

### E3 — Dọn dữ liệu tải

- `scripts/seed-stress.ts --clean` (chạy 2 lần: sau đo + sau kiểm chứng sửa): DB về đúng **21|3|3|0|4|25|0|0|0|0** (SP|đơn|trang|tin|danh mục|cài đặt|phiên|nhật ký|lô nhập|giỏ), gồm TEST-001; `seo.allowIndexing=false`, `bank.enabled=false`.
- Lệch nhỏ: `--clean` không xóa hàng nhật ký `import:<id>` của các lô Stress (6 hàng còn lại sau lần dọn đầu) — đã xóa tay; ghi vào §8 để sửa script sau.

## 7. Phần F — Ghi chú kỹ thuật nonce — ĐẠT (chỉ nghiên cứu, không code)

`docs/ghi-chu-nonce-shop.md` (commit `58e702a`). Câu hỏi: bỏ `await headers()` khỏi root layout?

- Cơ chế hiện tại: middleware sinh nonce mỗi request (`randomUUID` → base64), đưa qua header request `x-nonce`, gắn CSP `script-src 'self' 'nonce-...'`; layout đọc qua `headers()` và gắn vào 2 thẻ `<script>` của layout (1 script thực thi `classList.add('js')` — nội dung cố định; 1 JSON-LD `type="application/ld+json"` — khối dữ liệu, CSP không áp dụng, nonce ở đây thừa). **Next.js tự đọc nonce từ header `x-nonce` của middleware** — trang chủ production có 29 thẻ `<script>` nội tuyến mang nonce, 27 là `self.__next_f.push(...)` (RSC streaming, nội dung đổi theo từng request).
- Tiền đề sai: layout có **ba** nguồn bắt render động, không phải một — `dynamic = "force-dynamic"` + `await headers()` + `await cookies()` qua `getCartCount()` (`src/lib/cart.ts:48`).
- Thử nghiệm nhánh tạm `thu-nghiem-nonce` (đã xóa): gỡ `headers()` **và** `force-dynamic` → build exit 0, bảng route **vẫn toàn ƒ động** (`/`, `/[category]`, `/[category]/[product]`, `/faq`, `/tin-tuc`, `/_not-found`); TTFB trung vị trang chủ 0,056s so với 0,059s (**không cải thiện**); script của Next.js vẫn mang nonce — chỉ 2 script của layout mất nonce (`js` bị CSP chặn → hiệu ứng reveal không chạy; JSON-LD không bị chặn vì là khối dữ liệu).
- Phương án: (a) nonce chỉ `/admin`+`/login`, shop dùng CSP riêng — **không khả thi nếu giữ CSP chặt** (27 script RSC không băm được, không nonce thì phải thêm `'unsafe-inline'` — mở lại cửa XSS inline); (b) băm cho script cố định — chỉ băm được 1 script, không đổi tính động; (c) **giữ nguyên — đề xuất**.
- Hiệu năng thực đo (E2): TTFB local 22–59 ms, DB ~2 ms/lần tải — chi phí render động nhỏ; 404 tắt JS trắng chưa chứng minh là do `headers()` (cần kiểm tra riêng, xem §8).
- Điều kiện làm lại: chỉ xem xét tĩnh hóa khi đồng thời (1) chuyển số lượng giỏ sang đọc ở client sau hydration, (2) gỡ `force-dynamic` + `headers()`, (3) tách metadata sang cache biên, (4) nối on-demand revalidation; ước tính 2–3 ngày, rủi ro hồi quy trung bình–cao.

## 8. Phần G — Cổng chất lượng — ĐẠT

| Bước | Kết quả |
|---|---|
| typecheck | PASS (verify-g2 27s; sau build lại 0) |
| lint | PASS (verify-g2 19s; 2 warning `<img>` có sẵn ở `SettingsImageField`/`Header`, không chạm) |
| unit | **635 pass, 0 fail** (`unit-g.log`) |
| test:db ×3 | **PASS ×3** (g1/g2/g3, log đầy đủ `~/workspace/day25-shots/testdb-g*.log`); lần 1 trong verify-g2 cũng PASS (87s) |
| build | PASS (verify-g2 139s; build lại sau sửa C exit 0) |
| test:security | **exit 0 — TẤT CẢ ĐẠT**: quét tĩnh 86 ok, 0 FAIL; live-check **71 PASS, 0 FAIL**; scan-live **23 PASS, 0 FAIL**; so `<head>` với đường chuẩn **TẤT CẢ ĐẠT** (6 PASS, 2 SKIP trang volatile) |
| smoke local | 21 PASS, 1 FAIL — sitemap "còn chứa localhost" (đúng với base local, không phải lỗi) |
| F2 local | 3 PASS, 3 FAIL — cả 3 đều do base là `http://localhost:3000` (base-https, sitemap-loc localhost, http-to-https); F2 chỉ có nghĩa trên domain thật |
| smoke live (deploy Ngày 24) | **22 PASS, 0 FAIL** |
| F2 live (deploy Ngày 24) | **6 PASS, 0 FAIL** |
| live TTFB (deploy Ngày 24, đã làm ấm) | `/` 0,59s; `/hoa-tuoi` 0,59s; SP 0,58s; `/faq` 0,61s; `/search?q=hoa` 0,66s (trung vị 5 lần; ngưỡng điều tra 0,85s) |

### G — Hai lần FAIL trước khi ĐẠT (ghi rõ)

1. **verify lần 1: test:db FAIL** — 3 test B9/B3/B11 trong `import-batches.db.test.ts`. Nguyên nhân: test mới của E tạo thêm 1 lô trong giờ → đủ 5 lô/giờ → B9 bị chặn. Đã sửa bằng cách lùi `createdAt` của lô test 2 giờ (§6); chạy riêng file 18/18 PASS; verify lần 2 test:db PASS.
2. **verify lần 2: test:security FAIL (2 bước):**
   - (a) Quét tĩnh C7: hộp thoại xuất CSV `fetch("/admin/orders/export")` — sửa bằng cách chuyển endpoint sang `/api/admin/orders/export` (§5, commit `e71c62d`). Sau sửa: quét tĩnh 86 ok, 0 FAIL.
   - (b) So `<head>`: chỉ `/faq` thiếu toàn bộ dòng meta trong lần chạy đó (dạng đầu của trang lỗi 500, không có `+` line nào) — **không tái hiện được**: chạy lại `head-snapshot` ngay sau đó PASS; chạy lại `test:security` sau khi rebuild + dựng lại DB cũng **TẤT CẢ ĐẠT**. Không có thay đổi metadata nào ở `/faq` trong Ngày 25 D (chỉ đổi câu trong thân trang). Ghi nhận là flake chưa rõ nguyên nhân (nghi ngờ cold-start/500 thoáng qua trên server vừa khởi động trong verify), không sửa code theo nó.
3. **VM thay giữa chừng (G):** service restart giữa lúc build → PostgreSQL + Chrome bị xóa (`/var/lib` + apt). Đã dựng lại theo quy trình: xóa cogentco khỏi `ubuntu.sources`, `apt-get update`, cài Chrome 158 (`google-chrome-stable_current_amd64.deb`), `pg_ctlcluster 16 main start`, `rebuild-flower-db.mjs` + `migrate deploy` + `db:seed` + `recreate-test-data.ts` + `reset-allow-indexing-off`. DB về đúng baseline 21|3|3|0|4|25. Vì vậy test:db ×3 trong §8 chạy trên DB dựng lại (cùng seed/migration).

## 9. Bảo mật

| Kiểm | Kết quả | Bằng chứng |
|---|---|---|
| Xuất CSV: chưa đăng nhập → 401 (GET+POST), không rò dữ liệu | ĐẠT | live-check 71 PASS |
| Xuất CSV: GET đã đăng nhập → 405 | ĐẠT | live-check |
| Xuất CSV: Origin lạ/thiếu → 403, không ghi lần sai | ĐẠT | live-check |
| Xuất CSV: sai mật khẩu 401; 5 sai → lần 6 429 | ĐẠT | live-check |
| Xuất CSV: 10 lần/giờ chung (đơn+SP) → lần 11 429 | ĐẠT | live-check |
| Xuất CSV: tối thiểu 8 cột; SĐT/địa chỉ chỉ khi tick | ĐẠT | CDP + test thuần/db |
| Xuất CSV: tên nhận `=...` bị vô hiệu (CSV injection) | ĐẠT | test thuần/db (fixture `=Kẻ Tấn Công`) |
| Nhập CSV: khối chạy không đếm vào giới hạn thao tác | ĐẠT (sau sửa §6) | CDP 500 hàng một lần 9,8s |
| CSP nonce (F) | Giữ nguyên, không `'unsafe-inline'` cho script | §7 |
| Không đổi dữ liệu thật / không đơn thật / bank OFF / indexing OFF / 2FA không bật | ĐẠT | DB baseline §6; `bank.enabled=false`, `seo.allowIndexing=false` |
| Phiên admin tạm trong probe đã xóa | ĐẠT | wrapper mint/xóa trong tiến trình; token không ghi đĩa |

## 10. Hiệu năng (tóm tắt)

- Local (dữ liệu stress, §6): TTFB trung vị 0,015–0,089s mọi trang đo; DB ~0,2–2,9 ms/lần tải; sitemap 196 URL / 30 ms.
- Live (deploy Ngày 24, đã làm ấm): TTFB trung vị 0,58–0,66s — trong ngưỡng 0,85s, khớp Ngày 24 (≤0,71s).
- Lưu ý cold-start live: lần chạm đầu sau thời gian dài không có traffic: 2–7s (Neon Free tạm dừng + Vercel Hobby cold start). Đo lần 1 (chưa làm ấm): `/` 0,88s; `/hoa-tuoi` 2,59s; SP 4,43s; `/faq` 3,53s; `/search` 2,98s (trung vị). Không phải hồi quy Ngày 25 (deploy live không đổi); là đặc tính của gói Free khi idle.

## 11. Đề xuất (không làm trong Ngày 25)

- Sửa `scripts/seed-stress.ts --clean` để xóa cả hàng nhật ký `import:<id>` của các lô Stress (hiện còn sót 6 hàng sau dọn — đã xóa tay).
- Xem xét tăng `IMPORT_CHUNK_ROWS` (hiện 10) nếu lô 2.000 hàng (tối đa quảng cáo) vẫn chậm — hiện 500 hàng hết 8,1s nên chưa cần.
- Kiểm tra riêng nguyên nhân 404 trắng khi tắt JS (F §7) — không thuộc quyết định nonce.
- Cân nhắc ghi lại đường chuẩn `<head>` nếu metadata trang tĩnh thay đổi có chủ ý trong tương lai (hiện không đổi).

## 12. Mục để lại / chưa làm

- B3 live: **ĐÃ KIỂM 29/11 18:48 (xem §16.3)** — innerText `/checkout` live có ghi chú email nguyên văn; COD chọn sẵn; không nhắc chuyển khoản/QR.
- Nhánh TOTP của nhập-lại mật khẩu xuất CSV: chưa kiểm CDP (2FA local TẮT) — chỉ có test db.
- Kiểm tra đầu trang SP khi chuyển khoản bật/tắt trên live: chỉ mới kiểm local (live bank OFF nên câu COD-only là đúng hiện tại).
- `ci.yml` vẫn local-only (chờ Henry — xem §13).

## 13. Chờ Henry (gộp một chỗ — không nhắc lẻ)

- **S0:** paste `ci.yml` qua GitHub web UI (nội dung + 4 bước trong `docs/reports/ngay-24.md` §15.10) HOẶC tạo token fine-grained có quyền Contents + **Workflows**, rồi **thu hồi token cũ** (vẫn còn hiệu lực, nằm trong lịch sử chat). ci.yml vẫn local-only; CI chưa từng chạy (8+ ngày).
- **2FA trước khi bật chuyển khoản:** Henry đặt `AUTH_ENCRYPTION_KEY` trên Vercel (khác khóa local), quét mã QR ở /admin/security, lưu 10 mã khôi phục.
- **Dữ liệu thật (gửi khi có, không nhắc):** khu vực/phí thật, dữ liệu Chung + Liên hệ, tên/domain chính thức, chính sách đổi trả, ảnh SP thật, nội dung trang + SEO/OG, kiểm quét QR. Nhánh Neon mới ngay trước Part G (quy trình cũ).
- **Duyệt 2 lệch trong §5** (đường dẫn export `/api/...` + khối chạy nhập không đếm vào giới hạn 30/10 phút) — cả hai đều đã triển khai + kiểm chứng; Claude/Henry có thể yêu cầu hoàn lại.
- **B3 live** (§12) cần trình duyệt của Henry mở nếu muốn kiểm chứng câu ghi chú email trên live.

## 14. Commit (đã đẩy 29/11 ~18:43 — code Ngày 25 = remote `98ba844`, xem §16)

| Commit | Nội dung |
|---|---|
| `c561746` | A: menu ngang chịu nhiều danh mục |
| `3de8b11` | B: trang Sẵn sàng — thẻ mobile + thứ tự ưu tiên |
| `263af4b` | C: xuất CSV cần nhập lại mật khẩu + tối thiểu hóa |
| `c7215df` | D: câu thanh toán theo cài đặt ngân hàng |
| `31999d4` | E: khối chạy nhập CSV không đếm vào giới hạn import + test vòng lặp nhiều khối |
| `58e702a` | F: ghi chú kỹ thuật nonce (chỉ nghiên cứu) |
| `e71c62d` | C (sửa G): chuyển endpoint xuất CSV đơn sang `/api/admin/orders/export` |

Link Vercel (deploy Ngày 25): https://flowershop-steel.vercel.app/

## 15. Xác minh độc lập của Pi Em (trước khi đẩy, 29/11/2026 ~18:3x–18:5x)

Quy tắc §0 đặc tả: chỉ đẩy sau khi kiểm chứng độc lập xong — đã tuân thủ
(khác Ngày 24: lần này coordinator KHÔNG tự đẩy; toàn bộ 8 commit local
được kiểm chứng trước khi đẩy).

### 15.1. Bộ kiểm tra (tự chạy, log đầy đủ)

| Bước | Kết quả (của Pi Em) |
|---|---|
| `npm run verify` | **ALL PASS, exit 0 (~364s)**: typecheck 23s, lint 26s, unit 23s, test:db 54s, build 181s, test:security 54s — log `~/workspace/day25-shots/verify-pi.log` |
| Unit | **635/635, 0 fail** (`unit-pi.log`: `# tests 635, # pass 635, # fail 0`) |
| test:db | **209/209, 0 fail, ×3 liên tiếp** (`testdb-pi-1/2/3.log`) — gồm 1 lần trong verify |
| Smoke local | **21/22** — 1 FAIL duy nhất là sitemap còn localhost (đúng với base local, không phải lỗi) |
| F2 local | **3 PASS / 3 FAIL** — cả 3 FAIL đều là artifact localhost (base-https, sitemap-loc localhost, http-to-https); F2 chỉ có nghĩa trên domain thật |
| `test:head` | **TẤT CẢ ĐẠT** (6 PASS + 2 SKIP trang volatile, theo thiết kế) |

Flake `/faq` mất meta trong verify lần 2 của coordinator (§8.2b): **không tái
hiện** trong lần verify của Pi Em (test:security PASS gồm cả so `<head>`).
Ghi nhận là flake chưa rõ nguyên nhân, không sửa code theo nó.

### 15.2. Soát code (đọc trực tiếp)

- A: `src/lib/nav-bar.ts` — `splitNavBarCategories` đúng (6 hiện + mục 7 chỉ
  ≥1440px + `restCount`); `Header.tsx:213` nav `aria-label="Danh mục chính"`,
  link có `title` đầy đủ; `MegaMenu` panel `invisible` khi đóng.
- B: `PRIORITY_ORDER` đúng thứ tự đặc tả (storage → site-name → contact →
  logo-favicon → zones → products → policy-pages → seo → domain → totp →
  bank → test-data); thẻ mobile `md:hidden`, bảng `hidden md:block`.
- B3: ghi chú email ở `src/components/checkout/PersonFields.tsx:91-93`
  (báo cáo Ngày 24 ghi nhầm `src/components/ui/…` — lệch §5.3 đúng).
- C: route `POST /api/admin/orders/export` (`authorizeExportDownload` +
  `verifyExportReauth`, bộ đếm TOTP riêng `totp:export:ip:<hash>`); dialog
  fetch đúng `/api/...`.
- D: `src/lib/payment-copy.ts` (3 hàm thuần) nối vào PDP (`product-copy.ts`),
  `/faq`, `/policy`; UspStrip/Footer đã có cổng H-5 từ trước.
- E: `runImportChunkAction` (`actions.ts:230-249`) **không gọi**
  `checkImportLimit` (8 điểm gọi còn lại: tạo/ánh xạ/xác nhận/hủy/hoàn tác/
  duyệt/từ chối); giới hạn tạo lô 5/giờ + 20/ngày không đổi.
- F: đã đọc `docs/ghi-chu-nonce-shop.md` (140 dòng) — kết luận giữ nguyên có
  bằng chứng nhánh thử (route vẫn ƒ, TTFB 0,056 so với 0,059, script `js`
  của layout bị CSP chặn khi mất nonce).

### 15.3. Probe CDP (tự viết, tự chạy — script trong `~/workspace/day25-shots/`)

| Probe | Kết quả |
|---|---|
| A menu (14 danh mục, dữ liệu stress) | **20/20 PASS** (`probe-day25-a.mjs`): thanh 56px một hàng; 8 link @1440 / 7 @1280 / 6 @1024; tên dài cắt … + title đầy đủ (3/2/1 mục); mega menu mở bằng chuột (panel visible, 24 link) + bàn phím (Enter); drawer mobile cuộn được (1458>775), khóa nền, 0 target <44px, không tràn ngang |
| B readiness + B3 | **8/8 PASS** (`probe-day25-b.mjs`): 390px 13 thẻ + bảng ẩn + không tràn; 1440px bảng hiện + 0 thẻ; thứ tự ưu tiên đúng (12 vị trí tăng dần); `/checkout` innerText **có** ghi chú email, `#hint-senderEmail` hiển thị 862×16 |
| D chữ thanh toán | **OFF 3/3 + ON 3/3 PASS** (`probe-day25-d.mjs`): TẮT — PDP/FAQ/Policy chỉ COD; BẬT (ngân hàng mẫu tạm, đã khôi phục về tắt + restart server) — cả 3 nhắc chuyển khoản + QR như câu cũ |
| C xuất CSV | **9/9 PASS** (`probe-day25-c.mjs`): hộp thoại mở; sai mật khẩu → lỗi "Mật khẩu không đúng.", không tải file; đúng mật khẩu → `don-hang-20261129-1840.csv`, **63 hàng, BOM, 8 cột** (Mã đơn…Khu vực, không SĐT/địa chỉ); tick liên hệ → **10 cột** gồm SĐT/Địa chỉ; khoảng 32 ngày → lỗi 31 ngày, không tải file |

Ảnh chụp của Pi Em: `pi-a-header-*.png`, `pi-a-mega-1440.png`,
`pi-a-drawer-390.png`, `pi-b-readiness-390/1440.png`,
`pi-b3-checkout-1440.png`, `pi-c-dialog-1440.png`, `pi-d-pdp-off/on-1440.png`.

### 15.4. Ba lỗi do chính probe/wrapper của Pi Em gây ra (không phải lỗi app)

1. **Probe A lần 1 (5 FAIL giả):** đo chiều cao toàn `<header>` thay vì
   thanh nav (56px); đếm link cả panel mega (ẩn bằng `invisible` nhưng
   `offsetParent` vẫn khác null); so sánh tên hiển thị với `title` trong
   khi DOM giữ tên đầy đủ (chỉ CSS cắt); nút mega so khớp hoa/thường sai.
   Đã sửa selector (link con trực tiếp của nav, `checkVisibility`, khớp
   không phân biệt hoa thường) → **20/20 PASS**.
2. **Wrapper server tạm C lần 1–2 (401 giả):** (a) `String.replace` với
   chuỗi hash chứa `$1..$9` bị hiểu thành tham chiếu nhóm capture → hash
   hỏng; (b) `--env-file` không ghi đè biến đã có trong env cha → server
   3001 vẫn dùng hash thật. Đã sửa (hàm thay thế + loại
   `ADMIN_PASSWORD_HASH` khỏi env con) → mật khẩu tạm được chấp nhận.
3. **Tự khóa giới hạn đăng nhập:** 5 lần thử sai do chính các lần chạy
   probe lỗi trên (chung IP localhost) → 429 "Quá nhiều lần thử sai…".
   Đây là hành vi bảo mật đúng (5 sai/15 phút, cả khi nhập đúng sau đó);
   đã xóa 5 hàng `adminLoginAttempt` do probe tạo ra rồi chạy lại → **9/9 PASS**.

### 15.5. Phần E — mức kiểm chứng

- Nhập 500 hàng: **không chạy lại CDP** (bằng chứng coordinator đủ mạnh,
  đã xem ảnh `e-import-step6-1440.png`: Tạo mới **500**, Cập nhật 0, lỗi 0,
  "Trạng thái: Xong", lô "Stress CSV 500 hàng … Xong 500/0/0/0"). Pi Em
  kiểm chứng ở tầng code (§15.2: khối chạy không đếm vào giới hạn) + tầng
  test db (test "lô 25 dòng chạy 3 khối tới DONE" PASS trong cả 3 lần
  test:db 209/209) + số liệu E2 trong báo cáo (§6).
- Ghi chú: E2 có 2 cửa sổ đo nhiễm 1 truy vấn lạ từ tiến trình khác
  (`TRUNCATE`, `INSERT INTO users`) — coordinator đã trừ khi tính, TTFB
  trung vị không bị ảnh hưởng; Pi Em không chạy lại đo E2.

### 15.6. Hai lệch §5 — đánh giá của Pi Em

1. **C chuyển sang `/api/...`:** chấp nhận được — cùng handler/hành vi,
   chỉ đổi tiền tố để qua quét tĩnh C7 (quét này cấm fetch ngoài `/api`).
   Đã kiểm chứng bằng CDP + test:security PASS.
2. **E khối chạy không đếm vào giới hạn 30/10 phút:** chấp nhận được với
   điều kiện đã ghi trong commit — khối chạy là phần tiếp theo của lô đã
   tạo + xác nhận quyền, vẫn bị giới hạn bởi `IMPORT_CHUNK_MAX_MS` (8s) +
   khóa một-lô-chạy + tự hủy 20 phút; giới hạn 30/10 phút vẫn áp dụng cho
   tạo/ánh xạ/xác nhận/hủy/hoàn tác; giới hạn tạo lô 5/giờ + 20/ngày
   không đổi. Cần Claude duyệt chính thức (đã ghi §13).

### 15.7. Trạng thái sau xác minh (trước khi đẩy)

- DB local sạch: **21|3|3|0|4|25|0|0|0|0|0|0** (`seo.allowIndexing=false`,
  `bank.enabled=false`, `bank.bankCode` rỗng — đã khôi phục sau probe D ON);
  dữ liệu stress đã dọn bằng `--clean` (+ 9 audit + 12 ratelimit + 1 cart
  + 1 login-attempt do probe tạo ra đã xóa tay).
- Script tạm trong repo (`verify-run-pi/c-pi`, `bank-temp-pi`,
  `clean-*-pi`, `diag-hash-pi`) đã **xóa hết**; working tree sạch.
- Chưa kiểm chứng: B3 live innerText (cần phiên giỏ trên trình duyệt),
  nhánh TOTP của nhập-lại xuất CSV qua CDP (2FA local TẮT — chỉ có test db),
  chữ thanh toán trên live (bank OFF nên câu COD-only là đúng hiện tại).

## 16. Đẩy live + kiểm chứng live sau đẩy (29/11/2026 ~18:43–18:49)

### 16.1. Đẩy

- Đẩy 29/11 ~18:43 VN: 8 commit code Ngày 25 (`c561746`…`e71c62d`) + báo
  cáo (§15, `07ddb20`) lên remote main, remote HEAD `98ba844` (commit
  18:43:06 +07). `ci.yml` vẫn local-only (token không có quyền workflow) —
  diff nhánh đẩy so với local main chỉ có `ci.yml`.
- Vercel deploy tự động từ `98ba844` (deploy Ngày 25).

### 16.2. Kiểm chứng live trên deploy Ngày 25 (của Pi Em)

| Kiểm | Kết quả |
|---|---|
| Smoke live | **22/22 PASS** |
| F2 live | **6/6 PASS** |
| Quét bảo mật live | **24 PASS** (chạy 2 lần, cả 2 đều PASS) |
| TTFB live (đã làm ấm, trung vị) | `/` ~0,68s; `/hoa-tuoi` ~0,60s; SP ~0,63s; `/tin-tuc` ~0,62s (ngưỡng 0,85s) |
| Route xuất CSV mới, GET chưa đăng nhập | **401** (lần đầu 404 do cold-start deploy, kiểm lại 401) |

### 16.3. Kiểm trình duyệt live (cloud browser, chỉ đọc, 29/11 18:48–18:49)

- `/checkout` (giỏ sẵn 5 SP, 5.589.000 ₫): **chỉ có COD, đã chọn sẵn** —
  nguyên văn "Thanh toán khi nhận hàng (COD) / Thanh toán bằng tiền mặt
  khi nhận hoa."; ghi chú email **có nguyên văn** "Để shop liên hệ về đơn
  hàng khi cần; không dùng để gửi quảng cáo."; toàn trang **không có**
  "chuyển khoản"/"bank"/"QR". → B3 live (§12) **ĐÃ KIỂM, ĐẠT**; chữ
  COD-only trên live là đúng vì bank OFF.
- `/admin/products`: **"Tìm thấy 20 sản phẩm"**, đủ 20 SKU HT/GT/HP/LH
  (HT-001…HT-012), **không có** `[TEST]`/`MAU-`/`CDP`/`kiểm thử` trong
  tên/SKU/lô.
- `/admin/products/import`: cả 2 lô thử đều **"Đã hoàn tác"** —
  `[TEST] smoke` 3/0/0/3, 22:50:12 28/11/2026; `[TEST] ssrf` 3/0/0/3,
  22:51:37 28/11/2026.
- Không đặt hàng, không gửi form, không đổi gì trên live.

### 16.4. Còn chưa kiểm (giữ từ §12)

- Nhánh TOTP của nhập-lại mật khẩu xuất CSV qua CDP (2FA local TẮT — chỉ
  có test db).
- Chữ thanh toán khi chuyển khoản BẬT trên live (bank OFF nên chưa áp
  dụng; câu COD-only hiện tại là đúng).

## 17. Delta theo bản retry — đã xây, đã xác minh, đã đẩy live + tag v1.0-rc1 (29/11/2026)

Bản retry (Claude gửi lại) thay v1 ở: A1 menu đo bằng JS + "Xem thêm ▾" (thay giới hạn 6 mục phía máy chủ), A2 sao Nổi bật (tô đặc khi bật + kẹp tên 2 dòng), A5 trung tính hóa câu hứa giờ giao + mục 14 trang Sẵn sàng, A6 mô phỏng lệch phiên bản (CDP), B1 giới hạn xuất 90 ngày / 5.000 hàng (thay 31 ngày / 2.000 hàng), B3 soát PII, C tài liệu, D đóng băng + tag v1.0-rc1. Chi tiết đầy đủ ở `docs/reports/ngay-25-delta.md` (§0–§14); dưới đây chỉ tóm tắt.

### 17.1. Đã xây (10 commit local, nội dung)

| Hash | Nội dung |
|---|---|
| `26cdb9a` | A1: menu đo bằng JS, mục tràn vào "Xem thêm ▾" |
| `8c978b9` | A2: sao Nổi bật tô đặc khi bật (vàng đậm AA 4,85:1), nhãn kèm tên, kẹp tên SP 2 dòng |
| `03a9338` | B1: giới hạn xuất đơn 90 ngày / 5.000 hàng |
| `e5f0972` | A5: trung tính hóa câu hứa giờ giao (FAQ/About/Policy/USP/PDP) + mục 14 trang Sẵn sàng |
| `35f6085` | C1+C2: hoàn thiện docs giới hạn đã biết + hướng dẫn quản trị/vận hành/go-live |
| `a0cce21` | A6: detector nhận diện UnrecognizedActionError (E715) |
| `8ab0153` | A1 fixup: thước đo không tràn ngang, đo theo content width, menu 1 hàng khi JS bật (CLS 0) |
| `d50c456` | Báo cáo delta |
| `97649a3` | A1 fix: bỏ guard focus 500ms ở MoreMenu (click chuột lần 1 bị nuốt — xác minh độc lập tìm ra) |
| `c403832` | Báo cáo delta §13: xác minh độc lập của Pi Em + fix click chuột |

Diff từ v1 (`2216a93`): 28 file code, +785/−186 (không tính file báo cáo), không chứa `ci.yml`, không đổi dependency. Mục E (load test), F (ghi chú nonce), B2 (thứ tự ưu tiên readiness) của v1 giữ nguyên như công việc thêm, không hoàn tác.

### 17.2. Xác minh độc lập của Pi Em (tóm tắt — chi tiết ở báo cáo delta §13)

- Battery 2 lần (sau bản sửa): **TẤT CẢ PASS** — unit **643/643**, test:db **209/209 ×3**, typecheck, lint, build, test-security.
- A1 probe riêng **24/24** (16 danh mục, 1024/1280/1440, CLS 0–0,0006, axe 0, tắt JS đủ link). **1 lỗi thật tìm ra:** guard focus 500ms nuốt click chuột đầu tiên — đã sửa (`97649a3`), chạy lại battery + probe sau sửa.
- A2: sao bật/tắt + lọc `featured=yes` → 1 / `no` → 21; tên 169 ký tự kẹp đúng 2 dòng (desktop + mobile).
- A5: câu trung tính có thật ở `/faq`, `/about`, `/policy` + `product-copy.ts`; mục 14 `fixed-pages` có trong `readiness.ts` + unit test.
- A6: chạy lại probe của đội trên build hiện tại — cả 2 biến thể `fetch404`/`mpa500` tải lại đúng 1 lần, không lặp.
- B1: hộp thoại ghi "tối đa 90 ngày"; 91 ngày và sai mật khẩu đều bị chặn; CSV tải được, BOM UTF-8, 8 cột mặc định, 10 cột khi tick liên hệ.
- B3 (soát code): no-store cho admin + tra cứu đơn; mục Low `?q=` chứa PII vẫn MỞ chờ Claude.
- DB cuối sạch: 21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`. Giữa chừng VM bị thay (PostgreSQL + Chrome mất), đã dựng lại DB từ migration + seed rồi chạy lại toàn bộ probe; code không đổi.

### 17.3. Đẩy + tag + kiểm chứng live (29/11 ~22:07–22:14)

- Đẩy theo cách cũ (branch từ remote `d555627`, cherry-pick 10 commit, diff với local main chỉ `ci.yml`): remote **`fa31dc7`**. Tag **`v1.0-rc1`** trên `fa31dc7`, đã đẩy.
- Live: smoke **22/22**, go-live-check **6/6**, quét bảo mật **24/24**, TTFB trung vị `/` 0,77s và `/hoa-tuoi` 0,64s (ngưỡng 0,85s), xuất CSV GET chưa đăng nhập **401**, robots `Disallow: /`.
- Trình duyệt live (chỉ đọc): menu 4 mục một hàng; checkout chỉ COD, đã chọn sẵn, ghi chú email nguyên văn, không có "chuyển khoản"/"QR"/"ngân hàng"/"bank"; readiness **3/13**, mục 14 "Cần xem" (chờ chủ shop xác nhận /about, /faq, /policy). Không đặt hàng, không đổi gì trên live.
- Live: https://flowershop-steel.vercel.app/

### 17.4. Còn chờ Claude quyết (chuyển từ báo cáo delta §9)

1. **B3 Low MỞ:** tìm kiếm admin dùng GET nên tên/SĐT khách lọt vào URL (`/admin/orders?q=090…`) — giữ thiết kế bookmark được hay chuyển sang POST?
2. **A5:** `/contact` có tính vào mục 14 không (đặc tả chỉ nêu 3 trang)?
3. B1: hộp thoại chỉ ghi giới hạn 90 ngày, không ghi 5.000 hàng (giới hạn nằm ở code + thông báo lỗi + unit test).
4. B1: giới hạn >5.000 hàng chưa kiểm live với 5.001 đơn (chỉ test hằng + đường cắt ngắn).
5. `npm audit` không chạy được trên VM (proxy chặn endpoint); không đổi dependency nên không có bề mặt tấn công mới.

### 17.5. Sau Ngày 25 — chế độ chờ (D6)

Không tính năng mới. Chỉ kiểm sức khỏe nhẹ: smoke live, `/api/health`, readiness chỉ đọc, security-scan-live; có bất thường mới báo, không thì một dòng "bình thường".
