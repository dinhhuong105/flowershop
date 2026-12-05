// Helper dọn dẹp + chặn chạy nhầm store cho harness V1 Blob
// (Ngày 55 P1 — sửa verdict Ngày 54).
//
// VẤN ĐỀ GỐC: saveImageVariants("product") tải lên cả cặp
// `<hash>-d.webp` (hiển thị) và `<hash>-t.webp` (thu nhỏ), nhưng
// fetchRowImages chỉ trả saved.url (bản -d). Harness cũ chỉ theo
// dõi/xóa URL trong product.images nên bản -t còn sót trên store.
// Helper này là nơi DUY NHẤT suy ra/xóa cả cặp, để harness và test
// mock cùng dùng một logic.
//
// Thuần + client truyền vào: test mock dùng store trong bộ nhớ,
// KHÔNG cần token thật; nhánh LIVE của harness truyền SDK
// @vercel/blob thật. Không import @vercel/blob ở đây.

import { displayUrl, thumbUrl } from "@/lib/image-urls";

/** Tối thiểu client Blob mà helper cần (đủ cho SDK thật lẫn mock). */
export type BlobStoreClient = {
  list: (opts: {
    prefix?: string;
    cursor?: string;
    limit?: number;
  }) => Promise<{
    blobs: Array<{ pathname: string; url: string }>;
    cursor?: string;
  }>;
  del: (url: string) => Promise<void>;
};

/**
 * Mở rộng danh sách URL ảnh thành CẢ CẶP -d/-t.
 *
 * Mỗi URL -d.webp suy ra bản -t.webp cùng hash (và ngược lại) qua
 * thumbUrl()/displayUrl(); URL không theo quy ước -d/-t giữ nguyên.
 * Trả về đã khử trùng, giữ thứ tự gặp đầu tiên.
 *
 * Đây là bản sửa Ngày 55 P1: bản cũ chỉ khử trùng nên harness chỉ
 * xóa bản -d, bản -t còn sót trên store (test mock đỏ trước khi
 * sửa, xem src/lib/admin/blob-cleanup.test.ts).
 */
export function expandImageUrls(urls: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const u of urls) {
    if (!u) continue;
    const pair = [u];
    const counterpart = thumbUrl(u) !== u ? thumbUrl(u) : displayUrl(u);
    if (counterpart !== u) pair.push(counterpart);
    for (const v of pair) {
      if (!seen.has(v)) {
        seen.add(v);
        out.push(v);
      }
    }
  }
  return out;
}

/**
 * Liệt kê TẤT CẢ blob dưới một tiền tố (hoặc toàn store khi không
 * truyền prefix), đi hết phân trang qua cursor. Giới hạn 1000
 * trang + dừng khi cursor lặp để không quay vòng vô hạn.
 */
export async function listAllBlobs(
  client: BlobStoreClient,
  prefix?: string,
): Promise<Array<{ pathname: string; url: string }>> {
  const out: Array<{ pathname: string; url: string }> = [];
  let cursor: string | undefined;
  const seenCursors = new Set<string>();
  for (let page = 0; page < 1000; page += 1) {
    const res = await client.list({ prefix, cursor, limit: 100 });
    for (const b of res.blobs) out.push({ pathname: b.pathname, url: b.url });
    if (!res.cursor || seenCursors.has(res.cursor)) break;
    seenCursors.add(res.cursor);
    cursor = res.cursor;
  }
  return out;
}

/** Chỉ lấy pathname (dùng cho snapshot so sánh trước/sau). */
export async function listAllPathnames(
  client: BlobStoreClient,
  prefix?: string,
): Promise<string[]> {
  return (await listAllBlobs(client, prefix)).map((b) => b.pathname);
}

/** Ảnh chụp tập pathname dưới một tiền tố (so sánh trước/sau). */
export async function snapshotBlobPathnames(
  client: BlobStoreClient,
  prefix: string,
): Promise<Set<string>> {
  return new Set(await listAllPathnames(client, prefix));
}

/**
 * Chặn chạy nhầm store (Ngày 55 P1): ném lỗi rõ ràng khi store đã
 * có BẤT KỲ file nào trước khi bắt đầu — không ghi gì thêm. Cách
 * này cũng chặn trường hợp đặt nhầm token Production đang có dữ
 * liệu. Liệt kê toàn store (không prefix), đi hết phân trang.
 */
export async function assertBlobStoreEmpty(client: BlobStoreClient): Promise<void> {
  const found = await listAllPathnames(client);
  if (found.length > 0) {
    const shown = found.slice(0, 5).join(", ");
    const more = found.length > 5 ? ` (+${found.length - 5} file nữa)` : "";
    throw new Error(
      `[blob-cleanup] Từ chối chạy: store Blob đã có ${found.length} file trước khi bắt đầu ` +
        `(${shown}${more}). Dùng store thử RIÊNG và TRỐNG, hoặc xóa tay rồi chạy lại — ` +
        `harness không tự xóa file có sẵn.`,
    );
  }
}

/**
 * Xóa mọi URL đã cho + bản đối tác -d/-t của chúng. Best-effort:
 * từng lần xóa lỗi thì ghi vào `failed` và tiếp tục, KHÔNG ném —
 * để after()/finally dọn được phần còn lại dù một URL lỗi.
 */
export async function deleteBlobUrls(
  client: BlobStoreClient,
  urls: string[],
): Promise<{ deleted: string[]; failed: string[] }> {
  const deleted: string[] = [];
  const failed: string[] = [];
  for (const u of expandImageUrls(urls)) {
    try {
      await client.del(u);
      deleted.push(u);
    } catch {
      failed.push(u);
    }
  }
  return { deleted, failed };
}
