// Truy vấn + ghi danh mục cho trang quản trị (25/11 — trang quản
// lý Danh mục). Danh sách kèm số sản phẩm mỗi danh mục (để khóa
// xóa khi còn sản phẩm). Xóa chỉ cho phép khi danh mục trống;
// không có xóa cưỡng bức (xóa danh mục còn sản phẩm sẽ làm sản
// phẩm mồ côi — Product.categoryId bắt buộc).

import { db } from "../db";
import type { CategoryFormValues } from "./category-validation";
import {
  changedFieldAudits,
  lifecycleAuditRow,
  writeCatalogAudits,
} from "./catalog-audit";
import { isProductSource, type ProductSource } from "./product-source";

export type AdminCategoryRow = {
  id: number;
  name: string;
  slug: string;
  sortOrder: number;
  productCount: number;
  // Nguồn dữ liệu (Ngày 17 P1) — chuỗi thô, xem products.ts.
  source: string;
  // Cây cha–con một cấp (Ngày 21 B1): parentId null = cấp 1;
  // productCount ĐÃ gồm sản phẩm của các con; depth 0 = cha,
  // 1 = con (để bảng thụt lề); childCount để khóa nút xóa cha.
  parentId: number | null;
  coverImage: string | null;
  isFeatured: boolean;
  childCount: number;
  depth: 0 | 1;
};

export type AdminCategoryDetail = {
  id: number;
  name: string;
  slug: string;
  sortOrder: number;
  // Mô tả (Ngày 22 A6).
  description: string | null;
  productCount: number;
  seoTitle: string;
  seoDescription: string;
  parentId: number | null;
  coverImage: string | null;
  isFeatured: boolean;
  childCount: number;
};

export async function listAdminCategoriesWithCounts(
  opts: { source?: ProductSource | null } = {},
): Promise<AdminCategoryRow[]> {
  const rows = await db.category.findMany({
    where:
      opts.source !== undefined && opts.source !== null && isProductSource(opts.source)
        ? { source: opts.source }
        : undefined,
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      sortOrder: true,
      source: true,
      parentId: true,
      coverImage: true,
      isFeatured: true,
      _count: { select: { products: true, children: true } },
    },
  });
  // Số sản phẩm của cha GỒM cả con (Ngày 21 B1); thứ tự cây: cha
  // theo sortOrder, ngay sau mỗi cha là các con của nó theo sortOrder.
  const ownCount = new Map(rows.map((r) => [r.id, r._count.products]));
  const childrenOf = new Map<number, typeof rows>();
  for (const r of rows) {
    if (r.parentId !== null) {
      const list = childrenOf.get(r.parentId) ?? [];
      list.push(r);
      childrenOf.set(r.parentId, list);
    }
  }
  const toRow = (r: (typeof rows)[number], depth: 0 | 1): AdminCategoryRow => {
    const childIds = (childrenOf.get(r.id) ?? []).map((c) => c.id);
    const productCount =
      r._count.products +
      childIds.reduce((sum, id) => sum + (ownCount.get(id) ?? 0), 0);
    return {
      id: r.id,
      name: r.name,
      slug: r.slug,
      sortOrder: r.sortOrder,
      source: r.source,
      productCount,
      parentId: r.parentId,
      coverImage: r.coverImage,
      isFeatured: r.isFeatured,
      childCount: childIds.length,
      depth,
    };
  };
  const ordered: AdminCategoryRow[] = [];
  for (const r of rows) {
    if (r.parentId !== null) continue;
    ordered.push(toRow(r, 0));
    for (const child of childrenOf.get(r.id) ?? []) {
      ordered.push(toRow(child, 1));
    }
  }
  // Danh mục con mồ côi (cha bị lọc bởi source): vẫn hiện ở cuối,
  // thụt lề như con.
  for (const r of rows) {
    if (r.parentId !== null && !rows.some((p) => p.id === r.parentId)) {
      ordered.push(toRow(r, 1));
    }
  }
  return ordered;
}

/** Danh mục cấp 1 (parentId null) cho ô chọn "Danh mục cha" —
 *  chỉ cấp 1 mới được làm cha (Ngày 21 B1: chỉ một cấp). */
export async function listTopLevelCategories(): Promise<
  Array<{ id: number; name: string; slug: string }>
> {
  return db.category.findMany({
    where: { parentId: null },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true, name: true, slug: true },
  });
}

export async function getAdminCategory(id: number): Promise<AdminCategoryDetail | null> {
  const row = await db.category.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      slug: true,
      sortOrder: true,
      description: true,
      seoTitle: true,
      seoDescription: true,
      parentId: true,
      coverImage: true,
      isFeatured: true,
      _count: { select: { products: true, children: true } },
    },
  });
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    sortOrder: row.sortOrder,
    description: row.description,
    productCount: row._count.products,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    parentId: row.parentId,
    coverImage: row.coverImage,
    isFeatured: row.isFeatured,
    childCount: row._count.children,
  };
}

