// Công việc cron hằng ngày (Ngày 27 Phần C): sao lưu tự động +
// dọn dẹp, ĐỘC LẬP nhau (try/catch riêng từng bên, một bên lỗi
// thì bên kia vẫn chạy).
//
// - Sao lưu: chỉ chạy khi đủ BACKUP_ENCRYPTION_KEY (createBackup
//   tự kiểm, ném khi thiếu/sai) VÀ BLOB_READ_WRITE_TOKEN. Thiếu
//   khóa hoặc token → BỎ QUA (status "skipped", ghi log rõ lý do,
//   không lỗi). Tải Blob thành công → ghi site_settings
//   `backup.lastAutoSuccessAt` = ISO UTC (để trang Sẵn sàng đọc;
//   SiteSetting đã nằm trong EXPORTED nên sẽ được sao lưu theo —
//   chấp nhận được).
// - Dọn dẹp: runDailyCleanup() trong src/lib/cleanup.ts.
// - Phản hồi chỉ có trạng thái từng bên + số đếm: KHÔNG lộ URL
//   Blob, KHÔNG lộ lỗi chi tiết (lỗi chi tiết chỉ vào log server,
//   đã che token — thông điệp lỗi Blob không chứa token vì token
//   không nằm trong URL/pathname).

import { db } from "../db";
import { createBackup } from "./index";
import { uploadBackupToBlob, type BlobBackupClient } from "./blob";
import { runDailyCleanup, type DailyCleanupResult } from "../cleanup";

export const LAST_AUTO_BACKUP_KEY = "backup.lastAutoSuccessAt";

export type DailyBackupStatus = {
  status: "ok" | "skipped" | "error";
  /** Lý do bỏ qua / lỗi, dạng mã ngắn — không chứa chi tiết lỗi. */
  reason?: string;
  byteSize?: number;
  deletedOldBackups?: number;
};

export type DailyJobsResult = {
  backup: DailyBackupStatus;
  cleanup: { status: "ok" | "error"; rateLimitEventsDeleted: number; cartsDeleted: number };
};

export async function getLastAutoBackupAt(): Promise<string | null> {
  const row = await db.siteSetting.findUnique({
    where: { key: LAST_AUTO_BACKUP_KEY },
    select: { value: true },
  });
  return row?.value ?? null;
}

async function recordLastAutoBackupAt(now: Date): Promise<void> {
  await db.siteSetting.upsert({
    where: { key: LAST_AUTO_BACKUP_KEY },
    update: { value: now.toISOString() },
    create: { key: LAST_AUTO_BACKUP_KEY, value: now.toISOString() },
  });
}

function backupSkipReason(env: Record<string, string | undefined>): string | null {
  if ((env.BACKUP_ENCRYPTION_KEY ?? "").trim() === "") return "missing-backup-key";
  if ((env.BLOB_READ_WRITE_TOKEN ?? "").trim() === "") return "missing-blob-token";
  return null;
}

export async function runDailyJobs(opts: {
  env?: Record<string, string | undefined>;
  blobClient?: BlobBackupClient;
  /**
   * Hàm dọn dẹp thật chạy trong cron. Mặc định là runDailyCleanup().
   * Chỉ dùng để test: truyền hàm ném lỗi để chứng minh sao lưu vẫn
   * chạy khi dọn dẹp lỗi (và ngược lại) mà không cần phá DB thật.
   */
  runCleanup?: () => Promise<DailyCleanupResult>;
} = {}): Promise<DailyJobsResult> {
  const env = opts.env ?? process.env;
  const result: DailyJobsResult = {
    backup: { status: "skipped", reason: "missing-backup-key" },
    cleanup: { status: "ok", rateLimitEventsDeleted: 0, cartsDeleted: 0 },
  };

  // (a) Sao lưu — độc lập với dọn dẹp.
  const skipReason = backupSkipReason(env);
  if (skipReason !== null) {
    result.backup = { status: "skipped", reason: skipReason };
    console.log(`[cron:daily] Bỏ qua sao lưu: ${skipReason}.`);
  } else {
    try {
      const backup = await createBackup();
      // Kiểm lại: nội dung tải lên phải là buffer mã hóa (magic
      // HFBK), không phải JSONL rõ.
      if (!backup.buffer.subarray(0, 4).equals(Buffer.from("HFBK", "ascii"))) {
        throw new Error("backup: buffer sao lưu không có magic HFBK");
      }
      const uploaded = await uploadBackupToBlob({
        buffer: backup.buffer,
        fileName: backup.fileName,
        token: (env.BLOB_READ_WRITE_TOKEN ?? "").trim(),
        client: opts.blobClient,
      });
      await recordLastAutoBackupAt(new Date());
      result.backup = {
        status: "ok",
        byteSize: backup.byteSize,
        deletedOldBackups: uploaded.deletedCount,
      };
    } catch (error) {
      console.error(
        "[cron:daily] Sao lưu lỗi:",
        error instanceof Error ? error.message : error,
      );
      result.backup = { status: "error", reason: "backup-failed" };
    }
  }

  // (b) Dọn dẹp — chạy kể cả khi sao lưu lỗi/bỏ qua.
  try {
    const cleanup: DailyCleanupResult = await (opts.runCleanup ?? runDailyCleanup)();
    result.cleanup = {
      status: "ok",
      rateLimitEventsDeleted: cleanup.rateLimitEventsDeleted,
      cartsDeleted: cleanup.cartsDeleted,
    };
  } catch (error) {
    console.error(
      "[cron:daily] Dọn dẹp lỗi:",
      error instanceof Error ? error.message : error,
    );
    result.cleanup = { status: "error", rateLimitEventsDeleted: 0, cartsDeleted: 0 };
  }

  return result;
}
