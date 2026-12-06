// Snapshot crawl EdenGift — pha 1 của P2 (đặc tả Claude Ngày 61).
//
// Crawl ghi snapshot (JSON + ảnh) ra thư mục ngoài repo rồi pha 2
// mới đọc snapshot để ghi DB. Snapshot là bằng chứng có thể kiểm
// lại: đúng 179 SP nào, giá nào, ảnh nào — trước khi bất cứ dòng
// nào chạm DB. Không gọi mạng trong module này trừ
// downloadSnapshotImages (tải ảnh qua safeFetch kind "image").
//
// Không ghi DB, không đọc DB. File JSON ghi bằng fs thường (chạy
// trên máy quản trị, không phải trong server action).

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { safeFetch, SafeFetchError } from "@/lib/safe-fetch";
import {
  EDENGIFT_CATEGORY_URL,
  EDENGIFT_CRAWL_USER_AGENT,
  type EdenGiftCrawlResult,
} from "./edengift";
import type { NormalizedRow } from "./parse";

export const EDENGIFT_SNAPSHOT_VERSION = 1;
export const EDENGIFT_SNAPSHOT_FILE = "snapshot.json";
export const EDENGIFT_SNAPSHOT_IMAGES_DIR = "images";

export type EdenGiftSnapshotRow = {
  slug: string;
  name: string;
  /** Giá gốc (quyết định của Henry 06/12 ~20:24: nhập cả 2 giá). */
  price: number;
  /** Giá bán; null khi trang chỉ hiện 1 mức giá (không giảm giá). */
  salePrice: number | null;
  categoryName: string;
  imageUrls: string[];
  sourceUrl: string;
  inStock: boolean;
  isFastDelivery: boolean;
  tags: string[];
  /** Tên file ảnh đã tải trong thư mục images/ (rỗng nếu --no-images). */
  imageFiles: string[];
};

export type EdenGiftSnapshot = {
  version: typeof EDENGIFT_SNAPSHOT_VERSION;
  crawledAt: string;
  categoryUrl: string;
  pagesFetched: number;
  productsFound: number;
  rows: EdenGiftSnapshotRow[];
  detailErrors: EdenGiftCrawlResult["detailErrors"];
  skipped: EdenGiftCrawlResult["skipped"];
};

/** Kết quả crawl (NormalizedRow) → snapshot. Bỏ mọi trường ngoài
 *  phạm vi P2 (không mô tả, không SKU, không nhãn giảm). */
export function snapshotFromCrawl(
  crawl: EdenGiftCrawlResult,
  crawledAt = new Date().toISOString(),
): EdenGiftSnapshot {
  return {
    version: EDENGIFT_SNAPSHOT_VERSION,
    crawledAt,
    categoryUrl: EDENGIFT_CATEGORY_URL,
    pagesFetched: crawl.pagesFetched,
    productsFound: crawl.productsFound,
    rows: crawl.rows.map((row) => {
      const raw = (row.raw ?? {}) as Record<string, unknown>;
      const tags = Array.isArray(raw.tags)
        ? raw.tags.filter((t): t is string => typeof t === "string")
        : [];
      return {
        slug: row.externalId,
        name: row.name,
        price: row.price,
        salePrice: row.salePrice,
        categoryName: row.categoryName ?? "Hoa tươi",
        imageUrls: [...row.imageUrls],
        sourceUrl:
          typeof raw.sourceUrl === "string" ? raw.sourceUrl : "",
        inStock: row.stock !== 0,
        isFastDelivery: raw.isFastDelivery === true,
        tags,
        imageFiles: [],
      };
    }),
    detailErrors: crawl.detailErrors,
    skipped: crawl.skipped,
  };
}

/** Ghi snapshot.json vào thư mục (tạo thư mục nếu chưa có). Trả
 *  đường dẫn file đã ghi. */
export function writeEdenGiftSnapshot(
  dir: string,
  snapshot: EdenGiftSnapshot,
): string {
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, EDENGIFT_SNAPSHOT_FILE);
  writeFileSync(file, JSON.stringify(snapshot, null, 2), "utf8");
  return file;
}

/** Đọc + kiểm snapshot. Ném lỗi khi sai định dạng (không bao giờ
 *  import từ snapshot hỏng). */
