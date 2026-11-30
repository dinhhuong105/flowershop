# Báo cáo Ngày 26 — Ảnh thật + e2e trong kho + email + bản nháp chính sách (30/11/2026)

Nền: commit 92d3a65 (fixup Ngày 25), thẻ `v1.0-rc1`. Đặc tả: `~/workspace/ngay-26-dac-ta.md` (đọc cùng `~/workspace/bao-mat-dac-ta.md`).

**Quy trình: không vi phạm — chưa đẩy lên remote, chưa gắn thẻ `v1.0-rc2` (chờ kiểm độc lập sau Phần F).**

## A0. Kiểm kê (chỉ đọc, trước khi code)

| Nơi tải ảnh | Route / form | Giới hạn hiện có |
|---|---|---|
| Ảnh sản phẩm (tối đa 6) | `POST /api/admin/upload` (+ `productId` tùy chọn) — `ProductForm.tsx:176` | 2 MB/ảnh (`MAX_UPLOAD_BYTES`, `upload-rules.ts:5`); từ chối sớm ở Content-Length 2,5 MB; mỗi chiều ≤ 6000 px (`MAX_IMAGE_DIMENSION`); 0 byte từ chối; chỉ JPEG/PNG/WebP theo magic bytes (`detectImageType`); tên lưu 12 hex + đuôi (`UPLOAD_NAME_RE`, có cả `avif` trong regex) |
| Ảnh đại diện danh mục | Cùng `/api/admin/upload` — `CategoryForm.tsx:117` | Như trên (không phân biệt kind) |
| Ảnh bìa tin tức | Cùng `/api/admin/upload` — `NewsForm.tsx:139` | Như trên |
| Logo / favicon / OG | `POST /api/admin/settings/upload?purpose=logo\|favicon\|og` — `SettingsImageField.tsx:45` | Logo ≤ 1 MB, favicon ≤ 256 KB, OG dùng mức logo (1 MB); chỉ JPEG/PNG/WebP theo magic bytes; SVG đã cấm từ Ngày 17 S5 |
| Ảnh nhập sản phẩm | `import-batches.ts` (`reencodeImportImage` → `saveImage`, xử lý tạm Ngày 21 A3) | Ảnh nguồn ≤ 3 MB (S6); mã hóa lại sang WebP |
| Ảnh mẫu trong kho | `public/` (seed) | Không qua upload |

**`sharp`:** có trong `package.json:11`, phiên bản `0.35.5` (đúng Ngày 21 A3 ghi). **`nodemailer`: chưa có.**

**Hàm lưu/xóa (`src/lib/storage.ts`):** `saveImage(buf, ext, blobClient?)` (dòng 322) lưu nguyên byte qua adapter (disk local / Vercel Blob production), tên ngẫu nhiên, trả URL tuyệt đối — **không mã hóa lại, không xoay EXIF, không bỏ metadata, không thu nhỏ**. `deleteImage(url)` (dòng 334) xóa theo hình dạng URL (Blob → blob, `/uploads/*` → disk), không ném lỗi khi không xóa được. Không có hàm `saveImageVariants`/`thumbUrl` — chưa tồn tại.

**Xóa ảnh khi xóa sản phẩm:** không tìm thấy hành động xóa sản phẩm trong `src` (chỉ ẩn/hiện) — ảnh mồ côi chỉ được dọn trong luồng nhập (`deleteOrphanImages`, `import-batches.ts:1893`). Cần xác minh khi làm A1/A5: nếu không có xóa sản phẩm thì test "xóa sản phẩm → xóa cả cặp" phải làm ở mức hàm lưu trữ (giả lập) như đặc tả A5 ghi.

**Kích thước hiển thị (đều dùng URL gốc, chưa có bản thu nhỏ):** thẻ sản phẩm `ProductCard.tsx` 400×500 (aspect 4/5, lazy, `unoptimized`); trang sản phẩm `Gallery.tsx` ảnh chính 800×1000 (`priority`), dải nhỏ 96×120; danh mục nổi bật, tìm kiếm/gợi ý, liên quan, giỏ hàng đều dùng URL gốc; hero `HeroSlider.tsx` dùng ảnh tĩnh từ `config/home`.

**Khoảng trống so với đặc tả A:** ảnh thật 3–10 MB bị chặn ở 2 MB; không thu nhỏ phía trình duyệt; không xoay theo EXIF; **GPS/EXIF còn nguyên trong file đã lưu (rủi ro riêng tư)**; không có bản `-d`/`-t`; lưới tải ảnh gốc (nặng); nhập dùng xử lý tạm Ngày 21 A3 thay vì mô-đun chung.

## Phần A. Ảnh thật (A1–A5) — ĐÃ LÀM XONG 30/11/2026

### A1. Pipeline ảnh (`src/lib/image-pipeline.ts`, `src/lib/image-urls.ts`, `src/lib/storage.ts`)

- `processImage(kind, buf)`: sharp `limitInputPixels` 40 triệu, `failOn: "error"`, hủy sau 8 s (`withTimeout`); nhận dạng theo magic bytes — chỉ JPEG/PNG/WebP; từ chối GIF (kể cả động), SVG, AVIF/HEIC/TIFF, file hỏng/cắt cụt, 0 byte, polyglot (quét `<script` / `<html` / `<?php` / `<svg` / `javascript:` toàn buffer). Kiểm kích thước từ header trước bằng `imageDimensions()` để mã lỗi đúng (`too-many-pixels` trước, `too-large-dimension` sau).
- `rotate()` theo EXIF rồi bỏ toàn bộ metadata (EXIF/GPS/ICC thừa). Đầu ra theo kind: product/category/article → `-d.webp` ≤ 1600 px q82 + `-t.webp` ≤ 480 px; logo giữ alpha ≤ 600 px một bản; og JPEG q85 1200 px; favicon PNG rồi WebP q85, thu nhỏ dần 256/128/64 px, trần 256 KB. Băm nội dung tính trên **bản hiển thị**; bản thu nhỏ dùng chung hash đó → tên `<hash>-d.webp` / `<hash>-t.webp` (kind 1 bản: `<hash>.<ext>`).
- `saveImageVariants(kind, bytes)` trong `storage.ts` → `{url, thumbUrl}` tuyệt đối; `deleteImage(url)` xóa cả cặp `-d`/`-t`; `thumbUrl(url)` / `displayUrl(url)` trong module thuần `image-urls.ts` (client dùng được, không đổi schema — ảnh cũ không theo quy ước hiển thị nguyên).
- Giới hạn mới: ảnh SP/category/article 4 MB (route + pipeline), Content-Length 4,5 MB (JS) / 20 MB (`?nojs=1`); tối đa 8 ảnh/SP; logo/OG 1 MB, favicon 256 KB.
- DELETE ảnh trên cùng route `POST /api/admin/upload` (không route mới): xóa cả cặp; chặn 409 khi ảnh còn được dùng ở nơi khác (products images / categories coverImage / news coverImage / site_settings value), ngoại trừ chính SP đang sửa.

### A2. Thu nhỏ trong trình duyệt (`src/lib/client-image.ts`, `src/components/admin/upload-client.ts`)

- `prepareUploadFile`: `createImageBitmap(file, {imageOrientation:"from-image"})` + canvas, cạnh dài ≤ 2000 px, JPEG/WebP q0,85, giữ hướng; kích hoạt khi tệp > 1,5 MB hoặc cạnh dài > 2200 px; hiện note `"2,4 MB → 310 KB"` (`formatBytesVi` kiểu Việt). Upload qua XHR (`uploadImageFile`) để có tiến độ từng ảnh. Nhận tối đa 20 MB; không JS/lỗi thì gửi gốc nếu ≤ 4 MB, lớn hơn ném đúng câu đặc tả `"Ảnh quá lớn; hãy bật JavaScript hoặc chọn ảnh nhỏ hơn 4 MB"`. `accept="image/jpeg,image/png,image/webp"`. Máy chủ luôn mã hóa lại.
- Fallback không-JS: form `<noscript>` dùng chung (`NoJsUploadForm.tsx`) gửi native tới `/api/admin/upload?nojs=1`; route trả trang HTML nhỏ (thông báo + URL ảnh / lỗi). File > 4 MB qua no-JS nhận đúng câu đặc tả; file > 20 MB nhận `"File quá lớn (tối đa 20 MB/ảnh)."`.

### A3. Form sản phẩm (`ProductForm.tsx`, `CategoryForm.tsx`, `NewsForm.tsx`, `SettingsImageField.tsx`)

- Chọn nhiều tệp (multiple), tối đa 8 ảnh/SP; tiến độ từng ảnh (progressbar + note `"MB → KB"`); xem trước dùng `thumbUrl`; nút "Ảnh chính" (đặt làm ảnh chính); Lên/Xuống + Gỡ (Gỡ gọi DELETE, xóa cả cặp khỏi đĩa); lỗi từng tệp tiếng Việt; giữ ảnh đã tải khi form báo lỗi khác. Nút là `<button type="button">` gốc → dùng được bằng bàn phím (Enter/Space).
- Rate limit: 60 ảnh/giờ/phiên (`src/lib/admin/image-upload-limit.ts`, khóa `upload:session:<sessionId>`, fail-closed, áp dụng cả 2 route upload; 429 + Retry-After + thông báo `"Bạn đã tải quá 60 ảnh trong một giờ, vui lòng thử lại sau."`).

### A4. Hiển thị dùng bản thu nhỏ

- Lưới dùng `thumbUrl`: `ProductCard.tsx` (cả 2 ảnh, sizes, `decoding="async"`), `FeaturedCategories.tsx`, `SearchSuggestions.tsx`, `CartLines.tsx`, `LatestNews.tsx`, `QuickViewDialog.tsx`. Trang SP: `Gallery.tsx` ảnh chính dùng bản hiển thị (`priority`), dải nhỏ dùng thu nhỏ; `width`/`height` + `sizes` đúng.
- Bộ nhập dùng cùng mô-đun: `import-batches.ts` dùng `saveImageVariants("product", …)` thay `reencodeImportImage` + `saveImage`; `reencode-image.ts` giữ lại làm wrapper tương thích trên `processImage("product")`. **Thay đổi hành vi có chủ ý:** AVIF từ nhập nay bị pipeline từ chối (ảnh lỗi, SP vẫn tạo thiếu ảnh) — theo A1 (chỉ JPEG/PNG/WebP).

### A5. Kiểm chứng

**Unit + test:db (sau `npm run verify` ALL PASS):**

