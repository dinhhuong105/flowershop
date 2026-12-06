// Crawl + parse dữ liệu EdenGift (Ngày 61) — thuần, không I/O trực
// tiếp (trừ fetchHtmlViaSafeFetch): parser đọc HTML thô của trang
// danh mục / chi tiết EdenGift (Odoo/Astro) thành NormalizedRow để
// đi qua đúng luồng import có sẵn (preview → runImportChunk → duyệt).
//
// Căn cứ: Henry quyết 06/12/2026 đổi quy tắc EdenGift — chấp nhận
// lấy dữ liệu thật từ https://edengift.com.vn/categories/hoa-tuoi
// (xem ~/workspace/edengift-import-khao-sat.md §3).
//
// Cấu trúc trang đã xác minh 06/12 (fixture thật trong
// src/lib/import/fixtures/edengift/):
// - Danh mục: mỗi SP là một <article> với <a href="/products/<slug>">,
//   <img src=".../product.template/<id>/image_1024">, <h3> tên, nhãn
//   "Giao nhanh", giá bán + giá gốc gạch (line-through). Không có link
//   phân trang trong HTML — crawl tự dựng ?page=N, dừng khi trang
//   không còn SP mới, giới hạn cứng 10 trang.
// - Chi tiết: gallery là các <a data-fancybox="product-gallery-<id>"
//   data-src=".../image_1920"> (mỗi SP thực tế chỉ 1 ảnh — kiểm 3 SP
//   mẫu; parser vẫn lấy hết nếu gallery có nhiều ảnh); SKU trong
//   <span> sau "SKU:"; "Còn hàng"/"Hết hàng"; mô tả chỉ lấy đoạn
//   riêng trong <div class="prose"><div>…</div></div> sau heading
//   "Câu chuyện phía sau món quà", bỏ dòng giới thiệu chung
//   ("Một vài ghi chú để bạn hiểu rõ hơn…") + toàn bộ văn bản mẫu
//   (Tư vấn chọn / Cân nhắc / Giải đáp / Cam kết / đánh giá).
//
// LƯU Ý ĐỘ LỆCH so với thiết kế §3.2 (ghi rõ, không tự đổi phạm vi):
// - Product.sourceName lưu theo batch.sourceName = "edengift-hoa-tuoi"
//   (luồng import ghi sourceName của SP = tên nguồn của lô — khóa
//   chống trùng @@unique([sourceName, sourceExternalId]) và luật
//   classifyRow đều dựa vào đó). Thiết kế ghi "edengift" cho SP;
//   thực tế lưu "edengift-hoa-tuoi" để chạy lại không trùng.
// - Không dùng JSON nhúng trong trang (RSC payload) — parse từ
//   HTML hiển thị như thiết kế; JSON chỉ là nguồn phụ chưa dùng.

import { SafeFetchError, safeFetch } from "@/lib/safe-fetch";
import {
  MAX_IMAGE_URLS,
  parseVndNumber,
  type NormalizedRow,
} from "@/lib/import/parse";
import {
  MAX_PRODUCT_DESCRIPTION_LENGTH,
  PRODUCT_SKU_RE,
  PRODUCT_SLUG_RE,
} from "@/lib/admin/product-validation";

export const EDENGIFT_ORIGIN = "https://edengift.com.vn";
export const EDENGIFT_CATEGORY_URL = `${EDENGIFT_ORIGIN}/categories/hoa-tuoi`;
/** Tên nguồn của LÔ (ImportBatch.sourceName). */
export const EDENGIFT_BATCH_SOURCE_NAME = "edengift-hoa-tuoi";
/** Dấu nguồn trong raw của từng dòng (xem edengiftRowMeta). */
export const EDENGIFT_SOURCE_NAME = "edengift";
export const EDENGIFT_CATEGORY_NAME = "Hoa tươi";
export const EDENGIFT_CATEGORY_SLUG = "hoa-tuoi";
/** Giới hạn cứng số trang danh mục mỗi lần crawl (thiết kế §3.1). */
export const EDENGIFT_MAX_PAGES = 10;
/** Nghỉ giữa các lần tải (lịch sự với máy chủ nguồn). */
export const EDENGIFT_CRAWL_DELAY_MS = 500;
/** UA trình duyệt cho crawl HTML (tránh bị chặn bot). */
export const EDENGIFT_BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
/** Căn cứ quyền sử dụng ghi vào lô (quyết định của Henry 06/12/2026). */
export const EDENGIFT_RIGHTS_CONFIRMED_BY = "Henry, 06/12/2026";
export const EDENGIFT_RIGHTS_NOTE =
  "Căn cứ: Henry quyết 06/12/2026 đổi quy tắc EdenGift — chấp nhận lấy dữ liệu thật từ edengift.com.vn (danh mục hoa tươi). Bước xác nhận quyền ở wizard vẫn hiển thị trạng thái đã xác nhận theo quyết định này.";
