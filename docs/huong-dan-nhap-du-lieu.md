# Hướng dẫn nhập dữ liệu (Ngày 24 A7)

Hướng dẫn này dành cho người vận hành shop nhập dữ liệu thật lần
đầu (Part B / go-live). Làm theo đúng thứ tự dưới đây — mỗi bước
sau dùng dữ liệu của bước trước (ví dụ: sản phẩm cần danh mục và
khu vực đã có). Mọi ví dụ trong tài liệu này đều là GIẢ, chỉ để
minh họa định dạng — không dùng làm dữ liệu thật.

> Quy tắc an toàn: nhập trên môi trường local trước, kiểm tra kỹ,
> rồi mới nhập lên production. Trước khi nhập dữ liệu thật lên
> production, chụp snapshot Neon (xem `docs/van-hanh.md`). Không
> nhập dữ liệu khách hàng thật vào môi trường test.

## Thứ tự nhập

### Bước 1 — Cài đặt chung (`/admin/settings`, nhóm Chung)

Nhập trước tiên, vì tên shop/giờ làm việc hiện ở mọi trang.

- **Tên shop** (`siteName`): tên hiển thị ở tiêu đề tab, header,
  footer. Ví dụ giả: "Hoa Tươi Minh Họa".
- **Giờ làm việc**: giờ mở — giờ đóng, định dạng 24h
  (`07:30` – `21:00`). Giờ này quyết định khung giờ giao trong
  ngày ở trang thanh toán.
- **Mô tả ngắn** (nếu có): một câu giới thiệu shop, hiện ở footer
  và meta description mặc định.
- **Kiểm tra:** mở trang chủ, thấy tên shop đúng ở tiêu đề tab và
  giờ làm việc đúng ở chân trang.
- **Hoàn tác:** sửa lại trực tiếp ở cùng trang, bấm Lưu — cài đặt
  mới có hiệu lực ngay (không cần deploy lại).

### Bước 2 — Liên hệ (`/admin/settings`, nhóm Liên hệ)

- **Số điện thoại / Zalo** (`hotline`): số khách gọi/Zalo, ví dụ
  giả `0901234567`. Hiện ở header, footer, trang liên hệ.
- **Email liên hệ**: ví dụ giả `lienhe@vidu.vn`.
- **Địa chỉ shop**: địa chỉ cửa hàng, hiện ở footer.
- **Mẹo tránh lỗi:** nhập số điện thoại bắt đầu bằng 0, đủ 10 số
  (di động) hoặc 10–11 số (cố định); không nhập khoảng trắng hay
  dấu chấm giữa các nhóm số — hệ thống tự định dạng hiển thị.
- **Kiểm tra:** mở trang chủ, bấm số hotline ở header — phải là
  số vừa nhập.

### Bước 3 — Khu vực giao hàng (`/admin/shipping-zones`)

Khu vực phải có trước khi khách đặt được hàng (trang thanh toán
chặn đặt hàng khi không còn khu vực nào đang bật).

- **Tên khu vực**: ví dụ giả "Nội thành — Quận 1, 3, 5".
- **Phí giao**: số tiền đồng (VND), chỉ nhập số, ví dụ giả
  `25000`. Không nhập dấu phẩy/chấm hay chữ "đ".
- **Thứ tự hiển thị** (`sortOrder`): số nhỏ hiện trước.
- **Bật/tắt** (`isActive`): chỉ khu vực đang bật mới cho đặt hàng.
- **Mẹo tránh lỗi:** phí 0 đồng nghĩa miễn phí — chỉ đặt 0 khi
  thật sự miễn phí; khu vực ngừng phục vụ thì TẮT thay vì xóa
  (đơn cũ vẫn giữ phí đã tính).
- **Kiểm tra:** ra trang thanh toán, danh sách khu vực phải hiện
  đủ các khu vực vừa nhập, đúng phí.
- **Hoàn tác:** sửa phí/tên trực tiếp; tắt khu vực nếu nhập sai
  mà chưa muốn xóa.

### Bước 4 — Danh mục (`/admin/categories`)

- **Tên danh mục**: ví dụ giả "Hoa sinh nhật". Tên sinh ra slug
  tự động (không dấu, gạch ngang) — có thể sửa slug tay trước khi
  lưu.
- **Danh mục cha** (tùy chọn): chọn danh mục cấp 1 để tạo danh
  mục con. Tối đa 2 cấp (cấp 1 → cấp 2), không tạo cấp 3.
- **Đánh dấu nổi bật** (`isFeatured`): danh mục nổi bật hiện ở
  khối "Danh mục nổi bật" trang chủ (tối đa 6).
