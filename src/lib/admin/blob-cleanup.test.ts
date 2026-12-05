// Test mock cho helper dọn dẹp Blob Ngày 55 P1 — KHÔNG cần token
// thật, KHÔNG chạm Blob Production hay DB: store Blob giả trong bộ
// nhớ, chạy bằng `npm test`.
//
// RED-FIRST (Ngày 55): hai test đầu ("mở rộng ... thành cả cặp"
// và "xóa theo URL trong product.images ... còn 0 file") ĐƯỢC VIẾT
// TRƯỚC khi sửa expandImageUrls — bản đầu của helper chỉ khử trùng
// (đúng hành vi cũ của harness) nên 2 test này ĐỎ, chứng minh bản
// -t bị sót; sau đó sửa helper thì xanh. Log đỏ/xanh giữ tại
// ~/workspace/day55-shots/blob-cleanup-red-01.log và
// ~/workspace/day55-shots/blob-cleanup-green-01.log.
// Test "hành vi cũ ..." giữ lại dạng PASS để ghi nhận cơ chế lỗi:
// xóa đúng URL đã theo dõi vẫn để sót bản -t.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertBlobStoreEmpty,
  deleteBlobUrls,
  expandImageUrls,
  listAllBlobs,
  listAllPathnames,
  snapshotBlobPathnames,
  type BlobStoreClient,
} from "./blob-cleanup";

/** Store Blob giả trong bộ nhớ, list() phân trang theo cursor. */
class MockBlobStore implements BlobStoreClient {
  private files = new Map<string, string>();
  private failDelUrls = new Set<string>();
  constructor(private pageSize = 100) {}

  put(pathname: string): string {
    const url = `https://mock-store.blob.vercel-storage.com/${pathname}`;
    this.files.set(pathname, url);
    return url;
  }

  failDel(url: string): void {
    this.failDelUrls.add(url);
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
    const size = opts.limit ?? this.pageSize;
    const page = all.slice(start, start + size);
    const next = start + size < all.length ? String(start + size) : undefined;
    return {
      blobs: page.map((p) => ({ pathname: p, url: this.files.get(p) ?? "" })),
      cursor: next,
    };
  }

  async del(url: string): Promise<void> {
    if (this.failDelUrls.has(url)) throw new Error("del lỗi giả");
    for (const [p, u] of this.files) {
      if (u === url) this.files.delete(p);
    }
  }
}

const DISPLAY = "https://mock-store.blob.vercel-storage.com/uploads/abcdef123456-d.webp";
const THUMB = "https://mock-store.blob.vercel-storage.com/uploads/abcdef123456-t.webp";

function storeWithPair(pageSize = 100): { store: MockBlobStore; displayUrl: string } {
  const store = new MockBlobStore(pageSize);
  const displayUrl = store.put("uploads/abcdef123456-d.webp");
  store.put("uploads/abcdef123456-t.webp");
  return { store, displayUrl };
}

describe("blob-cleanup (Ngày 55 P1, mock — không cần token)", () => {
  it("mở rộng URL hiển thị thành cả cặp -d/-t (và ngược lại)", () => {
    assert.deepEqual(expandImageUrls([DISPLAY]), [DISPLAY, THUMB]);
    assert.deepEqual(expandImageUrls([THUMB]), [THUMB, DISPLAY]);
    const other = "https://mock-store.blob.vercel-storage.com/uploads/xyz.jpg";
    assert.deepEqual(expandImageUrls([other]), [other]);
    assert.deepEqual(expandImageUrls([DISPLAY, DISPLAY, THUMB]), [DISPLAY, THUMB]);
  });

  it("xóa theo URL trong product.images (chỉ bản -d) thì cuối cùng còn 0 file", async () => {
    const { store, displayUrl } = storeWithPair();
    const res = await deleteBlobUrls(store, [displayUrl]);
    assert.deepEqual(res.failed, []);
    assert.equal(
      store.pathnames().length,
      0,
      `sau dọn dẹp phải còn 0 file, thực tế còn: ${store.pathnames().join(", ")}`,
    );
  });

  it("hành vi cũ: chỉ xóa đúng URL đã theo dõi thì bản -t còn sót (ghi nhận lỗi gốc)", async () => {
    const { store, displayUrl } = storeWithPair();
    await store.del(displayUrl);
    assert.deepEqual(store.pathnames(), ["uploads/abcdef123456-t.webp"]);
  });

  it("dọn dẹp trong finally: test fail giữa chừng vẫn xóa hết cặp -d/-t", async () => {
    const { store, displayUrl } = storeWithPair();
    try {
      assert.equal(displayUrl.length > 0, true);
      throw new Error("fail giả giữa chừng");
    } catch {
      // Mô phỏng after()/finally của harness.
      await deleteBlobUrls(store, [displayUrl]);
    }
    assert.equal(store.pathnames().length, 0);
  });

  it("xóa best-effort: một URL lỗi vẫn xóa URL còn lại, không ném", async () => {
    const { store, displayUrl } = storeWithPair();
    store.failDel(THUMB);
    const res = await deleteBlobUrls(store, [displayUrl]);
    assert.deepEqual(res.failed, [THUMB]);
    assert.deepEqual(store.pathnames(), ["uploads/abcdef123456-t.webp"]);
  });

  it("guard: store có sẵn 1 file → từ chối, không xóa gì", async () => {
    const store = new MockBlobStore();
    store.put("uploads/cu-co-san-d.webp");
    await assert.rejects(() => assertBlobStoreEmpty(store), /Từ chối chạy.*1 file/);
    assert.equal(store.pathnames().length, 1, "guard không được xóa file có sẵn");
  });

  it("guard: store trống → cho chạy", async () => {
    const store = new MockBlobStore();
    await assertBlobStoreEmpty(store);
  });

  it("guard + liệt kê đi hết phân trang: file ở trang sau vẫn bị phát hiện", async () => {
    const store = new MockBlobStore(1); // 1 file/trang
    store.put("uploads/a-d.webp");
    store.put("uploads/b-d.webp");
    store.put("uploads/c-d.webp");
    assert.deepEqual(await listAllPathnames(store), [
      "uploads/a-d.webp",
      "uploads/b-d.webp",
      "uploads/c-d.webp",
    ]);
    const blobs = await listAllBlobs(store);
    assert.deepEqual(
      blobs.map((b) => b.url),
      [
        "https://mock-store.blob.vercel-storage.com/uploads/a-d.webp",
        "https://mock-store.blob.vercel-storage.com/uploads/b-d.webp",
        "https://mock-store.blob.vercel-storage.com/uploads/c-d.webp",
      ],
    );
    await assert.rejects(() => assertBlobStoreEmpty(store), /Từ chối chạy.*3 file/);
  });

  it("snapshot uploads/ trước/sau: không đổi khi không có upload mới", async () => {
    const store = new MockBlobStore();
    store.put("uploads/cu-d.webp");
    const before = await snapshotBlobPathnames(store, "uploads/");
    assert.deepEqual([...before], ["uploads/cu-d.webp"]);
    const after = await snapshotBlobPathnames(store, "uploads/");
    assert.deepEqual(after, before);
  });
});
