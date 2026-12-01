// Tải bản sao lưu mã hóa lên Vercel Blob + giữ bản theo luật
// Ngày 29 A + B (xem retention.ts): 14 bản mới nhất + 8 bản tuần,
// và KHÔNG XÓA bản nào khi số mới giảm mạnh so với mốc.
// (Ngày 27 Phần C).
//
// - Tệp đã mã hóa từ Phần A (createBackup) — nội dung tải lên PHẢI
//   là buffer mã hóa, không bao giờ là JSONL rõ. Store đang Public
//   nên mã hóa là bắt buộc.
// - Tên: `backups/<fileName>` (fileName từ createBackup, đã có hậu
//   tố ngẫu nhiên 32 hex từ Ngày 28 C + số đơn/SP từ Ngày 29 A) —
//   put với addRandomSuffix: false để tên giữ nguyên.
// - Chỉ xóa bản cũ SAU KHI bản mới tải lên thành công, và CHỈ trong
//   prefix `backups/`. Tải lỗi → KHÔNG xóa gì.
// - URL Blob KHÔNG được trả ra log hay trang công khai: hàm này trả
//   về số lượng, không trả URL (URL chỉ dùng nội bộ để xóa).
// - Client Blob truyền vào để test bằng mock (KHÔNG gọi Blob thật
//   trong test); mặc định dùng SDK @vercel/blob thật.

import { del as blobDel, list as blobList, put as blobPut } from "@vercel/blob";
import {
  selectBackupsToDelete,
  type BackupCounts,
  type RetentionDecision,
} from "./retention";

export const BACKUP_BLOB_PREFIX = "backups/";
export const BACKUP_BLOB_KEEP = 14;

export type BlobBackupClient = {
  put: (
    pathname: string,
    body: Buffer,
    options: {
      access: "public";
      contentType: string;
      addRandomSuffix: boolean;
      token?: string;
    },
  ) => Promise<{ url: string }>;
  list: (options: {
    prefix: string;
    token?: string;
  }) => Promise<{
    blobs: Array<{ url: string; uploadedAt: Date }>;
  }>;
  del: (urls: string[], options?: { token?: string }) => Promise<void>;
};

const realBlobClient: BlobBackupClient = {
  put: blobPut,
  list: blobList,
  del: (urls, options) => blobDel(urls, options),
};

// Tải buffer mã hóa lên Blob rồi dọn bản cũ. Ném lỗi khi put lỗi
// (khi đó KHÔNG xóa gì). Ngày 28 B3: lỗi khi dọn bản cũ KHÔNG ném
// nữa — put thành công thì trả `pruneError` riêng để cron vẫn ghi
// mốc thành công, chỉ cảnh báo xóa (trước Ngày 28, lỗi xóa làm cả
// lần sao lưu thành "error" — xem docstring cũ trong git log).
// Ngày 29 A+B: việc chọn bản xóa dùng chung hàm thuần
// selectBackupsToDelete (14 mới nhất + 8 bản tuần; giữ toàn bộ khi
// số mới giảm mạnh). `held`/`baseline` trả về để cron ghi trạng
// thái giữ cho Tổng quan + trang Sao lưu cảnh báo. `decided` =
// false khi list() lỗi (chưa xét được — Ngày 30 B: cron KHÔNG được
// xóa trạng thái giữ khi chưa có quyết định).
export async function uploadBackupToBlob(opts: {
  buffer: Buffer;
  fileName: string;
  token: string;
  client?: BlobBackupClient;
  keep?: number;
  /** Số đơn/SP của bản mới vừa tạo (để xét giữ). Thiếu → không xét giữ. */
  newCounts?: BackupCounts;
  /** Chỉ tính mốc từ các bản tải lên từ thời điểm này (ms). */
  confirmedAtMs?: number;
  /** Ngày 30 A: số đơn/SP admin đã xác nhận — mốc sàn. */
  confirmedCounts?: BackupCounts;
}): Promise<{
  uploadedPath: string;
  deletedCount: number;
  pruneError?: string;
  held: boolean;
  decided: boolean;
  baseline: BackupCounts;
}> {
  const client = opts.client ?? realBlobClient;
  const pathname = `${BACKUP_BLOB_PREFIX}${opts.fileName}`;
  await client.put(pathname, opts.buffer, {
    access: "public",
    contentType: "application/octet-stream",
    addRandomSuffix: false,
    token: opts.token,
  });
  // Chỉ liệt kê/xóa SAU KHI bản mới đã lên thành công. Lỗi ở bước
  // dọn này không làm mất bản mới — trả về dạng cảnh báo riêng.
  let deletedCount = 0;
  let pruneError: string | undefined;
  let decision: RetentionDecision | undefined;
  try {
    const { blobs } = await client.list({
      prefix: BACKUP_BLOB_PREFIX,
      token: opts.token,
    });
    decision = selectBackupsToDelete(blobs, {
      newCounts: opts.newCounts,
      confirmedAtMs: opts.confirmedAtMs,
      confirmedCounts: opts.confirmedCounts,
      keepLatest: opts.keep ?? BACKUP_BLOB_KEEP,
    });
    if (decision.toDelete.length > 0) {
      await client.del(decision.toDelete, { token: opts.token });
      deletedCount = decision.toDelete.length;
    }
  } catch (error) {
    pruneError = error instanceof Error ? error.message : String(error);
  }
  return {
    uploadedPath: pathname,
    deletedCount,
    ...(pruneError ? { pruneError } : {}),
    held: decision?.held ?? false,
    decided: decision !== undefined,
    baseline: decision?.baseline ?? { orders: 0, products: 0 },
  };
}