- **Ảnh bìa** (`coverImage`): ảnh đại diện danh mục, tải lên qua
  ô tải ảnh (xem Bước 6). Không bắt buộc — thiếu ảnh thì khối nổi
  bật dùng ảnh sản phẩm đầu tiên.
- **Mẹo tránh lỗi:** slug phải duy nhất — hai danh mục không được
  trùng slug; đổi slug sau khi đã chia sẻ link sẽ làm link cũ hỏng
  (trang admin cảnh báo trước khi lưu).
- **Kiểm tra:** mở trang chủ — danh mục nổi bật phải hiện; mở
  `/<slug-danh-mục>` — phải liệt kê sản phẩm của danh mục (kể cả
  danh mục con).
- **Hoàn tác:** sửa tên/slug trực tiếp. Xóa danh mục bị chặn khi
  còn sản phẩm bên trong — dời sản phẩm sang danh mục khác trước.

### Bước 5 — Sản phẩm (`/admin/products`)

Có hai đường: **nhập file** (nhiều sản phẩm) hoặc **nhập tay**
(một sản phẩm). Dùng nhập file khi có từ 10 sản phẩm trở lên.

#### 5a. Nhập bằng file (CSV / JSON / đường dẫn feed)

- Mở `/admin/products` → nút "Nhập sản phẩm" → chọn file hoặc
  dán đường dẫn feed.
- **Cột bắt buộc:** tên, giá (VND, chỉ số), danh mục (slug hoặc
  tên đúng như Bước 4), SKU.
- **Cột tùy chọn:** giá khuyến mãi (`salePrice`, phải nhỏ hơn
  giá), mô tả, thẻ tag (phân tách bằng dấu phẩy), thứ tự hiển thị,
  trạng thái bán (`isActive`), còn hàng (`inStock`), giao nhanh,
  nổi bật, ảnh (đường dẫn ảnh — xem Bước 6).
- **SKU phải duy nhất.** Hai dòng trùng SKU → dòng sau bị báo lỗi
  ở bước xem trước, không nhập.
- **Xem trước rồi mới nhập:** hệ thống hiện bảng xem trước, báo
  rõ dòng nào lỗi và vì sao — sửa file rồi tải lại, đừng bấm
  "Nhập" khi còn dòng lỗi.
- **Mẹo tránh lỗi:** giá nhập số nguyên đồng (ví dụ giả `750000`,
  không nhập `750.000` hay `750,000`); mô tả xuống dòng được (giữ
  nguyên trong file CSV nếu đặt trong dấu ngoặc kép); tên dài tối
  đa 160 ký tự vẫn hiển thị tốt, nhưng tên ngắn gọn dễ đọc hơn.
- **Hoàn tác lô nhập:** sau khi nhập, trang kết quả có nút "Hoàn
  tác lô này" — bấm để xóa toàn bộ sản phẩm của lô vừa nhập (kèm
  nhật ký). Chỉ hoàn tác được lô mới nhất chưa bị sửa tay.

#### 5b. Nhập tay (một sản phẩm)

- Mở `/admin/products` → "Thêm sản phẩm" → điền form → Lưu.
- Các trường giống cột file ở 5a, thêm:
  - **Ảnh:** tải lên trực tiếp trong form (xem Bước 6).
  - **Nổi bật** (`isFeatured`): tích vào ô "Nổi bật" để sản phẩm
    vào khối "Sản phẩm nổi bật" trang chủ. Lưu ý: sản phẩm đang
    Ẩn hoặc Chờ duyệt có tích nổi bật cũng KHÔNG hiện ở trang chủ
    — phải đang bán mới hiện.
  - **SEO:** tiêu đề SEO và mô tả SEO (nếu để trống, hệ thống tự
    lấy tên + mô tả sản phẩm).
- **Mẹo tránh lỗi:** slug tự sinh từ tên — kiểm tra lại slug
  trước khi lưu nếu tên có ký tự đặc biệt; giá khuyến mãi để trống
  nếu không giảm giá (đừng nhập 0).
- **Kiểm tra:** mở trang sản phẩm vừa tạo, xem đủ ảnh/giá/mô tả;
  mở trang danh mục, thấy sản phẩm trong danh sách.
- **Hoàn tác:** mở sản phẩm → Sửa → đổi lại trường sai; hoặc Xóa
  (xóa hẳn, không khôi phục — chỉ xóa khi chắc chắn).

### Bước 6 — Ảnh sản phẩm

- **Đường tải lên thật:** ảnh tải qua form sản phẩm hoặc công cụ
  nhập (đường dẫn ảnh trong file nhập phải là URL tải được, hoặc
  tải file ảnh lên trước rồi dán đường dẫn).
- **Định dạng:** JPG, PNG hoặc WebP. **Kích thước file ≤ 2 MB
  mỗi ảnh** — ảnh lớn hơn bị từ chối ở bước xem trước.