export function readEdenGiftSnapshot(file: string): EdenGiftSnapshot {
  const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (typeof parsed !== "object" || parsed === null) {
    throw new Error(`Snapshot không phải object: ${file}`);
  }
  const s = parsed as Partial<EdenGiftSnapshot>;
  if (s.version !== EDENGIFT_SNAPSHOT_VERSION) {
    throw new Error(
      `Snapshot phiên bản không hỗ trợ: ${String(s.version)} (muốn ${EDENGIFT_SNAPSHOT_VERSION})`,
    );
  }
  if (!Array.isArray(s.rows)) {
    throw new Error(`Snapshot thiếu rows: ${file}`);
  }
  for (const [i, r] of s.rows.entries()) {
    const row = r as Partial<EdenGiftSnapshotRow>;
    if (
      typeof row.slug !== "string" ||
      row.slug === "" ||
      typeof row.name !== "string" ||
      row.name === "" ||
      !Number.isInteger(row.price) ||
      (row.price as number) <= 0 ||
      (row.salePrice !== undefined &&
        row.salePrice !== null &&
        (!Number.isInteger(row.salePrice) ||
          (row.salePrice as number) <= 0 ||
          (row.salePrice as number) >= (row.price as number))) ||
      !Array.isArray(row.imageUrls) ||
      typeof row.sourceUrl !== "string"
    ) {
      throw new Error(`Snapshot hàng ${i} thiếu trường bắt buộc: ${file}`);
    }
  }
  return s as EdenGiftSnapshot;
}

const IMAGE_EXT_BY_CONTENT_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

export type DownloadSnapshotImagesResult = {
  downloaded: number;
  failed: Array<{ slug: string; url: string; reason: string }>;
};

/** Tải ảnh của snapshot về thư mục images/ (ghi tên file vào
 *  row.imageFiles). Lỗi từng ảnh chỉ ghi vào failed, không dừng
 *  cả đợt (pha 2 tạo SP không ảnh cho hàng lỗi). Nghỉ delayMs giữa
 *  các lần tải (lịch sự, như crawl). */
export async function downloadSnapshotImages(
  snapshot: EdenGiftSnapshot,
  dir: string,
  opts: {
    delayMs?: number;
    sleep?: (ms: number) => Promise<void>;
    /** CHỈ cho test local (máy chủ giả loopback). Production: false. */
    allowLoopbackForTest?: boolean;
  } = {},
): Promise<DownloadSnapshotImagesResult> {
  const delayMs = opts.delayMs ?? 2000;
  const sleep = opts.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const imagesDir = path.join(dir, EDENGIFT_SNAPSHOT_IMAGES_DIR);
  mkdirSync(imagesDir, { recursive: true });
  const failed: DownloadSnapshotImagesResult["failed"] = [];
  let downloaded = 0;
  let first = true;
  for (const row of snapshot.rows) {
    for (let i = 0; i < row.imageUrls.length; i++) {
      const url = row.imageUrls[i];
      if (!first && delayMs > 0) await sleep(delayMs);
      first = false;
      try {
        const r = await safeFetch(url, {
          kind: "image",
          userAgent: EDENGIFT_CRAWL_USER_AGENT,
          timeoutMs: 30_000,
          allowLoopbackForTest: opts.allowLoopbackForTest ?? false,
        });
        const ext =
          IMAGE_EXT_BY_CONTENT_TYPE[r.contentType.split(";")[0].trim()] ?? "bin";
        const fileName = `${row.slug}-${i + 1}.${ext}`;
        writeFileSync(path.join(imagesDir, fileName), r.body);
        row.imageFiles.push(fileName);
        downloaded += 1;
      } catch (err) {
        failed.push({
          slug: row.slug,
          url,
          reason: err instanceof Error ? err.message : "không tải được ảnh",
        });
      }
    }
  }
  return { downloaded, failed };
}

/** Snapshot → NormalizedRow để đi qua đúng luồng import có sẵn
 *  (preview → runImportChunk → duyệt). */
export function snapshotRowToNormalizedRow(
  row: EdenGiftSnapshotRow,
): NormalizedRow | null {
  if (row.name.trim().length < 3) return null;
  if (!Number.isInteger(row.price) || row.price <= 0) return null;
  const salePrice =
    row.salePrice !== undefined &&
    row.salePrice !== null &&
    Number.isInteger(row.salePrice) &&
    row.salePrice > 0 &&
    row.salePrice < row.price
      ? row.salePrice
      : null;
  const raw: Record<string, unknown> = {
    externalId: row.slug,
    name: row.name,
    description: "",
    price: row.price,
    salePrice,
    categoryName: row.categoryName,
    imageUrls: row.imageUrls,
    stock: row.inStock ? null : 0,
    sku: null,
    slug: row.slug,
    tags: row.tags,
    isFastDelivery: row.isFastDelivery,
    sourceUrl: row.sourceUrl,
    edengiftSource: "edengift",
  };
  return {
    externalId: row.slug,
    name: row.name,
    description: "",
    price: row.price,
    salePrice,
    categoryName: row.categoryName,
    imageUrls: [...row.imageUrls],
    stock: row.inStock ? null : 0,
    sku: null,
    formulaFlagged: false,
    flaggedFields: [],
    raw,
  };
}

/** Lỗi 429/403 khi tải ảnh — lỗi SafeFetchError, để CLI quyết định
 *  dừng hay tiếp tục (không tự retry dồn dập). */
export function isSnapshotImageBlocked(err: unknown): boolean {
  return (
    err instanceof SafeFetchError && /HTTP (429|403)\b/.test(err.message)
  );
}
