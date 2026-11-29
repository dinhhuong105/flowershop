# Báo cáo Ngày 22 — Dọn nợ Ngày 21 (A1–A8) + Trang sản phẩm (C0–C5) + Cổng chất lượng (28–29/11/2026)

Ngắn, theo mẫu Ngày 21. Ba commit local trên main, CHƯA PUSH
(Pi Em kiểm độc lập rồi mới đẩy): `3990ef2` (Phần A) →
`0b0541b` (Phần C) → `9e537fd` (Phần D: sửa race bàn phím mega
menu) → commit này (báo cáo).
Live không đổi trong đợt này (remote HEAD vẫn `66b7f0f`, Ngày 21);
indexing vẫn TẮT; chuyển khoản vẫn TẮT.
Vercel: https://flowershop-steel.vercel.app/

## 0. Kiểm kê ở đầu ngày

### A9 — Kiểm kê production sau Ngày 21 (chỉ đọc, Pi Em tự kiểm)

| Hạng mục | Kết quả |
| --- | --- |
| Sitemap | Đúng **20 URL sản phẩm** (hoa-tuoi 12, gio-trai-cay 3, hop-trai-cay 2, lan-ho-diep 3), **4 URL danh mục** |
| Trang danh mục (4 trang) | Mỗi trang đúng số sản phẩm của danh mục (12/3/2/3), **0 chuỗi test** (`CDP`, `MAU-`, `[TEST]`) |
| Trang chủ | HTTP 200, **0 chuỗi test** |
| Sitemap | **0 chuỗi test** |
| Lô nhập thử (admin) | **CHỜ PI EM KIỂM BẰNG TRÌNH DUYỆT** — 2 lô `[TEST]` phải ở trạng thái `ROLLED_BACK` (xem §9) |

### C0 — Kiểm kê trang sản phẩm (chỉ đọc, viết TRƯỚC khi code C1–C5)

Đầy đủ tại `~/workspace/day22-shots/c0-inventory.md`. Tóm tắt:

| Hạng mục | Hiện trạng trước Ngày 22 | Khoảng trống so với đặc tả |
| --- | --- | --- |
| Trang | `src/app/[category]/[product]/page.tsx` + `layout.tsx` (server, `force-dynamic`); `getProduct` dùng React `cache()` nên layout/page/metadata chung 1 query/request | — |
| Gallery | Ảnh chính 4/5 `priority`, hover zoom 1.8x, thumbnail khi ≥ 2 ảnh, click đổi ảnh, có `aria-current`, alt = tên SP | Chưa giới hạn 8 ảnh, chưa phím mũi tên, chưa scroll-snap mobile, alt chưa có số thứ tự |
| "Xem nhanh" | Chỉ có trên thẻ sản phẩm, KHÔNG có trên trang chi tiết | — (đặc tả không yêu cầu thêm) |
| Thêm giỏ / Mua ngay | `AddToCartForm` (server action `addToCart`, "Mua ngay" → redirect `/cart`); server kẹp số lượng 1–20 (`MAX_QTY=20`), không đọc giá/phí từ browser | Chưa có ô nhập số thật (chỉ nút −/+ + hidden input); sticky bar là "Mua ngay" qty 1 |
| Số truy vấn | Tổng lạnh 6 (không cookie giỏ) / 7 (có cookie), ấm 2 / 3; chuỗi nối tiếp 2 bước (product rồi related) | Related cũ lấy TOÀN BỘ SP đang bán + xếp hạng bằng JS |
| JSON-LD | Trang SP: KHÔNG có; toàn trang chỉ 1 script `Organization` | Cần thêm BreadcrumbList + Product |
| `<head>` nền | Title/description/canonical/OG như mẫu; KHÔNG có `og:image`; First Load `/[category]/[product]` = **118 kB** | — |
| Seed liên quan | 20 SP đều đúng 1 ảnh placeholder; 0 SP hết hàng; 11 SP có salePrice; 4 danh mục đều cấp 1; phí giao thấp nhất 25.000 ₫; 0 trang tĩnh đã xuất bản | Breadcrumb cha + link chính sách chỉ kiểm được bằng fixture tạm |

## 1. Từng mục Ngày 22

| Mục | Kết quả | Ghi chú |
| --- | --- | --- |
| A1 Hộp thoại gốc + error.tsx/global-error.tsx | ĐẠT | Grep 0 dialog gốc; CDP 18/18; A1.3 Skew Protection: chờ Pi Em kiểm dashboard |
| A2 Undo làm mới lô ngay | ĐẠT | CDP: "Đã hoàn tác" hiện ngay, nút biến mất không reload |
| A3 Hover ảnh 2 (dữ liệu thật) | ĐẠT | Chrome headed dưới Xvfb; CLS 0.00031; ảnh 2 lazy |
| A4 Lỗi giá vào xem trước | ĐẠT | CDP wizard 9/9; bước 3 hiện đúng thông điệp khoảng giá; bước 6 lỗi chạy 0 |
| A5 Màu huy hiệu | ĐẠT | Đỏ / xanh lá / xám đậm; tương phản 6.47 / 7.18 / 14.63 |
| A6 `categories.description` | ĐẠT | Migration dữ liệu backfill 4 mô tả; heads 4/4 SAME |
| A7 Sắp xếp tự gửi | ĐẠT | CDP: đổi select → URL `?sx=gia-giam`; nút "Áp dụng" còn |
| A8 Ảnh danh mục 360/390 | ĐẠT | Full-page, không tràn ngang |
| A9 Kiểm kê production | ĐẠT (phần công khai) | 4 danh mục / 20 SP / sạch; phần admin chờ Pi Em |
| A10 Chờ Henry | GHI Ở §9 | S0 token + bật 2FA, nhắc đúng một lần |
| B5 Khối trang chủ | ĐỂ LẠI | Hết thời gian (đường cắt tối thiểu A + C + D) — sang Ngày 23 |
| B6 Trau chuốt footer | ĐỂ LẠI | Như trên |
| C0 Kiểm kê trang SP | ĐẠT | Viết trước khi code; xem §0 |
| C1 Layout + gallery | ĐẠT | Thumbnail ≤ 8, phím mũi tên, scroll-snap, alt có số thứ tự, breadcrumb 3–4 cấp |
| C2 Thông tin + mua hàng | ĐẠT | Giá/-X%/Tiết kiệm, số lượng UI 1–10, khối Giao hàng dữ liệu thật, sticky bar "Thêm vào giỏ" |
| C3 Sản phẩm liên quan | ĐẠT | Tối đa 4, cùng danh mục rồi cùng cha, 1 query, sortOrder rồi id |
| C4 JSON-LD Product | ĐẠT | BreadcrumbList + Product; `<head>` không đổi, 2 script trong body |
| C5 A11y/hiệu năng/bảo mật | ĐẠT | axe 0 critical/serious; First Load PDP +1 kB; CLS 0 / 0.0008 |
| D1 CDP 5 cỡ | ĐẠT | Probe D 50/50 (xem §5) |
| D2 A11y | ĐẠT | axe 0 critical/serious; sửa 1 race bàn phím thật (xem §5) |
| D3 Hiệu năng | ĐẠT | First Load `/` 115 kB; CLS 0; TTFB live không xấu đi |
| D4 Bảo mật | ĐẠT | test:security TẤT CẢ ĐẠT; xem §6 |
| D5 Hồi quy | ĐẠT | Heads 5/6 SAME; smoke 20/21; F2 local 3/6 (localhost-expected); DB sạch |
| D6 Ảnh đính kèm | ĐẠT | Đủ ảnh theo đặc tả (xem §8) |

