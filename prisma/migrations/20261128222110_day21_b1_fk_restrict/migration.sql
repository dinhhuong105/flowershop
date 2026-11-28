-- Ngày 21 B1 sửa: FK parentId phải là ON DELETE RESTRICT theo đặc tả
-- (migration B1 dùng SET NULL — xóa cha bằng SQL thô sẽ lặng lẽ đẩy
-- con lên cấp 1 thay vì bị chặn; kiểm ứng dụng vẫn chặn, nhưng DB
-- phải chặn ở tầng cuối). Chỉ đổi ràng buộc, không đổi dữ liệu.
ALTER TABLE "categories" DROP CONSTRAINT "categories_parentId_fkey";
ALTER TABLE "categories" ADD CONSTRAINT "categories_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
