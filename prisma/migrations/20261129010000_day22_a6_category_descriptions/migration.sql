-- Ngày 22 A6: chuyển mô tả danh mục từ CATEGORY_DESCRIPTIONS
-- (src/lib/category-descriptions.ts) vào cột categories.description.
-- Cột đã có từ migration init (nullable TEXT) nên migration này CHỈ
-- LÀ DỮ LIỆU, không đổi schema: chỉ điền khi cột còn trống (NULL
-- hoặc chuỗi rỗng) để không ghi đè mô tả admin đã nhập tay.
-- Đảo ngược: UPDATE "categories" SET "description" = NULL WHERE
-- "slug" IN ('hoa-tuoi','gio-trai-cay','hop-trai-cay','lan-ho-diep')
-- (chỉ 4 danh mục seed; mô tả nhập tay sau này không nằm trong 4
-- slug này nếu đã có mô tả thì không bị chạm — xem WHERE bên dưới).
UPDATE "categories"
SET "description" = CASE "slug"
  WHEN 'hoa-tuoi' THEN 'Hoa tươi cắt cành mỗi sáng — bó hoa, giỏ hoa và lẵng hoa cho mọi dịp.'
  WHEN 'gio-trai-cay' THEN 'Giỏ trái cây tươi ngon, chọn lọc kỹ càng — quà tặng thiết thực và tinh tế.'
  WHEN 'hop-trai-cay' THEN 'Hộp trái cây mix nhiều loại, nhỏ gọn và tiện lợi cho mọi dịp.'
  WHEN 'lan-ho-diep' THEN 'Lan hồ điệp tuyển chọn — chậu lan sang trọng, quà tặng đẳng cấp.'
  ELSE "description"
END
WHERE "slug" IN ('hoa-tuoi', 'gio-trai-cay', 'hop-trai-cay', 'lan-ho-diep')
  AND ("description" IS NULL OR "description" = '');