/** Hết thời gian mỗi lần tải HTML qua safeFetch (VM qua proxy có thể chậm). */
export const EDENGIFT_FETCH_TIMEOUT_MS = 30_000;
/** Dòng giới thiệu chung sau heading "Câu chuyện…" — luôn bỏ. */
export const EDENGIFT_STORY_INTRO =
  "Một vài ghi chú để bạn hiểu rõ hơn về thiết kế, cách hoàn thiện và trải nghiệm nhận quà.";

export type EdenGiftCard = {
  slug: string;
  name: string;
  /** Giá gốc (số gạch); null khi trang không hiện giá. */
  price: number | null;
  /** Giá bán; null khi không giảm / không hiện. */
  salePrice: number | null;
  imageUrl: string;
  isFastDelivery: boolean;
  detailUrl: string;
};

export type EdenGiftDetail = {
  slug: string;
  /** Chỉ đoạn chuyện riêng; "" khi trang không có đoạn đó. */
  description: string;
  /** null khi không có / không khớp mẫu SKU. */
  sku: string | null;
  inStock: boolean;
  /** URL ảnh gallery đã bỏ query, lớn nhất trước. */
  images: string[];
  price: number | null;
  salePrice: number | null;
  isFastDelivery: boolean;
};

/** Lỗi 429/403 từ EdenGift — crawl phải DỪNG, không retry dồn dập. */
export class EdenGiftBlockedError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`EdenGift chặn truy cập (HTTP ${status}) — dừng crawl, thử lại sau.`);
    this.name = "EdenGiftBlockedError";
    this.status = status;
  }
}

export type HtmlFetcher = (url: string) => Promise<{ status: number; body: string }>;

/** Tải HTML qua safeFetch kind "html" + UA trình duyệt (Ngày 61 R4:
 *  safeFetch tới được cả 2 host, không 429/403; kind "feed" từ chối
 *  HTML theo thiết kế nên crawl bắt buộc dùng kind "html"). */
export async function fetchHtmlViaSafeFetch(
  url: string,
): Promise<{ status: number; body: string }> {
  try {
    const r = await safeFetch(url, {
      kind: "html",
      userAgent: EDENGIFT_BROWSER_USER_AGENT,
      timeoutMs: EDENGIFT_FETCH_TIMEOUT_MS,
    });
    return { status: r.status, body: r.body.toString("utf8") };
  } catch (err) {
    if (err instanceof SafeFetchError) {
      const m = /HTTP (429|403)\b/.exec(err.message);
      if (m) throw new EdenGiftBlockedError(Number(m[1]));
    }
    throw err;
  }
}

// --- Tiện ích HTML (không thêm dependency parser) ---

/** Bỏ thẻ HTML → văn bản: ranh giới khối thành xuống dòng. */
export function stripHtmlTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, "\n")
    .replace(/&nbsp;/gi, " ");
}

/** Giải mã thực thể HTML thường gặp (tên + số thập phân + hex). */
export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_m, dec: string) =>
      String.fromCodePoint(Number.parseInt(dec, 10)),
    )
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

/** Làm sạch văn bản: bỏ thẻ, giải mã thực thể, gọn khoảng trắng. */
export function cleanText(value: string): string {
  return decodeHtmlEntities(stripHtmlTags(value))
    .replace(/\s+/g, " ")
    .trim();
}

