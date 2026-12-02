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

// Ngày 29 A: trạng thái "đang tạm giữ bản cũ" — ghi khi một lần
// sao lưu mới có số đơn/SP giảm mạnh so với mốc (xem retention.ts).
// Tổng quan + trang Sao lưu đọc khóa này để cảnh báo kèm số mốc +
// số mới. An toàn không phụ thuộc vào bản ghi này: quyết định giữ
// nằm trong selectBackupsToDelete (không xóa gì khi giữ), bản ghi
// chỉ để hiển thị — ghi lỗi thì chỉ log.
export const BACKUP_HOLD_KEY = "backup.hold";
// Ngày 29 A: bản ghi admin xác nhận "số liệu giảm là đúng" —
// Ngày 30 lưu cả {at, orders, products} (số đã xác nhận lấy từ số
// mới của trạng thái giữ). Mốc = max(số đã xác nhận, các bản tải
// lên từ thời điểm này trở đi). Mất bản ghi này thì quay về giữ
// (phía an toàn).
export const BACKUP_COUNTS_CONFIRMED_AT_KEY = "backup.countsConfirmedAt";

// Ngày 30 C: lần sao lưu bị ngắt gần nhất — lưu lại TRƯỚC khi lần
// thử mới ghi đè backup.lastAttempt, để trang Sao lưu hiện dấu
// vết ngay cả khi lần chạy sau đã xong.
export const LAST_INTERRUPTED_KEY = "backup.lastInterrupted";

// Ngày 30 A: bản ghi xác nhận "số liệu giảm là đúng" — từ Ngày 30
// lưu cả số đơn/SP đã xác nhận, không chỉ thời điểm. Mốc = max(số
// đã xác nhận, các bản tải lên sau at).
export type BackupCountsConfirmation = {
  at: string;
  orders: number;
  products: number;
};

// Đọc bản ghi xác nhận. Thiếu, hỏng hoặc định dạng cũ (chỉ có thời
// điểm, như Ngày 29 — chuỗi ISO thô hoặc JSON không đủ trường) →
// null → mốc tính từ mọi bản, tức quay về giữ (phía an toàn).
export async function getBackupCountsConfirmation(): Promise<BackupCountsConfirmation | null> {
  const row = await db.siteSetting.findUnique({
    where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY },
    select: { value: true },
  });
  if (!row) return null;
  try {
    const parsed = JSON.parse(row.value) as Partial<BackupCountsConfirmation>;
    if (
      typeof parsed.at !== "string" ||
      typeof parsed.orders !== "number" ||
      typeof parsed.products !== "number" ||
      parsed.orders < 0 ||
      parsed.products < 0
    ) {
      return null;
    }
    return { at: parsed.at, orders: parsed.orders, products: parsed.products };
  } catch {
    return null;
  }
}

export type BackupHold = {
  at: string;
  baselineOrders: number;
  baselineProducts: number;
  newOrders: number;
  newProducts: number;
};

function parseBackupHold(value: string): BackupHold | null {
  try {
    const parsed = JSON.parse(value) as Partial<BackupHold>;
    if (
      typeof parsed.at !== "string" ||
      typeof parsed.baselineOrders !== "number" ||
      typeof parsed.baselineProducts !== "number" ||
      typeof parsed.newOrders !== "number" ||
      typeof parsed.newProducts !== "number"
    ) {
      return null;
    }
    return {
      at: parsed.at,
      baselineOrders: parsed.baselineOrders,
      baselineProducts: parsed.baselineProducts,
      newOrders: parsed.newOrders,
      newProducts: parsed.newProducts,
    };
  } catch {
    return null;
  }
}

export async function getBackupHold(): Promise<BackupHold | null> {
  const row = await db.siteSetting.findUnique({
    where: { key: BACKUP_HOLD_KEY },
    select: { value: true },
  });
  if (!row) return null;
  return parseBackupHold(row.value);
}

async function recordBackupHold(hold: BackupHold): Promise<void> {
  await db.siteSetting.upsert({
    where: { key: BACKUP_HOLD_KEY },
    update: { value: JSON.stringify(hold) },
    create: { key: BACKUP_HOLD_KEY, value: JSON.stringify(hold) },
  });
}

