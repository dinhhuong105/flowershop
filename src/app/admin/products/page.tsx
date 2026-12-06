import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { listAdminCategories, listAdminProducts, listReviewTags } from "@/lib/admin/products";
import { isProductSource } from "@/lib/admin/product-source";
import { REVIEW_TAG_RE, parseReviewPriceParam } from "@/lib/admin/review-queue";
import { Suspense } from "react";
import ProductsFilterBar from "@/components/admin/ProductsFilterBar";
import AdminProductsList from "@/components/admin/AdminProductsList";
import ImportGateBanner from "@/components/admin/ImportGateBanner";
import { getImportGates } from "@/lib/admin/import-gates";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sản phẩm",
  robots: { index: false, follow: false },
};

// Danh sách sản phẩm quản trị (Ngày 7 §3): gồm cả sản phẩm đã ẩn;
// tìm theo tên/SKU (không dấu), lọc danh mục/trạng thái/nguồn,
// 20/trang. Từ 768 px là bảng, dưới 768 px là thẻ.
// Cột "Nguồn" (Ngày 17 P1) + thao tác hàng loạt ẩn/hiện (P3) nằm
// trong AdminProductsList.
// Hàng đợi duyệt (Ngày 62 P2): khi source=review, thêm lọc tag /
// khoảng giá / cờ tên lệch slug + link nguồn gốc cạnh ảnh để đối
// chiếu trước khi duyệt hàng loạt.

function pageHref(
  base: { q: string; category: string; status: string; source: string; featured: string; tag: string; minPrice: string; maxPrice: string; mismatch: string },
  page: number,
): string {
  const parts: string[] = [];
  if (base.q !== "") parts.push(`q=${encodeURIComponent(base.q)}`);
  if (base.category !== "") parts.push(`category=${encodeURIComponent(base.category)}`);
  if (base.status !== "all") parts.push(`status=${encodeURIComponent(base.status)}`);
  if (base.source !== "") parts.push(`source=${encodeURIComponent(base.source)}`);
  if (base.featured !== "") parts.push(`featured=${encodeURIComponent(base.featured)}`);
  if (base.tag !== "") parts.push(`tag=${encodeURIComponent(base.tag)}`);
  if (base.minPrice !== "") parts.push(`minPrice=${encodeURIComponent(base.minPrice)}`);
  if (base.maxPrice !== "") parts.push(`maxPrice=${encodeURIComponent(base.maxPrice)}`);
  if (base.mismatch !== "") parts.push(`mismatch=${encodeURIComponent(base.mismatch)}`);
  if (page > 1) parts.push(`page=${page}`);
  return parts.length > 0 ? `/admin/products?${parts.join("&")}` : "/admin/products";
}