/** Bỏ query (?unique=…) khỏi URL ảnh; chỉ giữ https. */
export function normalizeImageUrl(url: string): string | null {
  const t = url.trim();
  if (!/^https:\/\//i.test(t)) return null;
  const q = t.indexOf("?");
  return q === -1 ? t : t.slice(0, q);
}

/** Cỡ ảnh Odoo trong URL (image_1920 > image_1024 > …); 0 khi lạ. */
function imageSizeOf(url: string): number {
  const m = /\/image_(\d+)(?:[?#]|$)/.exec(url);
  return m ? Number(m[1]) : 0;
}

/** Gộp URL ảnh: bỏ query, trùng template id thì chỉ giữ cỡ lớn nhất. */
export function dedupeImageUrls(urls: string[]): string[] {
  const best = new Map<string, string>();
  for (const raw of urls) {
    const url = normalizeImageUrl(raw);
    if (url === null) continue;
    const key = url.replace(/\/image_\d+$/, "/image");
    const prev = best.get(key);
    if (prev === undefined || imageSizeOf(url) > imageSizeOf(prev)) {
      best.set(key, url);
    }
  }
  return [...best.values()];
}

// --- Parser trang danh mục ---

/** Parse thẻ SP trong trang danh mục: tên, giá bán/gốc, href slug,
 *  URL ảnh chính, nhãn Giao nhanh. Thẻ thiếu slug/tên thì bỏ. */
export function parseCategoryPage(html: string): EdenGiftCard[] {
  const cards: EdenGiftCard[] = [];
  const articles = html.match(/<article[\s\S]*?<\/article>/gi) ?? [];
  for (const block of articles) {
    const href = /href="\/products\/([a-z0-9][a-z0-9-]*)"/i.exec(block);
    if (!href) continue;
    const slug = href[1];
    const img = /<img[^>]*src="(https:\/\/[^"]*\/web\/image\/product\.template\/\d+\/image_\d+[^"]*)"/i.exec(block);
    const alt = /<img[^>]*alt="([^"]*)"/i.exec(block);
    const h3 = /<h3[^>]*>([\s\S]*?)<\/h3>/i.exec(block);
    const name = cleanText(h3 ? h3[1] : (alt ? alt[1] : ""));
    if (name === "") continue;
    let price: number | null = null;
    let salePrice: number | null = null;
    for (const pm of block.matchAll(/<span([^>]*)>([\d.,]+)\s*₫<\/span>/gi)) {
      const value = parseVndNumber(pm[2]);
      if (value === null) continue;
      if (/line-through/.test(pm[1])) {
        if (price === null) price = value;
      } else if (salePrice === null) {
        salePrice = value;
      }
    }
    const imageUrl = img ? normalizeImageUrl(img[1]) : null;
    cards.push({
      slug,
      name,
      price,
      salePrice,
      imageUrl: imageUrl ?? "",
      isFastDelivery: block.includes(">Giao nhanh<"),
      detailUrl: `${EDENGIFT_ORIGIN}/products/${slug}`,
    });
  }
  return cards;
}

// --- Parser trang chi tiết ---

/** Lấy đoạn chuyện riêng sau heading "Câu chuyện phía sau món quà":
 *  ưu tiên khối <div class="prose"><div>…</div></div>; không có thì
 *  lấy văn bản trong section rồi bỏ dòng giới thiệu chung. */
export function extractStory(html: string): string {
  const at = html.indexOf("Câu chuyện phía sau món quà");
  if (at === -1) return "";
  const after = html.slice(at);
  const end = after.indexOf("</section>");
  const seg = end === -1 ? after : after.slice(0, end);
  const prose = /<div class="prose[^"]*"[^>]*>\s*<div>([\s\S]*?)<\/div>/i.exec(seg);
  if (prose) return cleanText(prose[1]);
  const text = cleanText(seg);
  if (text.startsWith(EDENGIFT_STORY_INTRO)) {
    return text.slice(EDENGIFT_STORY_INTRO.length).trim();
  }
  return text;
}

/** Parse trang chi tiết: mô tả, SKU, còn hàng, toàn bộ ảnh gallery,
 *  giá, nhãn Giao nhanh. */
export function parseDetailPage(html: string, slug: string): EdenGiftDetail {
  const canonical = /<link rel="canonical" href="https:\/\/edengift\.com\.vn\/products\/([a-z0-9][a-z0-9-]*)"/i.exec(html);
  const realSlug = canonical ? canonical[1] : slug;
  const gallery: string[] = [];
  for (const m of html.matchAll(/data-fancybox="product-gallery-\d+"[^>]*data-src="(https:\/\/[^"]+)"/gi)) {
    gallery.push(m[1]);
  }
  let images = dedupeImageUrls(gallery);
  if (images.length === 0) {
    const og = /<meta property="og:image" content="(https:\/\/[^"]+)"/i.exec(html);
    if (og) images = dedupeImageUrls([og[1]]);
  }
  let sku: string | null = null;
  const skuSpan = /SKU:<\/span>\s*<span[^>]*>([^<]+)<\/span>/i.exec(html);
  const skuPlain = skuSpan ? skuSpan[1].trim() : null;
  const skuText = skuPlain ?? /SKU:\s*([A-Za-z0-9-]{2,20})/.exec(html)?.[1] ?? null;
  if (skuText !== null) {
    const upper = skuText.trim().toUpperCase();
    if (PRODUCT_SKU_RE.test(upper)) sku = upper;
  }
  const amounts: number[] = [];
  for (const m of html.matchAll(/([\d.]+)\s*₫/g)) {
    const v = parseVndNumber(m[1]);
    if (v !== null && !amounts.includes(v)) amounts.push(v);
  }
  const sale = amounts[0] ?? null;
  const orig = amounts[1] ?? null;
  const price = orig ?? sale;
  const salePrice = orig !== null && sale !== null && sale < orig ? sale : null;
  return {
    slug: realSlug,
    description: extractStory(html),
    sku,
    inStock: !/Hết hàng/.test(html),
    images: images.slice(0, MAX_IMAGE_URLS),
    price,
    salePrice,
    isFastDelivery: html.includes("Giao nhanh"),
  };
}