// Kiểm cha (Ngày 21 B1) — cần truy vấn DB nên nằm ở đây, không ở
// category-validation.ts. Quy tắc: cha phải tồn tại + là cấp 1
// (parentId null); không tự làm cha của mình; danh mục đã có con
// thì không được nhận cha (giữ đúng một cấp, không vòng).
async function validateParent(
  parentId: number | null,
  selfId: number | null,
  hasChildren: boolean,
): Promise<{ field: "parentId"; message: string } | null> {
  if (parentId === null) return null;
  if (selfId !== null && parentId === selfId) {
    return { field: "parentId", message: "Danh mục không thể tự làm cha của mình." };
  }
  if (hasChildren) {
    return {
      field: "parentId",
      message: "Danh mục đã có danh mục con, không thể đặt làm con của danh mục khác.",
    };
  }
  const parent = await db.category.findUnique({
    where: { id: parentId },
    select: { parentId: true },
  });
  if (!parent) {
    return { field: "parentId", message: "Danh mục cha không tồn tại." };
  }
  if (parent.parentId !== null) {
    return {
      field: "parentId",
      message: "Chỉ danh mục cấp 1 mới được làm cha (không làm cây 2 cấp).",
    };
  }
  return null;
}

// Lỗi trùng lặp slug — trả về trường lỗi để biểu mẫu hiện đúng
// chỗ, không ném lỗi 500. Ngày 21 B1: lỗi cha (parentId) cũng đi
// chung kiểu này (xem validateParent).
export type CategorySaveConflict = { field: "slug" | "parentId"; message: string };

// Slug danh mục không được trùng slug bất kỳ trang tĩnh nào
// (Ngày 15 B1 — chiều ngược lại: trang tĩnh đã chặn chiều kia từ
// Ngày 14, xem findSlugClash trong pages.ts). Nháp hay đã xuất bản
// đều chặn — vì dữ liệu cũ trùng thì route gốc ưu tiên trang tĩnh
// (xem README "Trang tĩnh và danh mục — quy tắc ưu tiên slug").
// Ngày 19 A1: chặn cả slug đã dùng cho bài tin tức (chiều ngược —
// trước đây chỉ tin tức chặn danh mục, danh mục không chặn tin tức).
async function findPageSlugClash(slug: string): Promise<CategorySaveConflict | null> {
  const pageClash = await db.page.findFirst({
    where: { slug },
    select: { id: true },
  });
  if (pageClash) {
    return { field: "slug", message: "Đường dẫn này đã dùng cho một trang tĩnh." };
  }
  const newsClash = await db.newsArticle.findFirst({
    where: { slug },
    select: { id: true },
  });
  if (newsClash) {
    return { field: "slug", message: "Đường dẫn này đã dùng cho một bài tin tức." };
  }
  return null;
}

export async function createAdminCategory(
  values: CategoryFormValues,
): Promise<{ id: number } | { conflict: CategorySaveConflict }> {
  const slugClash = await db.category.findFirst({
    where: { slug: values.slug },
    select: { id: true },
  });
  if (slugClash) {
    return {
      conflict: {
        field: "slug",
        message: "Đường dẫn này đã dùng cho một danh mục khác.",
      },
    };
  }
  const pageClash = await findPageSlugClash(values.slug);
  if (pageClash) return { conflict: pageClash };
  const parentError = await validateParent(values.parentId, null, false);
  if (parentError) return { conflict: parentError };
  // Nguồn "manual" (P1) + nhật ký vòng đời "created" (P5), cùng
  // transaction với tạo danh mục.
  const created = await db.$transaction(async (tx) => {
    const row = await tx.category.create({
      data: {
        name: values.name,
        slug: values.slug,
        sortOrder: values.sortOrder,
        description: values.description,
        seoTitle: values.seoTitle,
        seoDescription: values.seoDescription,
        parentId: values.parentId,
        coverImage: values.coverImage,
        isFeatured: values.isFeatured,
        source: "manual",
      },
      select: { id: true },
    });
    await writeCatalogAudits(tx, [
      lifecycleAuditRow(`category:${row.id}`, null, "created"),
    ]);
    return row;
  });
  return { id: created.id };
}

