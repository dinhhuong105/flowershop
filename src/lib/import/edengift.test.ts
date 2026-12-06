// Test parser + crawl EdenGift (Ngày 61, red-first): dùng fixture HTML
// thật đã tải 06/12 ~18:34 VN (xem src/lib/import/fixtures/edengift/README.md).
// Chạy: npx tsx --test src/lib/import/edengift.test.ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  EDENGIFT_BATCH_SOURCE_NAME,
  EDENGIFT_CATEGORY_URL,
  EDENGIFT_MAX_PAGES,
  EdenGiftBlockedError,
  crawlEdenGiftCatalog,
  deriveOccasionTags,
  edengiftRowMeta,
  parseCategoryPage,
  parseDetailPage,
  toNormalizedRow,
  type EdenGiftCard,
  type HtmlFetcher,
} from "./edengift";

const FIX = path.join(process.cwd(), "src/lib/import/fixtures/edengift");
const catHtml = readFileSync(path.join(FIX, "category-page1.html"), "utf8");
const langHtml = readFileSync(
  path.join(FIX, "detail-lang-hoa-hong-sang-tuoi.html"),
  "utf8",
);
const boHtml = readFileSync(
  path.join(FIX, "detail-bo-hoa-hong-khai-truong-hong-phat.html"),
  "utf8",
);

const LANG_STORY =
  "Lẵng hoa tuyệt đẹp với hoa hồng đủ màu sắc, kết hợp cùng hoa baby trắng và lá xanh tươi mát. Phù hợp để chúc mừng khai trương, sinh nhật hoặc sự kiện đặc biệt.";
const BO_STORY =
  "Bó hoa sang trọng với hoa hồng hồng, trắng và hoa baby, kết hợp xanh của lá trang trí. Thích hợp cho dịp khai trương, chúc mừng thành công rực rỡ.";

/** Trang chi tiết tối thiểu tự sinh cho các slug không có fixture thật. */
function minimalDetailHtml(slug: string, sku: string, story: string): string {
  return `<html><head><link rel="canonical" href="https://edengift.com.vn/products/${slug}"></head><body>` +
    `<h1>${slug}</h1><p>Giao nhanh nội thành</p><p>Còn hàng</p>` +
    `<span>SKU:</span><span>${sku}</span>` +
    `<h2>Câu chuyện phía sau món quà</h2>` +
    `<p>Một vài ghi chú để bạn hiểu rõ hơn về thiết kế, cách hoàn thiện và trải nghiệm nhận quà.</p>` +
    `<div class="prose"><div>${story}</div></div>` +
    `<a data-fancybox="product-gallery-1" data-src="https://account.vuatraicay.com.vn/web/image/product.template/999/image_1920?unique=1"></a>` +
    `<span>1.000.000 ₫</span><span>900.000 ₫</span></body></html>`;
}

describe("parseCategoryPage (fixture thật trang 1)", () => {
  it("đọc đúng 24 thẻ, đúng tên/giá/slug/ảnh/nhãn Giao nhanh", () => {
    const cards = parseCategoryPage(catHtml);
    assert.equal(cards.length, 24);
    const first = cards[0];
    assert.equal(first.slug, "gio-hoa-hong-cam-sang-trong");
    assert.equal(first.name, "Kệ Hoa Hồng Cam Sang Trọng");
    assert.equal(first.price, 2410000);
    assert.equal(first.salePrice, 2285000);
    assert.equal(first.isFastDelivery, true);
    assert.equal(first.detailUrl, "https://edengift.com.vn/products/gio-hoa-hong-cam-sang-trong");
    assert.match(first.imageUrl, /product\.template\/123\/image_1024/);
    assert.doesNotMatch(first.imageUrl, /unique=/);
    const last = cards[23];
    assert.equal(last.slug, "bo-hoa-hong-khai-truong-hong-phat");
    assert.equal(last.name, "Bó Hoa Hồng Khai Trương Hồng Phát");
    assert.equal(last.price, 1495000);
    assert.equal(last.salePrice, 1420000);
  });

  it("trang trống (không có <article>) → 0 thẻ", () => {
    assert.deepEqual(parseCategoryPage("<html><body><main></main></body></html>"), []);
    assert.deepEqual(parseCategoryPage(""), []);
  });
});

