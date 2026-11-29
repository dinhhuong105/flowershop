import { cache } from "react";
import { unstable_cache } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { listPublishedNews } from "@/lib/admin/news";
import {
  pickFeaturedProducts,
  pickPromotions,
  resolveCategoryImage,
} from "./home";

export type NavCategory = {
  id: number;
  name: string;
  slug: string;
  // Ngày 23 B5: khối "Danh mục nổi bật" cần cờ nổi bật + ảnh đại
  // diện của danh mục cấp 1 (đọc cùng truy vấn nav đã cache).
  isFeatured: boolean;
  coverImage: string | null;
  // Cây cha–con một cấp (Ngày 21 B1): chỉ cấp 1 ở gốc, con nằm
  // trong `children` theo sortOrder (dùng cho mega menu B2).
  children: NavCategory[];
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
  // Ngày 23 B5: cờ nổi bật của sản phẩm (khối "Sản phẩm nổi bật").
  isFeatured: boolean;
  // Ngày 24 v2-B: thứ tự hiển thị của khối nổi bật (sortOrder rồi id).
  sortOrder: number;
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
  rows: Array<{
    id: number;
    name: string;
    slug: string;
    parentId: number | null;
    isFeatured: boolean;
    coverImage: string | null;
  }>,
): NavCategory[] {
  const childrenOf = new Map<number, NavCategory[]>();
  for (const r of rows) {
    if (r.parentId !== null) {
      const list = childrenOf.get(r.parentId) ?? [];
      list.push({
        id: r.id,
        name: r.name,
        slug: r.slug,
        isFeatured: r.isFeatured,
        coverImage: r.coverImage,
        children: [],
      });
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
      isFeatured: r.isFeatured,
      coverImage: r.coverImage,
      children: childrenOf.get(r.id) ?? [],
    });
  }
  // Con mồ côi (cha không có trong DB — không xảy ra qua UI vì xóa
  // cha có con bị chặn, chỉ phòng dữ liệu cũ): đưa lên gốc.
  for (const r of rows) {
    if (r.parentId !== null && !rows.some((p) => p.id === r.parentId)) {
      tree.push({
        id: r.id,
        name: r.name,
        slug: r.slug,
        isFeatured: r.isFeatured,
        coverImage: r.coverImage,
        children: [],
      });
    }
  }
  return tree;
}

const cachedNavCategories = unstable_cache(
  async (): Promise<NavCategory[]> => {
    const rows = await db.category.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        parentId: true,
        isFeatured: true,
        coverImage: true,
      },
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
      select: {
        id: true,
        name: true,
        slug: true,
        parentId: true,
        isFeatured: true,
        coverImage: true,
      },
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

// Dữ liệu trang chủ Ngày 23 B5 (6 khối theo thứ tự): hero + hàng cam
// kết (tĩnh) + danh mục nổi bật + sản phẩm nổi bật + khuyến mãi +
// tin tức mới nhất. Khối nào không có dữ liệu thì page.tsx ẩn gọn.
//
// B2 Ngày 24: mọi lần đọc đều GIỚI HẠN (take) — trước đây đọc toàn
// bộ SP đang bán rồi lọc ở bộ nhớ (85 dòng ở quy mô diễn tập, tăng
// theo số SP). Nay:
//  - SP nổi bật: 8 SP gắn cờ mới nhất; chưa có cờ → 8 SP mới nhất.
//  - Khuyến mãi: 4 SP có giá KM mới nhất.
//  - Danh mục nổi bật: 1 truy vấn GROUP BY (số SP + ảnh đầu tiên
//    của từng danh mục) thay vì đếm trên mảng SP đã tải hết.
// Tổng trang chủ: 6 truy vấn khi đã có SP gắn cờ (7 khi phải chạy
// thêm fallback), tất cả đều giới hạn dòng.
export type HomeFeaturedCategory = {
  id: number;
  name: string;
  slug: string;
  productCount: number;
  image: string;
};

export type HomeNewsItem = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  coverImage: string;
  author: string;
  publishedAt: Date | null;
  createdAt: Date;
};

type HomeCategoryStat = {
  categoryId: number;
  categorySortOrder: number;
  productCount: number;
  firstImage: string | null;
};

const homeProductSelect = {
  id: true,
  name: true,
  slug: true,
  price: true,
  salePrice: true,
  images: true,
  isFastDelivery: true,
  inStock: true,
  sku: true,
  isFeatured: true,
  categoryId: true,
  createdAt: true,
  sortOrder: true,
} as const;