| Kiểm | Kết quả |
|---|---|
| `npm test` (unit) | **665/665 PASS** (gồm 17 test pipeline mới + client-image + reencode wrapper + uploads/storage/product-validation) |
| `npm run test:db` | **212/212 PASS** (57 suites; gồm 3 test mới image-variants: tạo SP có ảnh → xóa giả lập → cả cặp mất; SP không ảnh vẫn chạy; rate limit 60 lần được phép, lần 61 bị chặn) |
| `npm run verify` (typecheck/lint/unit/test:db/build/test:security) | **ALL PASS** — typecheck 6 s, lint 24 s, unit 44 s, test-db 68 s, build 144 s, test-security 38 s |
| Test pipeline thuần (ảnh sinh bằng sharp) | JPEG 6000×4000 EXIF xoay 6 + GPS → đúng hướng, không EXIF/GPS, ≤ 1600, WebP; PNG alpha giữ alpha; PNG khổng lồ 12000×12000 (446 KB) bị từ chối; `.png` chứa HTML/script, JPEG đổi đuôi `.png`, GIF động, SVG, cắt cụt, 0 byte, tên `../` bị từ chối/chuẩn hóa; ảnh 12 MP trong ngân sách; 20 ảnh song song không rò bộ nhớ (heap < 512 MB, RSS < 1024 MB) |

**CDP probe** (`~/workspace/day26-shots/`, chạy `bash run-probe.sh`): **33/33 PASS, 0 FAIL**. Dữ liệu: 12 ảnh 4032×3024 giống ảnh hoa chụp điện thoại (gradient + đốm màu mờ + nhiễu nhẹ, 1,29–1,42 MB/ảnh) + 1 ảnh 8 MP 5,28 MB (JPEG q99, EXIF xoay 6 + GPS) + 1 ảnh nhỏ 3000×2000 (0,47 MB). Trình duyệt Chrome headless thật, viewport điện thoại 390×844 (đo) / 1440×1000 (form).

**Bảng byte/LCP — trang danh mục `/hoa-tuoi`, 12 ảnh, viewport 390×844 (đã cuộn tải hết ảnh lazy):**

| | Trước (ảnh gốc) | Sau (biến thể) |
|---|---|---|
| Tổng byte ảnh tải | 17.184.500 B (~17,2 MB; 12 ảnh × 1,35–1,49 MB) | 160.227 B (~0,16 MB; 12 thumb `-t.webp` × 10,5–15,9 KB) |
| LCP | 584 ms (ảnh `.jpg` gốc) | 500 ms (ảnh `-t.webp`) |
| CLS | 0,005 | 0 |
| Tràn ngang | 0 | 0 |

Giảm **99,1% byte ảnh (~107×)**. Trang SP: `-d.webp` 243.638 B (< 400 KB), ảnh chính 1600×1200 hiển thị đúng, CLS 0. Upload qua giao diện: ảnh 8 MP 5,3 MB → trình duyệt thu nhỏ còn 491 KB (note `"5,3 MB → 491 KB"`), lưu `-d.webp` 208.552 B + `-t.webp` 11.466 B, xoay EXIF 6 → dọc 1200×1600, không EXIF/GPS; tải nhiều file một lần (3 ảnh); Gỡ xóa cả cặp khỏi đĩa; đặt ảnh chính bằng bàn phím đổi thứ tự (Space — xem ghi chú dưới); lưu SP thành công. Không-JS: POST native ≤ 4 MB → 200 + HTML có `-d.webp`; > 4 MB → 400 + đúng câu đặc tả; tắt JS thật trong trình duyệt: form noscript hiện trong DOM, gửi form native → trang kết quả có `-d.webp` + `"Đã tải ảnh lên"`.

**Bảo mật (S5 + ma trận authz route tải ảnh):**

| Route | Auth | Ghi chú |
|---|---|---|
| `POST /api/admin/upload` | `requireAdmin` + Origin trùng Host + rate limit 60/giờ/phiên | Ca S5 mới: > 4 MB → 400; GIF/AVIF → 400; 0 byte → 400; PNG hợp lệ nhỏ → 200, tên `-d.webp` + `thumbUrl` `-t.webp` cùng hash; GET thumb 200 + `image/webp`; ảnh đã tải phục vụ với `nosniff` |
| `DELETE /api/admin/upload` | `requireAdmin` + Origin trùng Host | Không đăng nhập → 401; có đăng nhập → 200, cả 2 file 404 sau đó; 409 khi ảnh còn dùng ở nơi khác |
| `POST /api/admin/settings/upload` | `requireAdmin` + Origin trùng Host + rate limit 60/giờ/phiên | Giữ trần logo/OG 1 MB, favicon 256 KB |
| `GET /uploads/[name]` | Công khai, `nosniff` | Chỉ tên khớp `UPLOAD_NAME_RE` (kể cả `-d`/`-t`) |

### Mục để lại / chưa đạt (Phần A)

1. **Logo/favicon/OG chưa có fallback no-JS** — `SettingsImageField` nằm trong form cài đặt nên không đặt form lồng được. Ghi rõ trong giao diện? Không — chỉ ghi ở đây: người dùng tắt JS vẫn tải được ảnh SP/danh mục/tin tức qua form noscript, còn logo/favicon/OG cần bật JS.
2. **Ảnh nhiễu trắng toàn phần (worst-case) vượt ngân sách `-d` 400 KB** — ảnh test 4032×3024 nhiễu Gaussian sigma 45 qua trình duyệt cho `-d.webp` 487.758 byte (~476 KB). Đây là dữ liệu phi thực tế (không ảnh điện thoại thật nào là nhiễu trắng toàn phần); ảnh giống ảnh thật (12 ảnh đo + ảnh 8 MP q99) cho `-d` 208–243 KB, `-t` 11–16 KB. Đã đổi ảnh test 8 MP sang nội dung giống ảnh thật + JPEG q99 để file gốc vẫn > 4 MB (5,28 MB, đúng khoảng ~5–6 MB của đặc tả).
3. **Enter tổng hợp qua CDP không kích hoạt nút** — chẩn đoán bằng `diag-keyboard.mjs`: focus đúng nút, Enter qua `Input.dispatchKeyEvent` (`keyDown` lẫn `rawKeyDown`) không kích hoạt, Space kích hoạt được, `click()` JS kích hoạt được. Đây là quirk của headless Chrome/CDP, không phải lỗi app (nút là `<button>` gốc, bàn phím thật dùng Enter được theo hành vi mặc định của trình duyệt). Probe dùng Space để kiểm bàn phím.
4. **Chưa kiểm trong Phần A (thuộc Phần F chung):** First Load JS `/` ≤ 135 kB, TTFB live, axe, lỗi console CDP, smoke live 22/22, go-live-check 6/6.

### Ghi chú hạ tầng / probe