export async function updateAdminCategory(
  id: number,
  values: CategoryFormValues,
): Promise<{ id: number } | { conflict: CategorySaveConflict } | null> {
  const existing = await db.category.findUnique({
    where: { id },
    include: { _count: { select: { children: true } } },
  });
  if (!existing) return null;
  const slugClash = await db.category.findFirst({
    where: { slug: values.slug, id: { not: id } },
    select: { id: true },
  });
  if (slugClash) {
    return {
      conflict: {
        field: "slug",
        message: "Đường dẫn này đã dùng cho một danh mục khác.",
      },
    };
  }
  const pageClash = await findPageSlugClash(values.slug);
  if (pageClash) return { conflict: pageClash };
  const parentError = await validateParent(
    values.parentId,
    id,
    existing._count.children > 0,
  );
  if (parentError) return { conflict: parentError };
  const prefix = `category:${id}`;
  const fieldRows = changedFieldAudits(prefix, [
    { field: "name", oldValue: existing.name, newValue: values.name },
    { field: "slug", oldValue: existing.slug, newValue: values.slug },
    { field: "sortOrder", oldValue: existing.sortOrder, newValue: values.sortOrder },
    // Nhật ký mô tả (Ngày 22 A6).
    { field: "description", oldValue: existing.description, newValue: values.description },
    { field: "seoTitle", oldValue: existing.seoTitle, newValue: values.seoTitle },
    { field: "seoDescription", oldValue: existing.seoDescription, newValue: values.seoDescription },
    // Nhật ký parentId/coverImage/isFeatured (Ngày 21 B1).
    { field: "parentId", oldValue: existing.parentId, newValue: values.parentId },
    { field: "coverImage", oldValue: existing.coverImage, newValue: values.coverImage },
    { field: "isFeatured", oldValue: existing.isFeatured, newValue: values.isFeatured },
  ]);
  const auditRows =
    fieldRows.length > 0
      ? fieldRows
      : [lifecycleAuditRow(prefix, existing.name, "updated")];
  await db.$transaction(async (tx) => {
    await tx.category.update({
      where: { id },
      data: {
        name: values.name,
        slug: values.slug,
        sortOrder: values.sortOrder,
        description: values.description,
        seoTitle: values.seoTitle,
        seoDescription: values.seoDescription,
        parentId: values.parentId,
        coverImage: values.coverImage,
        isFeatured: values.isFeatured,
      },
    });
    await writeCatalogAudits(tx, auditRows);
  });
  return { id };
}

/** Công tắc nhanh "Nổi bật" (Ngày 21 B1): đổi isFeatured + ghi
 *  nhật ký; Hoàn tác = gọi lại với giá trị cũ (mẫu ToggleActiveButton). */
export async function setCategoryFeatured(
  id: number,
  isFeatured: boolean,
): Promise<{ ok: true; previous: boolean } | { ok: false; error: string }> {
  const existing = await db.category.findUnique({
    where: { id },
    select: { id: true, name: true, isFeatured: true },
  });
  if (!existing) return { ok: false, error: "Không tìm thấy danh mục." };
  if (existing.isFeatured === isFeatured) {
    return { ok: true, previous: existing.isFeatured };
  }
  const prefix = `category:${id}`;
  await db.$transaction(async (tx) => {
    await tx.category.update({
      where: { id },
      data: { isFeatured },
    });
    await writeCatalogAudits(tx, [
      ...changedFieldAudits(prefix, [
        { field: "isFeatured", oldValue: existing.isFeatured, newValue: isFeatured },
      ]),
    ]);
  });
  return { ok: true, previous: existing.isFeatured };
}

export type DeleteCategoryResult =
  | { ok: true }
  | { ok: false; reason: "not-found" }
  | { ok: false; reason: "has-products"; productCount: number }
  | { ok: false; reason: "has-children"; childCount: number };

// Xóa danh mục — chỉ khi không còn sản phẩm nào VÀ không còn danh
// mục con (Ngày 21 B1: xóa cha có con bị từ chối kèm lý do). Kiểm
// số sản phẩm/con ngay trong action (không tin con số từ giao diện):
// nếu vừa có sản phẩm/con mới thì từ chối, tránh xóa nhầm. Ghi nhật
// ký vòng đời "deleted" (P5) trong cùng transaction với xóa.
export async function deleteAdminCategory(id: number): Promise<DeleteCategoryResult> {
  const existing = await db.category.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      _count: { select: { products: true, children: true } },
    },
  });
  if (!existing) return { ok: false, reason: "not-found" };
  if (existing._count.children > 0) {
    return {
      ok: false,
      reason: "has-children",
      childCount: existing._count.children,
    };
  }
  if (existing._count.products > 0) {
    return {
      ok: false,
      reason: "has-products",
      productCount: existing._count.products,
    };
  }
  await db.$transaction(async (tx) => {
    await tx.category.delete({ where: { id } });
    await writeCatalogAudits(tx, [
      lifecycleAuditRow(`category:${id}`, existing.name, "deleted"),
    ]);
  });
  return { ok: true };
}
