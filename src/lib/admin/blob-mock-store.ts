// Store Blob giả trong bộ nhớ cho dry-run harness V1 (Ngày 56 P3) +
// test vòng đời (Ngày 56 P1) — KHÔNG cần token, KHÔNG chạm mạng,
// KHÔNG chạm Blob Production hay DB.
//
// Hai giao diện trỏ vào cùng một store:
// - BlobStoreClient (blob-cleanup.ts): list/del — guard, snapshot,
//   dọn dẹp của harness.
// - BlobClient (storage.ts): put/del — adapter Blob của pipeline
//   (saveImageVariants) khi harness chạy ở chế độ mock.
// Thêm head() cho V1.9 và đếm số lần del để test vòng đời khẳng
// định after() không xóa gì khi guard chưa qua.
//
// URL giả dùng host blob.vercel-storage.com để các assert "ảnh phải
// là URL Blob" của harness vẫn đúng; bytes chỉ nằm trong bộ nhớ
// tiến trình này, không bao giờ rời máy.

import type { BlobStoreClient } from "./blob-cleanup";
import type { BlobClient } from "@/lib/storage";

/** Host giả — khớp regex /blob\.vercel-storage\.com/i của harness. */
export const MOCK_BLOB_HOST = "mock-store.blob.vercel-storage.com";

export type MockBlobEntry = {
  body: Buffer;
  contentType: string;
  url: string;
};

/** Store Blob giả trong bộ nhớ, list() phân trang theo cursor. */
export class MockBlobStore {
  private files = new Map<string, MockBlobEntry>();
  private failDelUrls = new Set<string>();
  private _delCalls = 0;
  private _putCalls = 0;

  constructor(private defaultPageSize = 100) {}

  /** Số lần del() đã gọi (kể cả del URL không có) — test vòng đời đếm. */
  get delCalls(): number {
    return this._delCalls;
  }

  get putCalls(): number {
    return this._putCalls;
  }

  urlFor(pathname: string): string {
    return `https://${MOCK_BLOB_HOST}/${pathname}`;
  }

  put(pathname: string, body: Buffer = Buffer.alloc(0), contentType = "image/webp"): string {
    const url = this.urlFor(pathname);
    this.files.set(pathname, { body, contentType, url });
    this._putCalls += 1;
    return url;
  }

  /** Ép lần del URL này lỗi (mô phỏng lỗi xóa best-effort). */
  failDel(url: string): void {
    this.failDelUrls.add(url);
  }

  getByUrl(url: string): MockBlobEntry | undefined {
    for (const entry of this.files.values()) {
      if (entry.url === url) return entry;
    }
    return undefined;
  }

  getByPathname(pathname: string): MockBlobEntry | undefined {
    return this.files.get(pathname);
  }

  pathnames(): string[] {
    return [...this.files.keys()].sort();
  }

  async list(opts: {
    prefix?: string;
    cursor?: string;
    limit?: number;
  }): Promise<{ blobs: Array<{ pathname: string; url: string }>; cursor?: string }> {
    const all = this.pathnames().filter((p) => !opts.prefix || p.startsWith(opts.prefix));
    const start = opts.cursor ? Number(opts.cursor) : 0;
    const size = opts.limit ?? this.defaultPageSize;
    const page = all.slice(start, start + size);
    const next = start + size < all.length ? String(start + size) : undefined;
    return {
      blobs: page.map((p) => ({ pathname: p, url: this.files.get(p)?.url ?? "" })),
      cursor: next,
    };
  }

  async del(url: string): Promise<void> {
    this._delCalls += 1;
    if (this.failDelUrls.has(url)) throw new Error("del lỗi giả");
    for (const [p, entry] of this.files) {
      if (entry.url === url) this.files.delete(p);
    }
  }

  /** Ném khi URL không còn (giống head() của SDK thật sau khi xóa). */
  async head(url: string): Promise<void> {
    if (!this.getByUrl(url)) {
      throw new Error(`[mock-blob] không có file: ${url}`);
    }
  }
}

/** Client dọn dẹp/guard (BlobStoreClient) trỏ vào store giả. */
export function mockBlobStoreClient(store: MockBlobStore): BlobStoreClient {
  return {
    list: (opts) => store.list(opts),
    del: (url) => store.del(url),
  };
}

/** Client upload cho adapter Blob (storage.ts BlobClient) trỏ vào store giả. */
export function mockStorageBlobClient(store: MockBlobStore): BlobClient {
  return {
    put: async (pathname, body, options) => ({
      url: store.put(pathname, body, options.contentType),
    }),
    del: async (url) => {
      await store.del(url);
    },
  };
}
