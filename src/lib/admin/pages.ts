// Truy vấn + ghi trang tĩnh cho trang quản trị (Ngày 13 B1–B3)
// và mặt shop (B4). Chỉ trang isPublished mới trả về cho shop;
// nháp hoặc không tồn tại → null (trang shop trả 404).
// Tạo/sửa/xóa/xuất bản đều ghi settings_audit (khóa "page:<slug>",
// ai + lúc nào) trong cùng transaction với thay đổi.

import { cache } from "react";
import { db } from "../db";
import { isReservedSlug } from "@/lib/reserved-slugs";
import { needsReplaceConfirm } from "@/lib/legacy-paths";
import {
  POLICY_DRAFTS,
  hasUnfilledPlaceholders,
} from "@/lib/policy-drafts";
import type { PageFormValues } from "./page-validation";

// Chặn xuất bản trang còn chỗ chưa điền (Ngày 26 Phần D): mọi cam
// kết kinh doanh chưa có nguồn trong hệ thống đều nằm trong
// `[CẦN ĐIỀN: ...]`; trang như vậy chỉ được lưu nháp, không được
// xuất bản — kể cả nút nhanh lẫn lưu từ form.
export const UNFILLED_PLACEHOLDER_MESSAGE = "Trang còn chỗ chưa điền";

export type AdminPageRow = {
  id: number;
  title: string;
  slug: string;
  isPublished: boolean;
  showInFooter: boolean;
  sortOrder: number;
  updatedAt: Date;
  // Đường dẫn cũ thay thế (Ngày 14 C1), null = không thay trang nào.
  legacyPath: string | null;
};

export type AdminPageDetail = AdminPageRow & {
  content: string;
  seoTitle: string;
  seoDescription: string;
};

export type PublishedPage = {
  slug: string;
  title: string;
  content: string;
  seoTitle: string;
  seoDescription: string;
  updatedAt: Date;
};

export async function listAdminPages(): Promise<AdminPageRow[]> {
  return db.page.findMany({
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: {
      id: true,
      title: true,
      slug: true,
      isPublished: true,
      showInFooter: true,
      sortOrder: true,
      updatedAt: true,
      legacyPath: true,
    },
  });
}

export async function getAdminPage(id: number): Promise<AdminPageDetail | null> {
  return db.page.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      slug: true,
      content: true,
      isPublished: true,
      seoTitle: true,
      seoDescription: true,
      sortOrder: true,
      showInFooter: true,
      updatedAt: true,
      legacyPath: true,
    },
  });
}

// Trang đã xuất bản cho mặt shop (B4): nháp/không tồn tại → null.
export async function getPublishedPageBySlug(slug: string): Promise<PublishedPage | null> {
  return db.page.findFirst({
    where: { slug, isPublished: true },
    select: {
      slug: true,
      title: true,
      content: true,
      seoTitle: true,
      seoDescription: true,
      updatedAt: true,
    },
  });
}

// Tra trang đã xuất bản theo slug, dùng chung MỘT truy vấn trong
// cùng request (Ngày 15 B3): generateMetadata + render của route
// [category] đều gọi hàm này; React.cache() gộp hai lần tra thành
// một query duy nhất. Hàm gốc không cache vẫn giữ cho các nơi
// khác (trang cũ, sitemap, chân trang) và test.
export const getPublishedPageBySlugCached = cache(
  async (slug: string): Promise<PublishedPage | null> =>
    getPublishedPageBySlug(slug),
);

// Trang đã xuất bản thay thế một đường dẫn cũ (Ngày 14 C1/C2):
// nháp/không tồn tại/không thay đường dẫn này → null.
export async function getPublishedPageByLegacyPath(
  legacyPath: string,
): Promise<PublishedPage | null> {
  return db.page.findFirst({
    where: { legacyPath, isPublished: true },
    select: {
      slug: true,
      title: true,
      content: true,
      seoTitle: true,
      seoDescription: true,
      updatedAt: true,
    },
  });
}