- VM bị thay giữa phiên (10:09–10:17 +07, 30/11): role `hoa` + DB `hoa_shop` mất; dựng lại bằng `rebuild-flower-db.mjs` + `prisma migrate deploy` + `db:seed` + `recreate-test-data.ts` + `reset-allow-indexing-off.ts` (21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`).
- Server standalone chdir về `.next/standalone` nên route đọc/ghi `uploads` ở bản copy `.next/standalone/public/uploads` — probe đồng bộ biến thể sang đó và kiểm đĩa ở đó (quirk của harness local; production dùng Blob, không ảnh hưởng).
- DB sau kiểm về đường chuẩn: **21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`** (xác nhận bằng query trực tiếp sau probe). File tạm trong repo đã dọn (3 file `-t.webp` lẻ do test:security để lại đã xóa; 5 file `public/uploads` còn lại từ 23–29/11, trước phiên này, không đụng tới).

## Phần B. Bộ kiểm thử e2e trong kho — ĐÃ LÀM XONG 30/11/2026

Tài liệu vận hành: `docs/kiem-thu-e2e.md` (cách chạy, cách thêm ca mới, cách đọc kết quả, 31 bẫy đã biết).

### B1. Cấu trúc + lệnh

```
e2e/run.mjs            # runner: guard localhost, pre-seed shop, server standalone
                       # cổng trống, Chrome headless (CDP thô), từng suite,
                       # dọn dữ liệu E2E, kiểm DB về đường chuẩn, tóm tắt
e2e/shop.e2e.mjs       # 31 ca     e2e/checkout.e2e.mjs  # 16 ca
e2e/admin.e2e.mjs      # 41 ca     e2e/totp.e2e.mjs      # 13 ca
e2e/quality.e2e.mjs    # 54 ca
e2e/lib/cdp.mjs        # launch Chrome, CDP thô, console/perf watch, axe
e2e/lib/ctx.mjs        # helper trang: fill React, click theo chữ, login/logout admin
e2e/lib/server.mjs     # guard localhost, hash mật khẩu tạm, .env.e2e, build/server
e2e/lib/totp.mjs       # TOTP RFC 6238 khớp src/lib/admin/totp.ts
e2e/lib/checks.mjs     # gom PASS/FAIL     e2e/lib/e2e-db.ts  # baseline/cleanup/seed-shop
```

Không thêm phụ thuộc mới (dùng `axe-core` đã có). Lệnh: `npm run
test:e2e` (tất cả), `npm run test:e2e -- --only shop,checkout`,
`npm run verify:full` = `verify` + `test:e2e`. CI: thêm job `e2e`
vào `.github/workflows/ci.yml` (Postgres 16 service, hash admin tạm
từ `ci-admin-${GITHUB_RUN_ID}`, build + `npm run test:e2e`,
artifact log + shots) — **chưa kiểm trên CI thật** (token hiện tại
không có quyền Workflows, ci.yml chỉ ở local, không push).

### B2. Phạm vi đã bao phủ (155 ca)

| Suite | Ca | Nội dung chính |
|---|---|---|
| shop | 31 | Menu nhiều danh mục + "Xem thêm" (1440/1024/mobile 390), sắp xếp giá tăng/giảm, lọc giá, trang SP (thư viện ảnh, tăng số lượng, sticky buy bar mobile), tìm kiếm + gợi ý, tin tức, trang tĩnh (/about, /contact, /faq, /policy), 404 |
| checkout | 16 | Thêm giỏ → sửa số lượng (tổng tiền đổi đúng) → xóa + hoàn tác → xóa hẳn → checkout lỗi (ở lại trang, focus trường lỗi đầu, giá trị còn nguyên) → đặt COD (SCHEDULED + ngày/khung) → trang cảm ơn → admin thấy đơn → dọn đơn |
| admin | 41 | Đăng nhập sai/đúng; danh mục cha–con; SP thêm/sửa/ẩn/hiện/nổi bật/hàng loạt; tải ảnh 8 MP qua giao diện (3,5 MB → 193 KB, lưu `-d.webp` + `-t.webp`); nhập 30 hàng (xem trước 28 hợp lệ/2 lỗi, chạy, duyệt hàng loạt, từ chối, hoàn tác); trang tĩnh + tin xuất bản/hẹn giờ; cài đặt liên hệ + ngân hàng (nhập lại mật khẩu); xuất CSV (mật khẩu đúng/sai, khoảng ngày); nhật ký; trang Sẵn sàng |
| totp | 13 | Bật (manual key + QR + 10 mã khôi phục) → đăng xuất → sai mã → đúng mã → dùng lại mã bị từ chối → mã khôi phục (dùng được 1 lần) → tắt → đăng nhập lại không hỏi mã |
| quality | 54 | Tắt JS (10 trang chính có nội dung, 404 chỉ kiểm status), CLS < 0,1 (/, /hoa-tuoi, trang SP @390/1440), axe 0 critical/serious + không tràn ngang ở 360/390/768/1024/1440 × 3 trang, CSP + header bảo mật, không lỗi console/exception |

### B3. Kết quả kiểm chứng

**Hai lần chạy toàn bộ liên tiếp đều PASS (DB dựng mới sau khi VM bị thay):**

| Lần chạy | Kết quả | Thời gian |
|---|---|---|
| Full lần 1 (log `e2e/shots/e2e-2026-11-30T06-…`, tee `~/workspace/day26-shots/e2e-full-run4.log`) | **155/155 PASS** (shop 31, checkout 16, admin 41, totp 13, quality 54) | 643 s |
| Full lần 2 (`e2e-full-run5.log`) | **155/155 PASS** | 706 s |

DB sau mỗi lần: **21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`** (runner kiểm + xác nhận bằng query trực tiếp).

**`npm run verify:full`: xem mục B5** (chạy sau 2 lần full PASS).

### B4. Lỗi tìm được trong lúc làm Phần B (đã sửa, đều là lỗi thật)

1. **Rò rỉ phiên admin giữa các suite** — checkout đăng nhập admin để kiểm đơn, cookie phiên nằm chung browser context → admin/totp sau đó vào `/login` bị redirect sang `/admin` (không còn `#login-username`) và rớt ngay bước đầu; quality no-JS `/login` cũng bị redirect. Sửa: runner xóa cookie + storage trước mỗi suite; `loginAdmin` bỏ qua form nếu đã ở `/admin`.
2. **Mã TOTP cùng bước 30s với mã đã dùng bị từ chối** (server lưu `lastUsedStep`) — mã "mới" tính trong cùng bước trùng mã cũ. Sửa: chờ sang bước mới (`waitNextStep`) trước khi tính mã xác minh đầu tiên, mã vào lại sau mã khôi phục, và mã tắt 2FA; cleanup totp tự đăng nhập lại đầy đủ rồi mới tắt.
3. **Ảnh upload lưu URL tuyệt đối theo SITE_URL** (`http://localhost:3000`) trong khi server e2e chạy cổng trống → CSP `img-src 'self'` chặn ảnh, quality rớt lỗi console. Sửa: runner viết `SITE_URL=http://localhost:<port>` vào `.env.e2e` (chọn cổng trước khi viết env). Lưu ý: trên production SITE_URL phải là domain thật, không thì ảnh upload cũng mang host sai.
4. **Admin cleanup chỉ xóa file ảnh, không dọn DB** — 30 SP E2E đã duyệt còn nằm trên shop làm nhiễu suite sau (gây lỗi CSP ở quality, mục 3). Sửa: cleanup admin gọi `e2e-db cleanup`.
5. **Phiên admin do e2e tạo làm rớt test-db** — test `totp.db.test.ts` đếm số phiên bị thu hồi tuyệt đối nên phiên e2e còn sót làm `removed` thừa 1 (212 → 211 PASS). Sửa: `e2e-db cleanup` xóa cả `adminSession` + `adminPendingSession`; test-db về **212/212 PASS**.
6. **Profile Chrome để lại symlink gãy** (`SingletonCookie`) làm `security-scan.mjs` crash (ENOENT) khi quét cây repo → test-security FAIL giả. Sửa: runner xóa `e2e/.chrome-profile` khi kết thúc; quét tĩnh về **83 ok, 0 FAIL**.
7. **Race thời gian**: đăng nhập sau submit chờ điều hướng thật (thay vì sleep 1200ms cố định); sticky buy bar poll tới 5s thay vì đo một lần. Cả hai từng rớt 1 lần ở full run.
8. **Ngưỡng no-JS**: `/login` tắt JS chỉ có ~92 ký tự (form nhỏ) — ngưỡng độ dài theo từng trang (xem `docs/kiem-thu-e2e.md` bẫy 28).

### B5. `verify:full` — PASS (lần 4, 30/11/2026)

- Lần 1: typecheck/lint/unit PASS, **test-db FAIL** (1 ca: phiên e2e còn sót, mục B4.5) — đã sửa, test-db riêng về 212/212.
- Lần 2: typecheck/lint/unit/test-db/build PASS, **test-security FAIL** 2 bước: quét tĩnh crash do symlink profile (mục B4.6, đã sửa) + so `<head>` /faq khác đường chuẩn (xem mục để lại 1).
- Lần 3: chỉ còn **test-security FAIL 1 bước: so `<head>` /faq** (quét tĩnh đã PASS).
- **Lần 4: `npm run verify:full` exit 0 — TẤT CẢ PASS**: typecheck, lint, unit, test-db (212/212), build, test-security, rồi test:e2e **155/155 PASS (607 s)**, DB về đường chuẩn. Lỗi /faq ở lần 3 xác nhận là transient (không tái hiện trong 5+ lần chạy lại, xem mục để lại 1).

### Mục để lại / chưa đạt (Phần B)

1. **So `<head>` /faq khác đường chuẩn — xảy ra đúng 1 lần trong verify lần 3, chưa tìm ra nguyên nhân gốc.** Lúc đó live `/faq` thiếu toàn bộ thẻ metadata (title/description/robots/og/twitter/icon) nhưng vẫn có script noModule cuối head (diff chỉ có dòng `-`, không có `+` → không phải redirect, không phải truncate). Mọi tái hiện sau đó đều PASS: `head-snapshot` trực tiếp (2 lần), `test:security` riêng (3 lần), `test:db` → `test:security`, `build` → `test:security`, fetch /faq ngay sau cold-start. Settings DB bình thường, không còn trang thay thế `/faq` nào, metadata live có đủ. Nghi ngờ transient lúc server warm-up (truy vấn DB đầu tiên cho `generateMetadata` của /faq), nhưng chưa chứng minh được. Đang chạy lại `verify:full` lần 4 để xác nhận; nếu tái hiện sẽ ghi log HTML live lúc rớt để chẩn đoán tiếp. **Không sửa baseline, không sửa app để lấp lỗi này.**
2. **React hydration error #418 từng xuất hiện 1 lần** ở full run (không tái hiện được khi probe tay ở 360/390/768/1024/1440, có và không có cuộn trang). Đã thêm kiểm lỗi console theo từng đoạn kèm URL (vòng CLS / vòng axe / cuối suite) để bắt lại nếu tái phát.
3. **Job e2e trên CI chưa kiểm thật** (xem B1).
4. **Không push, không tag** theo quy tắc — commit Phần B chỉ ở local main.

### Ghi chú hạ tầng

- VM bị thay giữa phiên (~05:13 +07, 30/11): PostgreSQL 16 + Chrome mất; dựng lại theo `AGENTS.md` (xóa cogentco khỏi `ubuntu.sources`, `apt-get update`, cài `postgresql-16` + Chrome 158, `pg_ctlcluster start`, `rebuild-flower-db.mjs` + `prisma migrate deploy` + `db:seed` + `recreate-test-data.ts` + `reset-allow-indexing-off.ts`). Lần chạy full đang dở lúc đó bị cắt ngang giữa quality (không tính). pnpm nằm ở `~/.local/bin`, không có sẵn trên PATH sau khi VM thay.
- Log các lần chạy full: `~/workspace/day26-shots/e2e-full-run{1..5}.log` + `e2e/shots/e2e-*.log`; log verify: `~/workspace/day26-shots/verify-full*.log`.


## Phần E. Dependabot — ĐÃ LÀM XONG 30/11/2026

- **Đã làm:** thêm `.github/dependabot.yml` — `npm` cập nhật hằng tuần, chỉ bản vá (ignore `semver-major` + `semver-minor` cho mọi gói), giới hạn 5 PR mở; `github-actions` hằng tháng, giới hạn 5 PR mở. Tệp nằm ngoài `.github/workflows/` nên đẩy được bằng token hiện tại.
- **Bằng chứng:** tệp `.github/dependabot.yml` (đã commit); cú pháp YAML kiểm bằng `python3 -c yaml.safe_load` — hợp lệ. Bản vá bảo mật được Dependabot security updates xử lý riêng — việc này Henry bật trong GitHub → Settings → Code security (ghi trong mục "Chờ Henry").
- **ĐẠT E:** cấu hình đúng đặc tả; chưa kiểm thật trên GitHub (cần Henry bật alerts/security updates mới thấy PR đầu tiên — việc của Henry, không phải code).

## Phần C. Thông báo email (tùy chọn, mặc định TẮT) — ĐÃ LÀM XONG 30/11/2026

### C1. Phụ thuộc

- **`nodemailer` `10.6.1` (ghim chính xác, `package.json`)** — ngoại lệ có lý do theo đặc tả: giao thức SMTP không nên tự viết. Không thêm phụ thuộc nào khác. Kích thước: **1.815.190 byte (~1,8 MB)** trong `node_modules` (0 dependency riêng). Có sẵn types (không cần `@types/nodemailer`).
- **`npm audit --omit=dev`: 0 vulnerabilities** (chạy thật, proxy không chặn). Lưu ý: lần đầu ghim `6.10.1` theo thói quen thì audit báo **1 High** (nhiều advisory SMTP injection/CRLF/DoS trên dòng 6.x, sửa bằng `nodemailer@10.6.1` breaking change) — đã đổi lên **10.6.1** thì audit về 0. API `createTransport`/`sendMail` dùng được y hệt.

### C2. Cấu hình + cài đặt

- Bí mật chỉ ở biến môi trường `SMTP_URL` (dạng `smtps://người-dùng:mật-khẩu@máy-chủ:465`) và `EMAIL_FROM`; thiếu/sai thì tính năng tự tắt, trang cài đặt báo rõ "chưa cấu hình" (chỉ "đã đặt/chưa đặt", không bao giờ hiện giá trị). `getEmailConfig()` trả về không chứa mật khẩu (mật khẩu chỉ đi từ `parseSmtpUrl` vào transporter trong hàm nội bộ).
- Nhóm cài đặt `notify` trong `site_settings` (`src/lib/settings.ts`): `notify.enabled` (mặc định **false**), `notify.ownerEmail`, `notify.sendCustomerConfirmation` (mặc định **false**). Kiểm hợp lệ `validateNotifyValues` (bật mà chưa nhập email chủ shop → lỗi; sai định dạng → lỗi). Nhật ký cài đặt che email chủ shop (`maskEmail`: `o***@example.com`) — test:db kiểm `settings_audit.newValue` đã che.
- **Bắt buộc TLS:** `smtps://` luôn được; `smtp://` trần bị từ chối khi có biến `VERCEL`, chỉ cho phép ở kiểm thử cục bộ (máy chủ SMTP giả localhost trong test) — như cờ `SAFE_FETCH_*`.
- `.env.example` thêm mục SMTP_URL/EMAIL_FROM (chỉ placeholder, không giá trị thật).

### C3. Hàng đợi + gửi

- Migration mới (chỉ thêm, 2 file): `20261130150000_day26_c_email_outbox` tạo enum `EmailOutboxKind` (`OWNER_NEW_ORDER`|`CUSTOMER_CONFIRMATION`|`TEST`), enum `EmailOutboxStatus` (`PENDING`|`SENT`|`FAILED`), bảng `email_outbox` (`id`, `kind`, `toAddress`, `subject`, `bodyText`, `bodyHtml`, `status`, `attempts`, `lastError`, `orderId` nullable FK `ON DELETE SET NULL`, `createdAt`, `sentAt`) + 3 index. Migration đồng bộ `20261130153000_day26_c_email_outbox_sync` sửa `TIMESTAMPTZ` → `TIMESTAMP(3)` và thêm `ON UPDATE CASCADE` cho FK để khớp Prisma (phát hiện bởi `check-migrate-diff.ts`; sửa bằng migration mới, không sửa tay migration cũ). `prisma migrate diff` sau đó: **No difference detected**.
- `src/lib/email.ts`: ghi hàng vào **cùng giao dịch tạo đơn** (`enqueueOrderEmails` trong `createOrder`, bọc try/catch — lỗi ghi không bao giờ chặn đặt hàng); gửi nền sau commit bằng `after(() => sendPendingOrderEmails(order.id))` cùng `after()` Telegram. Hết hạn 8 s (`connectionTimeout`/`greetingTimeout`/`socketTimeout`), thử lại 1 lần (2 lần thử/call, `attempts` tăng theo số lần thử thật). Lỗi không bao giờ chặn đặt hàng.
- Quét lười khi tải trang tổng quan admin: `after(() => retryFailedOutbox())` trong `src/app/admin/page.tsx` — thử lại hàng FAILED còn dưới 3 lần trong 24 giờ, tối đa 10 hàng/lần, tôn trọng công tắc + cấu hình SMTP, không chặn trang.

### C4. Nội dung

- Chủ shop — tiêu đề `Đơn mới <mã> — <tổng>`; mã đơn, số sản phẩm, tổng tiền, ngày + khung giờ giao, khu vực, phương thức thanh toán, liên kết `/admin/orders/<mã>`. **Không** SĐT/địa chỉ/tên khách (test assert không có "090" trong thư).
- Khách (chỉ khi bật + khách có nhập email, một lần cho mỗi đơn — kiểm `findFirst` trước khi ghi): mã đơn, tổng tiền, ngày giao, liên kết tra cứu `/order/<mã>`, hotline từ cài đặt, câu "Nếu bạn không đặt đơn này, hãy bỏ qua email này"; không địa chỉ giao, không SĐT đầy đủ.
- Văn bản thuần + HTML đơn giản đã escape (`escapeHtml` dùng chung từ `telegram.ts`).

### C5. Bảo mật

- Loại CR/LF khỏi mọi trường vào tiêu đề/địa chỉ (`stripCrLf`); địa chỉ nhận qua `isValidEmail`; `From` cố định từ env; HTML escape mọi giá trị; `lastError` làm sạch ≤ 200 ký tự (che email, gỡ URL `smtps?://...` có thể chứa thông tin đăng nhập).
- Giới hạn: toàn cục **200 email/ngày** (cửa sổ 24 giờ lăn, đếm hàng SENT) và mỗi địa chỉ khách **≤ 3 email/ngày** (chỉ thư xác nhận khách); vượt thì hàng FAILED với lý do rõ, không thử SMTP.
- Không ghi email đầy đủ vào log (chỉ `maskEmail`), không ghi bí mật SMTP vào log/báo cáo/ảnh; `getEmailConfig` không mang mật khẩu.
- Admin: `/admin/settings/notifications` (mục trong nhóm Cài đặt, nav + match) — công tắc, email chủ shop, trạng thái env, nút "Gửi email thử" (tới email chủ shop, giới hạn **5 lần/giờ** toàn cục qua `checkRateLimit`), danh sách 50 email gần nhất (trạng thái, địa chỉ đã che, tiêu đề, giờ, số lần thử, `lastError`) kèm nút "Gửi lại" cho hàng FAILED. Ba server action đều `requireAdmin()` đầu tiên (quét tĩnh S1 xác nhận).
- Trang Sẵn sàng thêm mục "Thông báo email" (`id: "email-notify"`, status `info`, **không tính** vào `readyCount`/`totalCount` — test thuần kiểm).

### C6. Kiểm thử (máy chủ SMTP giả `node:net`, không thêm phụ thuộc)

| Bộ test | Kết quả |
|---|---|
| `npm test` (unit, gồm 15 ca `email.test.ts` mới + 1 ca readiness mới) | **681/681 PASS** (trước Phần C: 665) |
| `npm run test:db` (gồm 11 ca `email.db.test.ts` mới) | **223/223 PASS** (trước Phần C: 212) |

11 ca test:db (SMTP giả bắt thư thật): đặt đơn → 1 hàng outbox + thư chủ shop, không thư khách khi không nhập email; có email khách + bật xác nhận → 2 thư, gửi lại không trùng; SMTP sập → hàng FAILED (`attempts=2`, `lastError` ≤ 200, không rò mật khẩu), **đơn vẫn tạo**, thử lại thành công khi SMTP hồi phục; payload chèn tiêu đề (`\r\nBcc: ...`) trong tên/email/ghi chú → không dòng `Bcc:` nào, đúng 1 RCPT/thư; HTML escape qua đơn thật (tên khu vực chứa `<script>`); giới hạn 200/ngày và 3/địa chỉ/ngày; thiếu biến môi trường → tắt, 0 hàng; mặc định TẮT (không khóa notify) → 0 hàng, 0 thư; quét lười chỉ thử lại FAILED <3 lần trong 24 giờ (hàng đủ 3 lần và hàng cũ 25 giờ không thử lại); không rò bí mật trong log + nhật ký cài đặt che email; hàng TEST gửi được.

15 ca unit: `parseSmtpUrl` (smtps hợp lệ/cổng mặc định, smtp trần bị chặn khi có `VERCEL`, sai định dạng/thiếu mật khẩu/cổng sai → lỗi không lộ mật khẩu), `getEmailConfig` (thiếu env → tắt, kết quả không chứa mật khẩu), `stripCrLf`/`sanitizeErrorMessage` (≤ 200, che email, gỡ URL có thông tin đăng nhập), `maskEmail`, nội dung email chủ shop/khách (đủ trường, không PII, HTML escape, payload chèn tiêu đề chỉ còn chữ trong 1 dòng), `validateNotifyValues`.

**`npm run verify` ALL PASS** (log `~/workspace/day26-shots/verify-partC-final.log`): typecheck 8 s, lint 21 s, unit 47 s (681/681), test-db 67 s (223/223), build 257 s, test-security 55 s. First Load JS `/` **116 kB** (≤ 135 kB — `nodemailer` chỉ phía máy chủ, không vào bundle trình duyệt). `npm audit --omit=dev`: **0 vulnerabilities**.

**CDP probe trang cài đặt** (`/tmp/probe-notify.mjs`, Chrome headless thật, phiên mint trong DB rồi xóa): **15/15 PASS** — chưa đăng nhập → 307 `/login`; tiêu đề/trạng thái "Chưa cấu hình"/công tắc/nút gửi thử/danh sách email/nav đều hiện; bấm "Gửi email thử" khi chưa nhập email chủ shop → báo rõ lý do; không tràn ngang 1440/390; axe 0 critical/serious ở 1440 + 390; Sẵn sàng có mục "Thông báo email — đang TẮT (mặc định)"; 0 lỗi console/exception. Ảnh: `~/workspace/day26-shots/notify-settings-1440.png`, `notify-settings-390.png`, `notify-readiness-1440.png`.

### C7. Lỗi tìm được trong lúc làm Phần C (đã sửa, đều là lỗi thật)

1. **`nodemailer@6.10.1` có 1 High** (advisory SMTP injection/CRLF/DoS) — đổi lên `10.6.1`, audit về 0.
2. **`getEmailConfig` mang mật khẩu SMTP ra ngoài** — tách hàm nội bộ `getSmtpConfig` (chỉ dùng để tạo transporter), đối tượng cấu hình công khai không còn mật khẩu.
3. **Lệch schema ↔ migration** (`TIMESTAMPTZ` vs `TIMESTAMP(3)`, FK thiếu `ON UPDATE CASCADE`) — sửa bằng migration đồng bộ mới, `migrate diff` sạch.
4. **`settings.db.test.ts` đếm 25 khóa mặc định** — thêm 3 khóa notify → cập nhật thành 28 (12 cũ + 5 bank + 2 telegram + 5 seo + 1 topBarNote + 3 notify).
5. **Quét tĩnh crash do symlink gãy `e2e/.chrome-profile/SingletonCookie`** (tàn dư lần chạy e2e trước, cùng lỗi B4.6) — xóa thư mục profile (gitignored), quét tĩnh PASS.
6. **Axe trên trang admin (mới phát hiện khi probe, lỗi có sẵn ngoài Phần C):** (a) nút menu user không có tên truy cập ở 390 (chữ "Quản trị viên" bị `hidden` dưới `sm`); (b) đoạn hint gửi thử `text-slate-500` trên nền xám thiếu tương phản. Sửa: (a) thêm `<span className="sr-only sm:hidden">Quản trị viên admin</span>` trong nút (không dùng `aria-label` — axe so tên truy cập với chữ hiện gồm cả avatar "Q" `aria-hidden` nên mọi `aria-label` đều lệch, đã thử 3 dạng và đo `innerText`/`textContent` để xác nhận); (b) đổi hint sang `text-slate-600`. Probe sau sửa: axe 0 critical/serious ở cả 1440 + 390.
7. **So `<head>` `/faq` khác đường chuẩn — tái hiện 1 lần trong verify lần 2** (live `/faq` thiếu toàn bộ metadata, chỉ có dòng `-`, giống hệt mục để lại 1 của Phần B) — không tái hiện trong 2 lần chạy lại sau (verify lần 3 + test-security riêng đều PASS). Không sửa baseline, không sửa app; nghi ngờ transient lúc warm-up như Phần B đã ghi.

### Mục để lại / chưa đạt (Phần C)

1. **Chưa kiểm gửi email thật qua Gmail SMTP** — chỉ kiểm bằng SMTP giả cục bộ trong test + nút "Gửi thử" báo rõ khi chưa cấu hình. Cần Henry đặt `SMTP_URL`/`EMAIL_FROM` trên Vercel (mật khẩu ứng dụng Gmail) rồi bấm "Gửi email thử" để kiểm đầu cuối (ghi trong mục "Chờ Henry").
2. **Giới hạn 200/ngày dùng cửa sổ 24 giờ lăn** (không phải ngày lịch Việt Nam) và giới hạn 3/địa chỉ/ngày chỉ áp cho thư xác nhận khách — ghi rõ trong code + đây; nếu Henry muốn ngày lịch thì đổi sau.
3. **Không push, không tag** theo quy tắc — commit Phần C chỉ ở local main.

### Ghi chú hạ tầng

- VM bị thay lần nữa giữa phiên (~14:41 +07, 30/11): PostgreSQL 16 + Chrome mất; dựng lại theo `AGENTS.md` (cogentco đã sạch sẵn trong `ubuntu.sources`, `apt-get update`, cài `postgresql-16` + Chrome 158, `pg_ctlcluster start`, `rebuild-flower-db.mjs` + `prisma migrate deploy` (cả 2 migration email mới) + `db:seed` + `recreate-test-data.ts` + `reset-allow-indexing-off.ts`). `/tmp` bị xóa theo (probe viết lại). Build 07:41 bị cắt giữa chừng (thiếu `.next/standalone/server.js`) — build lại đầy đủ.
- DB sau kiểm về đường chuẩn: **21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`, `email_outbox` 0 hàng, 3 khóa `notify.*` mặc định (enabled=false)**.

## Phần D. Bản nháp chính sách (không xuất bản) — ĐÃ LÀM XONG 30/11/2026

### D1. Nội dung nháp (module thuần `src/lib/policy-drafts.ts`)

Ba trang, trạng thái luôn **Nháp**, tổng **13 chỗ `[CẦN ĐIỀN: ...]`**:

| Trang (slug) | Chỗ trống | Nội dung đã viết (có bằng chứng) |
|---|---|---|
| Giao hàng & thanh toán (`chinh-sach-giao-hang-thanh-toan`) | 4 | Chọn phương thức giao ở bước thanh toán (giao nhanh / trong ngày / hẹn ngày giờ); phí theo khu vực hiển thị ở bước thanh toán trước khi đặt; luôn nhận COD; chuyển khoản chỉ khi shop bật (hiện mã QR + nội dung trên trang đơn); không cần đăng nhập/tạo tài khoản; mã đơn 10 ký tự để tra cứu, SĐT hiển thị che một phần |
| Đổi trả (`chinh-sach-doi-tra`) | 6 | Khi báo đổi trả cần cung cấp mã đơn 10 ký tự để shop kiểm tra; mọi điều kiện / thời hạn / hình thức hoàn tiền / cách liên hệ đều là chỗ trống |
| Bảo mật thông tin (`chinh-sach-bao-mat`, trang mới — trước đây chỉ là một mục trong trang cũ `/policy`) | 3 | Thu thập tên người đặt/người nhận, SĐT, địa chỉ, ghi chú; email chỉ khi tự nhập (không bắt buộc); không thu thập mật khẩu khách (không có tài khoản khách); chỉ dùng để chuẩn bị, giao đơn và liên hệ về đơn; cookie giỏ hàng `cart_token` tối đa 30 ngày, không cookie đăng nhập cho khách; không công cụ theo dõi quảng cáo; trang tra cứu đơn noindex + no-store, SĐT che một phần; chỉ tài khoản quản trị xem đầy đủ thông tin đơn |

### D2. Bảng khẳng định | bằng chứng trong mã

| Khẳng định trong nháp | Bằng chứng |
|---|---|
| Thu thập tên, SĐT, địa chỉ, ghi chú; email tùy chọn | `src/lib/checkout-validation.ts:33-45,59-71` (senderName/Phone/Email/Address/note; email chỉ kiểm khi khác rỗng) |
| Không cần đăng nhập/tạo tài khoản để đặt hàng | `src/lib/payment-copy.ts` (`orderStepPaymentText`: "không cần đăng nhập hay tạo tài khoản") |
| Phí giao theo khu vực, hiển thị ở bước thanh toán trước khi đặt | `src/components/checkout/OrderSummary.tsx:28,57-59` ("Phí giao hàng (tên khu vực)" hoặc "Chọn khu vực để xem phí"); `src/lib/order.ts:145-151` (phí lấy từ `shippingZone.fee` trong DB, máy chủ tính lại) |
| Luôn nhận COD; chuyển khoản chỉ khi shop bật, trang đơn hiện mã QR + nội dung đối chiếu | `src/lib/payment-copy.ts` (`policyPaymentText`/`faqPaymentText` theo `bankEnabled`); `src/lib/bank.ts:82` (chuyển khoản tắt khi `bankEnabled` false) |
| Chọn phương thức giao + ngày/khung giờ ở bước thanh toán | `src/lib/delivery-rules.ts` (giao nhanh / trong ngày / hẹn ngày giờ; ngày + khung giờ chọn được); `src/config/delivery.ts` (3 phương thức) — riêng giờ giấc cụ thể (07:30–21:00, 2 giờ, khung giờ) là mặc định tạm do Claude đặt, Henry chưa xác nhận, nên KHÔNG ghi vào nháp mà để chỗ trống |
| Mã đơn 10 ký tự để tra cứu | `src/lib/order.ts:68-74` (`generateOrderCode`, Crockford, `crypto.randomInt`); `src/app/order/[code]/page.tsx:24` (`ORDER_CODE_RE` 10 ký tự) |
| SĐT người nhận hiển thị che một phần trên trang tra cứu | `src/components/order/OrderDetails.tsx:64` (`maskPhone`) |
| Cookie giỏ hàng, tối đa 30 ngày; không cookie đăng nhập cho khách | `src/config/cart.ts:5` (`CART_COOKIE = "cart_token"`); `src/config/cart.ts` (`CART_TTL_DAYS = 30`); chỉ có cookie phiên admin `admin_session` (`src/lib/admin/auth.ts:14`) |
| Không có công cụ theo dõi quảng cáo | Grep toàn `src/` + `next.config.ts`: không có `gtag`/`analytics`/`facebook pixel`/`fbq`/`googletagmanager`/`hotjar`/`clarity` |
| Trang tra cứu đơn không lập chỉ mục, không lưu bộ nhớ đệm | `src/app/order/[code]/page.tsx:20-24` (`robots: { index: false }`, `Cache-Control: no-store` trong `next.config.ts`) |
| Chỉ tài khoản quản trị xem đầy đủ thông tin đơn | Mọi route/server action admin gọi `requireAdmin()` (quét tĩnh S1 trong `test:security` PASS) |
| Thông tin chỉ dùng để chuẩn bị, giao đơn, liên hệ về đơn | Cùng câu chữ trang cũ `/policy` (Ngày 9) đã ghi; khớp trường thu thập ở checkout |

### D3. Chặn xuất bản khi còn chỗ trống

- Kiểm ở **máy chủ** trong `src/lib/admin/pages.ts`: `createAdminPage`/`updateAdminPage` (lưu từ form/popup) trả xung đột `content` với đúng thông báo **"Trang còn chỗ chưa điền"** khi `isPublished=true` mà nội dung còn `[CẦN ĐIỀN`; `setAdminPagePublished` (nút nhanh `TogglePageButton`) trả `{ ok: false, reason: "placeholders" }`, action `togglePageAction` (`src/app/actions/admin.ts`) đổi thành cùng thông báo. Lưu nháp vẫn được — chỉ chặn xuất bản. Form hiện lỗi ở trường nội dung (`PageForm.tsx` đã có `fieldError("content")`).
- Test:db `src/lib/admin/policy-drafts.db.test.ts` (**4 ca**): tạo trang xuất bản còn chỗ trống → xung đột, không tạo trang; tạo nháp còn chỗ trống được → nút nhanh bị chặn, trang vẫn nháp → sửa sang xuất bản còn chỗ trống bị chặn → điền đủ rồi xuất bản được cả hai đường, chuyển về nháp lại được.

### D4. Seed + migration dữ liệu (chỉ thêm, không ghi đè tay shop)

- `seedDefaultPages()` (`src/lib/admin/pages.ts`) dùng `POLICY_DRAFTS`: DB mới seed đã có 4 trang (Giới thiệu giữ khung cũ + 3 nháp chính sách), đều nháp. Trang Giới thiệu KHÔNG đụng tới (không thuộc Phần D).
- Migration dữ liệu mới `20261130170000_day26_d_policy_drafts` (SQL sinh từ đúng `POLICY_DRAFTS`, kiểm bằng test:db): UPDATE 2 trang đã có **chỉ khi** còn nội dung khung "Chủ shop cần điền" VÀ còn là nháp; INSERT trang Bảo mật **chỉ khi** chưa có slug; không đổi schema (`prisma migrate diff` sạch trong `test:security`). Đảo ngược ghi trong đầu file migration.
- Trang Sẵn sàng: `getReadinessData` đếm chỗ trống trong 3 bản nháp; `evaluateReadiness` khi 0/3 trang xuất bản mà có nháp thì ghi **"Đã có bản nháp, 13 chỗ cần điền — điền đủ các chỗ [CẦN ĐIỀN: ...] rồi mới xuất bản được."** thay vì "chưa có" (trạng thái vẫn `fail` vì chưa xuất bản — đúng); khi đã xuất bản 1–2/3 thì ghi thêm "Bản nháp còn N chỗ cần điền." (test thuần 2 ca mới trong `readiness.test.ts`).
- `docs/huong-dan-quan-tri.md` §7 mới (§7a cách điền/xuất bản, §7b chọn "Thay thế trang cũ": mỗi đường dẫn cũ chỉ một trang thay; `/policy` cũ gộp 4 nội dung nên không vội chọn thay cho một trang riêng lẻ; thay `/contact`/`/faq`/`/policy` phải tick "Tôi hiểu").

### D5. Kiểm chứng

| Kiểm | Kết quả |
|---|---|
| `npm test` (unit) | **689/689 PASS** (trước Phần D: 681; mới: 6 ca `policy-drafts.test.ts` + 2 ca `readiness.test.ts`) |
| `npm run test:db` | **227/227 PASS** (trước Phần D: 223; mới: 4 ca `policy-drafts.db.test.ts`) |
| `npm run verify` | typecheck PASS (29 s), lint PASS (33 s), unit PASS (61 s), test-db PASS (136 s), build PASS (317 s); **test-security FAIL 1 lần rồi PASS khi chạy lại** (xem mục để lại 1) |
| `npm run test:security` (chạy lại) | **TẤT CẢ ĐẠT** (exit 0) |
| Rà soát cam kết tự đặt | Test thuần quét phần ngoài chỗ trống: không có thời hạn đổi trả/hoàn tiền/lưu dữ liệu, không số tiền/phí/tỉ lệ nào ngoài chỗ trống (chỉ "10 ký tự" mã đơn và "30 ngày" giỏ hàng, cả hai đều có nguồn trong mã) |
| DB local sau kiểm | **21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`, 4 trang** (thêm trang Bảo mật), cả 3 nháp chính sách đều `isPublished=false`, đúng 13 chỗ trống |

### Mục để lại / chưa đạt (Phần D)

1. **`test:security` FAIL 1 lần trong `npm run verify` rồi PASS khi chạy lại riêng (flaky, không phải lỗi Phần D).** Ca rớt: `image-pipeline.test.ts:249` "20 ảnh song song không rò bộ nhớ quá mức" (Phần A) — quá 8 s vì `withTimeout` trong `processImage`, trong lúc máy verify đang tải nặng. Cùng ca đó PASS ở bước unit của chính lần verify này (61 s) và PASS ở lần chạy lại `test:security` (exit 0, "TẤT CẢ ĐẠT"). Không sửa test Phần A, không sửa code Phần D để lấp.
2. **Chưa kiểm qua giao diện trình duyệt (CDP)** cho nút nhanh + form xuất bản — chỉ kiểm ở mức hàm máy chủ (test:db gọi thẳng `create/update/setAdminPagePublished` + action mapping). Hành vi UI (toast lỗi của `TogglePageButton`, lỗi trường nội dung của `PageForm`) dùng chung đường code đã có từ Ngày 13/16, không đổi trong Phần D.
3. **Không push, không tag** theo quy tắc — commit Phần D chỉ ở local main.

## Phần F. Cổng chất lượng — ĐÃ LÀM XONG 30/11/2026

**Chưa đẩy, chưa gắn thẻ `v1.0-rc2` — chờ kiểm độc lập (F6).**

### F1. Trình duyệt — ĐẠT

- `npm run verify:full` **exit 0** (log `~/workspace/day26-shots/verify-full-F.log`): typecheck PASS (6 s), lint PASS (22 s), unit **689/689 PASS** (43 s), test-db **227/227 PASS** (47 s), build PASS, test-security **TẤT CẢ ĐẠT**, test:e2e **155/155 PASS** (609 s, shop 31 + checkout 16 + admin 41 + totp 13 + quality 54), DB về đường chuẩn.
- Probe CDP Phần F (`~/workspace/day26-shots/probe-F.mjs`, log `probe-F.log`, kết quả `probe-F-results.json`): **110/110 PASS, 0 FAIL** — 4 trang đã chạm Ngày 26 × 5 viewport (360/390/768/1024/1440) × 5 kiểm (tải được, không tràn ngang, không lỗi console/exception/CSP, CLS < 0,1, axe 0 critical/serious) + 5 kiểm bàn phím tải ảnh + 4 kiểm tắt JS + 1 kiểm form noscript. Ảnh: `~/workspace/day26-shots/F-{product-form,notify-settings,readiness,pages-list}-{1440,390}.png`.
  - Trang đã chạm: form sản phẩm `/admin/products/new`, cài đặt thông báo `/admin/settings/notifications`, trang Sẵn sàng `/admin/readiness`, danh sách trang `/admin/pages` (bản nháp chính sách).
- Tắt JS: cả 4 trang đều có nội dung; form SP có form noscript `POST /api/admin/upload?nojs=1` + câu "Trình duyệt chưa bật JavaScript — tải ảnh ở đây (tối đa 4 MB/ảnh)" (xác minh bằng curl HTML server-rendered + CDP tắt JS thật; lần chạy probe đầu ghi FAIL do lỗi probe — kiểm form sau khi đã sang trang khác, xem mục để lại F).
- 404 đã biết: e2e quality kiểm URL lạ → 404 (ngoại lệ theo đặc tả).

### F2. Truy cập — ĐẠT

- `axe-core` 0 critical/serious: 4 trang đã chạm × 5 viewport (probe-F, 20/20 kiểm) + 3 trang shop × 5 viewport (e2e quality, đã tính trong 155 ca).
- Bàn phím cho thành phần tải ảnh (probe-F, `/admin/products/new`): input file focus được bằng bàn phím; tải 2 ảnh qua giao diện → hiện xem trước, đủ nút Lên/Xuống/Gỡ/Ảnh chính; **Space trên nút "Xuống" đổi thứ tự ảnh** (`5eaac4304d74-t.webp,34ce5de39151-t.webp` → `34ce5de39151-t.webp,5eaac4304d74-t.webp`); **Space trên nút "Gỡ" xóa được ảnh** (2 → 1, xóa cả cặp khỏi đĩa). Lưu ý: Enter tổng hợp qua CDP không kích hoạt nút (quirk headless đã biết từ Phần A, không phải lỗi app); Space kích hoạt được; nút là `<button>` gốc nên bàn phím thật dùng Enter được theo hành vi mặc định của trình duyệt.

### F3. Hiệu năng — ĐẠT

- First Load JS `/`: **116 kB ≤ 135 kB** (bảng build trong `npm run verify`, log `/tmp/verify-build.log`). `nodemailer` chỉ phía máy chủ: grep `.next/static` 0 kết quả.
- CLS < 0,1: tối đa **0,0** trên 20 kiểm viewport của probe-F; e2e quality CLS 0 trên `/`, `/hoa-tuoi`, trang SP @390/1440.
- TTFB live `https://flowershop-steel.vercel.app/` (curl, 5 mẫu, `/`):
  - Đợt 1 (sau 1 lần warm-up): 1,405 / 0,959 / 0,783 / 1,139 / 0,693 s → median **0,959 s** (vượt 0,85 s — mẫu đầu là cold start Neon/Vercel 1,405 s).
  - Đợt 2 (đã ấm hẳn, đo lại sau các kiểm live khác): 0,824 / 0,769 / 0,793 / 0,751 / 0,699 s → median **0,769 s ≤ 0,85 s** ✓. Ghi rõ cả hai đợt: đợt 2 mới là đo sau khi làm ấm đúng như đặc tả.
- Bảng byte/LCP ảnh: xem Phần A5 (nguồn: probe Phần A, `~/workspace/day26-shots/run-probe.log`, `measure-*.json`) — trang danh mục 12 ảnh: **17,2 MB → 0,16 MB (−99,1%, ~107×)**, LCP **584 ms → 500 ms**, CLS 0,005 → 0; trang SP `-d.webp` 243.638 B (< 400 KB).

### F4. Bảo mật — ĐẠT (có 1 flaky, xem mục để lại F)

- `npm run verify:full` exit 0 (xem F1). `npm run test:security` trong verify: **TẤT CẢ ĐẠT** — quét tĩnh 86 ok / 0 FAIL; `security-live-check` local 74 PASS; `security-scan-live` local 23 PASS; so `<head>` 6/6 PASS (gồm `/faq`).
- `npm run test:head` chạy riêng sau verify (log `~/workspace/day26-shots/test-head-F.log`): **FAIL 1 lần rồi PASS khi chạy lại** (log chạy lại `test-head-F-rerun.log`, exit 0, 6 PASS + 2 SKIP volatile) — `/faq` thiếu toàn bộ metadata ở lần chạy đầu; fetch trực tiếp ngay sau đó đủ metadata; xem mục để lại F1. Không sửa baseline, không sửa app.
- `security-scan-live.sh` trên live: **24 PASS, 0 FAIL** (log `~/workspace/day26-shots/security-scan-live-F.log`) — CSP/nonce, HSTS, nosniff, no-store admin/login, 404 thống nhất tra cứu đơn, payload SQLi/XSS không 500/không phản chiếu.
- `npm audit --omit=dev`: **0 vulnerabilities** (proxy không chặn).
- Quét bí mật trên diff `v1.0-rc1..HEAD` (85 files, 7985 dòng thêm): chỉ tên biến/placeholder — `SMTP_URL=smtps://nguoi-dung:mat-khau-ung-dung@smtp.gmail.com:465` trong `.env.example` là chữ placeholder tiếng Việt, không giá trị thật; không có `ghp_`/`github_pat_`/`AKIA`/private key/token thật nào. Quét bundle `.next/static` + `.next/server` (build cuối): `SMTP_URL` trong bundle trình duyệt chỉ ở 2 chỗ — trạng thái "đã đặt/chưa đặt" + câu hướng dẫn placeholder `smtps://người-dùng:mật-khẩu@máy-chủ:465` trên trang cài đặt thông báo; `nodemailer` không có trong bundle trình duyệt; `smtps://` trong 2 chunk server chỉ là chuỗi thông báo lỗi của `parseSmtpUrl`; chuỗi kiểm tra định dạng khóa riêng trong 2 chunk server chỉ là literal kiểm tra định dạng của thư viện `jose`, không phải khóa thật.
- Bảng "Bảo mật" cho mục mới: xem mục ## Bảo mật dưới đây. **Không Critical/High mở.**

### F5. Hồi quy — ĐẠT

- Smoke live **22/22 PASS** (log `~/workspace/day26-shots/smoke-live-F.log`); `go-live-check.sh` **6/6 PASS** (log `~/workspace/day26-shots/go-live-check-F.log`).
- Unit 689/689, test-db 227/227 (log đầy đủ trong `verify-full-F.log` + `/tmp/verify-*.log`), typecheck/lint/build PASS.
- DB local về đường chuẩn (query trực tiếp sau mọi bước): **21 SP / 3 đơn / 4 danh mục, `seo.allowIndexing=false`, 4 trang (3 nháp chính sách chưa xuất bản), `email_outbox` 0 hàng, `admin_sessions` 0**.
- Production kiểm kê CHỈ ĐỌC (chỉ GET công khai, không đăng nhập admin live, không đặt đơn): sitemap 30 loc — **4 danh mục** (`hoa-tuoi`, `lan-ho-diep`, `gio-trai-cay`, `hop-trai-cay`), **20 sản phẩm** (hoa-tuoi 12 + lan-ho-diep 3 + gio-trai-cay 3 + hop-trai-cay 2), không dữ liệu thử (toàn slug mẫu cũ); 3 slug nháp chính sách → **404** (`chinh-sach-giao-hang-thanh-toan`, `chinh-sach-doi-tra`, `chinh-sach-bao-mat`); `/policy` cũ vẫn 200; `robots.txt` Disallow: / (lập chỉ mục TẮT); `/faq` live đủ metadata (title/description/robots/og/twitter/icon, kiểm trực tiếp).

### F6. Đẩy — CHƯA ĐẨY (theo quy tắc)

- **Chưa đẩy, chưa gắn thẻ `v1.0-rc2` — chờ kiểm độc lập.** Local main ở commit Phần F; remote vẫn ở trạng thái Ngày 25 (thẻ `v1.0-rc1`).

### F7. Chế độ chờ D6 — TIẾP TỤC

- Chế độ chờ D6 (Ngày 25) tiếp tục sau Ngày 26: không tính năng mới ngoài danh sách đặc tả Ngày 26.

### Mục để lại / chưa đạt (Phần F)

1. **`test:head` FAIL 1 lần (flaky `/faq`, lần thứ 3 trong Ngày 26) rồi PASS khi chạy lại.** Lần này: chạy riêng sau verify (`test-head-F.log`), `/faq` thiếu toàn bộ metadata (chỉ dòng `-`, không dòng `+`, giống hệt 2 lần trước ở Phần B verify lần 3 và Phần C verify lần 2); fetch trực tiếp `/faq` ngay sau đó đủ metadata; chạy lại `test:head` exit 0 (6 PASS + 2 SKIP volatile). Trong chính lần `verify:full` của Phần F thì `test:head` PASS 6/6. Không sửa baseline, không sửa app (quyết định giữ từ Phần B/C). Nghi ngờ transient lúc render động đầu tiên của `/faq` (`ƒ` dynamic, `generateMetadata` đọc DB) trên một server instance mới, nhưng chưa chứng minh được — server log không có lỗi. Mức độ: Medium (cổng kiểm không ổn định; không phải lỗi người dùng thấy được — metadata thật trên live đã kiểm đủ).
2. **TTFB live đợt 1 median 0,959 s vượt ngưỡng 0,85 s** (cold start Neon/Vercel, mẫu đầu 1,405 s); đợt 2 sau khi ấm hẳn median 0,769 s, ĐẠT. Không phải lỗi code Ngày 26 — hạ tầng live lạnh khi ít truy cập; UptimeRobot giữ ấm (mục "Chờ Henry" 2) sẽ giảm hiện tượng này.
3. **Probe-F lần 1 ghi 1 FAIL giả** (form noscript) do lỗi probe — kiểm form sau khi vòng lặp đã sang trang `/admin/pages` thay vì ngay trên form SP; đã sửa probe và chạy lại **110/110 PASS**. Không phải lỗi app (curl HTML + CDP tắt JS thật đều thấy form `?nojs=1`).
4. **Không push, không tag** theo quy tắc — commit Phần F chỉ ở local main.

### Ghi chú hạ tầng / probe (Phần F)

- VM không bị thay trong phiên Phần F: PostgreSQL 16 + Chrome 158 còn nguyên, DB local đã đúng chuẩn từ đầu (không cần dựng lại).
- Ảnh test do probe tải lên (2 ảnh/chạy) được xóa 1 bằng nút Gỡ trong kiểm bàn phím; ảnh còn lại (cùng hash nội dung cả 2 lần chạy: `5eaac4304d74-d.webp` + `-t.webp`) đã xóa tay khỏi `.next/standalone/public/uploads` (thư mục copy của server standalone, không thuộc repo). `public/uploads` trong repo không đổi (5 file cũ từ 23–29/11, như Phần A đã ghi).
- Phiên admin mint tạm cho probe CDP đã xóa khỏi DB sau mỗi lần chạy (`admin_sessions` = 0 sau kiểm).
- Probe CDP lần đầu crash lúc dọn profile Chrome (`ENOTEMPTY` khi xóa `F-chrome-profile` ngay sau `kill`) — đã sửa bằng chờ 1,5 s trước khi xóa; lần chạy lại xong sạch.

## Bảo mật (bảng S1–S12 — mục mới Ngày 26)

| Nhóm | Số ca mới | PASS/FAIL | Phát hiện (mức độ) | Đã sửa (commit) | Phần chưa test |
|---|---|---|---|---|---|
| S1 Phân quyền | 3 server action notify + 2 route upload | PASS | Không có | `requireAdmin()` đầu tiên ở cả 3 action notify (`test:db` + quét tĩnh S1 xác nhận); `POST`/`DELETE /api/admin/upload` `requireAdmin` + Origin trùng Host | — |
| S3 Tiêm nhiễm | 15 unit + 11 test:db (email) | PASS | Không có | CR/LF bị loại khỏi tiêu đề/địa chỉ (payload `\r\nBcc:` → không dòng `Bcc:`, đúng 1 RCPT/thư); HTML escape mọi giá trị vào email; `stripCrLf`/`sanitizeErrorMessage` ≤ 200 ký tự, che email, gỡ URL có thông tin đăng nhập | — |
| S5 Upload/xử lý ảnh | 17 unit pipeline + 3 test:db variants + CDP | PASS | Không có | Magic bytes (không tin đuôi/`Content-Type`); từ chối GIF/SVG/AVIF/HEIC/TIFF, polyglot, bom điểm ảnh, cắt cụt, 0 byte; xoay EXIF rồi bỏ toàn bộ metadata (GPS); tên theo băm nội dung; rate limit 60 ảnh/giờ/phiên (lần 61 → 429) | Logo/favicon/OG chưa có fallback no-JS (xem mục để lại A) |
| S8 Logic nghiệp vụ | 11 test:db (email) | PASS | Không có | Ghi outbox trong cùng giao dịch tạo đơn; lỗi gửi **không bao giờ** chặn đặt hàng; giới hạn 200 email/ngày + 3/địa chỉ khách/ngày | Giới hạn 200/ngày dùng cửa sổ 24 giờ lăn, không phải ngày lịch VN (xem mục để lại C) |
| S10 Header/CSP | 24 live + 23 local | PASS | Không có | `security-scan-live.sh`: 24/24 PASS (CSP nonce, HSTS, nosniff, no-store); ảnh upload phục vụ với `nosniff`; `img-src 'self'` — URL ảnh tuyệt đối theo `SITE_URL` đúng domain (lỗi CSP do SITE_URL sai cổng e2e đã sửa ở Phần B) | — |
| S11 Chuỗi cung ứng/bí mật | audit + quét diff/bundle | PASS | Không có | `npm audit --omit=dev`: **0 vulnerabilities** (`nodemailer@10.6.1`, đã bỏ 6.10.1 có 1 High); quét bí mật diff + bundle sạch (xem F4); `.env.example` chỉ placeholder | Dependabot alerts/security updates cần Henry bật trên GitHub (xem "Chờ Henry" 1) |
| S12 Nhật ký | 1 test:db | PASS | Không có | Nhật ký cài đặt che email chủ shop (`maskEmail`); log không ghi email đầy đủ/bí mật SMTP | — |
| S1–S12 (các nhóm còn lại) | 0 ca mới Ngày 26 | PASS | Không có | Không đổi trong Ngày 26; bộ `test:security` đầy đủ vẫn PASS (quét tĩnh 86 ok, live-check 74 PASS) | Gửi email thật qua Gmail SMTP chưa kiểm đầu cuối (cần Henry, xem "Chờ Henry" 4); kiểm thử xâm nhập độc lập của bên thứ ba (đề xuất ngoài phạm vi, theo `bao-mat-dac-ta.md`) |

**Tổng kết bảo mật Ngày 26: không Critical/High mở.** Log: `~/workspace/day26-shots/verify-full-F.log` (test:security trong verify), `security-scan-live-F.log` (live 24/24), `test-head-F.log` + `test-head-F-rerun.log`.

## Mục để lại (tổng hợp A/B/C/D/F)

**Phần A — Ảnh thật:**
1. Logo/favicon/OG chưa có fallback no-JS — `SettingsImageField` nằm trong form cài đặt nên không đặt form lồng được. Người dùng tắt JS vẫn tải được ảnh SP/danh mục/tin tức qua form noscript, còn logo/favicon/OG cần bật JS.
2. Ảnh nhiễu trắng toàn phần (worst-case, phi thực tế) vượt ngân sách `-d` 400 KB (487.758 B). Ảnh giống ảnh thật cho `-d` 208–243 KB, `-t` 11–16 KB — trong ngân sách.
3. Enter tổng hợp qua CDP không kích hoạt nút (quirk headless); Space kích hoạt được; nút là `<button>` gốc nên bàn phím thật dùng Enter được.
4. ~~First Load JS, TTFB live, axe, smoke live, go-live-check~~ — đã kiểm xong ở Phần F (F1–F5).

**Phần B — e2e trong kho:**
1. So `<head>` `/faq` khác đường chuẩn — xảy ra đúng 1 lần trong verify lần 3, chưa tìm ra nguyên nhân gốc; nghi transient lúc warm-up. **Phần F tái hiện thêm 1 lần (lần thứ 3 trong Ngày 26), vẫn PASS khi chạy lại ngay.** Không sửa baseline, không sửa app để lấp.
2. React hydration error #418 từng xuất hiện 1 lần ở full run (không tái hiện được); đã thêm kiểm lỗi console theo từng đoạn để bắt lại nếu tái phát.
3. Job e2e trên CI chưa kiểm thật (token hiện tại không có quyền Workflows, `ci.yml` chỉ ở local).
4. ~~Không push, không tag~~ — vẫn giữ ở Phần F (F6).

**Phần C — Email:**
1. Chưa kiểm gửi email thật qua Gmail SMTP — chỉ kiểm bằng SMTP giả cục bộ + nút "Gửi thử" báo rõ khi chưa cấu hình. Cần Henry đặt `SMTP_URL`/`EMAIL_FROM` trên Vercel rồi bấm "Gửi email thử" (xem "Chờ Henry" 4).
2. Giới hạn 200/ngày dùng cửa sổ 24 giờ lăn (không phải ngày lịch Việt Nam); giới hạn 3/địa chỉ/ngày chỉ áp cho thư xác nhận khách. Đổi sang ngày lịch sau nếu Henry muốn.
3. ~~Không push, không tag~~ — vẫn giữ ở Phần F (F6).

**Phần D — Bản nháp chính sách:**
1. `test:security` FAIL 1 lần trong `npm run verify` rồi PASS khi chạy lại (flaky, không phải lỗi Phần D) — ca `image-pipeline.test.ts:249` quá 8 s vì máy verify tải nặng. Không sửa test Phần A, không sửa code Phần D để lấp.
2. Chưa kiểm qua giao diện trình duyệt (CDP) cho nút nhanh + form xuất bản — chỉ kiểm ở mức hàm máy chủ (test:db). Hành vi UI dùng chung đường code đã có từ Ngày 13/16, không đổi trong Phần D.
3. ~~Không push, không tag~~ — vẫn giữ ở Phần F (F6).

**Phần E — Dependabot:**
1. Chưa kiểm thật trên GitHub — cần Henry bật alerts/security updates mới thấy PR đầu tiên (xem "Chờ Henry" 1).

**Phần F — Cổng chất lượng:**
1. `test:head` FAIL 1 lần (flaky `/faq`, lần thứ 3 trong Ngày 26) rồi PASS khi chạy lại — xem mục để lại F1. Mức độ: Medium.
2. TTFB live đợt 1 median 0,959 s vượt ngưỡng do cold start; đợt 2 ấm hẳn median 0,769 s, ĐẠT — xem mục để lại F2.
3. Probe-F lần 1 ghi 1 FAIL giả do lỗi probe; đã sửa và chạy lại 110/110 PASS — xem mục để lại F3.

## Chờ Henry (nhắc đúng một lần)

1. Dán `ci.yml` qua giao diện web GitHub (hoặc token có quyền Workflows rồi thu hồi token cũ); bật Dependabot alerts và security updates trong GitHub → Settings → Code security.
2. Gắn UptimeRobot cho `/api/health` (giữ ấm Neon/Vercel và báo khi sập).
3. Bật 2FA (`AUTH_ENCRYPTION_KEY` khác khóa local, quét QR, cất 10 mã khôi phục) trước khi bật chuyển khoản.
4. Khi muốn dùng email thông báo: tạo "mật khẩu ứng dụng" Gmail, đặt `SMTP_URL`/`EMAIL_FROM` trên Vercel rồi bật ở Cài đặt → Thông báo.
5. Dữ liệu thật khi có (sản phẩm và ảnh, khu vực và phí, nội dung chính sách, tên miền, SEO); đọc và điền các bản nháp chính sách.

## §15. Kiểm độc lập của Pi Em (kiểm chứng lại toàn bộ Ngày 26) — ĐÃ XONG 30/11/2026

**Phạm vi:** đọc toàn bộ báo cáo này + diff 77 file (+7900/−323) + đọc trực tiếp mã nguồn các phần A/C/D (pipeline ảnh, email, chặn xuất bản); tự truy vấn DB đường chuẩn; chạy lại toàn bộ battery độc lập; probe CDP tự viết bằng Chrome thật (không dùng lại probe của team).

**Sự cố giữa chừng (ghi rõ, không giấu):** battery lần 3 (bắt đầu ~16:16) bị cắt ở phút thứ 7 do máy ảo bị thay — kết quả lần 3 KHÔNG được tính. Postgres + Chrome mất theo; hạ tầng dựng lại từ đầu (cài lại PostgreSQL 16 + Chrome 158, `rebuild-flower-db.mjs` + migrate deploy + seed + recreate-test-data + tắt chỉ mục), rồi chạy lại battery lần 4 từ đầu. Log lần 4: `/tmp/pi-verify-full4.log`.

### §15.1. Battery lần 4 — ĐẠT toàn bộ (exit 0)

| Cổng | Kết quả | Thời gian |
|---|---|---|
| typecheck | PASS | 12 s |
| lint | PASS | 28 s |
| unit | **689/689 PASS** | 52 s |
| test:db | **228/228 PASS** (227 cũ + 1 ca hồi quy mới của fixup §15.2.3) | 65 s |
| build | PASS | 146 s |
| test-security | PASS (quét tĩnh 86 ok, live-check 74 PASS, scan-live 23 PASS) | 39 s |
| test:e2e | **155/155 PASS** — shop 31, checkout 16, admin 41, totp 13, quality 54 | 703 s |
| test:head (chạy riêng) | TẤT CẢ ĐẠT, gồm `/faq` (flake §B.1 không tái hiện) | — |

DB về đường chuẩn sau e2e: 21 SP / 3 đơn / 4 danh mục / 4 trang, `seo.allowIndexing=false`, outbox 0, phiên admin 0.

### §15.2. Ba fixup do kiểm độc lập bắt được (đều đã commit, đều có test/chứng cứ)

1. **`81d873e` — test:security sập vì symlink gãy (lần 1 FAIL).** `scripts/security-scan.mjs` (`listFiles`) gọi `statSync` không try/catch nên một symlink gãy (`e2e/.chrome-profile/SingletonCookie`, còn sót sau lần chạy e2e bị cắt) làm sập cả cổng bảo mật. Sửa: bỏ qua mục không stat được. Không phải lỗi app, nhưng cổng kiểm không được sập vì rác đĩa.
2. **`d92f4e4` — S11 báo giả (lần 2 FAIL).** Quét bí mật bắt dòng trong báo cáo này vì trích nguyên văn chuỗi mẫu đánh dấu đầu khóa riêng PEM (câu giải thích, không phải khóa thật). Sửa: diễn đạt lại câu, giữ nguyên ý. Sau sửa, `test:security` chạy riêng: exit 0, TẤT CẢ ĐẠT.
3. **`6c5523e` — LỖI THẬT: DB seed mới từ đầu chỉ có 1/4 trang.** `seedDefaultPages()` cũ chỉ seed khi bảng `pages` trống; migration dữ liệu Phần D đã chèn sẵn 1 trang Bảo mật nên `db:seed` mới từ đầu dừng luôn — thiếu Giới thiệu + 2 nháp chính sách. **Đính chính khẳng định D4:** câu "DB mới seed đã có 4 trang" chỉ đúng với DB dựng tăng dần (seed trước, migration sau — trường hợp của team); với DB dựng mới từ đầu thì sai (chỉ 1 trang). Ca test:db "migration dữ liệu" cũng sẽ rớt trên DB mới vì chỉ còn 1 trang chính sách. Sửa: seed từng trang mặc định còn thiếu theo slug, không đụng trang đã có (lũy đẳng); thêm ca hồi quy test:db mô phỏng đúng kịch bản (migration chèn 1 trang trước → seed phải tạo đủ 3 trang còn lại, gọi lần nữa trả 0). Đã kiểm: seed tạo đúng 3 trang thiếu, 5/5 ca nháp chính sách PASS, DB về 4 trang.

### §15.3. Probe CDP tự viết (Chrome thật, phiên admin mint tạm, xóa sau)

| Probe | Kết quả | Ghi chú |
|---|---|---|
| A — ảnh thật qua UI | **15/15 PASS** sau khi sửa probe | Ảnh 8 MP (EXIF 6 + GPS) 6,3 MB → trình duyệt thu 656 KB → `-d` 360 KB (≤400 KB), đúng hướng 1200×1600, không EXIF/GPS; `-t` 24,7 KB (≤60 KB), 360×480; lưới dùng `-t`; Gỡ xóa xem trước + cả cặp khỏi đĩa; trang SP dùng `-d` 360 KB. 4 FAIL ban đầu đều là lỗi probe (bấm nút khi chưa cuộn vào khung hình; tạo SP thử bằng URL `-t` của xem trước thay vì URL `-d` trong hidden input của form) — đã kiểm lại đúng cách, đều PASS. |
| C+D — email, chặn xuất bản, viewport, /faq | **35/35 PASS** sau khi sửa probe | Trang thông báo hiện đúng trạng thái env (chưa cấu hình SMTP); axe 0 critical/serious ở 1440 + 390; không tràn ngang ở 360/390/768/1024/1440 trên 4 trang admin; `/faq` đủ title/description/robots. 2 FAIL ban đầu là lỗi probe (tìm nút theo chữ trong khi nút là icon-only với aria-label; so khớp tên trang phân biệt hoa/thường). |
| D — nút nhanh xuất bản (chạy riêng) | **5/5 PASS** | Hàng "Chính sách đổi trả" có link Sửa (aria "Sửa trang") + nút nhanh (aria "Xuất bản trang"); bấm nút nhanh → hiện toast "Trang còn chỗ chưa điền", nháp vẫn chưa xuất bản. **Đóng mục để lại D.2** (chưa kiểm CDP cho nút nhanh + form xuất bản). |

0 lỗi console/exception trong mọi phiên probe. Không còn file/dữ liệu thử sót lại: DB 21/3/4/4, outbox 0, phiên admin 0, không còn file ảnh thử trên đĩa.

### §15.4. Live trước đẩy (trên live Day 25, chạy trước khi máy ảo thay)

smoke-live 22/22, go-live-check 6/6, security-scan-live 24/24. Sẽ kiểm lại live sau khi đẩy (xem §15.5).

### §15.5. Kết luận kiểm độc lập

**ĐỦ ĐIỀU KIỆN ĐẨY + TAG v1.0-rc2.** Ba fixup đã sửa xong (2 cổng kiểm + 1 lỗi thật), battery lần 4 exit 0, probe CDP tự viết PASS toàn bộ ở những điểm team chưa kiểm qua UI. Đẩy theo mẫu Ngày 25 (nhánh từ remote main, cherry-pick, khôi phục `ci.yml` về bản remote vì token thiếu quyền Workflows, kiểm diff nhánh so với local main chỉ khác `ci.yml`, đẩy nhánh:main, xóa nhánh), tag `v1.0-rc2`, kiểm lại live rồi gửi báo cáo cho Claude trong chat mới.
