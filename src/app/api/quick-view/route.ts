import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { truncateAtWord } from "@/lib/quick-view";
import { checkRateLimitFailOpen } from "@/lib/rate-limit";
import { clientIpFromHeaders } from "@/lib/admin/ip";
import { hashIp } from "@/lib/admin/rate-limit";

// Dữ liệu "Xem nhanh" (mục 3.2 đặc tả Ngày 6).
// GET /api/quick-view?c=<slug-danh-mục>&p=<slug-sản-phẩm>
// 404 khi không có, sai danh mục, hoặc isActive = false.
// Cache-Control: no-store.
// Giới hạn tốc độ fail-open 120 lần/phút/IP (Ngày 24 E-F4, như
// /api/search/suggest) — route công khai chạm DB, không giới hạn
// thì bị dùng để gây tải.
const QUICK_VIEW_RATE_LIMIT = 120;
const QUICK_VIEW_RATE_WINDOW_MS = 60_000;

export async function GET(request: Request): Promise<NextResponse> {
  const ipHash = hashIp(clientIpFromHeaders(request.headers));
  const limited = await checkRateLimitFailOpen({
    key: `quick-view:ip:${ipHash}`,
    limit: QUICK_VIEW_RATE_LIMIT,
    windowMs: QUICK_VIEW_RATE_WINDOW_MS,
  });
  if (!limited.allowed) {
    return NextResponse.json(
      {
        error: limited.counterUnavailable
          ? "Hệ thống đang bận, vui lòng thử lại sau."
          : "Quá nhiều yêu cầu, vui lòng thử lại sau.",
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(limited.retryAfterSeconds),
        },
      },
    );
  }
  const { searchParams } = new URL(request.url);
  const categorySlug = searchParams.get("c") ?? "";
  const productSlug = searchParams.get("p") ?? "";
  if (categorySlug === "" || productSlug === "") {
    return NextResponse.json(
      { error: "Không tìm thấy sản phẩm." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }
  const product = await db.product.findFirst({
    where: { slug: productSlug, isActive: true, needsReview: false, category: { slug: categorySlug } },
    select: {
      id: true,
      name: true,
      slug: true,
      price: true,
      salePrice: true,
      images: true,
      description: true,
      sku: true,
      inStock: true,
      isFastDelivery: true,
      category: { select: { slug: true, name: true } },
    },
  });
  if (!product) {
    return NextResponse.json(
      { error: "Không tìm thấy sản phẩm." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json(
    {
      id: product.id,
      name: product.name,
      slug: product.slug,
      categorySlug: product.category.slug,
      categoryName: product.category.name,
      price: product.price,
      salePrice: product.salePrice,
      images: product.images,
      description: truncateAtWord(product.description, 300),
      sku: product.sku,
      inStock: product.inStock,
      isFastDelivery: product.isFastDelivery,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