// --- Tags theo dịp (chỉ từ khóa xuất hiện thật) ---

const OCCASION_KEYWORDS: Array<{ keyword: string; tag: string }> = [
  { keyword: "khai trương", tag: "khai-truong" },
  { keyword: "chúc mừng", tag: "chuc-mung" },
  { keyword: "sinh nhật", tag: "sinh-nhat" },
];

export function deriveOccasionTags(name: string, description: string): string[] {
  const hay = `${name} ${description}`.toLowerCase();
  return OCCASION_KEYWORDS.filter((k) => hay.includes(k.keyword)).map((k) => k.tag);
}

// --- Dòng chuẩn + meta EdenGift trong raw ---

/** Dấu EdenGift trong raw (để classifyRow/runImportChunk nhận ra dòng
 *  EdenGift mà không nhầm cột cùng tên của file CSV/JSON khác). */
export function edengiftRowMeta(row: NormalizedRow): {
  /** true chỉ khi dòng do crawl EdenGift tạo (dấu edengiftSource). */
  isEdenGift: boolean;
  slug: string | null;
  tags: string[];
  isFastDelivery: boolean;
  sourceUrl: string | null;
} {
  const raw = (row.raw ?? {}) as Record<string, unknown>;
  if (raw.edengiftSource !== EDENGIFT_SOURCE_NAME) {
    return { isEdenGift: false, slug: null, tags: [], isFastDelivery: false, sourceUrl: null };
  }
  const slug =
    typeof raw.slug === "string" && PRODUCT_SLUG_RE.test(raw.slug)
      ? raw.slug
      : null;
  const tags = Array.isArray(raw.tags)
    ? raw.tags.filter((t): t is string => typeof t === "string")
    : [];
  return {
    isEdenGift: true,
    slug,
    tags,
    isFastDelivery: raw.isFastDelivery === true,
    sourceUrl:
      typeof raw.sourceUrl === "string" && raw.sourceUrl.startsWith("https://")
        ? raw.sourceUrl
        : null,
  };
}

/** Thẻ danh mục + chi tiết → NormalizedRow (§3.2). Trả null khi
 *  thiếu tên/giá hợp lệ (crawl bỏ qua hàng đó, có ghi lý do). */
export function toNormalizedRow(
  card: EdenGiftCard,
  detail: EdenGiftDetail | null,
): NormalizedRow | null {
  const name = card.name.trim();
  if (name.length < 3 || name.length > 160) return null;
  const price = detail?.price ?? card.price;
  if (price === null || !Number.isInteger(price) || price <= 0 || price > 1_000_000_000) {
    return null;
  }
  let salePrice = detail?.salePrice ?? card.salePrice;
  if (salePrice !== null && (!Number.isInteger(salePrice) || salePrice >= price)) {
    salePrice = null;
  }
  const description = (detail?.description ?? "").slice(
    0,
    MAX_PRODUCT_DESCRIPTION_LENGTH,
  );
  const images =
    detail !== null && detail.images.length > 0
      ? detail.images
      : card.imageUrl !== ""
        ? [card.imageUrl]
        : [];
  const tags = deriveOccasionTags(card.name, description);
  const isFastDelivery = card.isFastDelivery || (detail?.isFastDelivery ?? false);
  const stock = detail === null ? null : detail.inStock ? null : 0;
  // SKU trùng/không khớp mẫu → null (không bịa SKU; kiểm lại ở đây
  // vì toNormalizedRow là ranh giới tạo dòng, không chỉ parser).
  const rawSku = detail?.sku ?? null;
  const sku =
    rawSku !== null && PRODUCT_SKU_RE.test(rawSku.trim().toUpperCase())
      ? rawSku.trim().toUpperCase()
      : null;
  const sourceUrl = card.detailUrl;
  const raw: Record<string, unknown> = {
    externalId: card.slug,
    name,
    description,
    price,
    salePrice,
    categoryName: EDENGIFT_CATEGORY_NAME,
    imageUrls: images,
    stock,
    sku,
    slug: card.slug,
    tags,
    isFastDelivery,
    sourceUrl,
    edengiftSource: EDENGIFT_SOURCE_NAME,
  };
  return {
    externalId: card.slug,
    name,
    description,
    price,
    salePrice,
    categoryName: EDENGIFT_CATEGORY_NAME,
    imageUrls: images.slice(0, MAX_IMAGE_URLS),
    stock,
    sku,
    formulaFlagged: false,
    flaggedFields: [],
    raw,
  };
}

