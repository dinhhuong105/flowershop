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

// Ngày 28 B2: lần thử sao lưu gần nhất (thời điểm, trạng thái,
// mã lý do ngắn) — ghi sau MỖI lần cron thử sao lưu (ok/skipped/
// error), để trang Sao lưu hiện cả lần thử cuối lẫn lần thành
// công cuối, và lỗi không trôi lặng.
export const LAST_ATTEMPT_KEY = "backup.lastAttempt";

// Ngày 28 B6: cron gọi trùng — vừa thành công dưới 10 phút thì
// không tạo thêm bản (không tốn suất trong 14 bản giữ).
export const BACKUP_DEDUP_WINDOW_MS = 10 * 60 * 1000;

// Ngày 28 B4: "đã cấu hình đủ biến" = cả ba biến sao lưu đều có
// (cron mới chạy được khi đủ cả ba).
export function isBackupConfigured(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return (
    (env.CRON_SECRET ?? "").trim() !== "" &&
    (env.BACKUP_ENCRYPTION_KEY ?? "").trim() !== "" &&
    (env.BLOB_READ_WRITE_TOKEN ?? "").trim() !== ""
  );
}

export type BackupAttemptStatus = "ok" | "skipped" | "error";

export type BackupAttempt = {
  at: string;
  status: BackupAttemptStatus;
  reason: string;
};

export type DailyBackupStatus = {
  status: "ok" | "skipped" | "error";
  /** Lý do bỏ qua / lỗi, dạng mã ngắn — không chứa chi tiết lỗi. */
  reason?: string;
  byteSize?: number;
  deletedOldBackups?: number;
  /** Ngày 28 B3: xóa bản cũ lỗi nhưng tải thành công — cảnh báo riêng. */
  pruneWarning?: string;
};

export type DailyJobsResult = {
  backup: DailyBackupStatus;
  cleanup: { status: "ok" | "error"; rateLimitEventsDeleted: number; cartsDeleted: number };
};

// Ngày 28 B1: mã HTTP của route cron phải khớp trạng thái sao lưu
// — lỗi thì 500, bỏ qua trên production thì 503, còn lại 200.
// Ngoại lệ: dedup (recent-success) không phải lỗi nên vẫn 200 kể
// cả trên production — lần sao lưu gần nhất vẫn còn tươi.
export function dailyJobsHttpStatus(
  result: DailyJobsResult,
  env: Record<string, string | undefined> = process.env,
): { status: number; ok: boolean } {
  if (result.backup.status === "error") return { status: 500, ok: false };
  if (
    result.backup.status === "skipped" &&
    result.backup.reason !== "recent-success" &&
    (env.VERCEL_ENV ?? "") === "production"
  ) {
    return { status: 503, ok: false };
  }
  return { status: 200, ok: true };
}

export async function getLastAutoBackupAt(): Promise<string | null> {
  const row = await db.siteSetting.findUnique({
    where: { key: LAST_AUTO_BACKUP_KEY },
    select: { value: true },
  });
  return row?.value ?? null;
}

// Ngày 28 B2: đọc lần thử sao lưu gần nhất (null khi chưa có
// hoặc dữ liệu hỏng — không ném).
export async function getLastBackupAttempt(): Promise<BackupAttempt | null> {
  const row = await db.siteSetting.findUnique({
    where: { key: LAST_ATTEMPT_KEY },
    select: { value: true },
  });
  if (!row) return null;
  try {
    const parsed = JSON.parse(row.value) as Partial<BackupAttempt>;
    if (
      typeof parsed.at !== "string" ||
      !["ok", "skipped", "error"].includes(parsed.status ?? "") ||
      typeof parsed.reason !== "string"
    ) {
      return null;
    }
    return { at: parsed.at, status: parsed.status as BackupAttemptStatus, reason: parsed.reason };
  } catch {
    return null;
  }
}

async function recordLastBackupAttempt(attempt: BackupAttempt): Promise<void> {
  await db.siteSetting.upsert({
    where: { key: LAST_ATTEMPT_KEY },
    update: { value: JSON.stringify(attempt) },
    create: { key: LAST_ATTEMPT_KEY, value: JSON.stringify(attempt) },
  });
}

// Ghi lần thử tốt nhất có thể: lỗi ghi không được làm hỏng kết quả
// cron (chỉ log).
async function recordAttemptBestEffort(attempt: BackupAttempt): Promise<void> {
  try {
    await recordLastBackupAttempt(attempt);
  } catch (error) {
    console.error(
      "[cron:daily] Không ghi được backup.lastAttempt:",
      error instanceof Error ? error.message : error,
    );
  }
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
    await recordAttemptBestEffort({
      at: new Date().toISOString(),
      status: "skipped",
      reason: skipReason,
    });
  } else {
    // Ngày 28 B6: vừa thành công dưới 10 phút thì không tạo thêm
    // bản (cron gọi trùng / Vercel chạy lại) — không tốn suất
    // trong 14 bản giữ. Dọn dẹp bên dưới vẫn chạy.
    const lastAuto = await getLastAutoBackupAt().catch(() => null);
    const lastAutoMs = lastAuto ? Date.parse(lastAuto) : NaN;
    if (!Number.isNaN(lastAutoMs) && Date.now() - lastAutoMs < BACKUP_DEDUP_WINDOW_MS) {
      result.backup = { status: "skipped", reason: "recent-success" };
      console.log("[cron:daily] Bỏ qua sao lưu: vừa thành công dưới 10 phút trước.");
      await recordAttemptBestEffort({
        at: new Date().toISOString(),
        status: "skipped",
        reason: "recent-success",
      });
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
        // Ngày 28 B3: tải thành công thì ghi mốc thành công NGAY CẢ
        // KHI xóa bản cũ lỗi — lỗi xóa chỉ là cảnh báo riêng.
        await recordLastAutoBackupAt(new Date());
        if (uploaded.pruneError) {
          console.error(
            "[cron:daily] Xóa bản cũ lỗi (bản mới đã lên):",
            uploaded.pruneError,
          );
        }
        result.backup = {
          status: "ok",
          byteSize: backup.byteSize,
          deletedOldBackups: uploaded.deletedCount,
          ...(uploaded.pruneError ? { pruneWarning: "prune-failed" } : {}),
        };
        await recordAttemptBestEffort({
          at: new Date().toISOString(),
          status: "ok",
          reason: uploaded.pruneError ? "ok-prune-failed" : "ok",
        });
      } catch (error) {
        console.error(
          "[cron:daily] Sao lưu lỗi:",
          error instanceof Error ? error.message : error,
        );
        result.backup = { status: "error", reason: "backup-failed" };
        await recordAttemptBestEffort({
          at: new Date().toISOString(),
          status: "error",
          reason: "backup-failed",
        });
      }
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
