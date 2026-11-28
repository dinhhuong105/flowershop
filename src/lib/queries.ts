import { cache } from "react";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";

export type NavCategory = {
  id: number;
  name: string;
  slug: string;
  // Cây cha–con một cấp (Ngày 21 B1): chỉ cấp 1 ở gốc, con nằm
  // trong `children` theo sortOrder (dùng cho mega menu B2).
  children: NavCategory[];
};

export type HomeCategory = {
  id: number;
  name: string;
  slug: string;
  productCount: number;
};

// Tóm tắt sản phẩm dùng chung cho thẻ sản phẩm (trang chủ, danh mục).
// Ngày 4 thêm inStock, sku (để thẻ hiện "Tạm hết hàng" và vô hiệu hóa
// "Mua ngay" khi hết hàng).
export type ProductSummary = {
  id: number;
  name: string;
  slug: string;
  categorySlug: string;
  categoryName: string;
  price: number;
  salePrice: number | null;
  images: string[];
  isFastDelivery: boolean;
  inStock: boolean;
  sku: string | null;
  // Ngày 21 B3: huy hiệu "Mới" nếu tạo trong 14 ngày.
  createdAt: Date;
};

export type FeaturedProduct = ProductSummary;

// Danh mục cho menu điều hướng, theo sortOrder, chỉ lấy id/name/slug.
// Cache hai lớp (Ngày 19 B2): unstable_cache tag "nav-categories"
// (qua các request; action sửa danh mục gọi revalidateTag) + React
// cache() (gộp các lần gọi trong cùng request — layout và trang chủ
// dùng chung một lần đọc). Trước đây menu và trang chủ mỗi nơi một
// truy vấn danh mục giống hệt nhau.
// Ngày 21 B1: trả cây một cấp — cấp 1 ở gốc, con trong `children`.
function buildNavTree(
  rows: Array<{ id: number; name: string; slug: string; parentId: number | null }>,
): NavCategory[] {
  const childrenOf = new Map<number, NavCategory[]>();
  for (const r of rows) {
    if (r.parentId !== null) {
      const list = childrenOf.get(r.parentId) ?? [];
      list.push({ id: r.id, name: r.name, slug: r.slug, children: [] });
      childrenOf.set(r.parentId, list);
    }
  }
  const tree: NavCategory[] = [];
  for (const r of rows) {
    if (r.parentId !== null) continue;
    tree.push({
      id: r.id,
      name: r.name,
      slug: r.slug,
      children: childrenOf.get(r.id) ?? [],
    });
  }
  // Con mồ côi (cha không có trong DB — không xảy ra qua UI vì xóa
  // cha có con bị chặn, chỉ phòng dữ liệu cũ): đưa lên gốc.
  for (const r of rows) {
    if (r.parentId !== null && !rows.some((p) => p.id === r.parentId)) {
      tree.push({ id: r.id, name: r.name, slug: r.slug, children: [] });
    }
  }
  return tree;
}

const cachedNavCategories = unstable_cache(
  async (): Promise<NavCategory[]> => {
    const rows = await db.category.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, slug: true, parentId: true },
    });
    return buildNavTree(rows);
  },
  ["nav-categories"],
  { tags: ["nav-categories"] },
);

// Ngoài runtime Next (test tsx, script): unstable_cache ném
// "incrementalCache missing" — đọc thẳng DB, không cache. Trong
// request Next thì dùng cache như thường.
async function readNavCategories(): Promise<NavCategory[]> {
  try {
    return await cachedNavCategories();
  } catch {
    const rows = await db.category.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, slug: true, parentId: true },
    });
    return buildNavTree(rows);
  }
}

export const getNavCategories = cache(
  async (): Promise<NavCategory[]> => readNavCategories(),
);

/** Làm phẳng cây danh mục (cấp 1 + con) thành danh sách tra theo id
 *  — dùng khi cần tên/slug của một danh mục bất kỳ (vd trang chi
 *  tiết, sản phẩm liên quan), vì cây gốc chỉ có cấp 1. */
export function flattenNavCategories(categories: NavCategory[]): NavCategory[] {
  return categories.flatMap((c) => [c, ...c.children]);
}

// Dữ liệu trang chủ: mỗi danh mục kèm tối đa 4 sản phẩm đầu theo
// sortOrder (chỉ isActive). Danh mục không có sản phẩm thì mảng rỗng
// và trang chủ không hiện khối đó (mục 5.1 phụ lục).
export type HomeCategorySection = HomeCategory & {
  products: ProductSummary[];
};

export async function getHomeData(): Promise<{
  categories: HomeCategorySection[];
}> {
  // Hai lần đọc độc lập chạy song song (Ngày 19 B2): danh mục (đã
  // cache, ấm = 0 truy vấn) + toàn bộ SP đang bán. Trước đây nối tiếp
  // 4 truy vấn: danh mục menu, danh mục trang chủ (trùng), id SP theo
  // danh mục, toàn bộ SP + nạp lại danh mục cho quan hệ SP.
  // productCount đếm từ cùng mảng SP (mọi SP đang bán đều nằm trong
  // đó) nên không cần truy vấn đếm riêng; slug/tên danh mục của SP
  // lấy từ map danh mục trong JS, không select quan hệ category nữa.
  const [categories, products] = await Promise.all([
    getNavCategories(),
    db.product.findMany({
      where: { isActive: true, needsReview: false },
      orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        salePrice: true,
        images: true,
        isFastDelivery: true,
        inStock: true,
        sku: true,
        categoryId: true,
        createdAt: true,
      },
    }),
  ]);
  const counts = new Map<number, number>();
  for (const p of products) {
    counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
  }

  const homeCategories: HomeCategorySection[] = categories.map((c) => {
    const firstFour = products
      .filter((p) => p.categoryId === c.id)
      .slice(0, 4)
      .map(
        (p): ProductSummary => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          categorySlug: c.slug,
          categoryName: c.name,
          price: p.price,
          salePrice: p.salePrice,
          images: p.images,
          isFastDelivery: p.isFastDelivery,
          inStock: p.inStock,
          sku: p.sku,
          createdAt: p.createdAt,
        }),
      );
    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      productCount: counts.get(c.id) ?? 0,
      products: firstFour,
    };
  });

  return { categories: homeCategories };
}
