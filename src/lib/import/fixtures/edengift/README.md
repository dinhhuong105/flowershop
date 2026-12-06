# Fixture HTML EdenGift (chỉ phục vụ test parser — KHÔNG phải dữ liệu seed)

- **Tự viết hoàn toàn** (Ngày 61, theo đặc tả Claude): cấu trúc giống trang thật
  (thẻ `<article>`, gallery `data-fancybox`, giá `₫`, nhãn "Giao nhanh")
  nhưng tên/giá/ID đều bịa, KHÔNG copy trang gốc. Bản fixture thật của ca
  trước đã xóa (vi phạm "không lưu cả trang gốc vào repo").
- `category-page1.html`: 3 thẻ — (1) đủ giá bán/gốc + ảnh + Giao nhanh;
  (2) chỉ có giá bán, tên chứa "EdenGift" (parser phải bỏ chuỗi này);
  (3) không có `<img>` (ảnh thiếu).
- `detail-mau-mot.html`: gallery 2 cỡ (1920 + 1024, cùng template — chỉ
  giữ cỡ lớn nhất), còn hàng, có đoạn "Câu chuyện…" (parser KHÔNG lấy
  mô tả — fixture cố tình giữ lại để test điều này).
- `detail-mau-hai.html`: không có gallery (rơi về `og:image`), hết hàng,
  chỉ 1 mức giá.
- Các file này KHÔNG được đưa vào DB seed; chỉ dùng để kiểm parser
  `src/lib/import/edengift.ts` đọc đúng cấu trúc.
