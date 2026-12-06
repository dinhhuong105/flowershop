// Test parser + crawl EdenGift (Ngày 61, red-first): dùng fixture HTML
// TỰ VIẾT (xem src/lib/import/fixtures/edengift/README.md) — không
// copy trang gốc. Phạm vi theo đặc tả Claude + quyết định của Henry
// 06/12 ~20:24 (THẮNG khuyến nghị của Claude): chỉ tên, giá gốc,
// giá bán, danh mục, ảnh; KHÔNG lấy mô tả, KHÔNG lấy SKU; nhập CẢ
// giá gốc và giá bán, shop tự tính % khuyến mãi từ 2 giá (không lấy
// nhãn giảm có sẵn của EdenGift); bỏ chuỗi "EdenGift" trong tên;
// crawl chậm 1 request/2 giây, UA nhận diện được.
// Chạy: npx tsx --test src/lib/import/edengift.test.ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { getDisplayPrice } from "@/lib/pricing";
import {
  EDENGIFT_BATCH_SOURCE_NAME,
  EDENGIFT_CATEGORY_URL,
  EDENGIFT_CRAWL_DELAY_MS,
  EDENGIFT_CRAWL_USER_AGENT,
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
const motHtml = readFileSync(
  path.join(FIX, "detail-mau-mot.html"),
  "utf8",
);
const haiHtml = readFileSync(
  path.join(FIX, "detail-mau-hai.html"),
  "utf8",
);

/** Trang chi tiết tối thiểu tự sinh cho các slug không có fixture. */
function minimalDetailHtml(slug: string): string {
  return `<html><head><link rel="canonical" href="https://edengift.com.vn/products/${slug}"></head><body>` +
    `<h1>${slug}</h1><p>Giao nhanh nội thành</p><p>Còn hàng</p>` +
    `<a data-fancybox="product-gallery-1" data-src="https://account.vuatraicay.com.vn/web/image/product.template/999/image_1920?unique=1"></a>` +
    `<span>1.000.000 ₫</span><span>900.000 ₫</span></body></html>`;
}

describe("parseCategoryPage (fixture tự viết, 3 thẻ)", () => {
  it("đọc đúng 3 thẻ, đúng tên/giá/slug/ảnh/nhãn Giao nhanh", () => {
    const cards = parseCategoryPage(catHtml);
    assert.equal(cards.length, 3);
    const first = cards[0];
    assert.equal(first.slug, "ke-hoa-mau-mot");
    assert.equal(first.name, "Kệ Hoa Mẫu Một");
    assert.equal(first.price, 2000000);
    assert.equal(first.salePrice, 1900000);
    assert.equal(first.isFastDelivery, true);
    assert.equal(first.detailUrl, "https://edengift.com.vn/products/ke-hoa-mau-mot");
    assert.match(first.imageUrl, /product\.template\/101\/image_1024/);
    assert.doesNotMatch(first.imageUrl, /unique=/);
    const second = cards[1];
    assert.equal(second.slug, "gio-hoa-mau-hai");
    assert.equal(second.name, "Giỏ Hoa Mẫu Hai EdenGift");
    assert.equal(second.price, null);
    assert.equal(second.salePrice, 1500000);
    assert.equal(second.isFastDelivery, false);
    const third = cards[2];
    assert.equal(third.slug, "lang-hoa-mau-ba");
    assert.equal(third.imageUrl, "");
    assert.equal(third.price, 1200000);
    assert.equal(third.salePrice, 1100000);
  });

  it("trang trống (không có <article>) → 0 thẻ", () => {
    assert.deepEqual(parseCategoryPage("<html><body><main></main></body></html>"), []);
    assert.deepEqual(parseCategoryPage(""), []);
  });
});

describe("parseDetailPage (fixture tự viết)", () => {
  it("mẫu một: gallery 2 cỡ chỉ giữ 1920, còn hàng, KHÔNG có mô tả/SKU", () => {
    const d = parseDetailPage(motHtml, "ke-hoa-mau-mot");
    assert.equal(d.slug, "ke-hoa-mau-mot");
    assert.equal("description" in d, false);
    assert.equal("sku" in d, false);
    assert.equal(d.inStock, true);
    assert.equal(d.isFastDelivery, true);
    assert.equal(d.price, 2000000);
    assert.equal(d.salePrice, 1900000);
    assert.equal(d.images.length, 1);
    assert.match(d.images[0], /product\.template\/101\/image_1920/);
    assert.doesNotMatch(d.images[0], /unique=/);
  });

  it("mẫu hai: không gallery → rơi về og:image; hết hàng; chỉ 1 mức giá", () => {
    const d = parseDetailPage(haiHtml, "gio-hoa-mau-hai");
    assert.equal(d.slug, "gio-hoa-mau-hai");
    assert.equal(d.inStock, false);
    assert.equal(d.price, 1500000);
    assert.equal(d.salePrice, null);
    assert.equal(d.images.length, 1);
    assert.match(d.images[0], /product\.template\/102\/image_1920/);
  });

  it("trang trống → không ảnh, không giá, không bịa", () => {
    const d = parseDetailPage("<html><body><h1>X</h1></body></html>", "x-y");
    assert.equal(d.images.length, 0);
    assert.equal(d.price, null);
    assert.equal(d.salePrice, null);
  });
});

describe("deriveOccasionTags", () => {
  it("chỉ thêm tag khi từ khóa xuất hiện trong tên", () => {
    assert.deepEqual(
      deriveOccasionTags("Kệ Hoa Khai Trương Rực Rỡ"),
      ["khai-truong"],
    );
    assert.deepEqual(
      deriveOccasionTags("Lẵng Hoa Hồng Sáng Tươi"),
      [],
    );
    assert.deepEqual(deriveOccasionTags("Bó Hoa Hồng Đỏ",), []);
  });
});

describe("toNormalizedRow", () => {
  const card: EdenGiftCard = {
    slug: "ke-hoa-mau-mot",
    name: "Kệ Hoa Mẫu Một",
    price: 2000000,
    salePrice: 1900000,
    imageUrl: "https://account.vuatraicay.com.vn/web/image/product.template/101/image_1024",
    isFastDelivery: true,
    detailUrl: "https://edengift.com.vn/products/ke-hoa-mau-mot",
  };
  it("nhập cả 2 giá (quyết định của Henry 06/12 ~20:24, thắng khuyến nghị của Claude): price = giá gốc, salePrice = giá bán; shop tự tính % khuyến mãi, KHÔNG lấy nhãn giảm của EdenGift", () => {
    const detail = parseDetailPage(motHtml, card.slug);
    const row = toNormalizedRow(card, detail);
    assert.ok(row);
    assert.equal(row.externalId, "ke-hoa-mau-mot");
    assert.equal(row.name, "Kệ Hoa Mẫu Một");
    assert.equal(row.description, "");
    assert.equal(row.price, 2000000);
    assert.equal(row.salePrice, 1900000);
    assert.equal(row.categoryName, "Hoa tươi");
    assert.deepEqual(row.imageUrls, [
      "https://account.vuatraicay.com.vn/web/image/product.template/101/image_1920",
    ]);
    assert.equal(row.sku, null);
    assert.equal(row.stock, null);
    // % khuyến mãi shop tự tính từ 2 giá (getDisplayPrice), không
    // lấy nhãn giảm có sẵn của EdenGift.
    assert.equal(getDisplayPrice(row).discountPercent, 5);
    assert.equal(getDisplayPrice(row).current, 1900000);
    assert.equal(getDisplayPrice(row).original, 2000000);
    const meta = edengiftRowMeta(row);
    assert.equal(meta.slug, "ke-hoa-mau-mot");
    assert.deepEqual(meta.tags, []);
    assert.equal(meta.isFastDelivery, true);
    assert.equal(meta.sourceUrl, "https://edengift.com.vn/products/ke-hoa-mau-mot");
  });

  it("bỏ chuỗi EdenGift trong tên; chỉ có giá bán ở thẻ vẫn nhập được (không giảm giá)", () => {
    const row = toNormalizedRow(
      {
        slug: "gio-hoa-mau-hai",
        name: "Giỏ Hoa Mẫu Hai EdenGift",
        price: null,
        salePrice: 1500000,
        imageUrl: "https://account.vuatraicay.com.vn/web/image/product.template/102/image_1024",
        isFastDelivery: false,
        detailUrl: "https://edengift.com.vn/products/gio-hoa-mau-hai",
      },
      null,
    );
    assert.ok(row);
    assert.equal(row.name, "Giỏ Hoa Mẫu Hai");
    assert.doesNotMatch(row.name, /EdenGift/i);
    assert.equal(row.price, 1500000);
    assert.equal(row.salePrice, null);
    assert.equal(getDisplayPrice(row).discountPercent, null);
    assert.deepEqual(row.imageUrls, [
      "https://account.vuatraicay.com.vn/web/image/product.template/102/image_1024",
    ]);
  });

  it("không có chi tiết và thẻ không ảnh → images rỗng; hết hàng → stock 0; thẻ không giá → null", () => {
    const row = toNormalizedRow(
      { ...card, slug: "lang-hoa-mau-ba", name: "Lẵng Hoa Mẫu Ba", price: 1200000, salePrice: 1100000, imageUrl: "" },
      null,
    );
    assert.ok(row);
    assert.equal(row.price, 1200000);
    assert.equal(row.salePrice, 1100000);
    assert.equal(getDisplayPrice(row).discountPercent, 8);
    assert.deepEqual(row.imageUrls, []);
    const out = toNormalizedRow(card, {
      slug: card.slug, inStock: false, images: [],
      price: 2000000, salePrice: 1900000, isFastDelivery: false,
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
    if (url.endsWith("ke-hoa-mau-mot")) return { status: 200, body: motHtml };
    if (url.endsWith("gio-hoa-mau-hai")) return { status: 200, body: haiHtml };
    const slug = url.split("/products/")[1] ?? "x";
    return { status: 200, body: minimalDetailHtml(slug) };
  };

  it("trang 1 có 3 SP, trang 2 trống → dừng, 3 dòng, nhập cả 2 giá", async () => {
    const res = await crawlEdenGiftCatalog(mockFetch, { delayMs: 0 });
    assert.equal(res.blocked, false);
    assert.equal(res.pagesFetched, 2);
    assert.equal(res.productsFound, 3);
    assert.equal(res.rows.length, 3);
    assert.equal(res.rows[0].externalId, "ke-hoa-mau-mot");
    assert.equal(res.rows[0].price, 2000000);
    assert.equal(res.rows[0].salePrice, 1900000);
    assert.equal(res.rows[1].name, "Giỏ Hoa Mẫu Hai");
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
    assert.equal(res.rows.length, 3);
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
        return { status: 200, body: minimalDetailHtml("x") };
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

describe("hằng số crawl EdenGift", () => {
  it("tên nguồn lô đúng thiết kế", () => {
    assert.equal(EDENGIFT_BATCH_SOURCE_NAME, "edengift-hoa-tuoi");
  });

  it("crawl chậm 1 request/2 giây; UA nhận diện được, không giả trình duyệt", () => {
    assert.equal(EDENGIFT_CRAWL_DELAY_MS, 2000);
    assert.match(EDENGIFT_CRAWL_USER_AGENT, /FlowerShop/i);
    assert.match(EDENGIFT_CRAWL_USER_AGENT, /flowershop-steel\.vercel\.app/);
    assert.doesNotMatch(EDENGIFT_CRAWL_USER_AGENT, /Chrome\/\d/);
    assert.doesNotMatch(EDENGIFT_CRAWL_USER_AGENT, /Mozilla\/5\.0 \(Windows/);
  });
});
