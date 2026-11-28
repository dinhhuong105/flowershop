// Test thuần cho JSON-LD trang sản phẩm (Ngày 22 C4).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { productBreadcrumbJsonLd, productJsonLd } from "./product-jsonld";
import { escapeJsonForScript } from "./security-headers";

const BASE = {
  name: "Bó Hồng Đỏ Tình Yêu",
  slug: "bo-hong-do-tinh-yeu",
  categorySlug: "hoa-tuoi",
  description: "Bó hồng đỏ tươi thắm.",
  images: ["/uploads/hoa.jpg"],
  sku: "HT-001",
  price: 801000,
  inStock: true,
};

describe("productJsonLd (Ngày 22 C4)", () => {
  it("đủ trường: name, image tuyệt đối, description, sku, offers VND/InStock", () => {
    const ld = productJsonLd(BASE);
    assert.equal(ld["@type"], "Product");
    assert.equal(ld.name, BASE.name);
    assert.equal(ld.image, "http://localhost:3000/uploads/hoa.jpg");
    assert.equal(ld.description, BASE.description);
    assert.equal(ld.sku, "HT-001");
    const offers = ld.offers as Record<string, unknown>;
    assert.equal(offers["@type"], "Offer");
    assert.equal(offers.price, 801000);
    assert.equal(offers.priceCurrency, "VND");
    assert.equal(offers.availability, "https://schema.org/InStock");
    assert.equal(offers.url, "http://localhost:3000/hoa-tuoi/bo-hong-do-tinh-yeu");
    // KHÔNG có aggregateRating/review (đặc tả cấm bịa đánh giá).
    assert.equal("aggregateRating" in ld, false);
    assert.equal("review" in ld, false);
  });

  it("thiếu ảnh: BỎ image (không đưa ảnh giữ chỗ vào JSON-LD)", () => {
    const ld = productJsonLd({ ...BASE, images: [] });
    assert.equal("image" in ld, false);
  });

  it("chỉ có ảnh giữ chỗ: BỎ image; ảnh thật sau ảnh giữ chỗ vẫn lấy", () => {
    const onlyPlaceholder = productJsonLd({
      ...BASE,
      images: ["/images/placeholder.svg"],
    });
    assert.equal("image" in onlyPlaceholder, false);
    const mixed = productJsonLd({
      ...BASE,
      images: ["/images/placeholder.svg", "/uploads/hoa-that.jpg"],
    });
    assert.equal(mixed.image, "http://localhost:3000/uploads/hoa-that.jpg");
  });

  it("hết hàng: availability OutOfStock, vẫn có offers", () => {
    const ld = productJsonLd({ ...BASE, inStock: false });
    const offers = ld.offers as Record<string, unknown>;
    assert.equal(offers.availability, "https://schema.org/OutOfStock");
    assert.equal(offers.price, 801000);
  });

  it("mô tả/SKU trống: BỎ description/sku", () => {
    const ld = productJsonLd({ ...BASE, description: "", sku: null });
    assert.equal("description" in ld, false);
    assert.equal("sku" in ld, false);
  });

  it("tên chứa </script> và <: escapeJsonForScript không để lọt chuỗi đóng thẻ", () => {
    const evil = 'Hoa </script><script>alert(1)</script> <b>đẹp</b>';
    const ld = productJsonLd({ ...BASE, name: evil, description: evil });
    const html = escapeJsonForScript(JSON.stringify(ld));
    assert.equal(html.includes("</script>"), false);
    assert.equal(html.includes("<script>"), false);
    assert.equal(html.includes("<b>"), false);
    // JSON vẫn parse đúng về giá trị gốc.
    const parsed = JSON.parse(html) as Record<string, unknown>;
    assert.equal(parsed.name, evil);
    assert.equal(parsed.description, evil);
  });
});

describe("productBreadcrumbJsonLd (Ngày 22 C4)", () => {
  it("không có cha: Trang chủ → danh mục → sản phẩm (3 mục, URL tuyệt đối)", () => {
    const ld = productBreadcrumbJsonLd({
      parent: null,
      category: { name: "Hoa Tươi", slug: "hoa-tuoi" },
      productName: "Bó Hồng Đỏ Tình Yêu",
      productSlug: "bo-hong-do-tinh-yeu",
      categorySlug: "hoa-tuoi",
    });
    const items = ld.itemListElement as Array<Record<string, unknown>>;
    assert.equal(items.length, 3);
    assert.deepEqual(
      items.map((i) => i.position),
      [1, 2, 3],
    );
    assert.equal(items[0].name, "Trang chủ");
    assert.equal(items[2].name, "Bó Hồng Đỏ Tình Yêu");
    assert.equal(items[2].item, "http://localhost:3000/hoa-tuoi/bo-hong-do-tinh-yeu");
  });

  it("có cha: Trang chủ → cha → danh mục → sản phẩm (4 mục)", () => {
    const ld = productBreadcrumbJsonLd({
      parent: { name: "Hoa", slug: "hoa" },
      category: { name: "Hoa Hồng", slug: "hoa-hong" },
      productName: "Bó Hồng",
      productSlug: "bo-hong",
      categorySlug: "hoa-hong",
    });
    const items = ld.itemListElement as Array<Record<string, unknown>>;
    assert.equal(items.length, 4);
    assert.deepEqual(
      items.map((i) => i.name),
      ["Trang chủ", "Hoa", "Hoa Hồng", "Bó Hồng"],
    );
    assert.deepEqual(
      items.map((i) => i.position),
      [1, 2, 3, 4],
    );
  });

  it("tên danh mục chứa </script>: thoát an toàn", () => {
    const ld = productBreadcrumbJsonLd({
      parent: null,
      category: { name: "Hoa </script>", slug: "hoa" },
      productName: "Bó",
      productSlug: "bo",
      categorySlug: "hoa",
    });
    const html = escapeJsonForScript(JSON.stringify(ld));
    assert.equal(html.includes("</script>"), false);
    assert.equal((JSON.parse(html) as Record<string, unknown[]>).itemListElement.length, 3);
  });
});
