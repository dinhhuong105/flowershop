# Fixture HTML EdenGift (chỉ phục vụ test parser — KHÔNG phải dữ liệu seed)

- Nguồn: https://edengift.com.vn (tải bằng fetch qua proxy, UA trình duyệt)
- Giờ tải: 2026-12-06 ~11:34 UTC (18:34 giờ VN)
- `category-page1.html`: `https://edengift.com.vn/categories/hoa-tuoi?page=1` (24 SP)
- `detail-lang-hoa-hong-sang-tuoi.html`: `https://edengift.com.vn/products/lang-hoa-hong-sang-tuoi`
- `detail-bo-hoa-hong-khai-truong-hong-phat.html`: `https://edengift.com.vn/products/bo-hoa-hong-khai-truong-hong-phat`
- Các file này KHÔNG được đưa vào DB seed; chỉ dùng để kiểm parser
  `src/lib/import/edengift.ts` đọc đúng cấu trúc trang thật.
