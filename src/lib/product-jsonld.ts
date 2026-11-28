// JSON-LD cho trang chi tiết sản phẩm (Ngày 22 C4).
// Module thuần (không import next/*) để unit test được.
//
// Quy tắc: CHỈ trường có dữ liệu mới đưa vào (không bịa
// aggregateRating/review, không lấy tên admin, không dùng ảnh giữ chỗ
// làm ảnh sản phẩm); ảnh thiếu → BỎ image; mô tả trống → BỎ
// description; SKU trống → BỎ sku. Thoát an toàn khi nhúng vào
// <script type="application/ld+json"> bằng escapeJsonForScript
// (xem trang chi tiết) — JSON.stringify không thoát "<" nên tên/
// mô tả chứa "</script>" sẽ thoát khỏi thẻ script (S3).
import { toAbsoluteImageUrl } from "./storage";

// Ảnh giữ chỗ KHÔNG phải ảnh sản phẩm thật (cùng quy tắc với
// og:image — mục 5.1 Ngày 4): có mỗi ảnh giữ chỗ thì BỎ image,
// không đưa SVG giữ chỗ vào dữ liệu có cấu trúc.
export const PLACEHOLDER_IMAGE = "/images/placeholder.svg";

export type ProductJsonLdInput = {
  name: string;
  slug: string;
  categorySlug: string;
  description: string;
  images: string[];
  sku: string | null;
  price: number;
  inStock: boolean;
};

export type BreadcrumbJsonLdInput = {
  name: string;
  slug: string;
};

export function productJsonLd(p: ProductJsonLdInput): Record<string, unknown> {
  const ld: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    offers: {
      "@type": "Offer",
      price: p.price,
      priceCurrency: "VND",
      availability: p.inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      url: toAbsoluteImageUrl(`/${p.categorySlug}/${p.slug}`),
    },
  };
  // Ảnh đầu tiên KHÔNG phải ảnh giữ chỗ mới là ảnh sản phẩm thật;
  // không có ảnh thật thì BỎ image (không đưa ảnh giữ chỗ vào dữ
  // liệu có cấu trúc).
  const realImage = p.images.find((src) => src !== PLACEHOLDER_IMAGE);
  if (realImage !== undefined) {
    ld.image = toAbsoluteImageUrl(realImage);
  }
  if (p.description !== "") {
    ld.description = p.description;
  }
  if (p.sku !== null && p.sku !== "") {
    ld.sku = p.sku;
  }
  return ld;
}

export function productBreadcrumbJsonLd(input: {
  parent: BreadcrumbJsonLdInput | null;
  category: BreadcrumbJsonLdInput;
  productName: string;
  productSlug: string;
  categorySlug: string;
}): Record<string, unknown> {
  const items: Array<Record<string, unknown>> = [
    {
      "@type": "ListItem",
      position: 1,
      name: "Trang chủ",
      item: toAbsoluteImageUrl("/"),
    },
  ];
  let position = 2;
  if (input.parent !== null) {
    items.push({
      "@type": "ListItem",
      position,
      name: input.parent.name,
      item: toAbsoluteImageUrl(`/${input.parent.slug}`),
    });
    position += 1;
  }
  items.push({
    "@type": "ListItem",
    position,
    name: input.category.name,
    item: toAbsoluteImageUrl(`/${input.category.slug}`),
  });
  items.push({
    "@type": "ListItem",
    position: position + 1,
    name: input.productName,
    item: toAbsoluteImageUrl(`/${input.categorySlug}/${input.productSlug}`),
  });
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items,
  };
}
