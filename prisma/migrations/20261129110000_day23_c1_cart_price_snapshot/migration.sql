-- Ngày 23 C1: lưu giá hiển thị lúc thêm vào giỏ để cảnh báo khi giá đổi.
-- Cột nullable, không DEFAULT: dòng cũ giữ NULL (= chưa biết giá lúc
-- thêm, không cảnh báo) nên migration an toàn với dữ liệu hiện có.
ALTER TABLE "cart_items" ADD COLUMN "priceAtAdd" INTEGER;