// Link xuất CSV (Ngày 24 C): giữ đúng bộ lọc hiện tại (q, danh mục,
// trạng thái, nguồn, nổi bật).
function exportHref(base: {
  q: string;
  category: string;
  status: string;
  source: string;
  featured: string;
  tag: string;
  minPrice: string;
  maxPrice: string;
  mismatch: string;
}): string {
  const parts: string[] = [];
  if (base.q !== "") parts.push(`q=${encodeURIComponent(base.q)}`);
  if (base.category !== "") parts.push(`category=${encodeURIComponent(base.category)}`);
  if (base.status !== "all") parts.push(`status=${encodeURIComponent(base.status)}`);
  if (base.source !== "") parts.push(`source=${encodeURIComponent(base.source)}`);
  if (base.featured !== "") parts.push(`featured=${encodeURIComponent(base.featured)}`);
  if (base.tag !== "") parts.push(`tag=${encodeURIComponent(base.tag)}`);
  if (base.minPrice !== "") parts.push(`minPrice=${encodeURIComponent(base.minPrice)}`);
  if (base.maxPrice !== "") parts.push(`maxPrice=${encodeURIComponent(base.maxPrice)}`);
  if (base.mismatch !== "") parts.push(`mismatch=${encodeURIComponent(base.mismatch)}`);
  return parts.length > 0 ? `/admin/products/export?${parts.join("&")}` : "/admin/products/export";
}

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; status?: string; source?: string; featured?: string; page?: string; tag?: string; minPrice?: string; maxPrice?: string; mismatch?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const categoryRaw = params.category ?? "";
  const categoryId = /^\d+$/.test(categoryRaw) ? Number(categoryRaw) : null;
  const status =
    params.status === "active" || params.status === "hidden" ? params.status : "all";
  const sourceRaw = params.source ?? "";
  // "system" = seed + nhập tay (Ngày 20 C6); "review" = chờ duyệt
  // (needsReview=true) — hai giá trị lọc riêng, không phải ProductSource.
  const needsReview = sourceRaw === "review";
  const source =
    isProductSource(sourceRaw) || sourceRaw === "system" ? sourceRaw : "";
  // Nổi bật (Ngày 24 A2): "yes" = chỉ SP gắn cờ, "no" = chỉ SP
  // không gắn cờ; giá trị lạ → tất cả.
  const featuredRaw = params.featured ?? "";
  const featured =
    featuredRaw === "yes" ? true : featuredRaw === "no" ? false : undefined;
  // Hàng đợi duyệt (Ngày 62 P2): tag phải đúng dạng slug, giá phải
  // là số nguyên không âm, mismatch chỉ nhận "yes"; giá trị lạ → bỏ lọc.
  const tagRaw = (params.tag ?? "").trim();
  const tag = REVIEW_TAG_RE.test(tagRaw) ? tagRaw : "";
  const minPrice = parseReviewPriceParam(params.minPrice);
  const maxPrice = parseReviewPriceParam(params.maxPrice);
  const mismatch = params.mismatch === "yes";
  const page = Math.max(1, Number(params.page) || 1);
  const [list, categories, reviewTags] = await Promise.all([
    listAdminProducts({
      q,
      categoryId,
      status,
      source: source === "" ? null : source,
      needsReview: needsReview ? true : undefined,
      featured,
      tag: tag === "" ? undefined : tag,
      minPrice,
      maxPrice,
      nameSlugMismatch: mismatch ? true : undefined,
      page,
    }),
    listAdminCategories(),
    needsReview ? listReviewTags() : Promise.resolve([] as string[]),
  ]);
  const base = {
    q,
    category: categoryRaw,
    status,
    source: isProductSource(sourceRaw) || sourceRaw === "system" || needsReview ? sourceRaw : "",
    featured: featuredRaw === "yes" || featuredRaw === "no" ? featuredRaw : "",
    tag,
    minPrice: minPrice === undefined ? "" : String(minPrice),
    maxPrice: maxPrice === undefined ? "" : String(maxPrice),
    mismatch: mismatch ? "yes" : "",
  };

  // Hàng rào import (Ngày 63 P1): truyền xuống danh sách để khóa nút.
  const gates = getImportGates();

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold text-slate-900">Sản phẩm</h1>
        <Link
          href={exportHref(base)}
          data-testid="export-products-csv"
          className="ml-auto flex min-h-11 items-center justify-center rounded-lg border border-blue-600 bg-white px-5 text-sm font-bold text-blue-600 transition-colors hover:bg-blue-600/5"
        >
          Xuất CSV
        </Link>
        <Link
          href="/admin/products/import"
          className="flex min-h-11 items-center justify-center rounded-lg border border-blue-600 bg-white px-5 text-sm font-bold text-blue-600 transition-colors hover:bg-blue-600/5"
        >
          Nhập sản phẩm
        </Link>
        <Link
          href="/admin/products/new"
          className="flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-5 text-sm font-bold text-white transition-opacity hover:opacity-90"
        >
          + Thêm sản phẩm
        </Link>
      </div>
      <p role="status" className="mt-2 text-sm text-slate-600">
        Tìm thấy {list.total} sản phẩm
        {list.totalPages > 1 ? ` — trang ${list.page}/${list.totalPages}` : ""}
      </p>

      {/* Thanh lọc tự động (25/11, theo góp ý của Henry: chọn
          là lọc ngay, không còn nút "Lọc"). */}
      <Suspense>
        <ProductsFilterBar q={q} category={categoryRaw} status={status} source={source} featured={base.featured} categories={categories} tag={base.tag} minPrice={base.minPrice} maxPrice={base.maxPrice} mismatch={base.mismatch} reviewTags={reviewTags} showReviewFilters={needsReview} />
      </Suspense>

      {/* Hàng rào import (Ngày 63 P1): chỉ hiện trên hàng đợi duyệt. */}
      {needsReview ? <ImportGateBanner /> : null}

      {list.products.length === 0 ? (
        <p className="mt-6 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Không tìm thấy sản phẩm nào.
        </p>
      ) : (
        <>
          <AdminProductsList
            products={list.products}
            bulkApproveBlocked={gates.bulkApproveBlocked}
            activationBlocked={gates.activationBlocked}
          />

          {list.totalPages > 1 ? (
            <nav aria-label="Phân trang" className="mt-6 flex items-center justify-center gap-3">
              {list.page > 1 ? (
                <Link
                  href={pageHref(base, list.page - 1)}
                  className="flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-bold text-slate-900 hover:bg-slate-100"
                >
                  ← Trang trước
                </Link>
              ) : null}
              <span className="text-sm text-slate-600">
                Trang {list.page}/{list.totalPages}
              </span>
              {list.page < list.totalPages ? (
                <Link
                  href={pageHref(base, list.page + 1)}
                  className="flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-bold text-slate-900 hover:bg-slate-100"
                >
                  Trang sau →
                </Link>
              ) : null}
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
