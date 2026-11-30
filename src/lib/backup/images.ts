// Sao lưu ảnh được DB tham chiếu (Ngày 27 Phần E).
//
// Ảnh Blob KHÔNG nằm trong tệp sao lưu mã hóa (chỉ có URL trong
// các hàng DB — xem src/lib/backup/FORMAT.md). Script
// `npm run backup:images` tải mọi ảnh mà DB đang trỏ tới về thư
// mục local `backup-images/<yyyyMMdd-HHmmss>/`, để Henry giữ một
// bản ngoài Vercel/Blob.
//
// Nguồn ảnh (đọc từ prisma/schema.prisma — mọi trường URL ảnh):
//   - Product.images (mảng String[]) — ảnh sản phẩm
//   - Category.coverImage — ảnh đại diện danh mục
//   - NewsArticle.coverImage — ảnh bìa bài tin
//   - OrderItem.image — ảnh chụp tại thời điểm đặt (bản sao trong đơn)
//   - SiteSetting: general.logo, general.favicon,
//     seo.defaultOgImage — logo/favicon/ảnh OG trong cài đặt
//   - Kèm theo: bản thu nhỏ `-t.webp` suy ra từ ảnh hiển thị
//     `-d.webp` của sản phẩm (quy ước Ngày 26 A1, xem
//     src/lib/image-urls.ts) — không phải trường DB, ghi rõ
//     `derived: true` trong manifest.
// KHÔNG gồm (không phải ảnh đang được trỏ tới): ImportRow.payload
// (URL nguồn đã tải về thành Product.images khi nhập), URL cũ
// trong SettingsAudit (lịch sử, không phải ảnh đang dùng),
// /images/placeholder.svg thì CÓ gồm (nó là ảnh trong public/).
//
// URL http(s) (Blob/CDN) tải qua safeFetch (SSRF-safe: chặn
// loopback/IP nội bộ, ghim IP đã kiểm, tối đa 3 redirect, kiểm
// Content-Type + magic bytes ảnh); đường dẫn bắt đầu `/`
// đọc từ thư mục public/ local. Ảnh thiếu (404/không tải được/
// file local không tồn tại) được liệt kê cuối cùng và script
// thoát khác 0 — nhưng vẫn tải được những ảnh còn lại.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";
import { thumbUrl } from "../image-urls";
import { safeFetch, SafeFetchError } from "../safe-fetch";
import type { BackupTables } from "./index";

// Khóa SiteSetting chứa URL ảnh (xem src/lib/settings.ts).
export const IMAGE_SETTING_KEYS = [
  "general.logo",
  "general.favicon",
  "seo.defaultOgImage",
] as const;

export type ImageReference = {
  /** Vd "Product#12.images[0]", "SiteSetting:general.logo". */
  source: string;
  url: string;
  /** Thư mục con trong thư mục đích, vd "products/12". */
  dir: string;
  /** true = bản thu nhỏ suy ra từ ảnh -d.webp, không phải trường DB. */
  derived?: boolean;
};

type MinimalClient = {
  product: { findMany: (args: unknown) => Promise<Array<{ id: number; images: string[] }>> };
  category: { findMany: (args: unknown) => Promise<Array<{ id: number; coverImage: string | null }>> };
  newsArticle: { findMany: (args: unknown) => Promise<Array<{ id: number; coverImage: string }>> };
  orderItem: { findMany: (args: unknown) => Promise<Array<{ id: number; image: string | null }>> };
  siteSetting: { findMany: (args: unknown) => Promise<Array<{ key: string; value: string }>> };
};

// Hàng đã tách khỏi nguồn (DB hay tệp sao lưu) — chỉ cần các
// trường ảnh, giá trị lấy từ JSON nên kiểm kiểu phòng thủ.
type PlainImageRows = {
  products: Array<{ id: number; images: unknown }>;
  categories: Array<{ id: number; coverImage: unknown }>;
  news: Array<{ id: number; coverImage: unknown }>;
  items: Array<{ id: number; image: unknown }>;
  settings: Array<{ key: string; value: unknown }>;
};

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : [];
}