- **Số ảnh:** tối đa 8 ảnh/sản phẩm; ảnh đầu tiên là ảnh đại diện.
  Nên có ít nhất 1 ảnh — sản phẩm không ảnh vẫn bán được nhưng
  trang danh mục hiển thị kém.
- **Tỉ lệ:** ảnh vuông hoặc dọc hiển thị đẹp nhất ở thẻ sản phẩm;
  ảnh ngang rất rộng sẽ bị cắt ở khung xem trước.
- **Mẹo tránh lỗi:** đặt tên file ảnh không dấu, không khoảng
  trắng (ví dụ giả `hoa-hong-do-01.jpg`); đừng dùng ảnh chụp màn
  hình có chữ quảng cáo của shop khác.
- **Kiểm tra:** mở trang sản phẩm, xem đủ ảnh trong gallery, bấm
  từng ảnh phóng to được.

### Bước 7 — Trang chính sách (`/admin/pages`)

Các trang tĩnh khách đọc trước khi mua: chính sách đổi trả, giao
hàng, bảo mật, điều khoản.

- **Tiêu đề + slug:** slug là đường dẫn (ví dụ giả
  `chinh-sach-doi-tra` → `/chinh-sach-doi-tra`). Slug phải duy
  nhất.
- **Nội dung:** viết bằng Markdown (hỗ trợ tiêu đề, danh sách,
  in đậm). Xem trước hai cột trước khi lưu.
- **Xuất bản** (`isPublished`): chỉ trang đã xuất bản mới hiện ở
  footer và truy cập được — trang nháp không ai xem được.
- **Kiểm tra:** mở footer, bấm link trang vừa tạo, đọc lại toàn
  bộ nội dung.
- **Hoàn tác:** sửa nội dung trực tiếp; tắt xuất bản để ẩn tạm
  thay vì xóa.

### Bước 8 — SEO (`/admin/settings` nhóm SEO + từng sản phẩm/danh mục)

- **Tiêu đề trang chủ + mô tả mặc định:** ở nhóm SEO trong Cài
  đặt — hiện khi chia sẻ link trang chủ lên mạng xã hội.
- **SEO từng sản phẩm/danh mục:** trường "Tiêu đề SEO" và "Mô tả
  SEO" trong form sửa. Để trống = dùng tên/mô tả thường.
- **Mẹo:** tiêu đề SEO ≤ 60 ký tự, mô tả SEO ≤ 160 ký tự — dài
  hơn sẽ bị cắt khi hiển thị trên kết quả tìm kiếm.
- **Lưu ý:** chỉ mục tìm kiếm (indexing) TẮT cho tới khi go-live
  xong — đừng bật sớm (xem checklist go-live ở
  `docs/go-live-checklist.md`).

## Kiểm tra cuối sau khi nhập xong

1. Trang chủ: đủ 6 khối (danh mục nổi bật, sản phẩm nổi bật,
   khuyến mãi, tin mới nhất...) — không khối nào trống bất thường.
2. Trang danh mục: phân trang đúng 12 sản phẩm/trang, lọc giá +
   sắp xếp chạy.
3. Tìm kiếm: gõ tên sản phẩm có dấu và không dấu đều ra kết quả.
4. Đặt thử 1 đơn COD (môi trường local hoặc đơn `[TEST]` trên
   production theo checklist go-live) rồi hủy — kiểm tra đơn vào
   danh sách `/admin/orders`, chuông báo đơn mới kêu.
5. Mở trang thanh toán: khu vực, phương thức giao hàng, COD đều
   hiện đúng.
6. Kiểm tra trên điện thoại (360px) và máy tính (1440px): tên dài
   không vỡ thẻ, gallery không vỡ.

## Cách hoàn tác nhanh (tóm tắt)

| Nhập sai ở đâu | Hoàn tác bằng cách nào |
| --- | --- |
| Cài đặt chung / liên hệ / SEO | Sửa trực tiếp ở `/admin/settings`, bấm Lưu |
| Khu vực giao hàng | Sửa phí/tên, hoặc tắt khu vực |
| Danh mục | Sửa tên/slug; xóa chỉ khi không còn sản phẩm |
| Sản phẩm nhập file | Nút "Hoàn tác lô này" ở trang kết quả nhập |
| Sản phẩm nhập tay | Sửa trực tiếp, hoặc Xóa (không khôi phục) |
| Ảnh | Xóa ảnh trong form sửa sản phẩm, tải lại ảnh khác |
| Trang chính sách | Sửa nội dung, hoặc tắt xuất bản để ẩn tạm |
| Đã nhập lên production | Khôi phục snapshot Neon đã chụp trước khi nhập (xem `docs/van-hanh.md`) — chỉ dùng khi sai hàng loạt |