// Map đường dẫn cũ → slug trang mới đã xuất bản (Ngày 14 C3):
// dùng cho Footer, sitemap và liên kết nội bộ. Chỉ trang đã xuất
// bản mới được thay thế đường dẫn cũ.
export async function getLegacyReplacements(): Promise<Map<string, string>> {
  const rows = await db.page.findMany({
    where: { isPublished: true, legacyPath: { not: null } },
    select: { slug: true, legacyPath: true },
  });
  const map = new Map<string, string>();
  for (const row of rows) {
    if (row.legacyPath !== null) map.set(row.legacyPath, row.slug);
  }
  return map;
}

// Trang hiện ở chân trang (B4): đã xuất bản + showInFooter, theo
// thứ tự sortOrder.
export async function listFooterPages(): Promise<Array<{ slug: string; title: string }>> {
  return db.page.findMany({
    where: { isPublished: true, showInFooter: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { slug: true, title: true },
  });
}

// Seed các trang mẫu (Ngày 13 B4, nháp Phần D Ngày 26): tạo từng trang
// mặc định còn thiếu theo slug, KHÔNG đụng trang đã có. Tất cả ở trạng
// thái NHÁP (chưa xuất bản). Trang Giới thiệu vẫn giữ khung cũ ("chủ
// shop cần điền"); ba trang chính sách (Giao hàng & thanh toán, Đổi
// trả, Bảo mật thông tin) dùng bản nháp Phần D trong
// src/lib/policy-drafts.ts — nội dung đã đối chiếu với cách hệ thống
// hoạt động, chỗ chưa có nguồn thì để [CẦN ĐIỀN: ...].
// (Fixup Pi Em, kiểm độc lập Ngày 26: bản cũ chỉ seed khi bảng trống —
// migration dữ liệu Phần D đã chèn sẵn 1 trang Bảo mật nên DB seed mới
// từ đầu chỉ còn 1/4 trang, thiếu Giới thiệu + 2 nháp chính sách.)
export async function seedDefaultPages(): Promise<number> {
  const seeds: Array<{
    slug: string;
    title: string;
    content: string;
    sortOrder: number;
  }> = [
    {
      slug: "gioi-thieu",
      title: "Giới thiệu",
      content: [
        "- Chủ shop cần điền: giới thiệu về cửa hàng (tên, địa chỉ, năm bắt đầu, điểm khác biệt).",
        "- Chủ shop cần điền: các sản phẩm và dịch vụ chính.",
        "- Chủ shop cần điền: cách liên hệ với shop.",
      ].join("\n"),
      sortOrder: 1,
    },
    ...Object.values(POLICY_DRAFTS),
  ];
  let created = 0;
  for (const s of seeds) {
    const existing = await db.page.findUnique({ where: { slug: s.slug } });
    if (existing) continue;
    await db.page.create({
      data: { ...s, isPublished: false, showInFooter: false },
    });
    created++;
  }
  return created;
}
export type PageSaveConflict = {
  field: "slug" | "legacyPath" | "confirmReplace" | "content";
  message: string;
};

// Xuất bản trang còn chỗ `[CẦN ĐIỀN` thì TỪ CHỐI (Ngày 26 Phần D):
// kiểm ở máy chủ, áp cho cả tạo mới lẫn sửa (lưu từ form/popup).
// Lưu nháp (isPublished=false) vẫn được — chỗ trống chỉ chặn xuất bản.
function unfilledPlaceholderConflict(
  values: PageFormValues,
): PageSaveConflict | null {
  if (values.isPublished && hasUnfilledPlaceholders(values.content)) {
    return { field: "content", message: UNFILLED_PLACEHOLDER_MESSAGE };
  }
  return null;
}

// Thay một trong ba đường dẫn cũ (/contact, /faq, /policy) mà
// không tick "Tôi hiểu" → từ chối ở MÁY CHỦ (Ngày 15 B2), kể cả
// khi gọi thẳng create/updateAdminPage mà không qua biểu mẫu.
// /about không cần xác nhận. Lưu ý: mỗi lần lưu với một trong ba
// đường dẫn đều phải tick lại, kể cả sửa trang đã thay trước đó.
function replaceConfirmConflict(values: PageFormValues): PageSaveConflict | null {
  if (
    values.legacyPath !== null &&
    needsReplaceConfirm(values.legacyPath) &&
    !values.confirmReplace
  ) {
    return {
      field: "confirmReplace",
      message: "Tick “Tôi hiểu” để xác nhận thay trang cũ này.",
    };
  }
  return null;
}

// Slug không được trùng trang khác, không trùng slug danh mục
// (B1), không trùng slug bài tin tức (Ngày 19 A1 — chiều ngược),
// không trùng đường dẫn cố định (phòng thủ thêm — form đã
// kiểm trước).
async function findSlugClash(
  slug: string,
  excludeId?: number,
): Promise<PageSaveConflict | null> {
  if (isReservedSlug(slug)) {
    return {
      field: "slug",
      message: "Đường dẫn này đã được hệ thống dùng, vui lòng chọn đường dẫn khác.",
    };
  }
  const pageClash = await db.page.findFirst({
    where: { slug, ...(excludeId !== undefined ? { id: { not: excludeId } } : {}) },
    select: { id: true },
  });
  if (pageClash) {
    return { field: "slug", message: "Đường dẫn này đã dùng cho một trang khác." };
  }
  const categoryClash = await db.category.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (categoryClash) {
    return { field: "slug", message: "Đường dẫn này đã dùng cho một danh mục." };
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

// Một đường dẫn cũ chỉ được một trang thay thế (Ngày 14 C1).
// DB có unique index làm chốt chặn; kiểm trước để báo lỗi thân thiện.
async function findLegacyPathClash(
  legacyPath: string | null,
  excludeId?: number,
): Promise<PageSaveConflict | null> {
  if (legacyPath === null) return null;
  const clash = await db.page.findFirst({
    where: {
      legacyPath,
      ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
    },
    select: { id: true, slug: true },
  });
  if (clash) {
    return {
      field: "legacyPath",
      message: `Đường dẫn cũ này đã được trang /${clash.slug} thay thế.`,
    };
  }
  return null;
}

export async function createAdminPage(
  values: PageFormValues,
): Promise<{ id: number } | { conflict: PageSaveConflict }> {
  const confirmConflict = replaceConfirmConflict(values);
  if (confirmConflict) return { conflict: confirmConflict };
  const placeholderConflict = unfilledPlaceholderConflict(values);
  if (placeholderConflict) return { conflict: placeholderConflict };
  const clash = await findSlugClash(values.slug);
  if (clash) return { conflict: clash };
  const legacyClash = await findLegacyPathClash(values.legacyPath);
  if (legacyClash) return { conflict: legacyClash };
  const created = await db.$transaction(async (tx) => {
    const page = await tx.page.create({
      data: {
        slug: values.slug,
        title: values.title,
        content: values.content,
        isPublished: values.isPublished,
        seoTitle: values.seoTitle,
        seoDescription: values.seoDescription,
        sortOrder: values.sortOrder,
        showInFooter: values.showInFooter,
        legacyPath: values.legacyPath,
      },
      select: { id: true, slug: true },
    });
    await tx.settingsAudit.create({
      data: { key: `page:${page.slug}`, oldValue: null, newValue: "created", updatedBy: "admin" },
    });
    return page;
  });
  return { id: created.id };
}

export async function updateAdminPage(
  id: number,
  values: PageFormValues,
): Promise<{ id: number } | { conflict: PageSaveConflict } | null> {
  const existing = await db.page.findUnique({
    where: { id },
    select: { id: true, title: true, slug: true, legacyPath: true },
  });
  if (!existing) return null;
  const confirmConflict = replaceConfirmConflict(values);
  if (confirmConflict) return { conflict: confirmConflict };
  const placeholderConflict = unfilledPlaceholderConflict(values);
  if (placeholderConflict) return { conflict: placeholderConflict };
  const clash = await findSlugClash(values.slug, id);
  if (clash) return { conflict: clash };
  const legacyClash = await findLegacyPathClash(values.legacyPath, id);
  if (legacyClash) return { conflict: legacyClash };
  const legacyChanged = existing.legacyPath !== values.legacyPath;
  await db.$transaction(async (tx) => {
    await tx.page.update({
      where: { id },
      data: {
        slug: values.slug,
        title: values.title,
        content: values.content,
        isPublished: values.isPublished,
        seoTitle: values.seoTitle,
        seoDescription: values.seoDescription,
        sortOrder: values.sortOrder,
        showInFooter: values.showInFooter,
        legacyPath: values.legacyPath,
      },
    });
    await tx.settingsAudit.create({
      data: {
        key: `page:${values.slug}`,
        oldValue: existing.title,
        newValue: "updated",
        updatedBy: "admin",
      },
    });
    // Ghi rõ thay đổi legacyPath (cùng transaction) để nhật ký
    // hoạt động thấy được ai thay/gỡ trang cũ nào.
    if (legacyChanged) {
      await tx.settingsAudit.create({
        data: {
          key: `page:${values.slug}`,
          oldValue: existing.legacyPath ?? "(không thay trang cũ)",
          newValue:
            values.legacyPath === null
              ? "(đã gỡ thay thế)"
              : `thay thế ${values.legacyPath}`,
          updatedBy: "admin",
        },
      });
    }
  });
  return { id };
}

// Bật/tắt xuất bản không cần xác nhận (B3): đảo trạng thái, ghi
// nhật ký. Xuất bản trang có slug trùng danh mục thì TỪ CHỐI
// (Ngày 15 B1): route gốc ưu tiên trang tĩnh nên danh mục sẽ biến
// mất khỏi shop; lỗi này chỉ gặp với dữ liệu cũ (tạo/sửa trang đã
// chặn trùng danh mục từ Ngày 14). Xuất bản trang còn chỗ [CẦN ĐIỀN
// thì TỪ CHỐI (Ngày 26 Phần D). Trả false khi trang không tồn
// tại; trả slug-clash khi bị chặn vì trùng danh mục.
export type SetPagePublishedResult =
  | { ok: true }
  | { ok: false; reason: "not-found" | "slug-clash" | "placeholders" };

export async function setAdminPagePublished(
  id: number,
  isPublished: boolean,
): Promise<SetPagePublishedResult> {
  const existing = await db.page.findUnique({
    where: { id },
    select: { id: true, slug: true, isPublished: true, content: true },
  });
  if (!existing) return { ok: false, reason: "not-found" };
  if (existing.isPublished === isPublished) return { ok: true };
  if (isPublished) {
    // Chặn xuất bản khi còn chỗ chưa điền (Ngày 26 Phần D) — áp cho
    // nút nhanh TogglePageButton lẫn hoàn tác sau khi chuyển về nháp.
    if (hasUnfilledPlaceholders(existing.content)) {
      return { ok: false, reason: "placeholders" };
    }
    const categoryClash = await db.category.findUnique({
      where: { slug: existing.slug },
      select: { id: true },
    });
    if (categoryClash) return { ok: false, reason: "slug-clash" };
  }
  await db.$transaction(async (tx) => {
    await tx.page.update({ where: { id }, data: { isPublished } });
    await tx.settingsAudit.create({
      data: {
        key: `page:${existing.slug}`,
        oldValue: existing.isPublished ? "published" : "draft",
        newValue: isPublished ? "published" : "draft",
        updatedBy: "admin",
      },
    });
  });
  return { ok: true };
}

export type DeletePageResult = { ok: true } | { ok: false; reason: "not-found" };

export async function deleteAdminPage(id: number): Promise<DeletePageResult> {
  const existing = await db.page.findUnique({
    where: { id },
    select: { id: true, slug: true, title: true },
  });
  if (!existing) return { ok: false, reason: "not-found" };
  await db.$transaction(async (tx) => {
    await tx.page.delete({ where: { id } });
    await tx.settingsAudit.create({
      data: {
        key: `page:${existing.slug}`,
        oldValue: existing.title,
        newValue: "deleted",
        updatedBy: "admin",
      },
    });
  });
  return { ok: true };
}
