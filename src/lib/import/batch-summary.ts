// Tổng lỗi của một lô nhập (Ngày 21 A3a) — hàm thuần, KHÔNG import
// gì từ tầng server (Prisma, safe-fetch, fs...), nên dùng được cả
// trong client component (ImportWizard) lẫn server. Quy tắc đếm
// DUY NHẤT: tổng lỗi = lỗi khi chạy (failed) + lỗi đọc dữ liệu ban
// đầu (payload.errors). Import-batches.ts re-export lại hàm này để
// code server/test cũ không phải đổi import.
export type ImportBatchErrorCounts = {
  failed: number;
  payload: { errors: unknown[] };
};

/** Tổng lỗi của lô = lỗi khi chạy + lỗi đọc dữ liệu ban đầu. */
export function importBatchErrorTotal(batch: ImportBatchErrorCounts): number {
  return batch.failed + batch.payload.errors.length;
}