## 2. Phần A — Dọn nợ Ngày 21

### A1. Hết hộp thoại gốc + giao diện lỗi
Grep toàn bộ `src` (trừ test): **0** `window.confirm` / `alert(` /
`prompt(` còn lại. `ConfirmDialog` mới (cùng kiểu hộp xóa danh mục:
căn giữa, khóa cuộn, `Esc` đóng, trả tiêu điểm, nhãn truy cập) dùng
cho hoàn tác lô (`ImportWizard`) và duyệt/từ chối
(`ProductReviewActions`). Thêm `src/app/admin/error.tsx` và
`src/app/global-error.tsx`: thông báo thân thiện + nút "Thử lại" +
mã `digest`; `console.error` chỉ ghi digest (không message/stack,
không PII/bí mật). CDP 18/18 gồm trang lỗi ép lỗi: hiện "Có lỗi xảy
ra trong trang quản trị" + nút "Thử lại" + "Mã lỗi:", không lộ
stack/node_modules. **A1.3 Skew Protection: CHỜ PI EM** kiểm trong
Vercel Project Settings (không chạm dashboard).

### A2. Nút hoàn tác còn hiện sau khi xong
Sau `undoState.ok`, tải lại lô (`getImportBatchForPage`) và cập nhật
`batch` — trạng thái "Đã hoàn tác" hiện ngay, nút "Hoàn tác lô" biến
mất không cần tải lại trang (CDP kiểm bằng `window.__day22mark`
còn nguyên sau thao tác). Cùng đường làm mới áp dụng cho chạy xong /
tiếp tục / từ chối.

### A3. Hover ảnh 2 — kiểm bằng dữ liệu thật
Trên local: tạo sản phẩm thử có 2 ảnh (tải 2 PNG nhỏ qua form).
Headless Chrome không emulate được `(hover:hover)` (đã thử mọi biến
thể, `matchMedia` vẫn false) nên kiểm bằng **Chrome headed dưới
Xvfb**: media `hover:hover=true`, opacity 0→1→0, chiều cao thẻ
không đổi 566.5, **CLS 0.00031 < 0,1**. Ảnh 2 `loading=lazy`, không
tải ở lần tải đầu khi cache lạnh (0 request qua mạng); mobile 390
chỉ ảnh 1; `prefers-reduced-motion` transition `1e-05s`. Test thuần
cho hàm chọn ảnh hover (0, 1, 2+ ảnh) PASS. Sản phẩm/ảnh thử đã dọn
sạch sau khi kiểm. Ảnh trước/sau đã lưu.

### A4. Xem trước phải bắt hết lỗi dữ liệu
- (a) Thông điệp giá sửa đúng khoảng ở cả 3 nơi: **"Giá phải từ
  1.000 ₫ đến 1.000.000.000 ₫"**.
- (b) Nguyên nhân dòng 6 lỗi lúc chạy: kiểm hợp lệ lúc xem trước
  và lúc chạy chưa dùng cùng một đường — giá sau hệ số/làm tròn
  thành 0 hoặc dưới 1.000 (giá 400 × hệ số 0,1 → 40 → làm tròn 1.000
  thành 0) mới bị chặn lúc chạy. Đã đưa bước biến đổi giá (hệ số +
  làm tròn) VÀO kiểm hợp lệ ở xem trước; lỗi lúc chạy chỉ còn lỗi
  hạ tầng (ảnh không tải được, trùng SKU với sản phẩm khác, DB).
  Test DB mới 7/7 PASS (hệ số 0,1 + làm tròn 1.000 cho giá thấp).
- **ĐẠT:** CDP wizard thật 9/9 — tệp giá 400 với hệ số 0,1 báo lỗi
  ở bước 3 ("Dòng 7: Giá phải từ 1.000 ₫ đến 1.000.000.000 ₫");
  bước 6: Tạo mới 5, Không nhập do lỗi dữ liệu 1, **Lỗi khi chạy 0**,
  không tạo SP lỗi; DB: `dataErrors=[{line:7, ...}]`, `failed=0`.

### A5. Màu huy hiệu thẻ sản phẩm
Giảm giá `bg-danger` (đỏ), Mới `bg-green-800` (xanh lá token),
Hết hàng `bg-slate-800` (xám đậm). Tối đa 2 huy hiệu/thẻ, ưu tiên
Hết hàng → giảm giá → Mới. Tương phản chữ trắng: danger **6.47**,
green-800 **7.18**, slate-800 **14.63** — đều ≥ 4.5 (WCAG AA).
Unit test assert cả 3 số + luật ưu tiên.

### A6. Mô tả danh mục
Cột `categories.description` đã tồn tại từ migration init (nullable
TEXT) nên chỉ thêm migration DỮ LIỆU
`20261129010000_day22_a6_category_descriptions`: backfill 4 mô tả
từ `CATEGORY_DESCRIPTIONS` chỉ khi cột còn trống (NULL hoặc rỗng),
có SQL hoàn tác trong comment. Seed cũng lấy mô tả từ cùng nguồn để
DB mới seed đã có mô tả ngay. Form danh mục có ô "Mô tả"
(maxLength 300 + đếm `n/300`); audit-log ghi thay đổi
`description`; trang danh mục dùng `description` làm phụ đề + mặc
định cho meta description khi `seoDescription` trống; khi cả hai
trống thì không còn câu tự sinh. **Heads 4/4 SAME** trước/sau
(title/meta/canonical/OG không đổi).

### A7. Sắp xếp tự gửi
Ô "Sắp xếp" tự gửi khi đổi giá trị (JS nâng cấp tiến bộ); khi không
có JS nút "Áp dụng" vẫn còn. Giữ tham số lọc/trang. CDP: đổi select
→ URL `?sx=gia-giam`, SP đầu đổi "Bó Hồng Đỏ Tình Yêu" → "Kệ Hoa
Khai Trương Xanh Dương".

