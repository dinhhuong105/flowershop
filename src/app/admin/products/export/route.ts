// Xuất CSV sản phẩm (Ngày 24 C): GET /admin/products/export
// Cùng định dạng cột với bộ nhập (tên, SKU, giá, giá KM, mô tả, danh
// mục, danh sách URL ảnh phân tách `|`, trạng thái, nổi bật, nguồn) —
// xuất xong nhập lại được. Theo bộ lọc hiện tại của danh sách (q, danh
// mục, trạng thái, nguồn, nổi bật). Tối đa 5.000 hàng/lần — vượt thì
// trả 400 bảo thu hẹp bộ lọc. Chỉ phiên admin hợp lệ; giới hạn 10
// lần/giờ (fail-closed); Content-Disposition: attachment,
// Cache-Control: no-store; ghi nhật ký mỗi lần xuất.

import {
  authorizeExportDownload,
  buildExportProductsCsv,
  exportFileName,
  exportFilterSummary,
  exportProducts,
  writeExportAudit,
  EXPORT_MAX_ROWS,
} from "@/lib/admin/export";
import { isProductSource } from "@/lib/admin/product-source";
import { REVIEW_TAG_RE, parseReviewPriceParam } from "@/lib/admin/review-queue";
import type { ListAdminProductsOpts } from "@/lib/admin/products";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request): Promise<Response> {
  const auth = await authorizeExportDownload(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const params = url.searchParams;
  const q = (params.get("q") ?? "").trim();
  const categoryRaw = params.get("category") ?? "";
  const categoryId = /^\d+$/.test(categoryRaw) ? Number(categoryRaw) : null;
  const status =
    params.get("status") === "active" || params.get("status") === "hidden"
      ? (params.get("status") as "active" | "hidden")
      : "all";
  const sourceRaw = params.get("source") ?? "";
  const needsReview = sourceRaw === "review";
  const source =
    isProductSource(sourceRaw) || sourceRaw === "system" ? sourceRaw : "";
  const featuredRaw = params.get("featured") ?? "";
  const featured =
    featuredRaw === "yes" ? true : featuredRaw === "no" ? false : undefined;
  // Hàng đợi duyệt (Ngày 62 P2): cùng cách đọc param như trang
  // danh sách để CSV xuất khớp đúng bộ lọc đang xem.
  const tagRaw = (params.get("tag") ?? "").trim();
  const tag = REVIEW_TAG_RE.test(tagRaw) ? tagRaw : "";
  const minPrice = parseReviewPriceParam(params.get("minPrice") ?? undefined);
  const maxPrice = parseReviewPriceParam(params.get("maxPrice") ?? undefined);
  const mismatch = params.get("mismatch") === "yes";
  const opts: ListAdminProductsOpts = {
    q,
    categoryId,
    status,
    source: (source === "" ? null : source) as ListAdminProductsOpts["source"],
    needsReview: needsReview ? true : undefined,
    featured,
    tag: tag === "" ? undefined : tag,
    minPrice,
    maxPrice,
    nameSlugMismatch: mismatch ? true : undefined,
  };

  const { rows, total, truncated } = await exportProducts(opts);
  if (truncated) {
    return new Response(
      `Có hơn ${EXPORT_MAX_ROWS.toLocaleString("vi-VN")} sản phẩm khớp bộ lọc — vượt tối đa ${EXPORT_MAX_ROWS.toLocaleString("vi-VN")} hàng/lần xuất, hãy thu hẹp bộ lọc rồi xuất lại.`,
      { status: 400, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } },
    );
  }

  const filterSummary = exportFilterSummary(
    {
      q,
      category: categoryRaw || undefined,
      status,
      source: sourceRaw || undefined,
      featured: featuredRaw || undefined,
    },
    ["q", "category", "status", "source", "featured"],
  );
  try {
    await writeExportAudit("products", filterSummary, total);
  } catch {
    return new Response("Không ghi được nhật ký xuất — thử lại sau.", {
      status: 503,
      headers: NO_STORE,
    });
  }

  const origin = new URL(request.url).origin;
  return new Response(buildExportProductsCsv(rows, origin), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${exportFileName("products")}"`,
      "Cache-Control": "no-store",
    },
  });
}
