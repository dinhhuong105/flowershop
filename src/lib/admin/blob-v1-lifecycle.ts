// Vòng đời before/after của harness V1 Blob (Ngày 56 P1) — tách ra
// khỏi blob-v1.db.test.ts để test được ở mức vòng đời bằng store
// giả trong `npm test` (không cần token). Harness gọi đúng các hàm
// này, nên test dưới đây kiểm chính code harness chạy.
//
// LỖI GỐC (verdict Claude Ngày 55): node:test vẫn chạy after() khi
// before() ném lỗi; after() cũ quét và xóa toàn bộ uploads/ +
// e2e-d53/ mà không kiểm tra chốt chặn đã qua. Store chỉ còn nguyên
// nhờ after() chết sớm với TypeError (server chưa tạo).
//
// SỬA (Ngày 56 P1):
// - Cờ guardPassed bật ngay sau assertBlobStoreEmpty trong
//   before(). Nếu cờ chưa bật, after() KHÔNG gọi del lần nào.
// - after() chịu được server/db chưa khởi tạo: việc dọn ngoài Blob
//   đi qua hook cleanupNonBlob (best-effort, lỗi được nuốt).
//
// BẢN TRUNG GIAN (red-first): after() đã an toàn với server chưa
// tạo nhưng CHƯA có cờ chặn — test vòng đời phải ĐỎ ở bản này
// (xóa file có sẵn), rồi XANH khi thêm cờ. Xem log
// ~/workspace/day56-shots/blob-guard-red-01.log (đỏ) và
// blob-guard-green-01.log (xanh).
// ĐÃ SỬA: cờ guardPassed kiểm ở đầu phần dọn Blob của after() —
// guard chưa qua thì return trước mọi lần del.

import {
  assertBlobStoreEmpty,
  deleteBlobUrls,
  listAllBlobs,
  type BlobStoreClient,
} from "./blob-cleanup";

/** Tiền tố harness quét dọn ở after() (bắt phần sót nếu test fail trước khi track). */
export const BLOB_V1_CLEANUP_PREFIXES = ["uploads/", "e2e-d53/"] as const;

export type BlobV1LifecycleHooks = {
  /** Dọn tài nguyên ngoài Blob (đóng server local/standalone...). Chạy best-effort: lỗi không chặn dọn Blob. */
  cleanupNonBlob?: () => Promise<void> | void;
};

export type BlobV1Lifecycle = {
  readonly guardPassed: boolean;
  before: () => Promise<void>;
  after: (trackedUrls: string[]) => Promise<void>;
};

export function createBlobV1Lifecycle(
  client: BlobStoreClient,
  hooks: BlobV1LifecycleHooks = {},
): BlobV1Lifecycle {
  let passed = false;
  return {
    get guardPassed() {
      return passed;
    },
    async before(): Promise<void> {
      // Chặn chạy nhầm store: FAIL rõ ràng, không ghi gì, nếu
      // store đã có bất kỳ file nào trước khi bắt đầu.
      await assertBlobStoreEmpty(client);
      passed = true;
    },
    async after(trackedUrls: string[]): Promise<void> {
      // Dọn ngoài Blob trước (đóng server...) — best-effort, lỗi
      // không được chặn dọn Blob hay ném thêm ở after().
      try {
        await hooks.cleanupNonBlob?.();
      } catch {
        // Bỏ qua: server/db có thể chưa khởi tạo.
      }
      // CHỐT CHẶN (Ngày 56 P1): guard chưa qua thì KHÔNG gọi del
      // lần nào — kể cả quét tiền tố. Mọi file có sẵn đều không
      // phải do harness tạo nên không được đụng tới.
      if (!passed) return;
      try {
        const res = await deleteBlobUrls(client, trackedUrls);
        if (res.failed.length > 0) {
          console.log(
            `[blob-v1] after(): ${res.failed.length} URL xóa lỗi, quét tiền tố sẽ thử lại.`,
          );
        }
      } catch {
        // Quét tiền tố bên dưới vẫn chạy.
      }
      for (const prefix of BLOB_V1_CLEANUP_PREFIXES) {
        try {
          const leftovers = await listAllBlobs(client, prefix);
          for (const b of leftovers) {
            try {
              await client.del(b.url);
            } catch {
              // Đã mất / không xóa được — ghi nhận ở log dọn dẹp, không fail thêm.
            }
          }
          if (leftovers.length > 0) {
            console.log(
              `[blob-v1] after(): quét ${prefix} thấy ${leftovers.length} file sót, đã xóa best-effort.`,
            );
          }
        } catch {
          // Không liệt kê được — không fail thêm.
        }
      }
    },
  };
}
