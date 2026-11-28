-- Ngày 21 A1 — đồng bộ bảng admin_two_factor với schema.prisma
-- (lệch từ Ngày 19, xem verdict Ngày 20):
-- migration Ngày 19 tạo "id" KHÔNG có DEFAULT và "updatedAt" CÓ
-- DEFAULT CURRENT_TIMESTAMP, trong khi schema.prisma khai
-- id @default(1) và updatedAt @updatedAt (không DEFAULT ở DB).
-- CHỈ THÊM/ĐỒNG BỘ — không đổi dữ liệu, không DROP cột/bảng.
-- Rollback: ALTER TABLE "admin_two_factor" ALTER COLUMN "id" DROP DEFAULT;
-- ALTER TABLE "admin_two_factor" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "admin_two_factor" ALTER COLUMN "id" SET DEFAULT 1;
ALTER TABLE "admin_two_factor" ALTER COLUMN "updatedAt" DROP DEFAULT;