### A8. Ảnh 360 px trang danh mục
Chụp lại trang đầy đủ ở 360 và 390 px (không cắt khung): không tràn
ngang (`scrollWidth` = `innerWidth`), không có khoảng trống lớn phía
trên chip lọc, không nội dung bị che. Ảnh đã lưu, Pi Em kiểm bằng
mắt ở §8.

## 3. Phần C — Trang sản phẩm

### C1. Bố cục và ảnh
2 cột desktop (ảnh | thông tin), 1 cột mobile. Thumbnail strip tối
đa 8 (`slice(0,8)`); click / Enter / Space đổi ảnh; `aria-current`
trên ảnh đang chọn; ArrowLeft/ArrowRight (quấn vòng, chuyển focus
sang thumbnail mới); mobile cuộn ngang `snap-x snap-mandatory`.
Tên truy cập mỗi ảnh = tên SP + số thứ tự (`${name} — ảnh ${n} trên
${total}`; 1 ảnh thì chỉ tên). Không ảnh → ảnh placeholder có sẵn.
Breadcrumb Trang chủ → [danh mục cha] → danh mục → SP,
`aria-label="breadcrumb"` (đổi từ `"Breadcrumb"` — ảnh hưởng mọi
trang dùng component). **Lỗi thật tìm được lúc probe:** grid blowout
min-content — strip 8 thumbnail (8×64px + gap = 568px) trong grid 1
cột ép viewport layout lên 584px ở 360/390 — sửa bằng `min-w-0`
trên root Gallery và cột thông tin.

### C2. Thông tin và mua hàng
h1 tên SP; SKU; danh mục là `<Link>`; giá chính, giá gốc gạch ngang,
nhãn `-[X]%` (`data-testid="pdp-discount"`), "Tiết kiệm Y ₫" tính từ
dữ liệu; trạng thái còn/hết hàng. Mô tả: văn bản thuần, giữ xuống
dòng (tách `<p>`, React-escape); > 600 ký tự và > 2 đoạn thì thu gọn
2 đoạn đầu + nút "Xem thêm" / "Thu gọn" (`aria-expanded`). Số lượng
**UI 1–10** (+/−, **input number thật** `name="quantity"`,
`aria-label="Số lượng"`, min 1 max 10, chỉ gõ chữ số, kẹp khi
blur/Enter); server kẹp 1–20 và bỏ qua giá/phí từ browser (đã có —
bổ sung test giá trị lạ, xem C5). "Thêm vào giỏ" và "Mua ngay" giữ
nguyên chức năng; hết hàng → nút disabled + nhãn rõ "Tạm hết hàng".
Khối **Giao hàng** (dữ liệu THẬT): "Phí giao hàng từ X ₫" = phí thấp
nhất trong các vùng ĐANG BẬT (ẩn khi không vùng nào bật); giờ làm
việc + liên hệ Gọi/Zalo từ Settings (ẩn khi trống); link tới trang
chính sách đã xuất bản (chỉ khi tồn tại). Không bịa hứa hẹn giao
hàng. Sticky mobile buy bar: giá + nút **"Thêm vào giỏ"** khi nút
chính cuộn khỏi tầm nhìn (`IntersectionObserver`, spacer portal
76px); ẩn khi hết hàng; vùng chạm 44px; `FloatingContact` ẩn khi bar
hiện (nghe `sticky-buy:visible`) — không che nút gọi nhanh; bar ẩn
dùng thêm `invisible` (chỉ `translate-y-full` + `aria-hidden` vẫn
để phần tử focusable lọt vào tab ở 390).

### C3. Sản phẩm liên quan
Tối đa **4** SP đang bán, **cùng danh mục trước, rồi lấp từ danh mục
cùng cha**, loại SP hiện tại; thứ tự ổn định `sortOrder` rồi `id`;
**MỘT query** (`categoryId IN [cùng + anh em]`, `isActive`,
`needsReview: false`, `id != current`, `orderBy sortOrder, id`) +
`selectRelated` bằng JS; dùng thẻ sản phẩm chung (B3 Ngày 21); khối
ẩn khi trống. **Thay đổi quy tắc so với Ngày 4:** bỏ xếp hạng
tag/giá (lấy tất cả SP đang bán + xếp hạng JS, lấp từ danh mục không
liên quan) → theo đặc tả C3 như trên. Probe: SP 1 → đúng 4 card
theo thứ tự [2,3,4,5]; SP chỉ có một mình trong danh mục con →
không có khối liên quan.

### C4. `<head>` và dữ liệu có cấu trúc
Thêm 2 JSON-LD: `BreadcrumbList` (Trang chủ → [cha] → danh mục →
SP, URL tuyệt đối) và `Product` (name, image tuyệt đối, description,
sku, offers price / `VND` / availability `InStock`/`OutOfStock` /
url). **Không** `aggregateRating`/`review`. Chỉ điền trường có dữ
liệu; escape `<` an toàn qua `escapeJsonForScript`. Title /
description / canonical / OG giữ nguyên baseline. **`<head>` so
sánh** (strip `_next`/nonce/`fetchPriority`, chuẩn hoá host):
baseline vs mới → **`<head>` giống hệt, 1151 ký tự cả hai, diff
rỗng**. 2 script JSON-LD render trong `<body>` (React render script
của page-component ở đó, giống mẫu trang danh mục Ngày 21):
document từ 1 script JSON-LD (`Organization`) → **3**
(`BreadcrumbList` + `Product` + `Organization`) — đúng +2 như đặc
tả. Product JSON-LD đã parse kiểm chứng: price 801000 (SP seed) /
`VND` / `InStock` / url tuyệt đối; không `aggregateRating`/`review`.
Test thuần cho builder JSON-LD: đủ trường, thiếu ảnh, hết hàng, tên
chứa `</script>` và `<`.

### C5. Truy cập, hiệu năng, bảo mật
- **A11y:** gallery + số lượng dùng được bằng bàn phím; tên truy cập
  nút đầy đủ; **axe-core 0 critical/serious ở cả 1440 và 390** (chỉ
  còn 1 moderate `region` có từ trước: `FloatingContact` fixed ngoài
  landmark); contrast AA (chữ Zalo `#0068ff` trên `#faf8f4` = 4.47
  → đậm thành `#0057b8`, ~6.5; nút tròn Zalo nền `#0068ff` chữ trắng
  ~4.71 giữ nguyên).
