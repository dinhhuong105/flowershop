// Bộ chọn thuần cho khối trang chủ Ngày 23 B5 (dễ test, không chạm DB).
// Dữ liệu đầu vào là mảng đã đọc từ DB (getHomeData), các hàm chỉ lọc/sắp
// xếp/chọn — mọi quyết định hiển thị đều kiểm được bằng test thuần.

export const DEFAULT_CATEGORY_IMAGE = "/images/placeholder.svg";

// Ảnh ô danh mục nổi bật (B5.3): coverImage của danh mục trước, rồi
// ảnh sản phẩm đầu tiên của danh mục, rồi ảnh mặc định.
export function resolveCategoryImage(
  coverImage: string | null | undefined,
  firstProductImage: string | null | undefined,
): string {
  if (coverImage) return coverImage;
  if (firstProductImage) return firstProductImage;
  return DEFAULT_CATEGORY_IMAGE;
}

export type HomeProductPick = {
  id: number;
  isFeatured: boolean;
  salePrice: number | null;
  createdAt: Date;
  // Ngày 24 v2-B: khối nổi bật lấy theo sortOrder rồi id.
  sortOrder: number;
};

function byNewest(a: HomeProductPick, b: HomeProductPick): number {
  return b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id;
}

// Thứ tự hiển thị (Ngày 24 v2-B): sortOrder tăng dần, rồi id tăng dần.
function byDisplayOrder(a: HomeProductPick, b: HomeProductPick): number {
  return a.sortOrder - b.sortOrder || a.id - b.id;
}

// Sản phẩm nổi bật (B5.4, sửa Ngày 24 v2-B): đã đánh dấu thì tối đa
// `limit` sản phẩm theo sortOrder rồi id. Chưa đánh dấu sản phẩm nào
// thì lấy `limit` sản phẩm đang bán mới nhất (fallback giữ nguyên).
// Không tự "chêm" SP thường vào khi đã có ít nhất một SP nổi bật.
export function pickFeaturedProducts<T extends HomeProductPick>(
  products: T[],
  limit: number,
): T[] {
  const flagged = products.filter((p) => p.isFeatured);
  if (flagged.length > 0) {
    return [...flagged].sort(byDisplayOrder).slice(0, limit);
  }
  return [...products].sort(byNewest).slice(0, limit);
}

// Khuyến mãi (B5.5): sản phẩm đang có giá khuyến mãi, tối đa `limit`,
// mới nhất trước. Ẩn khối khi không có.
export function pickPromotions<T extends HomeProductPick>(
  products: T[],
  limit: number,
): T[] {
  return products
    .filter((p) => p.salePrice !== null)
    .sort(byNewest)
    .slice(0, limit);
}
