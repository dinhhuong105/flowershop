// Tổng lỗi của một lô nhập (Ngày 21 A3a) — hàm thuần, KHÔNG import
// gì từ tầng server (Prisma, safe-fetch, fs...), nên dùng được cả
// trong client component (ImportWizard) lẫn server. Quy tắc đếm
// DUY NHẤT: tổng lỗi = lỗi khi chạy (failed) + lỗi đọc dữ liệu ban
// đầu (payload.errors) + lỗi dữ liệu phát hiện lúc chuẩn hóa lại
// khi chạy (payload.dataErrors, Ngày 22 A4 — đã hiện ở bước 3 nên
// không đếm vào failed). Import-batches.ts re-export lại hàm này để
// code server/test cũ không phải đổi import.
export type ImportBatchErrorCounts = {
  failed: number;
  payload: { errors: unknown[]; dataErrors?: unknown[] };
};

/** Tổng lỗi của lô = lỗi khi chạy + lỗi đọc dữ liệu ban đầu + lỗi dữ liệu lúc chạy. */
export function importBatchErrorTotal(batch: ImportBatchErrorCounts): number {
  return (
    batch.failed +
    batch.payload.errors.length +
    (batch.payload.dataErrors?.length ?? 0)
  );
}