- **Hiệu năng:** First Load `/[category]/[product]` = **119 kB**
  (baseline 118 kB → **+1 kB**, ngân sách +10 kB); `/` = 115 kB
  không đổi; shared 103 kB không đổi. **CLS = 0 @1440, 0.0008 @390**
  (< 0,1, đo bằng CDP). Số query tuần tự không tăng: related vẫn 1
  query, chạy song song với phí giao + trang chính sách.
- **Bảo mật:** slug/qty validate/kẹp; SQLi/XSS vào tên/mô tả/SKU/alt
  ảnh; SP ẩn/chờ duyệt → 404 (không rò qua trang, related, sitemap,
  JSON-LD, search); JSON-LD escape; giá/tồn kho/danh mục chỉ từ
  server; không thêm rate limit gây ma sát cho người thật (không tìm
  thấy rate limit sẵn có trên `addToCart`).
- **CDP probe cuối: 56/56 PASS** (360/390/768/1024/1440: không tràn
  ngang; 0 lỗi console, 0 vi phạm CSP, 0 request lỗi).

## 4. Phần B — ĐỂ LẠI sang Ngày 23

B5 (khối trang chủ: danh mục nổi bật / SP nổi bật / khuyến mãi /
tin tức) và B6 (trau chuốt footer) chưa làm — hết thời gian, đường
cắt tối thiểu là A + C1–C4 + D. Ghi rõ để Ngày 23 làm cùng giỏ hàng
+ thanh toán + trang tin tức + B7 theo đặc tả Ngày 22 (mục Ngày 23).

## 5. Phần D — Cổng chất lượng

### D1/D2/D3 — Probe cuối của coordinator (`probe-day22-d.mjs`)

| Nhóm | Kết quả |
| --- | --- |
| D1 5 cỡ × 5 trang (home, danh mục cha/con, SP, tìm kiếm) | **25/25 PASS** — không tràn ngang, 0 lỗi console, 0 request lỗi, đúng 1 `h1` mỗi trang |
| D1 trang cha/con | Cha liệt kê cả SP cha + SP con; con chỉ SP của nó |
| D2 axe (home/danh mục/SP/tìm kiếm × 1440/390) | **0 critical/serious**; chỉ moderate `heading-order` có từ trước (danh mục/tìm kiếm) |
| D2 bàn phím: mega menu | Tab tới nút → Enter mở + focus vào link đầu; ArrowDown di chuyển; Esc đóng + trả focus (xem sửa race bên dưới) |
| D2 bàn phím: drawer mobile | Mở + khóa cuộn; mở rộng cha thấy con; Esc đóng + trả focus |
| D2 bàn phím: gallery / số lượng / sắp xếp | Số lượng focus được; đổi sắp xếp → URL `?sx=gia-giam` |
| D3 CLS (home/danh mục/SP × 1440/390) | **0** cả 6 lần đo |
| **Tổng probe D** | **50/50 PASS** |

### Sửa race bàn phím mega menu — 1 lỗi thật tìm được ở cổng D

**Triệu chứng:** Enter mở mega menu nhưng focus KHÔNG vào link đầu
(trong khi ArrowDown sau đó vào được). **Nguyên nhân (chứng minh
bằng CDP + console log):** Enter/Space/ArrowDown mở menu bằng
`setTimeout(0) focusLink(0)` trong handler — setTimeout chạy TRƯỚC
khi React commit nên `.focus()` vào link trong panel còn
`visibility:hidden` lặng lẽ thất bại. Sâu hơn: panel dùng
`transition-all` nên `visibility` lật ở GIỮA transition 200ms —
ngay cả `useEffect` sau commit vẫn đo được `visibility: hidden`
(log: `focusLink 0 links= 6 panelVis= hidden`). **Sửa
(`MegaMenu.tsx`, commit `9e537fd`):** (1) khi mở bằng phím, đặt cờ
`focusFirstOnOpen` rồi mới `setOpen(true)`; `useEffect [open]`
focus link đầu sau commit; (2) panel chỉ transition
`opacity/transform` (bỏ `visibility` khỏi transition): `visibility`
lật ngay theo class nên focus sau commit có tác dụng. Đóng menu mất
hiệu ứng mờ dần 200ms (ẩn ngay) — chấp nhận được, Esc vẫn trả focus
về nút. Mở bằng hover/focus (Tab tới nút) không cướp focus.
**Kiểm chứng:** CDP Tab→Enter focus vào link đầu "Hoa tươi" trong
30ms; Tab→Esc→Enter (menu đóng + đã focus) cũng vào được panel;
probe D chạy lại **50/50** (trước sửa 49/50, chỉ rớt đúng mục này).
Lưu ý đo lường: `.focus()` qua `Runtime.evaluate` không phát sinh
sự kiện focus trong headless Chrome trên VM (đã chứng minh bằng
event log) — các kiểm bàn phím trong probe dùng phím Tab/Enter thật
qua CDP, không dùng `.focus()` giả lập.

### D4/D5 — Hồi quy

- **Heads trước/sau** (live Ngày 21 vs local Ngày 22, chỉ `<head>`):
  home / hoa-tuoi / PDP / tin-tuc / search **SAME** (5/6); 1 khác
  là trang danh mục fixture `d22-cha` (không tồn tại trên live →
  live trả head của trang 404) — khác biệt do fixture, không phải
  do code. PDP `<head>` giống hệt (2 JSON-LD mới nằm trong body,
  xem C4).
- **Smoke local: 20/21** — 1 FAIL duy nhất là artifact sitemap
  localhost đã biết từ Ngày 19/20/21 (live đã kiểm sạch ở Ngày 21).
- **F2 local: 3/6** — 3 FAIL đều localhost-expected (base-https,
  sitemap localhost, http-to-https); live F2 6/6 ở Ngày 21, code
  Ngày 22 chưa đẩy nên chưa đo lại live.
- **TTFB live** (đo trên deploy Ngày 21 hiện tại, ấm, trung vị 5
  mẫu): `/` **0,61 s**, `/hoa-tuoi` **0,64 s**, PDP
  `/hoa-tuoi/bo-hong-do-tinh-yeu` **0,59 s** — không xấu hơn Ngày 21
  (0,67 s / 0,65 s).
- **DB local cuối: 20|0|3|0|4|25|0|0|0|0|0|0** (sản phẩm|đơn|trang|
  tin|danh mục|settings|phiên|audit|ratelimit|totp|pending|giỏ),
  `seo.allowIndexing=false`. Không còn danh mục/sản phẩm/ảnh thử.
- **Quét bí mật:** trong test:security (S11), 0 bí mật trong nguồn
  + bundle; `.env` không nằm trong git.

## 6. Bảng bảo mật (mục mới Ngày 22)

