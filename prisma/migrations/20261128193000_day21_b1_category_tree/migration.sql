-- Ngày 21 B1: danh mục cha–con một cấp + ảnh đại diện + nổi bật.
-- Chỉ thêm cột, quay lại được (xóa cột + FK + index). Dữ liệu cũ:
-- parentId/coverImage NULL, isFeatured false.
ALTER TABLE "categories" ADD COLUMN "parentId" INTEGER;
ALTER TABLE "categories" ADD COLUMN "coverImage" TEXT;
ALTER TABLE "categories" ADD COLUMN "isFeatured" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "categories_parentId_idx" ON "categories"("parentId");
ALTER TABLE "categories" ADD CONSTRAINT "categories_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
-- ROLLBACK: ALTER TABLE "categories" DROP CONSTRAINT "categories_parentId_fkey"; DROP INDEX "categories_parentId_idx"; ALTER TABLE "categories" DROP COLUMN "parentId"; ALTER TABLE "categories" DROP COLUMN "coverImage"; ALTER TABLE "categories" DROP COLUMN "isFeatured";
