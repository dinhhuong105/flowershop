# Báo cáo Ngày 24 — Săn flake + Nổi bật + 404 JS-tắt + Lệch phiên bản + Checkout + Verify + Hướng dẫn nhập liệu (A) + Diễn tập quy mô thật (B) + Xuất CSV (C) + Cổng chất lượng (D) (29/11/2026)

> BẢN NHÁP — Cốt Đơ viết sau khi xong phần code (A + B-script + C + D một phần).
> **CHƯA XONG:** B3 + B4-phần-trình-duyệt + D1-verify-đầy-đủ + D2/D3/D5/D6-phần-CDP
> (cần trình duyệt thật — xem §11). Dữ liệu diễn tập **VẪN CÒN** trong DB
> local (176 SP / 63 đơn) để phục vụ các probe CDP đó; chỉ dọn sau khi
> probe xong (B5). **KHÔNG push** (theo quy tắc).

## 0. Tóm tắt từng mục

| Mục | Kết quả | Bằng chứng |
|---|---|---|
| A1 flake hunt | ĐẠT — test:db 10/10 PASS, không flake | `scripts/flake-hunt.sh`, log `~/workspace/day24-shots/flake-hunt/run-N.log` |
| A2 toggle "Nổi bật" | ĐẠT (code + test; CDP chờ §11) | unit 586→600, test:db 187/187 lúc đó |
| A3 404 tắt JS | ĐẠT — chấp nhận giới hạn, đã ghi docs | `docs/gioi-han-da-biet.md`, curl local:3000 |
| A4 lệch phiên bản | ĐẠT (test thuần; giả lập lỗi chờ CDP) | `src/lib/version-skew.test.ts` 3 test |
| A5 checkout bớt ma sát | ĐẠT (test thuần; CDP chờ §11) | `checkout-validation.test.ts` +2 test |
| A6 `npm run verify` | ĐẠT — chạy đủ 6 bước ALL PASS 29/11 | tổng ~353 s, exit 0 |
| A7 hướng dẫn nhập liệu | ĐẠT | `docs/huong-dan-nhap-du-lieu.md` |
| A8 chờ Henry | CHỈ GHI BÁO CÁO | §9 |
| B1 seed diễn tập | ĐẠT (lệch: 7 danh mục cấp 1, xem §2) | DB 101 SP sau seed |
| B2 hiệu năng | ĐẠT — 2 lỗi thật đã sửa, không thêm index | bảng §6, log perf-before/after |
| B3 giao diện quy mô thật | **CHƯA LÀM — chờ CDP** | §11 |
| B4 admin quy mô thật | ĐẠT PHẦN SCRIPT (nhập CSV + 60 đơn + duyệt + hoàn tác); **phần trình duyệt CHƯA LÀM — chờ CDP** | `import-result.json`, `orders.json` |
| B5 báo cáo lỗi + dọn | ĐANG LÀM — lỗi đã ghi §2.5; **dọn CHƯA LÀM** (sau CDP) | §2.5, §14 |
| C xuất CSV | ĐẠT (CDP tải tệp chờ §11) | unit 14 test, test:db 11/11, live-check 66/66 |
| D cổng chất lượng | **CHƯA XONG** — D1 verify đầy đủ + D2/D3/D5/D6 chờ CDP/dọn | §4 |

## 1. Phần A — Nợ nhỏ

### A1. Săn flake test:db — ĐẠT

- `scripts/flake-hunt.sh` chạy test:db tuần tự **10 lần liên tiếp**,
  mỗi lần log đầy đủ ra file riêng (`--test-reporter=spec`, KHÔNG tail).
- Kết quả: **10/10 PASS, không lần rớt nào** — không có flake để sửa.
  Log: `~/workspace/day24-shots/flake-hunt/run-1..10.log`, tiến trình
  `~/workspace/day24-shots/flake-hunt-progress.log`. Script giữ lại.
- Commit `cbab05d`.

### A2. Toggle "Nổi bật" cho sản phẩm — ĐẠT (CDP chờ)

- Công tắc 1 thao tác trong danh sách SP (`ToggleProductFeaturedButton`,
  `aria-pressed`, toast + Hoàn tác, audit `product:<sku>.isFeatured`
  "Nổi bật"/"Không nổi bật"); bộ lọc "Nổi bật" (param `featured=yes|no`);
  nhãn + checkbox "Nổi bật" ở popup sửa; bulk "Đặt nổi bật/Bỏ nổi bật"
  (≤50, xác nhận kèm số lượng).
- SP ẩn/chờ duyệt có cờ cũng KHÔNG lọt khối nổi bật trang chủ (test:db
  `home.db.test.ts`: SP ẩn/chờ duyệt gắn cờ không vào khối; chỉ 1 SP
  hiện gắn cờ → khối dài 1).
- Test: thuần `bulk-products.test.ts` (+2), `products.db.test.ts`
  (round-trip + audit + bulk + lọc, 3 test), `home.db.test.ts` (A2).
  Lúc commit: unit 583/583, test:db 187/187.
- Commit `14a9d13` (20 file).
- **Chưa kiểm chứng:** CDP toggle/bulk bar/bàn phím (D2, chờ §11).

### A3. 404 khi tắt JS — ĐẠT (chấp nhận giới hạn)

- Đã thử rẻ trong 30 phút: curl standalone local:3000 — trang 404 thô
  có 0 `<h1>`, `<html id="__next_error__">`, nội dung chỉ trong flight
  payload; không có `loading.tsx` nào; không Suspense bọc layout/
  category/not-found; `not-found.tsx` là component thuần không đọc cài
  đặt động → giả thuyết sửa rẻ bị bác bỏ; sửa đúng cần đổi routing
  (đặc tả cấm).
- Ghi "chấp nhận giới hạn" vào `docs/gioi-han-da-biet.md` (mới).
- Commit `b152781`.

### A4. Lệch phiên bản — ĐẠT (giả lập lỗi chờ CDP)

- Hàm thuần `src/lib/version-skew.ts` (`isVersionSkewError`:
  "Failed to find Server Action" / `ChunkLoadError` / "Loading chunk …
  failed"; `shouldAutoReloadForSkew` qua `sessionStorage`
  `hoa-tuoi:skew-reloaded`, bọc try/catch) + 3 test thuần.
- Gắn vào `src/app/admin/error.tsx` và `src/app/global-error.tsx`:
  lỗi lệch → "Trang đã được cập nhật, vui lòng tải lại" + nút "Tải lại"
  + tự tải lại MỘT lần; "Thử lại" làm nút phụ.
- Skew Protection là Pro-only, Hobby không bật được (đã kiểm 29/11
  09:04–09:07, Vercel Settings → Advanced, Disabled).
- Commit `17fe609`.