// --- Crawl danh mục ---

export type EdenGiftCrawlResult = {
  rows: NormalizedRow[];
  pagesFetched: number;
  productsFound: number;
  blocked: boolean;
  detailErrors: Array<{ slug: string; reason: string }>;
  skipped: Array<{ slug: string; reason: string }>;
};

export type EdenGiftCrawlOptions = {
  categoryUrl?: string;
  maxPages?: number;
  delayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  onProgress?: (info: { page: number; newProducts: number; total: number }) => void;
};

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** Crawl danh mục hoa tươi: trang 1 = URL gốc, trang N = ?page=N.
 *  Dừng khi trang không còn SP mới, khi chạm 10 trang, hoặc khi
 *  EdenGift trả 429/403 (blocked=true, giữ lại dòng đã lấy được).
 *  Chi tiết lỗi → giữ SP với dữ liệu thẻ (mô tả rỗng, SKU null),
 *  ghi vào detailErrors để lô nhập biết. */
export async function crawlEdenGiftCatalog(
  fetchHtml: HtmlFetcher,
  opts: EdenGiftCrawlOptions = {},
): Promise<EdenGiftCrawlResult> {
  const categoryUrl = opts.categoryUrl ?? EDENGIFT_CATEGORY_URL;
  const maxPages = opts.maxPages ?? EDENGIFT_MAX_PAGES;
  const delayMs = opts.delayMs ?? EDENGIFT_CRAWL_DELAY_MS;
  const sleep = opts.sleep ?? defaultSleep;
  const seen = new Set<string>();
  const rows: NormalizedRow[] = [];
  const detailErrors: EdenGiftCrawlResult["detailErrors"] = [];
  const skipped: EdenGiftCrawlResult["skipped"] = [];
  let pagesFetched = 0;
  let blocked = false;
  let firstRequest = true;

  const politeFetch = async (url: string): Promise<{ status: number; body: string }> => {
    if (!firstRequest && delayMs > 0) await sleep(delayMs);
    firstRequest = false;
    return fetchHtml(url);
  };

  for (let page = 1; page <= maxPages; page++) {
    const url = page === 1 ? categoryUrl : `${categoryUrl}?page=${page}`;
    let body: string;
    try {
      body = (await politeFetch(url)).body;
    } catch (err) {
      if (err instanceof EdenGiftBlockedError) {
        blocked = true;
        break;
      }
      throw err;
    }
    pagesFetched += 1;
    const cards = parseCategoryPage(body);
    const fresh = cards.filter((c) => !seen.has(c.slug));
    if (fresh.length === 0) break;
    for (const card of fresh) {
      seen.add(card.slug);
      let detail: EdenGiftDetail | null = null;
      try {
        detail = parseDetailPage((await politeFetch(card.detailUrl)).body, card.slug);
      } catch (err) {
        if (err instanceof EdenGiftBlockedError) {
          blocked = true;
          break;
        }
        detailErrors.push({
          slug: card.slug,
          reason: err instanceof Error ? err.message : "không tải được trang chi tiết",
        });
      }
      const row = toNormalizedRow(card, detail);
      if (row !== null) rows.push(row);
      else skipped.push({ slug: card.slug, reason: "thiếu tên/giá hợp lệ" });
      opts.onProgress?.({ page, newProducts: fresh.length, total: rows.length });
    }
    if (blocked) break;
  }
  return {
    rows,
    pagesFetched,
    productsFound: seen.size,
    blocked,
    detailErrors,
    skipped,
  };
}