async function clearBackupHold(): Promise<void> {
  await db.siteSetting.deleteMany({ where: { key: BACKUP_HOLD_KEY } });
}

export async function getBackupCountsConfirmedAt(): Promise<string | null> {
  const confirmation = await getBackupCountsConfirmation();
  return confirmation?.at ?? null;
}

// Admin xác nhận số liệu giảm là đúng (nút mở khóa ở trang Sao
// lưu, sau khi xác thực lại). Chỉ chạy khi đang có trạng thái giữ:
// ghi mốc xác nhận = bây giờ + số đã xác nhận (số mới của trạng
// thái giữ), xóa trạng thái giữ, ghi settings_audit. Mốc từ đây là
// max(số đã xác nhận, các bản tải lên sau thời điểm này), nên lần
// sao lưu sau đó vẫn được bảo vệ nếu dữ liệu mất tiếp. Trả ok:false
// khi không có gì để xác nhận.
// Ngày 30 A: holdAt là hold.at mà form gửi kèm (lúc admin nhìn
// thấy). Trạng thái giữ đã đổi từ lúc đó → từ chối (hold-changed)
// để không xác nhận nhầm số admin chưa thấy; route trả 409.
// Ngày 31 A: holdAt BẮT BUỘC — thiếu, rỗng, sai kiểu hoặc lệch
// hold.at đều bị từ chối. Không còn đường bỏ qua kiểm tra bằng
// cách gửi request không kèm holdAt (lỗi Claude chạy thử ở Ngày 30).
export async function confirmBackupCountsDrop(
  holdAt: string,
): Promise<
  | { ok: true; confirmedAt: string }
  | { ok: false; reason: "no-hold" | "hold-changed" }
> {
  // Ngày 35 — chống race: đọc + kiểm tra + xóa trạng thái giữ phải
  // là một khối nguyên tử. Hai yêu cầu đồng thời trước đây đều đọc
  // được trạng thái giữ rồi cùng xác nhận (2 ok:true, 2 dòng audit).
  // Cách sửa: compare-and-set — xóa trạng thái giữ CHỈ KHI giá trị
  // vẫn đúng bản đã đọc (deleteMany có điều kiện trên value). Hai
  // yêu cầu đồng thời → chỉ một xóa được (bên còn lại thấy count 0
  // → hold-changed, route trả 409). Toàn bộ việc xác nhận chỉ có 3
  // câu lệnh trong transaction nhỏ này (xóa CAS + ghi mốc + audit),
  // không phải transaction lớn; xóa CAS là điều kiện quyết định.
  return db.$transaction(async (tx) => {
    const row = await tx.siteSetting.findUnique({
      where: { key: BACKUP_HOLD_KEY },
      select: { value: true },
    });
    if (!row) return { ok: false, reason: "no-hold" };
    const hold = parseBackupHold(row.value);
    if (!hold) return { ok: false, reason: "no-hold" };
    if (typeof holdAt !== "string" || holdAt.length === 0 || holdAt !== hold.at) {
      return { ok: false, reason: "hold-changed" };
    }
    const claimed = await tx.siteSetting.deleteMany({
      where: { key: BACKUP_HOLD_KEY, value: row.value },
    });
    if (claimed.count === 0) return { ok: false, reason: "hold-changed" };
    const confirmedAt = new Date().toISOString();
    const confirmation: BackupCountsConfirmation = {
      at: confirmedAt,
      orders: hold.newOrders,
      products: hold.newProducts,
    };
    await tx.siteSetting.upsert({
      where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY },
      update: { value: JSON.stringify(confirmation) },
      create: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY, value: JSON.stringify(confirmation) },
    });
    await tx.settingsAudit.create({
      data: {
        key: "backup:counts-confirmed",
        oldValue: `Giữ bản cũ: mốc ${hold.baselineOrders} đơn/${hold.baselineProducts} SP, bản mới ${hold.newOrders} đơn/${hold.newProducts} SP.`,
        newValue: `Đã xác nhận số liệu giảm là đúng lúc ${confirmedAt} (giờ UTC) — đã xác nhận ${hold.newOrders} đơn/${hold.newProducts} SP, mốc từ đây là max(số đã xác nhận, các bản tải lên sau thời điểm này).`,
        updatedBy: "admin",
      },
    });
    return { ok: true, confirmedAt };
  });
}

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

