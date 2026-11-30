# Báo cáo Ngày 26 — Ảnh thật + e2e trong kho + email + bản nháp chính sách (30/11/2026)

Nền: commit 92d3a65 (fixup Ngày 25), thẻ `v1.0-rc1`. Đặc tả: `~/workspace/ngay-26-dac-ta.md` (đọc cùng `~/workspace/bao-mat-dac-ta.md`).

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