describe("parseDetailPage (fixture thật)", () => {
  it("lẵng hồng: chỉ lấy đoạn chuyện riêng, bỏ dòng giới thiệu chung", () => {
    const d = parseDetailPage(langHtml, "lang-hoa-hong-sang-tuoi");
    assert.equal(d.slug, "lang-hoa-hong-sang-tuoi");
    assert.equal(d.description, LANG_STORY);
    assert.doesNotMatch(d.description, /Một vài ghi chú/);
    assert.doesNotMatch(d.description, /Tư vấn chọn/);
    assert.equal(d.sku, "PROD-6C649721");
    assert.equal(d.inStock, true);
    assert.equal(d.isFastDelivery, true);
    assert.equal(d.price, 1795000);
    assert.equal(d.salePrice, 1705000);
    assert.equal(d.images.length, 1);
    assert.match(d.images[0], /product\.template\/128\/image_1920/);
    assert.doesNotMatch(d.images[0], /unique=/);
  });

  it("bó hồng khai trương: cùng cấu trúc, SKU + ảnh + giá riêng", () => {
    const d = parseDetailPage(boHtml, "bo-hoa-hong-khai-truong-hong-phat");
    assert.equal(d.slug, "bo-hoa-hong-khai-truong-hong-phat");
    assert.equal(d.description, BO_STORY);
    assert.equal(d.sku, "PROD-F1A409F4");
    assert.equal(d.inStock, true);
    assert.equal(d.price, 1495000);
    assert.equal(d.salePrice, 1420000);
    assert.equal(d.images.length, 1);
    assert.match(d.images[0], /product\.template\/765\/image_1920/);
  });

  it("không có đoạn chuyện → mô tả rỗng, không bịa", () => {
    const d = parseDetailPage("<html><body><h1>X</h1></body></html>", "x-y");
    assert.equal(d.description, "");
    assert.equal(d.sku, null);
    assert.equal(d.images.length, 0);
  });
});

describe("deriveOccasionTags", () => {
  it("chỉ thêm tag khi từ khóa xuất hiện thật", () => {
    assert.deepEqual(
      deriveOccasionTags("Kệ Hoa Khai Trương Rực Rỡ", ""),
      ["khai-truong"],
    );
    assert.deepEqual(
      deriveOccasionTags("Lẵng Hoa Hồng Sáng Tươi", LANG_STORY),
      ["khai-truong", "chuc-mung", "sinh-nhat"],
    );
    assert.deepEqual(deriveOccasionTags("Bó Hoa Hồng Đỏ", ""), []);
  });
});

describe("toNormalizedRow", () => {
  const card: EdenGiftCard = {
    slug: "lang-hoa-hong-sang-tuoi",
    name: "Lẵng Hoa Hồng Sáng Tươi",
    price: 1795000,
    salePrice: 1705000,
    imageUrl: "https://account.vuatraicay.com.vn/web/image/product.template/128/image_1024",
    isFastDelivery: true,
    detailUrl: "https://edengift.com.vn/products/lang-hoa-hong-sang-tuoi",
  };
  it("map đúng §3.2: externalId=slug, category Hoa tươi, sourceUrl chi tiết", () => {
    const detail = parseDetailPage(langHtml, card.slug);
    const row = toNormalizedRow(card, detail);
    assert.ok(row);
    assert.equal(row.externalId, "lang-hoa-hong-sang-tuoi");
    assert.equal(row.name, "Lẵng Hoa Hồng Sáng Tươi");
    assert.equal(row.description, LANG_STORY);
    assert.equal(row.price, 1795000);
    assert.equal(row.salePrice, 1705000);
    assert.equal(row.categoryName, "Hoa tươi");
    assert.deepEqual(row.imageUrls, [
      "https://account.vuatraicay.com.vn/web/image/product.template/128/image_1920",
    ]);
    assert.equal(row.sku, "PROD-6C649721");
    assert.equal(row.stock, null);
    const meta = edengiftRowMeta(row);
    assert.equal(meta.slug, "lang-hoa-hong-sang-tuoi");
    assert.deepEqual(meta.tags, ["khai-truong", "chuc-mung", "sinh-nhat"]);
    assert.equal(meta.isFastDelivery, true);
    assert.equal(meta.sourceUrl, "https://edengift.com.vn/products/lang-hoa-hong-sang-tuoi");
  });

  it("salePrice bằng giá gốc → null; SKU không khớp mẫu → null", () => {
    const row = toNormalizedRow(
      { ...card, price: 1000000, salePrice: 1000000 },
      { slug: card.slug, description: "", sku: "bad sku!", inStock: true, images: [], price: 1000000, salePrice: 1000000, isFastDelivery: false },
    );
    assert.ok(row);
    assert.equal(row.salePrice, null);
    assert.equal(row.sku, null);
  });

  it("không có chi tiết → dùng ảnh thẻ, mô tả rỗng, SKU null", () => {
    const row = toNormalizedRow(card, null);
    assert.ok(row);
    assert.equal(row.description, "");
    assert.equal(row.sku, null);
    assert.deepEqual(row.imageUrls, [card.imageUrl]);
  });

  it("hết hàng → stock 0; thẻ không giá → null", () => {
    const out = toNormalizedRow(card, {
      slug: card.slug, description: "", sku: null, inStock: false, images: [],
      price: 1795000, salePrice: 1705000, isFastDelivery: false,
    });
    assert.ok(out);
    assert.equal(out.stock, 0);
    assert.equal(
      toNormalizedRow({ ...card, price: null, salePrice: null }, null),
      null,
    );
  });
});