export type BackupAttemptStatus = "ok" | "skipped" | "error" | "running";

export type BackupAttempt = {
  at: string;
  status: BackupAttemptStatus;
  reason: string;
  /** Ngày 29 C: thời gian chạy (ms) khi lần thử kết thúc (ok/error). */
  durationMs?: number;
};

// Ngày 29 C: lần thử "running" quá 10 phút mà chưa kết thúc thì
// coi là bị ngắt giữa chừng (hàm bị kill nên không kịp ghi kết
// quả — maxDuration 60s cũ còn nhỏ hơn tổng maxWait + timeout nên
// trường hợp này từng xảy ra lặng lẽ).
export const BACKUP_INTERRUPTED_AFTER_MS = 10 * 60 * 1000;

export function isBackupAttemptInterrupted(
  attempt: BackupAttempt | null,
  nowMs: number = Date.now(),
): boolean {
  if (!attempt || attempt.status !== "running") return false;
  const atMs = Date.parse(attempt.at);
  if (Number.isNaN(atMs)) return false;
  return nowMs - atMs > BACKUP_INTERRUPTED_AFTER_MS;
}

export type DailyBackupStatus = {
  status: "ok" | "skipped" | "error";
  /** Lý do bỏ qua / lỗi, dạng mã ngắn — không chứa chi tiết lỗi. */
  reason?: string;
  byteSize?: number;
  deletedOldBackups?: number;
  /** Ngày 28 B3: xóa bản cũ lỗi nhưng tải thành công — cảnh báo riêng. */
  pruneWarning?: string;
  /** Ngày 29 A: true khi số mới giảm mạnh → không xóa bản cũ nào. */
  held?: boolean;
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
  return parseBackupAttempt(row.value);
}

// Ngày 30 C: đọc lần sao lưu bị ngắt gần nhất (null khi chưa có
// hoặc dữ liệu hỏng — không ném).
export async function getLastBackupInterrupted(): Promise<BackupAttempt | null> {
  const row = await db.siteSetting.findUnique({
    where: { key: LAST_INTERRUPTED_KEY },
    select: { value: true },
  });
  if (!row) return null;
  return parseBackupAttempt(row.value);
}

// Parse một lần thử sao lưu (dùng chung cho lastAttempt +
// lastInterrupted) — sai định dạng thì null, không ném.
function parseBackupAttempt(value: string): BackupAttempt | null {
  try {
    const parsed = JSON.parse(value) as Partial<BackupAttempt>;
    if (
      typeof parsed.at !== "string" ||
      !["ok", "skipped", "error", "running"].includes(parsed.status ?? "") ||
      typeof parsed.reason !== "string" ||
      (parsed.durationMs !== undefined &&
        (typeof parsed.durationMs !== "number" || parsed.durationMs < 0))
    ) {
      return null;
    }
    return {
      at: parsed.at,
      status: parsed.status as BackupAttemptStatus,
      reason: parsed.reason,
      ...(parsed.durationMs !== undefined ? { durationMs: parsed.durationMs } : {}),
    };
  } catch {
    return null;
  }
}

