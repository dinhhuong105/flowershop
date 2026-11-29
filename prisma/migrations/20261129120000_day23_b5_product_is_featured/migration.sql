-- Thêm Product.isFeatured (Ngày 23 B5): cờ "Sản phẩm nổi bật" cho khối trang chủ.
-- Chỉ thêm cột có DEFAULT (không xóa dữ liệu, quay lại được bằng DROP COLUMN).
ALTER TABLE "products" ADD COLUMN "isFeatured" BOOLEAN NOT NULL DEFAULT false;
