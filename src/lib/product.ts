import { cache } from "react";
import { db } from "@/lib/db";
import { selectRelated } from "./related";
import { flattenNavCategories, getNavCategories } from "./queries";
import type { ProductSummary } from "./queries";

// Truy xuất trang chi tiết sản phẩm (mục 5.1 đặc tả Ngày 4).

export type ProductDetail = {
  id: number;
  name: string;
  slug: string;
  description: string;
  price: number;
  salePrice: number | null;
  images: string[];
  tags: string[];
  isFastDelivery: boolean;
  isActive: boolean;
  inStock: boolean;
  sku: string | null;
  sortOrder: number;
  categoryId: number;
  categorySlug: string;
  categoryName: string;
  // Danh mục cha (Ngày 22 C1/C4): null khi danh mục là cấp 1.
  parentCategory: { name: string; slug: string } | null;
  // SEO riêng (Ngày 14 D1/D2): rỗng = dùng tên/mô tả như hiện nay.
  seoTitle: string;
  seoDescription: string;
};

const productSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  price: true,
  salePrice: true,
  images: true,
  tags: true,
  isFastDelivery: true,
  isActive: true,
  inStock: true,
  sku: true,
  sortOrder: true,
  categoryId: true,
  seoTitle: true,
  seoDescription: true,
  // Không select quan hệ category (Ngày 19 B2): Prisma tốn thêm 1
  // truy vấn nạp quan hệ; slug danh mục đã có từ tham số URL, tên
  // danh mục tra từ danh mục menu (đã cache) trong JS bên dưới.
} as const;

// Tìm theo cặp (slug danh mục, slug sản phẩm), chỉ sản phẩm isActive
// và không chờ duyệt. Sai danh mục → null (trang gọi notFound, không
// chuyển hướng).
export const getProduct = cache(
  async (categorySlug: string, productSlug: string): Promise<ProductDetail | null> => {
    const p = await db.product.findFirst({
      where: { slug: productSlug, isActive: true, needsReview: false, category: { slug: categorySlug } },
      select: productSelect,
    });
    if (!p) return null;
    const categories = await getNavCategories();
    const categoryName =
      flattenNavCategories(categories).find((c) => c.id === p.categoryId)?.name ?? categorySlug;
    // Danh mục cha (Ngày 22 C1): cấp 1 có con là danh mục này.
    const parent =
      categories.find((c) => c.children.some((ch) => ch.id === p.categoryId)) ?? null;
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      description: p.description,
      price: p.price,
      salePrice: p.salePrice,
      images: p.images,
      tags: p.tags,
      isFastDelivery: p.isFastDelivery,
      isActive: p.isActive,
      inStock: p.inStock,
      sku: p.sku,
      sortOrder: p.sortOrder,
      categoryId: p.categoryId,
      categorySlug,
      categoryName,
      parentCategory: parent ? { name: parent.name, slug: parent.slug } : null,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
    };
  },
);

// 4 sản phẩm liên quan (Ngày 22 C3): cùng danh mục, rồi lấy bù từ
// các danh mục con cùng cha; sortOrder rồi id; tối đa 4. B2 Ngày 24:
// mỗi nhóm lấy tối đa 4 (take) thay vì tải toàn bộ SP trong danh mục
// rồi xếp hạng ở JS — kết quả giống hệt (chỉ tối đa 4 SP mỗi nhóm
// mới lọt được vào top 4 chung), nhưng số dòng không tăng theo số SP
// trong danh mục. Hai lần đọc chạy song song.
const relatedSelect = {
  id: true,
  name: true,
  slug: true,
  price: true,
  salePrice: true,
  images: true,
  tags: true,
  isFastDelivery: true,
  isActive: true,
  inStock: true,
  sku: true,
  sortOrder: true,
  categoryId: true,
  isFeatured: true,
  createdAt: true,
} as const;

export async function getRelated(product: ProductDetail): Promise<ProductSummary[]> {
  // Không select quan hệ category (Ngày 19 B2): Prisma tốn thêm 1
  // truy vấn nạp quan hệ; slug/tên danh mục tra từ menu (đã cache).
  const categories = await getNavCategories();
  const flat = flattenNavCategories(categories);
  // Danh mục anh em: cùng cha với danh mục của SP hiện tại.
  const parent = categories.find((c) =>
    c.children.some((ch) => ch.id === product.categoryId),
  );
  const siblingIds = parent
    ? parent.children.filter((ch) => ch.id !== product.categoryId).map((ch) => ch.id)
    : [];
  const [same, siblings] = await Promise.all([
    db.product.findMany({
      where: {
        isActive: true,
        needsReview: false,
        id: { not: product.id },
        categoryId: product.categoryId,
      },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: relatedSelect,
      take: 4,
    }),
    siblingIds.length > 0
      ? db.product.findMany({
          where: {
            isActive: true,
            needsReview: false,
            id: { not: product.id },
            categoryId: { in: siblingIds },
          },
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
          select: relatedSelect,
          take: 4,
        })
      : Promise.resolve([]),
  ]);
  const candidates = [...same, ...siblings];
  const byId = new Map(flat.map((c) => [c.id, c]));
  const ranked = selectRelated(product, candidates, siblingIds);
  return ranked.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    categorySlug: byId.get(p.categoryId)?.slug ?? product.categorySlug,
    categoryName: byId.get(p.categoryId)?.name ?? product.categoryName,
    price: p.price,
    salePrice: p.salePrice,
    images: p.images,
    isFastDelivery: p.isFastDelivery,
    inStock: p.inStock,
    sku: p.sku,
    isFeatured: p.isFeatured,
    sortOrder: p.sortOrder,
    createdAt: p.createdAt,
  }));
}
