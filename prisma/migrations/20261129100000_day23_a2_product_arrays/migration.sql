-- Ngày 23 A2: mặc định mảng rỗng cho products.images / products.tags
-- (trước đây NULL gây 500 ở trang danh mục khi $queryRaw trả null).
-- KHÔNG đặt NOT NULL: giữ `prisma migrate diff` sạch (schema vẫn
-- khai báo cột nullable, chỉ khác DEFAULT).
ALTER TABLE "products" ALTER COLUMN "images" SET DEFAULT '{}';
ALTER TABLE "products" ALTER COLUMN "tags" SET DEFAULT '{}';
-- Chuyển các hàng NULL cũ thành mảng rỗng.
UPDATE "products" SET "images" = '{}' WHERE "images" IS NULL;
UPDATE "products" SET "tags" = '{}' WHERE "tags" IS NULL;