### A5. Checkout bớt ma sát — ĐẠT (CDP chờ)

- COD chọn sẵn khi là phương thức duy nhất (SSR initial state:
  `page.tsx` truyền `defaultPaymentMethod="COD"`, `CheckoutForm` dựng
  `useActionState` từ đó — người tắt JS cũng thấy COD được chọn).
- Giao hàng KHÔNG chọn sẵn (đang có 3 phương thức bật).
- Lỗi SĐT có ví dụ: "Số điện thoại người đặt không hợp lệ.
  Ví dụ: 0901234567." (cả người đặt + người nhận).
- Tóm tắt lỗi đầu form: 1 dòng "Vui lòng kiểm tra N mục được đánh dấu
  bên dưới." + link tới ô lỗi đầu (`#field-<first>`); `formError`
  vẫn hiện nguyên văn. Giá trị đã nhập giữ nguyên sau lỗi (đã vậy).
- Server validate: kiểm allowlist phương thức chuyển VÀO
  `validateCheckoutForm` (thuần, chạy trong `placeOrder` trước mọi
  ghi DB); guard cũ trong `placeOrder` giữ làm defense-in-depth.
  Test:db trực tiếp `placeOrder` KHÔNG khả thi (đọc cookie qua
  `cookies()` — ném lỗi ngoài request) → phủ bằng test thuần
  (+2 test `checkout-validation.test.ts`: thông báo lỗi SĐT, "FAKE" bị từ
  chối, BANK_TRANSFER hợp lệ).
- Commit `84d212c`.

### A6. `npm run verify` — ĐẠT

- `scripts/verify.sh`: tuần tự typecheck → lint → unit → test:db →
  build → test:security (kèm migrate diff); dừng server cổng 3000
  trước build (PID chính xác qua `ss`); exit khác 0 nếu bước nào rớt;
  in PASS/FAIL + thời gian từng bước + tóm tắt.