async function recordLastBackupInterrupted(attempt: BackupAttempt): Promise<void> {
  await db.siteSetting.upsert({
    where: { key: LAST_INTERRUPTED_KEY },
    update: { value: JSON.stringify(attempt) },
    create: { key: LAST_INTERRUPTED_KEY, value: JSON.stringify(attempt) },
  });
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

  // Ngày 30 C: lần chạy mới thấy lần trước bị ngắt (running quá 10
  // phút) thì lưu lại TRƯỚC khi bất kỳ lần ghi lastAttempt nào
  // (skipped/running/ok/error) ghi đè mất nó. Ghi lỗi thì chỉ log.
  const previousAttempt = await getLastBackupAttempt().catch(() => null);
  if (previousAttempt && isBackupAttemptInterrupted(previousAttempt)) {
    try {
      await recordLastBackupInterrupted(previousAttempt);
    } catch (error) {
      console.error(
        "[cron:daily] Không lưu được lần sao lưu bị ngắt:",
        error instanceof Error ? error.message : error,
      );
    }
  }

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
      // Ngày 29 C: ghi trạng thái "running" TRƯỚC khi tạo bản —
      // nếu hàm bị ngắt giữa chừng (hết maxDuration, crash), lần
      // thử vẫn để lại dấu vết thay vì lặng lẽ mất hút.
      const attemptStartedAt = Date.now();
      await recordAttemptBestEffort({
        at: new Date(attemptStartedAt).toISOString(),
        status: "running",
        reason: "running",
      });
      try {
        const backup = await createBackup();
        // Kiểm lại: nội dung tải lên phải là buffer mã hóa (magic
        // HFBK), không phải JSONL rõ.
        if (!backup.buffer.subarray(0, 4).equals(Buffer.from("HFBK", "ascii"))) {
          throw new Error("backup: buffer sao lưu không có magic HFBK");
        }
        // Ngày 30 A: số đơn/SP của bản mới (từ header) để xét giữ
        // + bản ghi xác nhận (nếu admin đã xác nhận số liệu giảm).
        // Bản ghi thiếu/hỏng/định dạng cũ → null → mốc tính từ mọi
        // bản (quay về giữ, phía an toàn).
        const confirmation = await getBackupCountsConfirmation().catch(() => null);
        const uploaded = await uploadBackupToBlob({
          buffer: backup.buffer,
          fileName: backup.fileName,
          token: (env.BLOB_READ_WRITE_TOKEN ?? "").trim(),
          client: opts.blobClient,
          newCounts: {
            orders: backup.header.rowCounts.Order ?? 0,
            products: backup.header.rowCounts.Product ?? 0,
          },
          confirmedAtMs: confirmation ? Date.parse(confirmation.at) : undefined,
          confirmedCounts: confirmation
            ? { orders: confirmation.orders, products: confirmation.products }
            : undefined,
        });
        // Ngày 28 B3: tải thành công thì ghi mốc thành công NGAY CẢ
        // KHI xóa bản cũ lỗi — lỗi xóa chỉ là cảnh báo riêng.
        await recordLastAutoBackupAt(new Date());
        // Ngày 29 A: giữ thì ghi trạng thái giữ (để Tổng quan +
        // trang Sao lưu cảnh báo); không giữ nữa mà trước đó đang
        // giữ (số liệu đã hồi) thì xóa trạng thái giữ. Ghi/xóa lỗi
        // thì chỉ log — an toàn giữ/xóa đã nằm trong quyết định
        // selectBackupsToDelete, không phụ thuộc bản ghi này.
        // Ngày 30 B: CHỈ xóa khi đã có quyết định và quyết định là
        // không giữ — list() lỗi (chưa xét được) thì trạng thái giữ
        // phải còn nguyên, không được xóa nhầm.
        if (uploaded.held) {
          await recordBackupHold({
            at: new Date().toISOString(),
            baselineOrders: uploaded.baseline.orders,
            baselineProducts: uploaded.baseline.products,
            newOrders: backup.header.rowCounts.Order ?? 0,
            newProducts: backup.header.rowCounts.Product ?? 0,
          }).catch((error) => {
            console.error(
              "[cron:daily] Không ghi được trạng thái giữ bản cũ:",
              error instanceof Error ? error.message : error,
            );
          });
        } else if (uploaded.decided) {
          await clearBackupHold().catch(() => undefined);
        }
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
          ...(uploaded.held ? { held: true } : {}),
        };
        await recordAttemptBestEffort({
          at: new Date().toISOString(),
          status: "ok",
          reason: uploaded.pruneError ? "ok-prune-failed" : "ok",
          durationMs: Date.now() - attemptStartedAt,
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
          durationMs: Date.now() - attemptStartedAt,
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
