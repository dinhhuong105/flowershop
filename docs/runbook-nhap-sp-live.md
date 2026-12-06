# Runbook: nhập sản phẩm lên live (Ngày 63 P4 — chỉ tài liệu)

> **KHÔNG THỰC THI cho đến khi Henry quyết định về quyền ảnh
> EdenGift** (mục `edengift-image-rights` trong "Mục đang hoãn").
> Runbook này chỉ để sẵn quy trình; mọi bước dưới đây đều làm
> trên Production nên phải có Henry đồng ý rõ trước khi chạy.

## 0. Điều kiện tiên quyết

- Henry đã quyết xong cả 2 mục chặn: quyền dùng ảnh EdenGift
  (tự chụp / xin phép / chỉ dùng ảnh đã được phép) VÀ giá khuyến
  mãi 5% (giữ nguyên hay chỉnh).
- Hai mục trên đã được gỡ khỏi danh sách `DEFERRED_ITEMS`
  (xem `src/lib/admin/deferred-items.ts`) — khi đó hàng rào kỹ
  thuật Ngày 63 P1 tự mở.
- **Gỡ mục khỏi `DEFERRED_ITEMS` phải kèm quyết định bằng văn bản
  của Henry** (ghi rõ: mục nào, quyết định gì, ngày nào) — không
  tự gỡ để "cho test xanh" hay để mở hàng rào lén. Test P2 Ngày 64
  (`src/lib/admin/import-gates.test.ts`) ghim cả 2 mục đang khóa;
  gỡ mục mà không cập nhật test thì battery FAIL, và cập nhật test
  mà không có quyết định của Henry là vi phạm quy trình.
- Đã có snapshot Neon mới ngay trước khi nhập (xem
  `docs/go-live-checklist.md` bước 9).

## 1. Kiểm hàng rào P1 trước khi nhập

Hàng rào suy ra từ `DEFERRED_ITEMS`, không phải công tắc riêng:

1. Mở `/admin` → mục "Mục đang hoãn": xác nhận cả 2 mục
   `edengift-image-rights` và `edengift-promo-price` đã KHÔNG còn
   trong danh sách.
2. Mở `/admin/products?source=review`: banner hàng rào
   (`import-gate-banner`) phải KHÔNG còn hiện; nút "Duyệt N sản
   phẩm" phải bấm được; ô "Đồng thời Hiện" phải tick được.
3. Nếu banner vẫn hiện → DỪNG, chưa nhập. Kiểm lại bước 0
   (mục chưa được gỡ khỏi code, hoặc deploy chưa lên bản mới).

## 2. Sao lưu trước khi nhập

1. Vào `/admin` → chạy sao lưu thủ công (xem
   `docs/phan-f-checklist.md`).
2. Ghi lại: giờ tạo bản sao lưu, byteSize, và 3 số live cùng thời
   điểm (số SP / số đơn / số danh mục).
3. Chỉ nhập tiếp khi `/api/health/backup` trả `{"ok":true}`.

## 3. Nhập ở trạng thái ẩn

1. Nhập qua wizard `/admin/products/import` (nguồn EdenGift hoặc
   CSV) như bình thường — SP mới nhập luôn `needsReview=true`,
   `isActive=false` (ẩn khỏi shop).
2. KHÔNG tick "Đồng thời Hiện" khi duyệt, cho đến khi kiểm xong
   bước 4.
3. Duyệt từng SP (hoặc duyệt hàng loạt — đã mở sau bước 1) rồi
   đối chiếu trong hàng đợi duyệt: tên, giá gốc, giá bán, % giảm,
   ảnh, link nguồn gốc (`sourceUrl`).

## 4. Kiểm hậu nhập (trước khi hiện bán)

- Đếm: số SP nhập = số SP trong lô; không SP nào `isActive=true`
  ngoài ý muốn.
- Mở 3–5 SP mẫu trên shop (khi còn ẩn thì xem qua trang sửa):
  ảnh hiện đúng, giá hiển thị đúng giá đã duyệt.
- Kiểm `/api/health` vẫn 200 và số SP live chưa đổi (chưa hiện
  bán thì số SP đang bán không tăng).

## 5. Hiện bán + kiểm lại

1. Bật hiện từng SP đã duyệt (hoặc Hiện hàng loạt) — lúc này
   hàng rào đã mở nên thao tác được.
2. Kiểm lại trên shop: SP mới hiện trong danh mục, tìm kiếm thấy
   tên, giá đúng.
3. Ghi lại vào nhật ký: số SP đã hiện, giờ hiện, người thực hiện.

## 6. Hoàn tác (khi nhập sai)

- **Chưa duyệt:** Từ chối (xóa) SP trong hàng đợi duyệt, hoặc
  hoàn tác cả lô tại `/admin/products/import` (nút Hoàn tác lô).
- **Đã duyệt nhưng chưa hiện:** Ẩn hàng loạt lại (`isActive=false`)
  rồi từ chối/xóa như trên.
- **Đã hiện bán:** Ẩn ngay toàn bộ lô (Ẩn hàng loạt), rồi hoàn tác
  lô hoặc xóa từng SP; đối chiếu lại số SP đang bán với số trước
  khi nhập (bước 2).
- Trường hợp xấu nhất: khôi phục từ bản sao lưu bước 2 theo quy
  trình diễn tập khôi phục (mục A — xem `docs/phan-f-checklist.md`).