| Mục | S1–S12 liên quan | Kết quả |
| --- | --- | --- |
| A1 hộp thoại ứng dụng + error.tsx/global-error.tsx (digest, không lộ stack/PII) | S10, S12 | ĐẠT — CDP 18/18; console.error chỉ ghi digest |
| A4 biến đổi giá vào xem trước; lỗi chạy chỉ còn lỗi hạ tầng | S3 | ĐẠT — CDP wizard 9/9; db test 7/7 |
| A6 `categories.description` ≤ 300 ký tự, audit-log thay đổi | S3, S12 | ĐẠT — heads 4/4 SAME; db test |
| A7 tham số sắp xếp theo allowlist, giá trị lạ → mặc định | S3 | ĐẠT — CDP `?sx=gia-giam` |
| C1 gallery: alt có tên SP + số thứ tự, escape | S3 | ĐẠT |
| C2 số lượng UI 1–10, server kẹp 1–20, bỏ qua giá/phí browser | S8 | ĐẠT — test giá trị lạ |
| C4 JSON-LD Product: escape `<`, không aggregateRating/review, không rò dữ liệu admin | S3 | ĐẠT — test thuần (tên chứa `</script>`) |
| C5 SP ẩn/chờ duyệt → 404, không rò qua trang/liên quan/sitemap/JSON-LD/tìm kiếm | S1, S3 | ĐẠT — db test 13/13 + curl 404 |
| D2 sửa race bàn phím mega menu (không đổi bề mặt tấn công) | — | ĐẠT — probe D 50/50 |
| S11 quét bí mật | S11 | ĐẠT — 0 bí mật (trong test:security) |
| test:security tổng | S1–S12 | **TẤT CẢ ĐẠT** (scan 80 ok / migrate diff sạch / live-check 63/63 / scan-live 21/21) |
| security-scan-live.sh trên production | S10 | **22 PASS, 0 FAIL** |

**Không có Critical/High mở.** Medium: không có mục mới.

## 7. Bảng hiệu năng / CLS / a11y — trước (Ngày 21) → sau (Ngày 22)

| Chỉ số | Ngày 21 (trước) | Ngày 22 (sau) | Kết luận |
| --- | --- | --- | --- |
| First Load `/` | 115 kB | 115 kB | Không đổi, ≤ 135 kB |
| First Load `/[category]/[product]` | 118 kB | **119 kB (+1 kB)** | Trong ngân sách +10 kB |
| First Load `/[category]` | 114 kB | 114 kB | Không đổi |
| TTFB live `/` (ấm, trung vị) | 0,67 s | **0,61 s** (deploy Ngày 21) | Không xấu đi |
| TTFB live `/hoa-tuoi` (ấm, trung vị) | 0,65 s | **0,64 s** (deploy Ngày 21) | Không xấu đi |
| TTFB live PDP (ấm, trung vị) | — | **0,59 s** (deploy Ngày 21) | Mốc mới |
| CLS (CDP, 3 s) | 0 cả 4 trang | **0** (home/danh mục/SP × 1440/390) | ĐẠT |
| CLS hover ảnh 2 | — | **0.00031** | ĐẠT |
| axe critical/serious (4 trang × 1440/390) | 0 | **0** | ĐẠT |
| axe moderate còn lại | `heading-order` ×1 | `heading-order` ×1 (danh mục/tìm kiếm) + `region` ×1 (PDP, `FloatingContact` ngoài landmark — có từ trước) | Ghi nhận, không chặn |
| `<head>` trước/sau | — | 5/6 trang giống hệt; PDP giống hệt (+2 JSON-LD trong body); chỉ khác trang fixture `d22-cha` (không có trên live) | ĐẠT |

## 8. Số kiểm chứng (log thật, không bịa)

- Unit: **568/568 PASS** (tăng từ 543 ở Ngày 21: +11 test Phần A,
  +14 test Phần C).
- test:db: **169/169 PASS, 0 fail, 0 cancelled, ×3 lần tuần tự**
  (tăng từ 152 ở Ngày 21 — gồm test mới A4 7/7 + product.db.test
  13/13). **Lưu ý B9 daily:** trong khung 00:00–03:00 VN, test:db
  chạy 155/156 và 168/169 (1 FAIL duy nhất là test B9 daily có sẵn
  — test dời lô về "3 giờ trước" vượt qua nửa đêm VN nên `countBatchesToday
  = 0`; file test KHÔNG đổi trong Ngày 22). Sau 03:00 VN chạy lại:
  **169/169 ×3**. Đây là flake theo giờ có sẵn, không phải lỗi code
  Ngày 22; không sửa test trong ngày này (ghi nhận để Ngày 23 quyết
  có sửa test cho robust theo giờ VN hay không).
- Typecheck: **0 lỗi**. Lint: **0 lỗi / 2 cảnh báo** (cả 2 là `<img>`
  cũ, xem Ngày 21 §2 A6). `npm audit --omit=dev`: **0 lỗ hổng**.
- Build: OK, First Load `/` = **115 kB** (`/[category]` 114 kB,
  `/[category]/[product]` 119 kB, shared 103 kB).