- Ghi cách dùng vào README (§ "Kiểm thử và CI", "Ngày 17, cập nhật
  Ngày 24 A6") + `docs/van-hanh.md` (§4.5 mới).
- **Chạy verify 29/11 ALL PASS:** typecheck 6 s, lint 23 s, unit 33 s,
  test-db 135 s, build 124 s, test-security 32 s (tổng ~353 s, exit 0).
  Lint: 0 lỗi, 2 warning `<img>` có sẵn.
- Commit `84505f9`.

### A7. Hướng dẫn nhập dữ liệu — ĐẠT

- `docs/huong-dan-nhap-du-lieu.md`: thứ tự nhập (Cài đặt chung →
  Liên hệ → Khu vực → Danh mục → Sản phẩm nhập/x tay → Ảnh → Trang
  chính sách → SEO → kiểm), trang admin + trường từng bước, mẹo tránh
  lỗi (định dạng giá, ảnh ≤2 MB, SKU duy nhất), cách kiểm, cách hoàn
  tác; mọi ví dụ đều GIẢ.
- Commit `60888ed`.

### A8. Chờ Henry — chỉ ghi báo cáo

- Xem §9 (S0 token GitHub + 2FA + dữ liệu thật). Không làm gì thêm.

## 2. Phần B — Diễn tập dữ liệu thật trên local

### B1. Seed diễn tập — ĐẠT (2 độ lệch)

- `scripts/rehearsal-seed.ts` (+ `--delete`) và
  `scripts/rehearsal-image-server.ts` (127.0.0.1:18777, phục vụ
  `~/workspace/day24-shots/rehearsal/csv-images/`).
- Dữ liệu (tất cả GIẢ, tự sinh, gắn nhãn để dọn): **10 danh mục**
  (7 cấp 1 + 3 con), **80 SP** SKU `RH-001`..`RH-080`, **12 tin**
  (9 xuất bản, 2 nháp, 1 hẹn giờ +7 ngày), **4 trang tĩnh** đã xuất
  bản, **5 khu vực** ("Khu vực diễn tập 1".."5", phí 15k/25k/35k/50k/
  70k, đều bật).
- SP: tên Kind × Hoa × Màu × Kiểu + "(Diễn Tập)"; RH-001 tên đúng
  160 ký tự (script assert); ảnh 0/1/3/8 × 20 SP mỗi mức; hết hàng 8
  (i%10==0), sale 20 (i%4==1, salePrice 80%), ẩn 8 (i%10==1), chờ
  duyệt 8 (i%10==2), nổi bật 12 (i%7==0); mô tả xuống dòng khi
  i%3==0; giá 150k–~2M.
- Ảnh: 16 biến thể tự sinh bằng sharp (PRNG có seed, gradient+nhiễu),
  vuông/dọc/ngang, PNG/WebP, lớn nhất 1.519.890 byte (≤2 MB), lưu qua
  **đường tải lên thật** (`createDiskAdapter().save` → `saveUpload`,
  tên tệp theo hash nội dung, `public/uploads`).
- CSV: `~/workspace/day24-shots/rehearsal/import-80.csv` (80 hàng,
  SKU `RH-CSV-001`..`080`, URL ảnh trỏ máy chủ ảnh giả) với **6 hàng
  lỗi cố ý**: hàng 5 thiếu giá; hàng 12 trùng SKU hàng 11; hàng 20
  giá âm; hàng 33 URL ảnh hỏng; hàng 47 danh mục không có trong
  ánh xạ; hàng 60 thiếu tên. Manifest:
  `~/workspace/day24-shots/rehearsal/rehearsal-manifest.json`.
- **Độ lệch 1:** đặc tả nói 6 danh mục cấp 1 (2 có con) — thực tế
  **7 cấp 1 + 3 con** (thêm "Hoa chúc mừng (Diễn tập)").
- **Độ lệch 2:** form admin giới hạn 6 ảnh/SP (Ngày 17 S5) nhưng
  đặc tả B1 yêu cầu thử 8 ảnh — seed ghi thẳng 8 ảnh vào DB (đã ghi
  trong script + báo cáo).
- 2 lỗi seed tìm và sửa trong phiên: (1) `db.staticPage` không tồn
  tại — model là `Page` (lần chạy đầu crash giữa chừng, đã dọn bằng
  `--delete`); (2) gán danh mục `i % 10` trùng mẫu cờ (cao cấp toàn
  SP ẩn, mini toàn SP chờ duyệt) → đổi thành 8 SP liên tiếp/danh mục.
- DB sau seed lại: `101|3|7|12|14|25|1|0|2|0|0|0`
  (sessions=1 + ratelimit=2 là đồ sót của test:security từ lần verify
  A6 — sẽ xóa ở dọn cuối).
- Commit `f344d12`.

### B2. Hiệu năng ở quy mô thật — ĐẠT (2 lỗi thật đã sửa)

- Probe: `scripts/rehearsal-perf.ts` (chạy với `PRISMA_LOG_QUERIES=1`
  ở CLI — client chung đọc cờ lúc import, gán trong code là quá muộn;
  in marker `### BEGIN/END <mục>` cùng luồng stdout với log query;
  `--parse <logfile>` đếm query/mục, phát hiện query lặp (N+1), in
  EXPLAIN + danh sách index). Sửa trong lúc probe: Prisma log query
  trễ 1 tick (chờ flush 100 ms sau mỗi mục); `$queryRaw` nhiều dòng
  gộp thành 1 query; khóa phát hiện trùng dùng toàn bộ query đã chuẩn
  hóa (hiển thị cắt 200 ký tự).
- **Trước sửa** (`~/workspace/day24-shots/rehearsal/perf-before.log`):
  trang chủ 4 query, 33,7 ms — nhưng query SP trả **TOÀN BỘ 85 SP
  đang bán** (EXPLAIN rows=85), không giới hạn; danh mục cha trang 1:
  4 query 6,3 ms; cha trang cuối 4 query 4,1 ms; cha lọc+sort 4 query
  4,1 ms; con trang 1: 5 query 5,9 ms; PDP 6 query (probe) 16,2 ms;
  tìm kiếm có dấu 4 query 22,4 ms / không dấu 3 query 7,4 ms; gợi ý
  3 query 6,6 ms; tin trang 1: 2 query 3,2 ms. EXPLAIN ANALYZE đều
  <0,3 ms, dùng index sẵn có hoặc seq-scan bảng nhỏ.
- **Lỗi B2-1 (High) — `getHomeData` lấy không giới hạn**
  (`src/lib/queries.ts`): tải TOÀN BỘ SP đang bán rồi lọc bằng JS.
  Sửa: nổi bật `take: 8` mới nhất; fallback `take: 8` mới nhất khi
  không SP nào gắn cờ; khuyến mãi `take: 4` mới nhất có salePrice;
  một `$queryRaw` GROUP BY/danh mục (số SP hiện + ảnh đầu của SP đầu
  — giữ đúng ngữ nghĩa cũ: SP đầu không ảnh → null → ảnh mặc định,
  không lấy ảnh SP sau). Hàm pick thuần giữ nguyên (quy tắc đã có
  test). Trang chủ còn 6 query (7 khi chạy fallback), đều có giới hạn.
  Hồi quy: `home.db.test.ts` test 2 PASS; test mới "gắn cờ 10 SP →
  khối chỉ lấy 8 mới nhất" PASS.
- **Lỗi B2-2 (Medium) — `getRelated` lấy không giới hạn**
  (`src/lib/product.ts`): tải TOÀN BỘ SP cùng danh mục + danh mục
  anh em rồi xếp hạng bằng JS. Sửa: 2 query song song `take: 4`
  (cùng danh mục, rồi anh em), cùng thứ hạng `selectRelated` — đầu ra
  giống hệt (chỉ top 4 mỗi nhóm mới lọt top-4 kết quả). Hồi quy:
  `product.db.test.ts` bộ getRelated PASS ([2,3,4,5]; lấp đầy anh em
  [sameA, sib1, sib2, sib3]; ẩn/chờ duyệt loại).
- **Sau sửa** (`~/workspace/day24-shots/rehearsal/perf-after.log`):
  trang chủ 6 query 41,2 ms; cha trang 1: 4 query 7,7 ms; cha trang
  cuối 4 query 6,3 ms; cha lọc 4 query 3,9 ms; con 5 query 4,1 ms;
  PDP 6 probe (~5 thật) 12,7 ms; tìm kiếm 4 query 39,3 ms (có dấu)
  / 3 query 7,0 ms; gợi ý 3 query 6,2 ms; tin 2 query 5,8 ms.
  **Mọi trang ≤8 query, không query đơn lẻ >50 ms, không N+1 thật.**
  (Trang chủ chậm hơn chút ở 85 dòng — 6 query so với 4 — nhưng có
  giới hạn; lợi ích thấy ở quy mô lớn. "2x" trang chủ trong parse cũ
  là artefact parser; PDP "2x" danh mục nav là artefact probe tsx —
  React `cache()` trên server thật chỉ chạy 1 query nav/lần tải,
  đã kiểm qua log HTTP.)
- **Không thêm index/migration:** EXPLAIN mọi query chậm đều <0,3 ms
  (SP trang chủ 0,256 ms; Q2 danh mục 0,122 ms; PDP findFirst
  0,127 ms; Q1 tìm kiếm 0,273 ms), dùng index sẵn có
  (`products_categoryId_isActive_sortOrder_idx`,
  `products_categoryId_slug_key`, `products_needsReview_idx`,
  `products_sku_key`, `news_isPublished_publishedAt_idx`,
  `categories_parentId_idx`, …). Không chứng minh được thiếu index ở
  quy mô này → ghi bằng chứng EXPLAIN thay vì thêm index.
- Commit `8c97812`.

### B3. Giao diện ở quy mô thật — CHƯA LÀM (chờ CDP)

Cần CDP 360/390/768/1024/1440, bật/tắt JS: tên 160 ký tự không vỡ thẻ,
gallery 8 ảnh, danh mục 80 SP phân trang đúng 12/trang (cha sinh-nhat
18 SP hiện → 2 trang 12+6), lọc giá + sort, khối trang chủ đủ dữ liệu,
tìm kiếm + gợi ý có dấu/không dấu, chip lọc cuộn ngang, hết hàng,
CLS <0,1, axe 0 critical/serious. Ảnh vào `~/workspace/day24-shots/`.
Xem §11.

### B4. Admin ở quy mô thật — ĐẠT PHẦN SCRIPT, phần trình duyệt CHƯA LÀM

**Nhập CSV 80 hàng (đường nhập thật, không qua trình duyệt):**
- `scripts/rehearsal-import.ts` (mới): tạo lô → xem trước → ánh xạ
  danh mục → xác nhận quyền → chạy từng chunk 10 hàng → duyệt hàng
  loạt → hoàn tác lô. Chạy với máy chủ ảnh giả +
  `SAFE_FETCH_ALLOW_LOOPBACK=1 SAFE_FETCH_TEST_MODE=1`.
- **Lần 1 (lô #350) — phát hiện lỗi dữ liệu diễn tập:** CSV dùng `;`
  tách URL ảnh trong khi parser nhập tách bằng `|` (B3 parse.ts) →
  chuỗi 2 URL thành 1 URL hỏng → 38 SP lẻ (2 URL) tạo ra 0 ảnh, mỗi
  hàng ghi 1 lỗi ảnh (tổng lỗi 38). Kết quả lần 1: tạo 75, cập nhật 1
  (hàng 12 trùng SKU → UPDATE, không phải lỗi), bỏ qua 1 (hàng 47),
  lỗi dữ liệu 3 (hàng 5 thiếu giá, 20 giá âm, 60 thiếu tên). Duyệt
  50 SP đầu; hoàn tác xóa 25 SP còn chờ duyệt, giữ 50 SP đã duyệt.
  Chi tiết: `import-result-run1.json`.
- **Sửa:** dấu tách CSV `;` → `|` (cả file CSV lẫn generator trong
  `rehearsal-seed.ts`); script nhập nâng cấp (chỉ duyệt SP chờ duyệt,
  từng đợt ≤50; `REHEARSAL_IMPORT_UNDO=0` để giữ SP cho B3).
- **Lần 2 (lô #351) — ĐẠT:** xem trước báo 4 lỗi dữ liệu (hàng 6
  thiếu giá, 21 giá âm, 61 thiếu tên, 13 trùng mã ngoài trong tệp);
  chạy 8 chunk (chunk chậm nhất 1.790 ms): **tạo 25, cập nhật 51 hàng
  (50 SP, RH-CSV-011 cập nhật 2 lần — hàng 11 + 12), bỏ qua 1 (hàng
  47), lỗi 0**. Sau lần 2: 75 SP RH-CSV-*, **51 có ảnh, 24 không ảnh**
  (xem §14 hành vi đã thiết kế). Duyệt hàng loạt 25 SP mới tạo; bỏ
  qua hoàn tác để giữ SP cho B3. Chi tiết: `import-result.json`.
- Hành vi đã thiết kế (không phải lỗi, xem §14): SP đã duyệt nhập lại
  chỉ đổi giá (B5 "cập nhật chỉ-giá") — không đụng tên/mô tả/ảnh/danh
  mục; SKU trùng → cập nhật; URL ảnh hỏng → SP vẫn tạo, lỗi ảnh ghi
  riêng; `saveImportMapping` bắt buộc mọi giá trị danh mục đều có ánh
  xạ (kể cả "skip").

**60 đơn thử (đúng hàm `createOrder` của luồng đặt thật):**
- `scripts/rehearsal-orders.ts` (mới): mỗi đơn 1 giỏ riêng (1–2 SP
  diễn tập đang bán), người đặt "Nguyễn Diễn Tập" (để `--delete` dọn
  được), mỗi đơn 1 SĐT riêng (giới hạn 5 đơn/SĐT/giờ), toàn COD
  (chuyển khoản đang TẮT — luồng thật cũng từ chối BANK_TRANSFER),
  giao SCHEDULED ngày mai, xoay 5 khu vực + 5 khung giờ.
- Kết quả: **60 đơn trong 0,8 s** (ngày giao 30/11/2026); chuyển trạng
  thái bằng `transitionOrder`: **NEW 45 / CONFIRMED 10 / DELIVERING 5**.
  Mã đơn: `~/workspace/day24-shots/rehearsal/orders.json`.
- Thời gian liệt kê admin (mức hàm lib, chưa gồm render): tab pending
  trang 1/2/3: 6/2/2 ms (tổng 63 đơn, 20 dòng/trang); tìm
  q="Diễn Tập": 30 ms (60 đơn); lọc tab NEW: 3 ms (48 đơn).
- **Phần trình duyệt CHƯA LÀM:** danh sách 80 dòng (lọc/tìm/phân
  trang/bulk nhiều trang), duyệt chờ duyệt qua UI, hoàn tác lô qua UI,
  activity log nhiều dòng, chuông/poll đơn mới, thời gian tải từng
  trang admin. Xem §11.
- Commit `72f1e39` (+ `0417b7d` sửa lint `prefer-const` trong
  rehearsal-seed.ts).

### B5. Báo cáo lỗi + dọn — ĐANG LÀM

Lỗi tìm được (chi tiết §14):

| # | Mức | Lỗi | Cách sửa | Commit | Test hồi quy |
|---|---|---|---|---|---|
| B2-1 | High | `getHomeData` lấy TOÀN BỘ SP đang bán rồi lọc JS | Giới hạn take 8/4 + GROUP BY | `8c97812` | home.db.test.ts test 2 + test mới 8-SP |
| B2-2 | Medium | `getRelated` lấy TOÀN BỘ SP cùng danh mục + anh em rồi xếp hạng JS | take 4 + take 4 song song | `8c97812` | product.db.test.ts bộ getRelated |
| B4-1 | — (dữ liệu diễn tập) | CSV tách URL ảnh bằng `;`, parser nhập dùng `|` → 38 SP 0 ảnh | Sửa CSV + generator sang `\|`, nhập lại | `72f1e39` | nhập lần 2: 51 SP có ảnh, lỗi 0 |
| B4-2 | Low (ghi lại, không sửa) | `approveImportedProducts` cắt lặng id vượt 50 (không báo missing), không nhất quán với `bulk-products.ts` (báo lỗi rõ "Tối đa 50…") | Ghi lại — UI đã chặn ≤50 nên không tới được qua giao diện | — | — |
| C-1 | Low (ghi lại, đã sửa) | `security-live-check` không dọn phiên của check "verify: không có open redirect" → mỗi lần chạy sót 1 phiên admin (id 56, 64) | Lấy cookie phiên đẩy vào `verifiedSessionTokens` | `f45909b` | chạy lại live-check: sessions về 0 |
| C-2 | — (bẫy, đã sửa trong lúc làm) | `AT TIME ZONE` trên cột `createdAt` (timestamp without time zone, lưu giờ UTC naive) trừ ngược 7h → lọc `from` sai 1 ngày | Đổi khoảng ngày VN thành cận UTC ở JS (theo mẫu `vnDayBounds`) | `f45909b` | export.db.test.ts khoảng ngày |

**Dọn CHƯA LÀM:** sau khi probe CDP xong (B3 + B4-trình-duyệt + D),
chạy `npx tsx scripts/rehearsal-seed.ts --delete`, kiểm DB về
`21|3|3|0|4|25|0|0|0|0|0|0` + `seo.allowIndexing=false` (xóa cả 3
event `suggest:ip:*` sót của live-check), rồi chạy đủ `npm run
test:db` + `npm test` trên DB sạch.

## 3. Phần C — Xuất dữ liệu — ĐẠT (CDP tải tệp chờ)

- **Route:** `GET /admin/orders/export` + `GET /admin/products/export`
  (`src/app/admin/orders/export/route.ts`,
  `src/app/admin/products/export/route.ts`).
- **Đơn hàng:** CSV UTF-8 có BOM, theo đúng bộ lọc danh sách (tab, q,
  thanh toán, phương thức, loại trạng thái, ngày giao, quá hạn) +
  khoảng ngày tạo `from`/`to` (ngày VN); tối đa 5.000 hàng/lần — vượt
  thì 400 "thu hẹp bộ lọc" (không cắt lặng). Cột: mã đơn, ngày tạo
  (DD/MM/YYYY HH:mm VN), trạng thái, thanh toán, phương thức, người
  đặt (tên - SĐT), người nhận (tên - SĐT), địa chỉ, khu vực, ngày/giờ
  giao, sản phẩm (gộp 1 ô, "Tên x2; …"), tạm tính, phí giao
  (ship + phụ phí), tổng, ghi chú. Tiền là số nguyên VND (cộng được
  trong Excel).
- **Sản phẩm:** cùng định dạng cột với bộ nhập (tên, SKU, giá, giá KM,
  mô tả, danh mục, ảnh, trạng thái, nổi bật, nguồn) — xuất xong nhập
  lại được; ảnh là URL tuyệt đối, phân tách `|` (đúng bộ tách của bộ
  nhập). Trạng thái: "Đang bán"/"Đã ẩn"/"Chờ duyệt"; nổi bật:
  "Có"/"Không". Theo bộ lọc danh sách (q, danh mục, trạng thái, nguồn,
  nổi bật).
- **Bảo mật (bắt buộc, đủ cả):** chỉ phiên admin hợp lệ (S1) — chưa
  đăng nhập → 401; phiên "chờ xác minh" 2FA (chỉ cookie
  `admin_pending`) → 401 (route không có phiên thật nên tự từ chối);
  giới hạn 10 lần/giờ/IP (đã băm, `checkRateLimitFailClosed` — bộ đếm
  lỗi → 429, không cho qua); `Content-Disposition: attachment`
  (tên tệp `don-hang-YYYYMMDD-HHmm.csv` / `san-pham-….csv`, ASCII),
  `Cache-Control: no-store`; vô hiệu công thức (ô bắt đầu `= + - @`
  tab CR → thêm `'`, cả trong tên/ghi chú); nhật ký mỗi lần xuất vào
  `settings_audit` (khóa `export:orders`/`export:products`: số hàng +
  bộ lọc, **không ghi nội dung** — q chỉ ghi "có", không ghi giá trị
  vì có thể chứa SĐT/tên khách); cảnh báo PII ngay cạnh nút xuất đơn
  ("Tệp xuất chứa thông tin cá nhân khách hàng… chỉ tải về khi cần
  và không chia sẻ."); không param SĐT/địa chỉ riêng nào trong URL.
- **Nút xuất trên giao diện:** trang đơn hàng (sau thanh lọc, kèm cảnh
  báo PII, `data-testid="export-orders-csv"`); trang sản phẩm (cạnh nút
  "Nhập sản phẩm", `data-testid="export-products-csv"`). Cả hai giữ
  đúng bộ lọc hiện tại trên URL.
- **Dùng chung bộ lọc với danh sách:** export `buildOrderFilters` +
  `tabCondition` từ `orders.ts`; tách `buildAdminProductConditions`
  từ `products.ts` để danh sách + xuất dùng một bộ lọc.
- **Test:** thuần `export.test.ts` 14 test (thoát ô, vô hiệu công
  thức, BOM, ngày giờ VN, tên tệp, URL ảnh, tóm tắt bộ lọc);
  test:db `export.db.test.ts` **11/11 PASS** (lọc q/tab/phương thức/
  thanh toán, khoảng ngày from/to, giới hạn maxRows, CSV vô hiệu ghi
  chú `=2+5+cmd`, ảnh tuyệt đối, nhật ký không PII); live-check
  **66/66 PASS** (3 check xuất mới: 401 chưa đăng nhập, 200 +
  attachment + no-store + BOM khi đăng nhập, 10 lần/giờ → lần 11
  trả 429 + Retry-After; phiên chờ xác minh bị từ chối trên cả 2
  route xuất — gộp vào check pending có sẵn).
- **Độ lệch ghi rõ:** (1) tab mặc định khi mở route không param là
  "pending" (giống trang danh sách); (2) `from`/`to` lọc theo **ngày
  tạo** (giờ VN), còn `date` của danh sách lọc theo **ngày giao** —
  hai mốc khác nhau, đã ghi trong code + báo cáo; (3) vượt 5.000 trả
  400 text/plain (không phải CSV lỗi); (4) ghi nhật ký fail-closed:
  không ghi được nhật ký → 503, không xuất tệp.
- Commit `f45909b`.

## 4. Phần D — Cổng chất lượng — CHƯA XONG

- **D1 — CHƯA XONG:** `npm run verify` đầy đủ CHƯA chạy trên DB sạch
  (phải sau B5-dọn; chạy trên DB diễn tập sẽ rớt các test phụ thuộc
  seed-state — đã biết trước, xem §8). Đã chạy riêng: typecheck sạch;
  lint 0 lỗi, 2 warning có sẵn; unit **600/600**; build thành công;
  live-check **66/66** (2 lần); export.db.test.ts 11/11.
- **D2 — CHƯA LÀM (chờ CDP):** axe 0 critical/serious + bàn phím
  (toggle nổi bật, bulk bar, luồng thanh toán).
- **D3 — CHƯA ĐO:** First Load `/` ≤135 kB, CLS <0,1, TTFB live 1
  vòng (xem §7).
- **D4 — CHƯA XONG:** live-check 66/66 PASS (gồm 3 check xuất mới +
  fix rò session, xem §2.5 C-1); quét tĩnh + migrate diff + scan-live
  chưa chạy trong Ngày 24 (nằm trong `npm run test:security` đầy đủ
  ở D1). Bảng Bảo mật mục mới: §5. Audit sau live-check: 0 hàng
  export sót, 0 event export sót (đã dọn); sessions về 0 sau fix.
- **D5 — CHƯA LÀM (chờ CDP + Pi Em push):** smoke LOCAL 20/21 kỳ
  vọng + F2 local; live smoke 21/21 chỉ sau khi Pi Em đẩy — KHÔNG
  PUSH. `<head>` trước/sau, kiểm kê production chỉ đọc chưa làm.
- **D6 — CHƯA CÓ ẢNH:** ảnh theo spec (toggle nổi bật + lọc;
  checkout COD chọn sẵn; giao diện lệch phiên bản; ảnh B3; xuất CSV
  nếu xong — đã xong code, chờ CDP chụp) — chưa chụp tấm nào.

## 5. Bảng Bảo mật — mục mới Ngày 24

| Mục | Trạng thái | Bằng chứng |
|---|---|---|
| Xuất CSV chỉ phiên admin (S1) | ĐẠT | live-check: chưa đăng nhập → 401 cả 2 route; pending 2FA → 401 |
| Xuất CSV giới hạn 10 lần/giờ, fail-closed | ĐẠT | live-check: lần 11 → 429 + Retry-After; `checkRateLimitFailClosed` |
| Vô hiệu công thức CSV | ĐẠT | unit 14 test (ô `= + - @` tab CR); db test ghi chú `=2+5+cmd` → `'=2+5+cmd` |
| Nhật ký xuất (không PII) | ĐẠT | db test: nhật ký có số hàng + bộ lọc, không chứa SĐT/tên khách |
| Không SĐT/địa chỉ trong URL xuất | ĐẠT | route chỉ nhận param bộ lọc có sẵn (tab/q/payment/method/date/from/to…), không param SĐT/địa chỉ |
| `Content-Disposition: attachment`, `Cache-Control: no-store` | ĐẠT | live-check 200 + header cả 2 route |
| Lệch phiên bản (A4) | ĐẠT (code + test thuần) | version-skew.test.ts 3 test; CDP giả lập chờ |
| Audit 0 hàng export sót sau kiểm | ĐẠT | live-check cleanup: 0 hàng `export:*`, 0 event `export:ip:*` |
| Secret scan diff + bundle | CHƯA CHẠY (nằm trong test:security đầy đủ, D1) | — |
| 2FA / chuyển khoản / indexing | KHÔNG ĐỔI: 2FA chưa bật, chuyển khoản TẮT, indexing TẮT (`seo.allowIndexing=false`) | §9 |

## 6. Bảng hiệu năng — B2 (local, ấm, DB diễn tập 101 SP lúc đo)

| Trang | Trước sửa (query / wall) | Sau sửa (query / wall) | Ghi chú |
|---|---|---|---|
| Trang chủ | 4 / 33,7 ms — **lấy 85 SP** | 6 / 41,2 ms — giới hạn 8/4 | Lỗi B2-1 đã sửa; chậm hơn chút ở 85 dòng nhưng có giới hạn |
| Danh mục cha trang 1 | 4 / 6,3 ms | 4 / 7,7 ms | Không đổi |
| Danh mục cha trang cuối | 4 / 4,1 ms | 4 / 6,3 ms | Không đổi |
| Danh mục cha lọc giá + sort | 4 / 4,1 ms | 4 / 3,9 ms | Không đổi |
| Danh mục con trang 1 | 5 / 5,9 ms | 5 / 4,1 ms | Không đổi |
| PDP (8 ảnh) | 6 probe / 16,2 ms | 6 probe (~5 thật) / 12,7 ms | Lỗi B2-2 đã sửa; "2x" nav là artefact probe tsx |
| Tìm kiếm có dấu | 4 / 22,4 ms | 4 / 39,3 ms | Gồm cả tìm tin; dao động wall, query vẫn ≤8 |
| Tìm kiếm không dấu | 3 / 7,4 ms | 3 / 7,0 ms | Không đổi |
| Gợi ý | 3 / 6,6 ms | 3 / 6,2 ms | Không đổi |
| Tin trang 1 | 2 / 3,2 ms | 2 / 5,8 ms | Không đổi |

EXPLAIN ANALYZE mọi query chậm <0,3 ms; không query đơn lẻ >50 ms;
không N+1 thật; không thêm index (xem §2 B2).

## 7. Bảng TTFB — CHƯA ĐO (D3)

Chưa đo vòng live Ngày 24 (chờ Pi Em/CDP). Tham chiếu Ngày 23
(29/11, đã kiểm): median `/` 0,69 s, `/hoa-tuoi` 0,60 s, PDP 0,73 s,
`/tin-tuc` 0,62 s. Chỉ đo 1 vòng, không điều tra dao động.

## 8. Số kiểm chứng (log thật, không bịa)

- Unit: **600/600 PASS** (`npm test`; gồm export 14 test mới,
  version-skew 3, bulk-featured 2, checkout-validation +2).
- Test:db: **CHƯA chạy đủ bộ trên DB diễn tập** (sẽ chạy sau B5-dọn).
  Đã chạy riêng: `export.db.test.ts` **11/11 PASS**; `home.db.test.ts`
  + `product.db.test.ts` trong lúc B2 (trên DB diễn tập): home #1, #2,
  #4, #7 PASS; home #3 ("chưa đánh dấu SP nào"), #5 ("tin mới nhất"),
  #6 (A2 — khối nổi bật dài 8 thay vì 1) RỚT **do dữ liệu diễn tập,
  không phải hồi quy**; `product.db.test.ts` bộ getProduct +
  getRelated PASS; 5 test "Khối Giao hàng" RỚT do phí khu vực diễn
  tập 15.000 thấp hơn seed tối thiểu 25.000 — cũng do dữ liệu diễn
  tập, sẽ PASS lại sau khi dọn.
- Flake hunt: test:db **10/10 PASS** (A1).
- Typecheck: sạch. Lint: **0 lỗi, 2 warnings** (`<img>` có sẵn).
  Build: thành công.
- test:security: live-check **66/66 PASS ×2 lần** (gồm 3 check xuất
  CSV mới + fix rò session); quét tĩnh + migrate diff + scan-live
  **chưa chạy** trong Ngày 24 (nằm trong verify đầy đủ, D1).
- Nhập CSV lần 2: 8 chunk, chunk chậm nhất 1.790 ms; tạo 25, cập
  nhật 51 hàng, bỏ qua 1, lỗi 0; duyệt 25 SP.
- 60 đơn: tạo trong 0,8 s; liệt kê admin (mức lib) ≤30 ms.
- DB lúc viết báo cáo: `176|63|7|12|14|25|0|237|3|0|0|60`
  (products|orders|pages|news|categories|settings|sessions|audit|
  ratelimit|totp|pending|carts) — 176 = 21 gốc + 80 diễn tập + 75
  CSV; 63 = 3 gốc + 60 diễn tập; sessions=0; ratelimit=3 (đều
  `suggest:ip:*` sót của live-check, sẽ xóa ở dọn cuối);
  `seo.allowIndexing=false`.
- Commits local trên main (chưa push): xem §12.

## 9. Chờ Henry (gom một mục, không dừng việc khác)

- **S0 token GitHub:** thu hồi token đã dán trong chat 26/11 + tạo
  token fine-grained mới có quyền Contents **và Workflows** (ci.yml
  chưa từng chạy; đã 6+ ngày). **2FA:** đặt `AUTH_ENCRYPTION_KEY`
  khác local, quét mã QR, lưu 10 mã khôi phục — làm TRƯỚC khi bật lại
  chuyển khoản (bước 6 checklist). Không giục (theo quy tắc).
- **Nhánh Neon mới:** tạo nhánh tươi ngay trước Phần G (theo kế hoạch
  gốc) — chưa tới lúc.
- Dữ liệu thật (tên shop/domain, ngân hàng đã nhập nhưng đang TẮT,
  khu vực + phí, sản phẩm + ảnh thật, 3 trang chính sách, SEO/OG):
  Henry gửi khi có — không hỏi, không giục.

## 10. Bảng sẵn sàng dữ liệu — cập nhật Ngày 24 (29/11/2026)

(Không đổi so với Ngày 23 — chưa có dữ liệu thật mới.)

| Mục | Trạng thái (29/11) | Việc cần làm |
|---|---|---|
| Tên shop khác mặc định | ✗ "Hoa Tươi Demo" (mặc định) | Henry nhập tên shop thật ở Cài đặt chung |
| Hotline/Zalo/địa chỉ không còn giá trị mẫu | ✗ Giá trị mẫu | Henry nhập ở Cài đặt liên hệ |
| Ngân hàng đã cấu hình + bật | ◐ Đã nhập thật (Henry nhập trên live 26/11), công tắc đang TẮT | Bật lại ở bước 6, CHỈ sau khi bật 2FA |
| Telegram có token + bật | — Telegram không dùng | Henry quyết 27/11: không cần Telegram; không còn là mục chờ |
| Khu vực + phí đã thay giá trị mẫu | ✗ 4 khu vực mẫu 25k/35k/50k/70k | Henry nhập khu vực + phí thật |
| Sản phẩm có ảnh thật (so với "Ảnh mẫu") | ✗ 0/20 — tất cả dùng `/images/placeholder.svg` | Henry nhập sản phẩm + ảnh thật |
| Ba trang chính sách đã xuất bản | ✗ 0/3 trang xuất bản (cả 3 seed đều nháp) | Henry viết nội dung thật + xuất bản |
| Mẫu tiêu đề SEO / mô tả mặc định / ảnh OG | ✗ Mẫu mặc định, mô tả mặc định, chưa có ảnh OG | Henry đặt mô tả mặc định thật + ảnh OG (≤ 1 MB) |
| Trạng thái lập chỉ mục | ✗ ĐANG TẮT (đúng chủ đích hiện tại) | Henry bật cuối cùng sau khi 1–6 đạt (bước 7 checklist) |

## 11. Còn thiếu / chưa làm (cần trình duyệt thật — Pi Em)

1. **B3 — giao diện quy mô thật (CDP):** 5 cỡ 360/390/768/1024/1440,
   bật/tắt JS, trên DB diễn tập hiện tại (176 SP). Mục kiểm: tên 160
   ký tự, gallery 8 ảnh (SP RH-008/RH-016…), danh mục cha sinh-nhat
   18 SP hiện (2 trang 12+6), lọc giá + sort, khối trang chủ, tìm
   kiếm + gợi ý có dấu/không dấu, chip lọc, hết hàng, CLS <0,1, axe 0
   critical/serious. Server standalone đang chạy cổng 3000 (dữ liệu
   diễn tập còn nguyên). Ảnh vào `~/workspace/day24-shots/`.
2. **B4 — admin qua trình duyệt (CDP):** danh sách 80 dòng (lọc/tìm/
   phân trang/bulk nhiều trang), duyệt chờ duyệt qua UI, hoàn tác lô
   qua UI (lô #351 đã DONE — hoàn tác sẽ xóa SP còn chờ duyệt),
   activity log nhiều dòng, chuông đơn mới + poll, thời gian tải từng
   trang admin. Cần phiên admin (mint trực tiếp trong DB local như
   `security-live-check.ts` làm — không cần mật khẩu).
3. **D — cổng chất lượng:** D1 `npm run verify` đầy đủ (sau B5-dọn);
   D2 axe + bàn phím (toggle nổi bật, bulk bar, checkout); D3 First
   Load `/` + CLS + TTFB live 1 vòng; D5 smoke LOCAL 20/21 + F2
   local + `<head>` trước/sau + kiểm kê production chỉ đọc; D6 ảnh
   (toggle nổi bật + lọc, checkout COD chọn sẵn, lệch phiên bản, ảnh
   B3, tải tệp xuất CSV).
4. **B5 — dọn (sau 1–3):** `npx tsx scripts/rehearsal-seed.ts
   --delete` (xóa cả 60 đơn + 75 SP CSV + 80 SP diễn tập + danh mục/
   tin/trang/khu vực/lô nhập), kiểm DB về
   `21|3|3|0|4|25|0|0|0|0|0|0` + `seo.allowIndexing=false` (xóa cả 3
   event `suggest:ip:*` sót), rồi chạy đủ `npm run test:db` +
   `npm test` trên DB sạch (kỳ vọng toàn bộ PASS, gồm các test
   seed-state đã rớt ở §8).
5. **Báo cáo Ngày 23 gửi Claude:** đã gửi 29/11, verdict Retry lúc
   13:50 (theo bộ nhớ) — Pi Em xử lý retry, không thuộc phạm vi
   build Ngày 24.

## 12. File đổi (12 commit trên main, chưa push)

| Commit | Nội dung |
|---|---|
| `cbab05d` | A1: flake hunt 10 lần + `scripts/flake-hunt.sh` |
| `14a9d13` | A2: toggle "Nổi bật" SP (20 file) |
| `b152781` | A3: 404 JS-tắt — chấp nhận giới hạn (`docs/gioi-han-da-biet.md`) |
| `17fe609` | A4: nhận diện lệch phiên bản + tự tải lại 1 lần |
| `84d212c` | A5: checkout COD chọn sẵn, lỗi SĐT có ví dụ, tóm tắt lỗi 1 dòng |
| `84505f9` | A6: `npm run verify` + README + `docs/van-hanh.md` §4.5 |
| `60888ed` | A7: `docs/huong-dan-nhap-du-lieu.md` |
| `f344d12` | B1: seed diễn tập + máy chủ ảnh giả + CSV 80 hàng |
| `8c97812` | B2: giới hạn query trang chủ + liên quan + probe hiệu năng |
| `72f1e39` | B4: script nhập CSV + 60 đơn; sửa dấu tách ảnh CSV `;` → `\|` |
| `0417b7d` | B4: sửa lint prefer-const trong rehearsal-seed.ts |
| `f45909b` | C: xuất CSV đơn/SP + test + live-check + fix rò session |

Không đụng `.github/workflows/ci.yml`. Không migration mới (B2 kết
luận không thiếu index; C không cần thay schema). Không đổi dữ liệu
thật, không đặt đơn thật, chuyển khoản TẮT, indexing TẮT, 2FA chưa bật.

## 13. Sự cố môi trường (ghi lại để lần sau khỏi mất thời gian)

- **`pkill -f` tự giết shell:** `pkill -f 'next-server'` / `'rehearsal-
  image-server'` chứa literal trong chính dòng lệnh → pkill giết luôn
  shell của mình (29/11). Bài học cũ đã có trong AGENTS.md (dùng PID
  chính xác / bracket trick `next-serve[r]`) — lần này vẫn mắc ở lệnh
  dọn server; từ sau chỉ kill theo PID lấy từ `ss` (đã làm đúng ở
  các lần sau: kill 38786, kill 42476).
- **Bẫy `AT TIME ZONE` trên cột naive (C-2, §14):** `createdAt` là
  `timestamp without time zone` (Prisma DateTime mặc định) lưu giờ UTC
  dạng naive; `AT TIME ZONE 'Asia/Ho_Chi_Minh'` trong SQL hiểu nhầm
  thành giờ VN rồi trừ 7h → lọc `from` sai đúng 1 ngày. Sửa bằng cận
  UTC tính ở JS (theo mẫu `vnDayBounds`). Không còn chỗ nào trong
  codebase dùng `AT TIME ZONE` (đã grep).
- **CSV diễn tập tách ảnh sai (B4-1):** parser nhập tách `imageUrls`
  bằng `|`, CSV B1 dùng `;` → 38 SP 0 ảnh lần nhập 1. Sửa cả file CSV
  lẫn generator; lần nhập 2 đúng. (Lỗi dữ liệu diễn tập, không phải
  lỗi app.)
- **Rò session của live-check (C-1):** check "verify: không có open
  redirect" tạo phiên đầy đủ nhưng không lấy cookie để dọn → mỗi lần
  chạy sót 1 phiên (id 56 từ A6, id 64 từ lần này). Đã sửa + xóa cả 2;
  chạy lại live-check: sessions về 0.
- **Giờ VN trong shell:** `TZ='Asia/Saigon' date` vẫn trả giờ UTC
  (zoneinfo hỏng) — đổi epoch sang giờ VN bằng cách cộng tay 7h
  (`date -u -d @$((epoch+25200))`), như AGENTS.md đã ghi. (Cùng bẫy
  này làm truy vấn debug nhóm đơn theo ngày VN lúc đầu hiện 28/11 —
  do dùng `AT TIME ZONE` trên cột naive; tính đúng `createdAt +
  INTERVAL '7 hours'` thì cả 63 đơn đều ngày VN 29/11.)
- **Server standalone:** đã khởi động lại 2 lần trong ngày (sau probe
  query-log và sau build C) — lần nào cũng đúng quy trình (kill PID
  chính xác → `start-standalone.sh 3000` → kiểm 200). Đang chạy, phục
  vụ dữ liệu diễn tập cho probe CDP §11.

## 14. Phụ lục — B5 chi tiết: lỗi + hành vi đã thiết kế

### 14.1 Lỗi thật (đã sửa)

- **B2-1 (High):** `getHomeData` (`src/lib/queries.ts`) tải toàn bộ
  SP đang bán (85 dòng lúc đo, tăng theo số SP) rồi lọc bằng JS.
  Bằng chứng: probe trước sửa, query SP trả rows=85 không giới hạn.
  Sửa: take 8/4 + GROUP BY. Hồi quy: home.db.test.ts.
- **B2-2 (Medium):** `getRelated` (`src/lib/product.ts`) tải toàn bộ
  SP cùng danh mục + anh em rồi xếp hạng JS. Sửa: take 4 + take 4
  song song, đầu ra giống hệt. Hồi quy: product.db.test.ts.
- **C-1 (Low):** rò session trong `scripts/security-live-check.ts`
  (xem §13). Sửa: lấy cookie phiên vào `verifiedSessionTokens`.
  Hồi quy: chạy lại live-check, sessions 0.
- **C-2 (bẫy, sửa trong lúc làm):** `AT TIME ZONE` trên cột naive
  (xem §13). Hồi quy: export.db.test.ts khoảng ngày 11/11 PASS.

### 14.2 Hành vi đã thiết kế (không phải lỗi — ghi để khỏi sửa nhầm)

- **Cập nhật chỉ-giá (B5):** SP đã duyệt nhập lại chỉ đổi
  price/salePrice (và importBatchId/importedAt) — không đụng tên/mô
  tả/ảnh/danh mục. Hệ quả thấy trong diễn tập: 24 SP RH-CSV-* không
  ảnh sau lần nhập 1 (do lỗi `;`) vẫn không ảnh sau lần nhập 2, dù
  CSV lần 2 đã đúng. Muốn sửa ảnh các SP đó phải sửa tay ở admin
  hoặc xóa rồi nhập lại (đường tạo mới). Đây là quyết định thiết kế
  có từ trước (bảo vệ SP đã duyệt khỏi feed ghi đè), không phải lỗi.
- **SKU trùng trong CSV → cập nhật, không lỗi:** hàng 12 trùng SKU
  hàng 11 được phân loại UPDATE (cập nhật SP của hàng 11); trùng mã
  ngoài trong tệp được báo ở bước xem trước ("trùng mã ngoài trong
  tệp"). 6 hàng lỗi cố ý thực tế cho: 3 lỗi dữ liệu cứng (thiếu giá,
  giá âm, thiếu tên), 1 cập nhật, 1 bỏ qua (danh mục không có trong
  ánh xạ), 1 tạo không ảnh (URL hỏng, lỗi ảnh ghi riêng, SP vẫn tạo).
- **Ảnh lỗi không hỏng hàng:** hàng có URL ảnh hỏng vẫn tạo/cập nhật
  SP (không ảnh đó), lỗi ảnh đếm vào tổng lỗi của lô (lần 1: 38).
- **Xem trước báo lỗi danh mục trước khi ánh xạ:** ở bước xem trước,
  mọi hàng đều báo "chưa ánh xạ danh mục" cho tới khi admin lưu ánh
  xạ — đúng luồng UI (xem trước → ánh xạ → xác nhận → chạy).
- **`approveImportedProducts` cắt lặng id vượt 50** (Low, §2.5 B4-2):
  không nhất quán với `bulk-products.ts` (báo lỗi rõ). UI chặn ≤50
  nên không tới được qua giao diện — chỉ ghi lại, không sửa.

### 14.3 Tệp diễn tập (để dọn / kiểm lại)

- `~/workspace/day24-shots/rehearsal/rehearsal-manifest.json`
- `~/workspace/day24-shots/rehearsal/import-80.csv` (đã sửa `|`),
  `import-result.json` (lần 2), `import-result-run1.json` (lần 1),
  `orders.json` (60 mã đơn), `perf-before.log`, `perf-after.log`,
  `perf-before-table.txt`, `perf-after-table.txt`
- `~/workspace/day24-shots/flake-hunt/run-1..10.log`,
  `flake-hunt-progress.log`
- Ảnh CSV nguồn: `~/workspace/day24-shots/rehearsal/csv-images/`
  (16 tệp); ảnh SP diễn tập: `public/uploads/` (hash nội dung,
  `--delete` dọn kèm SP).