export async function getHomeData(): Promise<{
  featuredCategories: HomeFeaturedCategory[];
  featuredProducts: ProductSummary[];
  promotions: ProductSummary[];
  latestNews: HomeNewsItem[];
}> {
  const [categories, flagged, promotions, stats, news] = await Promise.all([
    getNavCategories(),
    db.product.findMany({
      where: { isActive: true, needsReview: false, isFeatured: true },
      // Ngày 24 v2-B: khối nổi bật lấy theo sortOrder rồi id (không
      // còn mới nhất trước như Ngày 23 B5).
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: homeProductSelect,
      take: 8,
    }),
    db.product.findMany({
      where: { isActive: true, needsReview: false, salePrice: { not: null } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: homeProductSelect,
      take: 4,
    }),
    // Số SP đang bán + ảnh đầu tiên của từng danh mục (ảnh của SP đầu
    // tiên theo sortOrder — giữ đúng ngữ nghĩa cũ: SP đầu không có ảnh
    // thì ảnh là null → dùng ảnh mặc định, không lấy ảnh SP sau).
    db.$queryRaw<Array<HomeCategoryStat>>(Prisma.sql`
      SELECT p."categoryId" AS "categoryId", c."sortOrder" AS "categorySortOrder",
        COUNT(*)::int AS "productCount",
        (ARRAY_AGG(p."images"[1] ORDER BY p."sortOrder" ASC, p."id" ASC))[1] AS "firstImage"
      FROM "products" AS p
      JOIN "categories" AS c ON c."id" = p."categoryId"
      WHERE p."isActive" = true AND p."needsReview" = false
      GROUP BY p."categoryId", c."sortOrder"
    `),
    listPublishedNews(1, 3),
  ]);

  // Chưa đánh dấu SP nào → 8 SP đang bán mới nhất (fallback B5.4).
  const featuredPool =
    flagged.length > 0
      ? flagged
      : await db.product.findMany({
          where: { isActive: true, needsReview: false },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          select: homeProductSelect,
          take: 8,
        });

  // Tra tên/slug danh mục của SP từ cây nav (không select quan hệ).
  const byId = new Map<number, { slug: string; name: string }>();
  for (const c of flattenNavCategories(categories)) {
    byId.set(c.id, { slug: c.slug, name: c.name });
  }
  const toSummary = (p: (typeof flagged)[number]): ProductSummary => {
    const cat = byId.get(p.categoryId) ?? { slug: "", name: "" };
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      categorySlug: cat.slug,
      categoryName: cat.name,
      price: p.price,
      salePrice: p.salePrice,
      images: p.images,
      isFastDelivery: p.isFastDelivery,
      inStock: p.inStock,
      sku: p.sku,
      isFeatured: p.isFeatured,
      sortOrder: p.sortOrder,
      createdAt: p.createdAt,
    };
  };
  // Gộp 2 nhóm đã giới hạn (bỏ trùng khi SP vừa nổi bật vừa KM) rồi
  // cho qua đúng luật chọn thuần B5.4/B5.5 (đã sắp mới nhất, cắt đúng
  // giới hạn — giữ hàm chọn để luật hiển thị vẫn kiểm được bằng test
  // thuần).
  const seen = new Set<number>();
  const summaries: ProductSummary[] = [...featuredPool, ...promotions]
    .filter((p) => {
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    })
    .map(toSummary);

  // Danh mục nổi bật (B5.3): cấp 1 đã đánh dấu, tối đa 6 theo
  // sortOrder. Số SP gồm cả danh mục con; ảnh = coverImage, rồi ảnh
  // SP đầu tiên trong cây danh mục (theo thứ tự sortOrder), rồi mặc
  // định. Chưa đánh dấu danh mục nào → mảng rỗng, khối ẩn gọn.
  const statByCategory = new Map(stats.map((s) => [s.categoryId, s]));
  const featuredCategories: HomeFeaturedCategory[] = categories
    .filter((c) => c.isFeatured)
    .slice(0, 6)
    .map((c) => {
      const subtreeIds = [c.id, ...c.children.map((ch) => ch.id)];
      const rows = subtreeIds.flatMap((id) => {
        const row = statByCategory.get(id);
        return row ? [row] : [];
      });
      const productCount = rows.reduce((n, r) => n + r.productCount, 0);
      const firstRow = [...rows].sort(
        (a, b) => a.categorySortOrder - b.categorySortOrder,
      )[0];
      return {
        id: c.id,
        name: c.name,
        slug: c.slug,
        productCount,
        image: resolveCategoryImage(c.coverImage, firstRow?.firstImage ?? null),
      };
    });

  return {
    featuredCategories,
    featuredProducts: pickFeaturedProducts(summaries, 8),
    promotions: pickPromotions(summaries, 4),
    latestNews: news.rows.map((a) => ({
      id: a.id,
      slug: a.slug,
      title: a.title,
      excerpt: a.excerpt,
      coverImage: a.coverImage,
      author: a.author,
      publishedAt: a.publishedAt,
      createdAt: a.createdAt,
    })),
  };
}