// Liệt kê MỌI ảnh từ các hàng đã tách nguồn, theo thứ tự: sản
// phẩm, danh mục, bài tin, dòng đơn, cài đặt. Bỏ qua rỗng/null.
function collectFromPlainRows(rows: PlainImageRows): ImageReference[] {
  const refs: ImageReference[] = [];
  for (const p of rows.products) {
    asStringArray(p.images).forEach((url, i) => {
      const u = url.trim();
      if (u === "") return;
      refs.push({ source: `Product#${p.id}.images[${i}]`, url: u, dir: `products/${p.id}` });
      const thumb = thumbUrl(u);
      if (thumb !== u) {
        refs.push({
          source: `Product#${p.id}.images[${i}] (bản thu nhỏ)`,
          url: thumb,
          dir: `products/${p.id}`,
          derived: true,
        });
      }
    });
  }
  for (const c of rows.categories) {
    const u = asString(c.coverImage).trim();
    if (u === "") continue;
    refs.push({ source: `Category#${c.id}.coverImage`, url: u, dir: `categories/${c.id}` });
  }
  for (const n of rows.news) {
    const u = asString(n.coverImage).trim();
    if (u === "") continue;
    refs.push({ source: `NewsArticle#${n.id}.coverImage`, url: u, dir: `news/${n.id}` });
  }
  for (const item of rows.items) {
    const u = asString(item.image).trim();
    if (u === "") continue;
    refs.push({ source: `OrderItem#${item.id}.image`, url: u, dir: `order-items/${item.id}` });
  }
  for (const s of rows.settings) {
    const u = asString(s.value).trim();
    if (u === "") continue;
    refs.push({
      source: `SiteSetting:${s.key}`,
      url: u,
      dir: `settings/${s.key.replace(/\./g, "-")}`,
    });
  }
  return refs;
}

// Liệt kê MỌI ảnh được DB tham chiếu, theo thứ tự: sản phẩm,
// danh mục, bài tin, dòng đơn, cài đặt. Bỏ qua giá trị rỗng/null.
export async function collectImageReferences(
  client: PrismaClient | MinimalClient,
): Promise<ImageReference[]> {
  const products = await client.product.findMany({
    select: { id: true, images: true },
    orderBy: { id: "asc" },
  });
  const categories = await client.category.findMany({
    select: { id: true, coverImage: true },
    orderBy: { id: "asc" },
  });
  const news = await client.newsArticle.findMany({
    select: { id: true, coverImage: true },
    orderBy: { id: "asc" },
  });
  const items = await client.orderItem.findMany({
    select: { id: true, image: true },
    orderBy: { id: "asc" },
  });
  const settings = await client.siteSetting.findMany({
    where: { key: { in: [...IMAGE_SETTING_KEYS] } },
    select: { key: true, value: true },
    orderBy: { key: "asc" },
  });
  return collectFromPlainRows({ products, categories, news, items, settings });
}

// Ngày 28 E: liệt kê ảnh từ các bảng trong một tệp sao lưu đã
// giải mã (decryptBackup) — KHÔNG cần DB. Cùng logic liệt kê như
// collectImageReferences (chung collectFromPlainRows), chỉ khác
// nguồn hàng. Dùng cho `npm run backup:images --
// --from-backup=<tệp.bin>` để sao lưu ảnh của live từ tệp sao lưu.
export function collectImageReferencesFromTables(
  tables: BackupTables,
): ImageReference[] {
  const products = (tables.Product ?? []).map((row) => ({
    id: row.id as number,
    images: row.images,
  }));
  const categories = (tables.Category ?? []).map((row) => ({
    id: row.id as number,
    coverImage: row.coverImage,
  }));
  const news = (tables.NewsArticle ?? []).map((row) => ({
    id: row.id as number,
    coverImage: row.coverImage,
  }));
  const items = (tables.OrderItem ?? []).map((row) => ({
    id: row.id as number,
    image: row.image,
  }));
  const settings = (tables.SiteSetting ?? [])
    .filter((row) =>
      (IMAGE_SETTING_KEYS as readonly string[]).includes(asString(row.key)),
    )
    .map((row) => ({ key: asString(row.key), value: row.value }));
  return collectFromPlainRows({ products, categories, news, items, settings });
}