describe("edengiftRowMeta", () => {
  it("hàng thường (không có dấu EdenGift) → meta rỗng", () => {
    const meta = edengiftRowMeta({
      externalId: "x", name: "X", description: "", price: 1000, salePrice: null,
      categoryName: null, imageUrls: [], stock: null, sku: null,
      formulaFlagged: false, flaggedFields: [], raw: { name: "X" },
    });
    assert.equal(meta.slug, null);
    assert.deepEqual(meta.tags, []);
    assert.equal(meta.isFastDelivery, false);
    assert.equal(meta.sourceUrl, null);
    assert.equal(meta.isEdenGift, false);
  });
});

describe("crawlEdenGiftCatalog (mock fetch)", () => {
  const mockFetch: HtmlFetcher = async (url) => {
    if (url === EDENGIFT_CATEGORY_URL) return { status: 200, body: catHtml };
    if (url === `${EDENGIFT_CATEGORY_URL}?page=2`) return { status: 200, body: "<html><body></body></html>" };
    if (url.endsWith("lang-hoa-hong-sang-tuoi")) return { status: 200, body: langHtml };
    if (url.endsWith("bo-hoa-hong-khai-truong-hong-phat")) return { status: 200, body: boHtml };
    const slug = url.split("/products/")[1] ?? "x";
    return { status: 200, body: minimalDetailHtml(slug, "PROD-00000001", "Chuyện riêng của sản phẩm.") };
  };

  it("trang 1 có 24 SP, trang 2 trống → dừng, 24 dòng", async () => {
    const res = await crawlEdenGiftCatalog(mockFetch, { delayMs: 0 });
    assert.equal(res.blocked, false);
    assert.equal(res.pagesFetched, 2);
    assert.equal(res.productsFound, 24);
    assert.equal(res.rows.length, 24);
    assert.equal(res.rows[0].externalId, "gio-hoa-hong-cam-sang-trong");
    assert.equal(res.detailErrors.length, 0);
  });

  it("trang 2 lặp lại slug cũ → dừng vì không còn SP mới", async () => {
    const repeat: HtmlFetcher = async (url) => {
      if (url === EDENGIFT_CATEGORY_URL || url === `${EDENGIFT_CATEGORY_URL}?page=2`) {
        return { status: 200, body: catHtml };
      }
      return mockFetch(url);
    };
    const res = await crawlEdenGiftCatalog(repeat, { delayMs: 0 });
    assert.equal(res.pagesFetched, 2);
    assert.equal(res.rows.length, 24);
  });

  it("429 ở trang danh mục → blocked, không tạo dòng nào", async () => {
    const blocked: HtmlFetcher = async () => {
      throw new EdenGiftBlockedError(429);
    };
    const res = await crawlEdenGiftCatalog(blocked, { delayMs: 0 });
    assert.equal(res.blocked, true);
    assert.equal(res.rows.length, 0);
    assert.equal(res.pagesFetched, 0);
  });

  it("mọi trang đều có SP mới → dừng ở giới hạn cứng 10 trang", async () => {
    let n = 0;
    const endless: HtmlFetcher = async (url) => {
      if (url.includes("/products/")) {
        return { status: 200, body: minimalDetailHtml("x", "PROD-00000001", "Chuyện.") };
      }
      n += 1;
      const slug = `sp-trang-${n}`;
      return {
        status: 200,
        body: `<html><body><article><a href="/products/${slug}"></a><h3>Sản phẩm trang ${n}</h3><span>1.000.000 ₫</span></article></body></html>`,
      };
    };
    const res = await crawlEdenGiftCatalog(endless, { delayMs: 0 });
    assert.equal(res.pagesFetched, EDENGIFT_MAX_PAGES);
    assert.equal(res.rows.length, EDENGIFT_MAX_PAGES);
  });
});

describe("hằng số lô EdenGift", () => {
  it("tên nguồn lô đúng thiết kế", () => {
    assert.equal(EDENGIFT_BATCH_SOURCE_NAME, "edengift-hoa-tuoi");
  });
});