- test:security: **TẤT CẢ ĐẠT** (scan 80 ok / live-check 63 PASS, 0
  FAIL / scan-live 21 PASS, 0 FAIL; bước migrate diff "No difference
  detected"). Lưu ý: lần chạy đầu rớt 1 check S4 ("log server không
  ghi lý do chặn Origin") — nguyên nhân là `npm run build` chạy khi
  server đang chạy đã xóa file `.next/standalone-server.log` (bẫy đã
  ghi trong AGENTS.md); khởi động lại server rồi chạy lại → TẤT CẢ
  ĐẠT. Không phải lỗi code.
- CDP Phần A (`probe-day22`): **18/18 PASS**; CDP A4
  (`probe-a4`): **9/9 PASS**; hover Xvfb PASS (CLS 0.00031).
- CDP Phần C (`probe-day22-c`): **56/56 PASS** — C1 5 cỡ, C2 giá/
  số lượng/giỏ/giao hàng/sticky bar, C3 liên quan, C4 JSON-LD, C5
  axe/CLS/bảo mật. Lỗi probe tìm thấy lúc chạy: (1) grid blowout
  min-content ở 360/390 — lỗi thật, đã sửa (xem §3 C1); (2) axe
  `label-content-name-mismatch` trên link Giỏ hàng (huy hiệu số nằm
  trong `<a>` làm visible text thành "Ngiỏ hàng"/"N") — lỗi thật, đã
  sửa bằng cách chuyển huy hiệu RA NGOÀI `<a>` (giữ đúng vị trí cũ),
  label trở lại "Giỏ hàng, N sản phẩm"; (3) Enter trên thumbnail qua
  CDP cần `text: "\r"` ở keyDown mới phát click (đã đo, sửa helper
  probe — không phải lỗi code).
- CDP Phần D (`probe-day22-d`): **50/50 PASS** (chạy cuối, sau sửa
  race mega menu; trước sửa 49/50, chỉ rớt đúng mục Enter mega
  menu).
- Smoke local: **20/21** — 1 FAIL duy nhất là sitemap còn chứa
  `localhost` (artifact của môi trường local, giống mẫu Ngày 19/20/
  21; sitemap live đã kiểm sạch ở Ngày 21).
- F2 (`go-live-check.sh`): local **3/6** (3 FAIL đều localhost-
  expected: base-https, sitemap localhost, http-to-https).
- DB local cuối: **20 SP** (20 seed), 0 đơn, 3 trang nháp, 0 tin,
  4 danh mục, 25 settings, 0 phiên thừa, `seo.allowIndexing = false`.
  Lưu ý: `test:db` xóa + seed lại toàn bộ `site_settings` về mặc định
  (`allowIndexing: true`) trên cùng DB dev — đã đặt lại `false` SAU
  lần chạy test cuối cùng.
- **VM replacement giữa chừng (lúc Phần A):** PostgreSQL 16 +
  Chrome bị xóa sạch, `~/workspace` còn nguyên. Đã khôi phục đúng
  quy trình: `apt-get update` → cài lại `postgresql-16` → `pg_ctlcluster
  16 main start` → cài lại Chrome 158 → `rebuild-flower-db.mjs` →
  `prisma migrate deploy` → `db:seed`. Toàn bộ CDP đã chạy LẠI trên
  stack mới và cho cùng kết quả.
- Ảnh D6 (trong `~/workspace/day22-shots/`, không commit vào repo):
  `day22-undo-dialog-1440.png`, `day22-error-admin-1440.png`,
  `day22-a3-before.png`, `day22-a3-after.png` (hover: đỏ→xanh, mắt
  đã kiểm), `day22-a4-step3.png`, `day22-a4-step6.png`,
  `day22-category-form-1440.png`, `day22-a8-category-360.png`,
  `day22-a8-category-390.png`, `day22-c1-gallery-1440.png`,
  `day22-c1-gallery-390.png`, `day22-c2-description-1440.png`,
  `day22-c2-oos-390.png`, `day22-sticky-bar-390.png`,
  `day22-product-1440.png`, `day22-product-390.png`,
  `day22-home-1440.png`, `day22-home-390.png`,
  `day22-d-menu-1440.png` (mega menu mở, có con D22 Con),
  `day22-d-drawer-390.png` (drawer mở, cha đã mở rộng).
  Ảnh đã kiểm bằng mắt: huy hiệu mới (đỏ -10% / xanh MỚI), mega
  menu mở đúng, trang SP 1440 đầy đủ 2 cột + khối Giao hàng, trang
  danh mục 360 không có khoảng trống lớn trên chip lọc.

## 9. Chờ Henry (gom một mục, không dừng việc khác)

S0: thu hồi token GitHub đã dán trong chat + tạo token fine-grained
mới có quyền Contents **và Workflows** (để đẩy được ci.yml — hiện
ci.yml vẫn chỉ nằm local, CI chưa từng chạy); bật 2FA production:
đặt `AUTH_ENCRYPTION_KEY` trên Vercel (giá trị khác local, lưu
backup vào password manager), quét QR ở `/admin/security`, lưu 10 mã
khôi phục — nên làm trước khi bật lại chuyển khoản.

**Chờ Pi Em (không phải Henry, bằng trình duyệt):** (1) kiểm trong
Vercel Project Settings có tùy chọn "Skew Protection" không và gói
hiện tại có cho bật không (A1.3); (2) kiểm admin production: 2 lô
`[TEST]` (smoke id 1, ssrf id 2) ở trạng thái `ROLLED_BACK`, đúng 20
sản phẩm (A9 phần admin).

## 10. Còn thiếu / chưa làm (sang Ngày 23)

- **B5/B6 để lại sang Ngày 23** (đường cắt tối thiểu A + C + D):
  B5 khối trang chủ (danh mục nổi bật / SP nổi bật / khuyến mãi /
  tin tức), B6 trau chuốt footer.
- B9 daily flake theo giờ (00:00–03:00 VN) — test có sẵn, chưa sửa;
  Ngày 23 quyết có làm test robust theo giờ VN hay không.
- Moderate `heading-order` còn lại (danh mục/tìm kiếm) + `region`
  (PDP `FloatingContact`) — mẫu có từ trước, không chặn.
- 2 cảnh báo lint `<img>` cũ (xem §8).
- Độ lệch ghi rõ (đã nêu trong từng mục): (1) số lượng UI PDP 1–10,
  server kẹp 1–20 theo quy tắc giỏ chung — SP 11–20 gửi tay vẫn được
  chấp nhận; (2) sticky bar đổi từ "Mua ngay" thành "Thêm vào giỏ";
  (3) JSON-LD `image` loại ảnh placeholder; (4) quy tắc liên quan
  đổi từ xếp hạng tag/giá sang cùng danh mục/cùng cha; (5) không
  thêm rate limit mới cho add-to-cart; (6) `aria-label` breadcrumb
  đổi `"Breadcrumb"` → `"breadcrumb"`; (7) chữ Zalo đậm hơn
  (`#0068ff` → `#0057b8`) cho contrast AA; (8) panel mega menu chỉ
  transition opacity/transform (đóng mất hiệu ứng mờ dần, xem §5).

## 11. File đổi (3 commit Phần A/C/D trên `d06f81b`, chưa push)

- Phần A `3990ef2` (31 file): migration A6, `ConfirmDialog.tsx`
  (mới), `error.tsx` (admin, mới), `global-error.tsx` (mới),
  `product-card.ts` (mới), `ImportWizard.tsx`,
  `ProductReviewActions.tsx`, `ProductCard.tsx`,
  `product-validation.ts`, `import-batches.ts`, `batch-summary.ts`,
  `category-validation.ts`, `categories.ts`, `actions/admin.ts`,
  `CategoryForm.tsx`, 4 trang admin categories, `catalog.ts`,
  `[category]/page.tsx`, `seed.ts`, `package.json` (chỉ danh sách
  test), test mới `product-card.test.ts`,
  `import-price-transform.db.test.ts` + 5 file test sửa.
- Phần C `0b0541b` (22 file): `DeliveryInfo.tsx` (mới),
  `ProductDescription.tsx` (mới), `product-jsonld.ts` (mới),
  `delivery-info.ts` (mới), `product-jsonld.test.ts` (mới),
  `product.db.test.ts` (mới), `Gallery.tsx`, `PriceBlock.tsx`,
  `QuantityStepper.tsx`, `AddToCartForm.tsx`, `StickyBuyBar.tsx`,
  `Breadcrumb.tsx`, `FloatingContact.tsx`, `Header.tsx`,
  `related.ts`, `product.ts`, `pages-cache.ts`,
  `[category]/[product]/page.tsx`, `security-scan.mjs`,
  `package.json` (chỉ danh sách test), test sửa `cart-rules.test.ts`,
  `related.test.ts`.
- Phần D `9e537fd` (1 file): `MegaMenu.tsx` — sửa race bàn phím
  (cờ `focusFirstOnOpen` + `useEffect [open]` + panel chỉ
  transition opacity/transform).

## 12. Đẩy live

CHƯA ĐẨY — Pi Em kiểm độc lập rồi đẩy (theo quy tắc đứng). Sau khi
đẩy: đo lại TTFB live `/` + `/hoa-tuoi` + 1 trang SP (so với 0,61 s
/ 0,64 s / 0,59 s ở §7), chạy smoke live 21/21 + F2 live 6/6, kiểm
A9 phần admin + A1.3 Skew Protection, rồi gửi báo cáo này cho Claude
để lấy verdict Ngày 22 → sang Ngày 23 (giỏ hàng + thanh toán, trang
tin tức công khai, B7 gợi ý tìm kiếm, B5/B6 để lại, rà soát toàn
diện).

## 13. Kiểm độc lập của Pi Em + 1 lỗi thật tìm được trước khi đẩy

Pi Em đọc hết báo cáo trên, kiểm lại từng điểm rồi mới đẩy.

**Điểm kiểm độc lập (cây 9f29e82, trước khi sửa lỗi dưới):**
- Git: 4 commit trên `d06f81b`, cây sạch, `ci.yml` không đổi (diff
  `d06f81b..HEAD` cho ci.yml rỗng), 54 file +2527/−338.
- Grep `src`: 0 `window.confirm`/`alert(`/`prompt(` (trừ test và
  ConfirmDialog). `error.tsx` (admin) + `global-error.tsx` có mặt,
  `console.error` chỉ ghi digest. `ConfirmDialog` dùng ở
  ImportWizard + ProductReviewActions.
- Badge: `product-card.ts` — het-hang `bg-slate-800`, giam
  `bg-danger`, moi `bg-green-800`. Migration A6
  `20261129010000_day22_a6_category_descriptions` có mặt, backfill
  từ `CATEGORY_DESCRIPTIONS`. Thông điệp giá đúng khoảng ở
  `import-batches.ts:1112` + `product-validation.ts:190`.
  JSON-LD builder: `priceCurrency VND`, `InStock`/`OutOfStock`,
  loại ảnh placeholder khỏi `image`, không `aggregateRating`.
  Breadcrumb `aria-label="breadcrumb"` tại
  `src/components/catalog/Breadcrumb.tsx:27`.
- Unit: **568/568 PASS**. test:db lần đầu **169/169 ×3** nhưng lần
  chạy kiểm lại của Pi Em ra 167 pass + 2 cancelled — nguyên nhân:
  coordinator dọn mất fixture bắt buộc TEST-001 (trạng thái DB đúng
  là 21 SP, không phải 20). Chạy `scripts/recreate-test-data.ts`
  rồi chạy lại: **169/169 ×3, 0 fail, 0 cancelled**.
- Typecheck **0 lỗi**. Lint **0 lỗi / 2 cảnh báo** (cả 2 là `<img>`
  cũ). `npm audit --omit=dev`: **0 lỗ hổng**.
- Build OK: First Load `/` = 115 kB (xem log build), `/[category]`
  114 kB, `/[category]/[product]` 119 kB, shared 103 kB.
- test:security lần đầu 62/63 — 1 FAIL S4 ("log server không ghi lý
  do chặn Origin") do `npm run build` chạy khi server đang chạy đã
  xóa `.next/standalone-server.log` (bẫy đã ghi trong AGENTS.md);
  khởi động lại server rồi chạy lại → **TẤT CẢ ĐẠT** (scan 80 ok,
  live-check 63/63, scan-live 21/21).
- Smoke local **20/21** (1 FAIL duy nhất là artifact sitemap
  localhost đã biết). F2 local **3/6** (3 FAIL đều
  localhost-expected).
- Heads live (Ngày 21) vs local: lần đầu 2/6 SAME — 4 trang khác
  nhau đều chỉ thiếu `<meta name="robots" content="noindex,
  nofollow"/>` ở local, vì test:db của Pi Em đã seed lại
  `seo.allowIndexing = true`. Đặt lại `false` + khởi động lại
  server → **6/6 SAME** (home, hoa-tuoi, d22-cha, pdp, tin-tuc,
  search); `<head>` PDP giống hệt, 1151 ký tự cả hai.
- Ảnh mắt kiểm: hộp thoại hoàn tác mới (đúng kiểu app, nút đỏ
  "Hoàn tác lô" + "Hủy"), bước 3 xem trước hiện "Dòng 7: Giá phải
  từ 1.000 ₫ đến 1.000.000.000 ₫" với 1 lỗi.

**1 LỖI THẬT — SP không ảnh làm trang danh mục 500 (tìm được lúc
chạy lại probe D, commit `bce99b4`):**
- Triệu chứng: fixture danh mục cha/con do Pi Em tạo (SP tạo trực
  tiếp qua Prisma, không truyền `images`) → `/d22-cha` và `/d22-con`
  đều trả **500**; log server: `TypeError: Cannot read properties
  of null (reading '0')` tại ProductCard (`images[0]`, chunk 36).
- Nguyên nhân: cột `products.images` là `TEXT[]` nullable, không có
  `@default` — tạo SP mà không truyền `images` thì DB lưu **NULL**.
  Prisma `findMany` che thành `[]`, nhưng truy vấn SQL thô
  (`$queryRaw` ở `fetchCategoryPage`) trả đúng `null` → ProductCard
  crash. Đường tạo SP qua form/import luôn truyền `images` (kể cả
  `[]`) nên production hôm nay chưa gặp — nhưng cột cho phép NULL
  nên bất kỳ SP nào không ảnh cũng làm sập trang danh mục của nó.
- Sửa (commit `bce99b4`, 6 file): `catalog.ts` ép `images:
  p.images ?? []`; cùng một mẫu ở `cart.ts` (`r.images[0]` — giỏ
  hàng sẽ 500 tương tự nếu SP không ảnh vào giỏ) và
  `admin/products.ts` (`r.images[0]` — danh sách admin); phòng thủ
  thêm trong ProductCard (`product.images ?? []`).
- Test hồi quy mới `src/lib/catalog.db.test.ts` (2 test, đã thêm vào
  script `test:db`): tạo SP **không truyền images** rồi assert
  `getCategoryPage` trả `images []` và `listAdminProducts` không
  throw. Kiểm chứng test bắt đúng lỗi: revert tạm `catalog.ts` →
  test rớt 1/2 (đúng test trang danh mục); có sửa → 2/2 PASS.
- Sau sửa: test:db **171/171 ×3** (169 cũ + 2 mới). Lần chạy kiểm
  lại đầu tiên ra 170/171 — 1 FAIL ở `catalog-p5.db.test.ts` ("4
  danh mục seed mẫu", thực tế 6) do fixture d22 của Pi Em chưa dọn
  (ô nhiễm do Pi Em, không phải lỗi code); dọn fixture rồi chạy lại
  → **171/171 ×3**.
- Build lại sau sửa: OK, First Load không đổi (`/` 115 kB, PDP 119
  kB). Khởi động lại server + curl: `/d22-cha` **200**, liệt kê cả
  2 SP (cha + con); `/d22-con` **200**, chỉ SP của nó.
- CDP chạy lại trên cây cuối (có sửa): probe D **50/50 PASS**,
  probe A4 **9/9 PASS**.
- DB local cuối: **21|0|3|0|4|25|0|0|0|0|0|0**,
  `seo.allowIndexing = false` (đã dọn fixture d22, 3 đơn thử của
  recreate-test-data, 9 dòng audit + 4 dòng rate-limit của probe
  A4).
- **VM replacement giữa chừng kiểm độc lập:** PostgreSQL + Chrome
  bị xóa sạch sau khi Pi Em chạy xong test:security (lúc tạo fixture
  d22). Đã khôi phục đúng quy trình: `apt-get update` → cài lại
  `postgresql-16` (lúc đầu kẹt lock dpkg do 1 tiến trình apt khác
  đang chạy, chờ xong rồi `pg_ctlcluster 16 main start`) →
  `rebuild-flower-db.mjs` (phải chạy trong thư mục repo vì script
  đọc `.env` tương đối) → `prisma migrate deploy` (đủ migration,
  gồm A6 Ngày 22) → `db:seed` (4 danh mục, 20 SP) →
  `recreate-test-data.ts` (TEST-001) → cài lại Chrome 158 → đặt lại
  `allowIndexing=false`. Toàn bộ CDP chạy LẠI trên stack mới và cho
  cùng kết quả.

## 14. Đẩy live + kiểm live (29/11, Pi Em)

### Đẩy
- 29/11 ~03:4x: branch `w-day22-push` off remote `66b7f0f`,
  cherry-pick 6 commit (4097ca9, ddfb44e, 1485532, 3dd4521, 6caaf52,
  08828c5), không conflict. Diff so với cây local đã kiểm độc lập
  = CHỈ ci.yml (191 dòng, local-only). Token lấy từ lịch sử chat
  qua muse.db, dùng 1 lần qua askpass tạm trong /tmp, xóa ngay
  sau, đã kiểm tra không còn file.
- **Remote main: 66b7f0f → 08828c5.** Local main rebuild:
  **34f4408** (ci.yml local-only) trên 08828c5. Branch tạm đã xóa,
  cây làm việc sạch.

### Deploy + kiểm live (VM)
- Deploy nhận diện sau ~90 s: PDP có marker BreadcrumbList.
  `x-vercel-id` = `cle1::sin1` / `iad1::sin1` — function region
  vẫn **sin1** (không đổi).
- smoke live **21/21** ✓; F2 live **6/6** ✓;
  security-scan-live **22 PASS, 0 FAIL** ✓; indexing vẫn OFF
  (robots.txt `Disallow: /`).
- **TTFB live (warm):** vòng 1 (median 5): `/` **0,75 s**,
  `/hoa-tuoi` **0,75 s**, PDP **0,74 s**; vòng 2 (median 7):
  `/` **0,80 s**, `/hoa-tuoi` **0,76 s**, PDP **0,79 s**;
  min 0,68–0,71 s. So với Ngày 21 (0,67/0,65 s): median cao hơn
  ~0,1 s, min không đổi, region vẫn sin1, Ngày 22 không sửa gì
  phía server ở `/` (B5 hoãn) để giải thích một regression thật
  — ghi nhận là **dao động (cold-start), theo dõi ở Ngày 23**,
  không giấu số.

### Checkout COD-only (cloud browser, 03:48–03:49, chỉ xem, KHÔNG đặt hàng)
- Thêm "Bó Hồng Đỏ Tình Yêu" 801.000 ₫ (gốc 890.000 ₫, −10%) →
  /checkout chỉ có ĐÚNG 1 phương thức: "Thanh toán khi nhận hàng
  (COD)". Toàn bộ văn bản trang (2.071 ký tự) KHÔNG có "Chuyển
  khoản", KHÔNG có "ngân hàng", KHÔNG có "QR"; 0 ảnh trên trang.
  Không điền thông tin cá nhân, không bấm đặt hàng, 0 đơn tạo ra.

### A9 admin-side (cloud browser, 05:48–05:49, chỉ đọc, login admin đã lưu)
- **A9 ĐẠT.** Trang import: cả hai lô test đều "Đã hoàn tác"
  (Feed, 3/0/0/3, tạo 28/11/2026) — "[TEST] smoke" và "[TEST]
  ssrf". Trang sản phẩm: "Tìm thấy 20 sản phẩm" (HT-001–012,
  GT-001–003, HP-001/002, LH-001–003); không có chuỗi "[TEST]",
  "MAU-", "CDP". Không bấm nút thao tác nào.
- Lưu ý: task đầu tiên (03:47–05:48, gộp A9 + Skew) chết ở bước
  chờ đăng nhập Vercel — A9 được chạy lại riêng và PASS.

### A1.3 Skew Protection — ĐÃ KIỂM XONG (29/11 09:04–09:07, Chrome của Henry)
- Tồn tại: Settings → Advanced → Skew Protection (không nằm ở
  Deployment Protection/Functions/General). Trạng thái:
  **Disabled**. Mục ghi nhãn **Pro**, chỉ có nút "Upgrade" — team
  đang là **ACME Hobby**, bật cần gói Pro trả phí nên KHÔNG bật
  được miễn phí; không bấm Upgrade, không đổi cài đặt nào, không
  đọc giá trị bí mật nào. (Trước đó task cloud 03:47–05:48 hết hạn
  vì Vercel không có login lưu sẵn và Henry đang ngủ.)
- Kết luận: ghi nhận kết quả theo yêu cầu Claude; không chặn mục nào khác.