export type ClassifiedImageUrl =
  | { kind: "remote"; url: string }
  | { kind: "local"; pathname: string }
  | { kind: "invalid"; reason: string };

// Phân loại một URL ảnh: http(s) (kể cả //host) → tải qua mạng;
// đường dẫn bắt đầu "/" → file trong public/; còn lại → không hợp lệ.
export function classifyImageUrl(rawUrl: string): ClassifiedImageUrl {
  const url = (rawUrl ?? "").trim();
  if (url === "") return { kind: "invalid", reason: "URL trống" };
  if (/^https?:\/\//i.test(url)) return { kind: "remote", url };
  if (url.startsWith("//")) return { kind: "remote", url: `https:${url}` };
  if (url.startsWith("/")) {
    const pathname = url.split(/[?#]/)[0];
    const segments = pathname.split("/").filter((s) => s !== "");
    if (segments.includes("..")) {
      return { kind: "invalid", reason: "đường dẫn chứa .. (không hợp lệ)" };
    }
    return { kind: "local", pathname };
  }
  return { kind: "invalid", reason: `không phải URL http(s) hay đường dẫn nội bộ: ${url}` };
}

export type MissingImage = { source: string; url: string; reason: string };

export type ImageDownloadSummary = {
  totalReferences: number;
  uniqueUrls: number;
  downloaded: number;
  missing: MissingImage[];
  outDir: string;
};

export type ManifestEntry = {
  source: string;
  url: string;
  derived: boolean;
  status: "ok" | "missing";
  file?: string;
  reason?: string;
};

// Tên file an toàn từ URL: chỉ giữ basename, thay ký tự lạ bằng "_".
export function safeFileNameFromUrl(url: string): string {
  let pathname: string;
  try {
    pathname = new URL(url, "https://invalid.local").pathname;
  } catch {
    pathname = url.split(/[?#]/)[0];
  }
  let base = pathname.split("/").filter((s) => s !== "").pop() ?? "";
  try {
    base = decodeURIComponent(base);
  } catch {
    // Giữ nguyên base chưa giải mã được.
  }
  base = base.replace(/[^A-Za-z0-9._-]/g, "_").replace(/^\.+/, "");
  return base === "" ? "image" : base;
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

type FetchImpl = (url: string, init: { signal: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  arrayBuffer: () => Promise<ArrayBuffer>;
}>;

// Tải mọi ảnh trong danh sách về outDir (giữ cấu trúc theo
// bảng/id trong ref.dir), ghi manifest.json. URL trùng nhau chỉ
// tải một lần (mọi ref cùng URL trỏ chung một file). Ảnh thiếu
// vẫn ghi vào manifest + danh sách missing, không dừng cả đợt.
export async function downloadImageReferences(
  refs: ImageReference[],
  opts: {
    outDir: string;
    publicDir: string;
    fetchImpl?: FetchImpl;
    timeoutMs?: number;
    /** CHỈ DÙNG CHO TEST — cho phép safeFetch tới máy chủ giả loopback.
     *  Script production không bao giờ đặt. */
    allowLoopbackForTest?: boolean;
  },
): Promise<ImageDownloadSummary> {
  const timeoutMs = opts.timeoutMs ?? 10_000;
  // Mặc định: tải URL remote qua safeFetch (SSRF-safe), KHÔNG dùng
  // fetch thô — URL ảnh lấy từ DB có thể do admin nhập, fetch trực
  // tiếp sẽ cho phép chạm tới loopback/IP nội bộ/metadata đám mây
  // (Ngày 27 kiểm độc lập: quét tĩnh C7 báo FAIL trước khi sửa).
  const fetchImpl: FetchImpl =
    opts.fetchImpl ??
    (async (url) => {
      const r = await safeFetch(url, {
        kind: "image",
        timeoutMs,
        maxBytes: MAX_IMAGE_BYTES,
        allowLoopbackForTest: opts.allowLoopbackForTest ?? false,
      });
      return {
        ok: r.status >= 200 && r.status < 300,
        status: r.status,
        arrayBuffer: async () =>
          r.body.buffer.slice(
            r.body.byteOffset,
            r.body.byteOffset + r.body.byteLength,
          ) as ArrayBuffer,
      };
    });
  await mkdir(opts.outDir, { recursive: true });

  // Gom theo URL duy nhất (giữ ref đầu tiên làm chủ file).
  const byUrl = new Map<string, { ref: ImageReference; sources: ImageReference[] }>();
  for (const ref of refs) {
    const entry = byUrl.get(ref.url);
    if (entry) entry.sources.push(ref);
    else byUrl.set(ref.url, { ref, sources: [ref] });
  }

  const manifest: ManifestEntry[] = [];
  const missing: MissingImage[] = [];
  let downloaded = 0;
  const usedNames = new Map<string, number>();

  for (const { ref, sources } of byUrl.values()) {
    const classified = classifyImageUrl(ref.url);
    let bytes: Buffer | null = null;
    let reason: string | null = null;
    if (classified.kind === "invalid") {
      reason = classified.reason;
    } else if (classified.kind === "local") {
      try {
        const filePath = path.join(opts.publicDir, classified.pathname);
        const resolved = path.resolve(filePath);
        const root = path.resolve(opts.publicDir);
        if (resolved !== root && !resolved.startsWith(root + path.sep)) {
          reason = "đường dẫn thoát khỏi thư mục public";
        } else {
          bytes = await readFile(resolved);
        }
      } catch {
        reason = "file local không tồn tại trong public/";
      }
    } else {
      try {
        const res = await fetchImpl(classified.url, {
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok) {
          reason = `HTTP ${res.status}`;
        } else {
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.length > MAX_IMAGE_BYTES) reason = "file quá lớn (> 10 MB)";
          else bytes = buf;
        }
      } catch (error) {
        if (error instanceof SafeFetchError) {
          // Thông báo của safeFetch đã chứa mã HTTP (vd "máy chủ trả
          // HTTP 404") hoặc lý do chặn (SSRF) — giữ nguyên để
          // manifest chẩn đoán được; chỉ chuẩn hóa timeout và
          // invalid_url (thông báo gốc có thể lặp lại URL).
          reason =
            error.code === "timeout"
              ? "hết thời gian chờ (10 giây)"
              : error.code === "invalid_url"
                ? "URL không hợp lệ"
                : error.message;
        } else {
          reason =
            error instanceof Error && error.name === "TimeoutError"
              ? "hết thời gian chờ (10 giây)"
              : "không tải được (lỗi mạng/DNS)";
        }
      }
    }

    if (bytes === null) {
      const why = reason ?? "không tải được";
      for (const s of sources) {
        manifest.push({ source: s.source, url: s.url, derived: s.derived ?? false, status: "missing", reason: why });
        missing.push({ source: s.source, url: s.url, reason: why });
      }
      continue;
    }

    // Tên file: basename của URL; trùng tên trong cùng thư mục thì
    // thêm hậu tố -2, -3... (chỉ xảy ra khi hai URL khác nhau cùng
    // basename về chung một thư mục).
    const dir = path.join(opts.outDir, ref.dir);
    await mkdir(dir, { recursive: true });
    const baseName = safeFileNameFromUrl(ref.url);
    const dirKey = `${ref.dir}/${baseName}`;
    const n = (usedNames.get(dirKey) ?? 0) + 1;
    usedNames.set(dirKey, n);
    const fileName =
      n === 1 ? baseName : baseName.replace(/(\.[^.]+)?$/, (m) => `-${n}${m}`);
    const relPath = path.join(ref.dir, fileName).split(path.sep).join("/");
    await writeFile(path.join(dir, fileName), bytes);
    downloaded += 1;
    for (const s of sources) {
      manifest.push({ source: s.source, url: s.url, derived: s.derived ?? false, status: "ok", file: relPath });
    }
  }

  await writeFile(
    path.join(opts.outDir, "manifest.json"),
    JSON.stringify(
      { createdAt: new Date().toISOString(), totalReferences: refs.length, uniqueUrls: byUrl.size, downloaded, missing: missing.length, entries: manifest },
      null,
      2,
    ),
    "utf8",
  );

  return {
    totalReferences: refs.length,
    uniqueUrls: byUrl.size,
    downloaded,
    missing,
    outDir: opts.outDir,
  };
}
