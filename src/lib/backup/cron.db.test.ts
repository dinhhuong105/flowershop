// Test CÓ DB thật (Ngày 27 Phần C) — runDailyJobs:
// lưu/đọc lastAutoSuccessAt; giữ 14 bản Blob mới nhất (mock lớp
// Blob — KHÔNG gọi Blob thật); thiếu khóa/token thì bỏ qua sao lưu
// nhưng dọn dẹp vẫn chạy; sao lưu lỗi thì dọn dẹp vẫn chạy.
// Chỉ chạy khi DATABASE_URL trỏ localhost.
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { describe, it, before, after, beforeEach } from "node:test";

process.loadEnvFile(".env");

const dbHost = (() => {
  try {
    return new URL((process.env.DATABASE_URL ?? "").trim()).hostname;
  } catch {
    return "";
  }
})();
if (dbHost !== "localhost" && dbHost !== "127.0.0.1" && dbHost !== "::1") {
  throw new Error(
    `[test:db] Từ chối chạy: DATABASE_URL không phải localhost (host: ${dbHost || "(trống)"}).`,
  );
}

import { db } from "../db";
import { createBackup, decryptBackup } from "./index";
import { selectBackupsToDelete } from "./retention";
import { uploadBackupToBlob } from "./blob";
import {
  BACKUP_COUNTS_CONFIRMED_AT_KEY,
  BACKUP_HOLD_KEY,
  LAST_ATTEMPT_KEY,
  LAST_AUTO_BACKUP_KEY,
  LAST_INTERRUPTED_KEY,
  confirmBackupCountsDrop,
  dailyJobsHttpStatus,
  getBackupCountsConfirmation,
  getBackupHold,
  getLastAutoBackupAt,
  getLastBackupAttempt,
  getLastBackupInterrupted,
  isBackupAttemptInterrupted,
  runDailyJobs,
} from "./cron";

let savedBackupKey: string | undefined;
let savedLastAuto: string | null;
let savedLastAttempt: string | null;
let savedLastInterrupted: string | null;
let savedHold: string | null;
let savedConfirmedAt: string | null;

before(async () => {
  savedBackupKey = process.env.BACKUP_ENCRYPTION_KEY;
  process.env.BACKUP_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  savedLastAuto = await getLastAutoBackupAt();
  savedLastAttempt = await db.siteSetting.findUnique({ where: { key: LAST_ATTEMPT_KEY } }).then((r) => r?.value ?? null);
  savedLastInterrupted = await db.siteSetting.findUnique({ where: { key: LAST_INTERRUPTED_KEY } }).then((r) => r?.value ?? null);
  savedHold = await db.siteSetting.findUnique({ where: { key: BACKUP_HOLD_KEY } }).then((r) => r?.value ?? null);
  savedConfirmedAt = await db.siteSetting.findUnique({ where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY } }).then((r) => r?.value ?? null);
});

// Mỗi ca bắt đầu với không có lần thành công gần đây, để dedup
// (Ngày 28 B6 — bỏ qua sao lưu khi vừa thành công dưới 10 phút)
// không làm các ca cũ đổi hành vi. Đồng thời xóa trạng thái giữ
// (Ngày 29 A) và mốc xác nhận để mỗi ca xét giữ từ đầu.
beforeEach(async () => {
  await db.siteSetting.deleteMany({
    where: { key: { in: [LAST_AUTO_BACKUP_KEY, LAST_ATTEMPT_KEY, LAST_INTERRUPTED_KEY, BACKUP_HOLD_KEY, BACKUP_COUNTS_CONFIRMED_AT_KEY] } },
  });
});

after(async () => {
  if (savedBackupKey === undefined) delete process.env.BACKUP_ENCRYPTION_KEY;
  else process.env.BACKUP_ENCRYPTION_KEY = savedBackupKey;
  if (savedLastAuto === null) {
    await db.siteSetting.deleteMany({ where: { key: LAST_AUTO_BACKUP_KEY } });
  } else {
    await db.siteSetting.upsert({
      where: { key: LAST_AUTO_BACKUP_KEY },
      update: { value: savedLastAuto },
      create: { key: LAST_AUTO_BACKUP_KEY, value: savedLastAuto },
    });
  }
  if (savedLastAttempt === null) {
    await db.siteSetting.deleteMany({ where: { key: LAST_ATTEMPT_KEY } });
  } else {
    await db.siteSetting.upsert({
      where: { key: LAST_ATTEMPT_KEY },
      update: { value: savedLastAttempt },
      create: { key: LAST_ATTEMPT_KEY, value: savedLastAttempt },
    });
  }
  if (savedLastInterrupted === null) {
    await db.siteSetting.deleteMany({ where: { key: LAST_INTERRUPTED_KEY } });
  } else {
    await db.siteSetting.upsert({
      where: { key: LAST_INTERRUPTED_KEY },
      update: { value: savedLastInterrupted },
      create: { key: LAST_INTERRUPTED_KEY, value: savedLastInterrupted },
    });
  }
  if (savedHold === null) {
    await db.siteSetting.deleteMany({ where: { key: BACKUP_HOLD_KEY } });
  } else {
    await db.siteSetting.upsert({
      where: { key: BACKUP_HOLD_KEY },
      update: { value: savedHold },
      create: { key: BACKUP_HOLD_KEY, value: savedHold },
    });
  }
  if (savedConfirmedAt === null) {
    await db.siteSetting.deleteMany({ where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY } });
  } else {
    await db.siteSetting.upsert({
      where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY },
      update: { value: savedConfirmedAt },
      create: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY, value: savedConfirmedAt },
    });
  }
  await db.$disconnect();
});

function mockBlobClient(opts: { failPut?: boolean; failDel?: boolean; existing?: number; existingFileName?: (i: number) => string } = {}) {
  const puts: Array<{ pathname: string; body: Buffer }> = [];
  const deleted: string[] = [];
  // Bản cũ cách nhau 1 PHÚT (không phải 1 giờ) để cả 20 bản chắc
  // chắn cùng tuần ISO với bản mới — tránh bản tuần xen vào làm
  // số bản xóa thay đổi theo giờ chạy test.
  const existing = Array.from({ length: opts.existing ?? 0 }, (_, i) => ({
    url: `https://blob.example/backups/${opts.existingFileName ? opts.existingFileName(i) : `backup-old-${String(i).padStart(2, "0")}.bin`}`,
    uploadedAt: new Date(Date.now() - (i + 1) * 60 * 1000),
  }));
  return {
    puts,
    deleted,
    client: {
      put: async (pathname: string, body: Buffer) => {
        if (opts.failPut) throw new Error("mock blob put lỗi");
        puts.push({ pathname, body });
        return { url: `https://blob.example/${pathname}` };
      },
      list: async () => ({
        blobs: [
          ...puts.map((p) => ({
            url: `https://blob.example/${p.pathname}`,
            uploadedAt: new Date(),
          })),
          ...existing,
        ],
      }),
      del: async (urls: string[]) => {
        if (opts.failDel) throw new Error("mock blob xóa lỗi");
        deleted.push(...urls);
      },
    },
  };
}

describe("runDailyJobs — sao lưu tự động (DB + mock Blob)", () => {
  it("đủ khóa + token → backup ok, buffer tải lên là tệp mã hóa, lastAutoSuccessAt được ghi", async () => {
    const mock = mockBlobClient({ existing: 2 });
    const result = await runDailyJobs({
      env: {
        ...process.env,
        BLOB_READ_WRITE_TOKEN: "mock-token-khong-that",
      },
      blobClient: mock.client as never,
    });
    assert.equal(result.backup.status, "ok");
    assert.ok((result.backup.byteSize ?? 0) > 0);
    assert.equal(mock.puts.length, 1);
    assert.ok(mock.puts[0].pathname.startsWith("backups/backup-"));
    // Nội dung tải lên phải là buffer mã hóa (magic HFBK), không
    // phải JSONL rõ — và giải mã được bằng khóa local.
    assert.equal(mock.puts[0].body.subarray(0, 4).toString("ascii"), "HFBK");
    assert.ok(!mock.puts[0].body.toString("utf8").includes('"model":"Product"'));
    const decrypted = decryptBackup(mock.puts[0].body);
    assert.equal(decrypted.header.formatVersion, "2");
    const lastAuto = await getLastAutoBackupAt();
    assert.ok(lastAuto, "lastAutoSuccessAt phải được ghi");
    assert.ok(Date.now() - Date.parse(lastAuto) < 60_000, "mốc phải là vừa xong");
    // Dọn dẹp chạy cùng lần (không lỗi).
    assert.equal(result.cleanup.status, "ok");
  });

  it("thiếu BACKUP_ENCRYPTION_KEY → backup skipped, cleanup vẫn chạy, không ghi lastAuto mới", async () => {
    await db.siteSetting.deleteMany({ where: { key: LAST_AUTO_BACKUP_KEY } });
    const mock = mockBlobClient();
    const result = await runDailyJobs({
      env: { ...process.env, BACKUP_ENCRYPTION_KEY: "", BLOB_READ_WRITE_TOKEN: "x" },
      blobClient: mock.client as never,
    });
    assert.equal(result.backup.status, "skipped");
    assert.equal(result.backup.reason, "missing-backup-key");
    assert.equal(mock.puts.length, 0, "không tải gì lên Blob");
    assert.equal(result.cleanup.status, "ok");
    assert.equal(await getLastAutoBackupAt(), null, "không ghi mốc khi bỏ qua");
  });

  it("thiếu BLOB_READ_WRITE_TOKEN → backup skipped (missing-blob-token), cleanup vẫn chạy", async () => {
    const mock = mockBlobClient();
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "" },
      blobClient: mock.client as never,
    });
    assert.equal(result.backup.status, "skipped");
    assert.equal(result.backup.reason, "missing-blob-token");
    assert.equal(mock.puts.length, 0);
    assert.equal(result.cleanup.status, "ok");
  });

  it("tải Blob lỗi → backup error, KHÔNG xóa bản cũ, cleanup vẫn chạy", async () => {
    const mock = mockBlobClient({ failPut: true, existing: 3 });
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
    });
    assert.equal(result.backup.status, "error");
    assert.equal(result.backup.reason, "backup-failed");
    assert.equal(mock.deleted.length, 0, "tải lỗi thì không xóa gì");
    assert.equal(result.cleanup.status, "ok");
  });

  it("dọn dẹp lỗi (mock ném) → backup vẫn ok, ghi mốc, cleanup báo error có số đếm 0", async () => {
    const mock = mockBlobClient();
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
      runCleanup: async () => {
        throw new Error("mock cleanup lỗi DB");
      },
    });
    assert.equal(result.backup.status, "ok", "backup phải chạy dù cleanup lỗi");
    assert.ok((result.backup.byteSize ?? 0) > 0);
    assert.equal(mock.puts.length, 1, "bản sao lưu vẫn tải lên");
    assert.ok(await getLastAutoBackupAt(), "mốc sao lưu vẫn được ghi");
    assert.equal(result.cleanup.status, "error");
    assert.equal(result.cleanup.rateLimitEventsDeleted, 0);
    assert.equal(result.cleanup.cartsDeleted, 0);
  });

  it("cả hai cùng lỗi → backup error VÀ cleanup error (cả hai đều đã chạy, không nuốt nhau)", async () => {
    const mock = mockBlobClient({ failPut: true });
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
      runCleanup: async () => {
        throw new Error("mock cleanup lỗi DB");
      },
    });
    assert.equal(result.backup.status, "error");
    assert.equal(result.backup.reason, "backup-failed");
    assert.equal(result.cleanup.status, "error");
  });
});

describe("giữ bản Blob theo luật Ngày 29 A+B", () => {
  it("selectBackupsToDelete: ≤14 bản → không xóa; 20 bản cùng tuần → xóa 5, giữ bản tuần", () => {
    // 20 bản ngày 01–20/12: 14 mới nhất 07–20/12; 6 bản ngoài
    // (01–06/12) cùng tuần W49 → giữ bản mới nhất tuần (06/12).
    const blobs = Array.from({ length: 20 }, (_, i) => ({
      url: `https://blob.example/backups/b-${String(i).padStart(2, "0")}.bin`,
      uploadedAt: new Date(Date.UTC(2026, 11, 1 + i, 2)),
    }));
    const d = selectBackupsToDelete(blobs, { newCounts: { orders: 21, products: 21 } });
    assert.equal(d.toDelete.length, 5);
    assert.ok(d.toDelete.every((u) => /b-0[0-4]\.bin/.test(u)));
    assert.equal(selectBackupsToDelete(blobs.slice(0, 14)).toDelete.length, 0);
    assert.equal(selectBackupsToDelete([]).toDelete.length, 0);
  });

  it("runDailyJobs với 20 bản cũ → sau khi tải bản mới, xóa đúng 7 bản cũ nhất (giữ 14)", async () => {
    const mock = mockBlobClient({ existing: 20 });
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
    });
    assert.equal(result.backup.status, "ok");
    // 21 bản sau khi tải (20 cũ + 1 mới) → giữ 14, xóa 7.
    assert.equal(result.backup.deletedOldBackups, 7);
    assert.equal(mock.deleted.length, 7);
    assert.ok(
      mock.deleted.every((u) => u.includes("backup-old-")),
      "chỉ xóa trong prefix backups/ (URL mock đều là bản cũ)",
    );
  });
});

describe("createBackup tươi (dùng cho nút tải tay)", () => {
  it("hai lần tạo liên tiếp cho tên tệp khác nhau, đều giải mã được", async () => {
    const a = await createBackup();
    const b = await createBackup();
    assert.notEqual(a.fileName, b.fileName);
    assert.equal(decryptBackup(a.buffer).header.formatVersion, "2");
    assert.equal(decryptBackup(b.buffer).header.formatVersion, "2");
  });
});

// Ngày 28 B — sao lưu hỏng thì phải biết (test đỏ trước).
describe("Ngày 28 B1 — mã HTTP của cron khớp trạng thái sao lưu", () => {
  const cleanupOk = { status: "ok" as const, rateLimitEventsDeleted: 0, cartsDeleted: 0 };
  it("backup error → 500, ok:false", () => {
    const r = dailyJobsHttpStatus(
      { backup: { status: "error", reason: "backup-failed" }, cleanup: cleanupOk },
      {},
    );
    assert.equal(r.status, 500);
    assert.equal(r.ok, false);
  });
  it("backup skipped trên production → 503, ok:false", () => {
    const r = dailyJobsHttpStatus(
      { backup: { status: "skipped", reason: "missing-backup-key" }, cleanup: cleanupOk },
      { VERCEL_ENV: "production" },
    );
    assert.equal(r.status, 503);
    assert.equal(r.ok, false);
  });
  it("backup skipped ngoài production → 200, ok:true (dọn dẹp vẫn chạy)", () => {
    const r = dailyJobsHttpStatus(
      { backup: { status: "skipped", reason: "missing-backup-key" }, cleanup: cleanupOk },
      { VERCEL_ENV: "preview" },
    );
    assert.equal(r.status, 200);
    assert.equal(r.ok, true);
  });
  it("dedup recent-success trên production → 200, ok:true (không phải lỗi)", () => {
    const r = dailyJobsHttpStatus(
      { backup: { status: "skipped", reason: "recent-success" }, cleanup: cleanupOk },
      { VERCEL_ENV: "production" },
    );
    assert.equal(r.status, 200);
    assert.equal(r.ok, true);
  });
  it("backup ok → 200, ok:true", () => {
    const r = dailyJobsHttpStatus(
      { backup: { status: "ok", byteSize: 1234 }, cleanup: cleanupOk },
      { VERCEL_ENV: "production" },
    );
    assert.equal(r.status, 200);
    assert.equal(r.ok, true);
  });
});

describe("Ngày 28 B2 — ghi backup.lastAttempt sau mỗi lần thử", () => {
  it("ok / skipped / error đều ghi lần thử cuối (thời điểm, trạng thái, mã lý do)", async () => {
    const mock = mockBlobClient();
    const okResult = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
    });
    assert.equal(okResult.backup.status, "ok");
    const attemptOk = await getLastBackupAttempt();
    assert.ok(attemptOk, "phải ghi lastAttempt khi ok");
    assert.equal(attemptOk.status, "ok");
    assert.ok(Date.now() - Date.parse(attemptOk.at) < 60_000);

    const skipped = await runDailyJobs({
      env: { ...process.env, BACKUP_ENCRYPTION_KEY: "" },
      blobClient: mock.client as never,
    });
    assert.equal(skipped.backup.status, "skipped");
    const attemptSkipped = await getLastBackupAttempt();
    assert.equal(attemptSkipped?.status, "skipped");
    assert.equal(attemptSkipped?.reason, "missing-backup-key");

    // Xóa mốc thành công để dedup (B6) không chặn ca lỗi này.
    await db.siteSetting.deleteMany({ where: { key: LAST_AUTO_BACKUP_KEY } });
    const failMock = mockBlobClient({ failPut: true });
    const errored = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: failMock.client as never,
    });
    assert.equal(errored.backup.status, "error");
    const attemptError = await getLastBackupAttempt();
    assert.equal(attemptError?.status, "error");
    assert.equal(attemptError?.reason, "backup-failed");
  });
});

describe("Ngày 28 B3 — tách lỗi xóa bản cũ khỏi lỗi tải", () => {
  it("xóa bản cũ lỗi → backup vẫn ok, ghi mốc thành công, có cảnh báo prune riêng", async () => {
    const mock = mockBlobClient({ existing: 20, failDel: true });
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
    });
    assert.equal(result.backup.status, "ok", "tải thành công thì sao lưu tính ok dù xóa lỗi");
    assert.ok(result.backup.pruneWarning, "phải có cảnh báo xóa bản cũ riêng");
    assert.equal(mock.puts.length, 1, "bản mới vẫn phải lên Blob");
    assert.ok(await getLastAutoBackupAt(), "mốc thành công vẫn được ghi");
  });
});

describe("Ngày 28 B6 — cron gọi trùng không tạo thêm bản", () => {
  it("vừa thành công dưới 10 phút → skipped/recent-success, không tải thêm, dọn dẹp vẫn chạy", async () => {
    const mock = mockBlobClient({ existing: 2 });
    const first = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
    });
    assert.equal(first.backup.status, "ok");
    assert.equal(mock.puts.length, 1);
    const second = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
    });
    assert.equal(second.backup.status, "skipped");
    assert.equal(second.backup.reason, "recent-success");
    assert.equal(mock.puts.length, 1, "không tải thêm bản nào (không tốn suất trong 14 bản)");
    assert.equal(second.cleanup.status, "ok");
  });
});

// Ngày 29 A — tên tệp mang số liệu + giữ bản tốt khi số liệu giảm mạnh.
describe("Ngày 29 A — tên tệp + giữ bản tốt (DB + mock Blob)", () => {
  const HEX32 = "c".repeat(32);

  it("createBackup: tên tệp mới backup-<stamp>-o<đơn>-p<sp>-<32 hex>.bin, số khớp DB", async () => {
    const backup = await createBackup();
    assert.match(
      backup.fileName,
      /^backup-\d{8}-\d{6}-o\d+-p\d+-[0-9a-f]{32}\.bin$/,
    );
    const m = /-o(\d+)-p(\d+)-[0-9a-f]{32}\.bin$/.exec(backup.fileName);
    assert.ok(m, "tên tệp phải có số đơn/SP");
    const orders = await db.order.count();
    const products = await db.product.count();
    assert.equal(Number(m[1]), orders, "số đơn trong tên tệp phải khớp DB lúc tạo");
    assert.equal(Number(m[2]), products, "số SP trong tên tệp phải khớp DB lúc tạo");
  });

  it("20 bản tốt o100-p100, bản mới o3-p21 → giữ: không xóa bản nào, ghi trạng thái giữ", async () => {
    const mock = mockBlobClient({
      existing: 20,
      existingFileName: (i) =>
        `backup-202611${String(20 - i).padStart(2, "0")}-020000-o100-p100-${HEX32}.bin`,
    });
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
    });
    assert.equal(result.backup.status, "ok", "bản mới vẫn tải lên và tính thành công");
    assert.equal(result.backup.held, true, "số mới giảm mạnh phải báo giữ");
    assert.equal(result.backup.deletedOldBackups, 0);
    assert.equal(mock.deleted.length, 0, "đang giữ thì không xóa bản nào");
    assert.equal(mock.puts.length, 1, "bản mới vẫn phải lên Blob");
    const hold = await getBackupHold();
    assert.ok(hold, "phải ghi trạng thái giữ để Tổng quan + trang Sao lưu cảnh báo");
    assert.equal(hold.baselineOrders, 100);
    assert.equal(hold.baselineProducts, 100);
    assert.equal(hold.newOrders, 3);
    assert.equal(hold.newProducts, 21);
  });

  it("3 ngày liên tiếp số thấp → không bản tốt nào bị xóa; xác nhận xong thì dọn chạy lại", async () => {
    const mock = mockBlobClient({
      existing: 20,
      existingFileName: (i) =>
        `backup-202611${String(20 - i).padStart(2, "0")}-020000-o100-p100-${HEX32}.bin`,
    });
    const env = { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" };
    for (let day = 0; day < 3; day++) {
      // Xóa mốc thành công để dedup (B6) không chặn lần chạy sau.
      await db.siteSetting.deleteMany({ where: { key: LAST_AUTO_BACKUP_KEY } });
      const result = await runDailyJobs({ env, blobClient: mock.client as never });
      assert.equal(result.backup.status, "ok", `ngày ${day + 1}: bản mới vẫn ok`);
      assert.equal(result.backup.held, true, `ngày ${day + 1}: vẫn giữ`);
      assert.equal(mock.deleted.length, 0, `ngày ${day + 1}: không xóa bản nào`);
    }
    assert.ok(await getBackupHold(), "sau 3 ngày vẫn còn trạng thái giữ");
    // Admin xác nhận số liệu giảm là đúng → mở khóa.
    // Ngày 31 A: holdAt bắt buộc — lấy hold.at hiện tại mà gửi.
    const hold = await getBackupHold();
    assert.ok(hold, "phải có trạng thái giữ để xác nhận");
    const confirmed = await confirmBackupCountsDrop(hold.at);
    assert.equal(confirmed.ok, true, "xác nhận phải thành công khi đang giữ");
    assert.equal(await getBackupHold(), null, "xác nhận xong thì hết trạng thái giữ");
    // Lần chạy sau xác nhận: dọn chạy lại (xóa bớt bản cũ).
    await db.siteSetting.deleteMany({ where: { key: LAST_AUTO_BACKUP_KEY } });
    const after = await runDailyJobs({ env, blobClient: mock.client as never });
    assert.equal(after.backup.status, "ok");
    assert.equal(after.backup.held ?? false, false, "sau xác nhận thì không giữ nữa");
    assert.ok(mock.deleted.length > 0, "sau xác nhận, việc dọn phải chạy lại");
  });

  it("không có trạng thái giữ → xác nhận trả lỗi, không ghi mốc xác nhận", async () => {
    // Ngày 31 A: holdAt bắt buộc nên test này gửi một chuỗi bất kỳ;
    // không có trạng thái giữ thì vẫn trả lỗi (no-hold).
    const confirmed = await confirmBackupCountsDrop("2000-01-01T00:00:00.000Z");
    assert.equal(confirmed.ok, false);
    const row = await db.siteSetting.findUnique({ where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY } });
    assert.equal(row, null, "không giữ thì không được ghi mốc xác nhận");
  });
});

// Ngày 29 C — dấu vết khi bị ngắt: running trước khi tạo bản,
// durationMs khi kết thúc, running quá 10 phút = bị ngắt.
describe("Ngày 29 C — lastAttempt running + durationMs + bị ngắt", () => {
  it("chạy ok → lần thử cuối có durationMs (số, ≥ 0)", async () => {
    const mock = mockBlobClient();
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
    });
    assert.equal(result.backup.status, "ok");
    const attempt = await getLastBackupAttempt();
    assert.ok(attempt, "phải ghi lastAttempt");
    assert.equal(attempt.status, "ok");
    assert.equal(typeof attempt.durationMs, "number", "lần thử ok phải ghi durationMs");
    assert.ok((attempt.durationMs ?? -1) >= 0, "durationMs phải ≥ 0");
  });

  it("đang tạo bản sao lưu thì lastAttempt là running (ghi TRƯỚC khi tạo)", async () => {
    let seenDuringPut: unknown = null;
    const mock = mockBlobClient();
    const capturingClient = {
      ...mock.client,
      put: async (pathname: string, body: Buffer) => {
        seenDuringPut = await getLastBackupAttempt();
        return mock.client.put(pathname, body);
      },
    };
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: capturingClient as never,
    });
    assert.equal(result.backup.status, "ok");
    const seen = seenDuringPut as { status?: string } | null;
    assert.ok(seen, "phải đọc được lastAttempt trong lúc put");
    assert.equal(seen.status, "running", "trước khi tạo xong, lastAttempt phải là running");
    // Kết thúc: ghi đè bằng ok + durationMs.
    const after = await getLastBackupAttempt();
    assert.equal(after?.status, "ok");
    assert.equal(typeof after?.durationMs, "number");
  });

  it("sao lưu lỗi → lần thử cuối là error + durationMs", async () => {
    const mock = mockBlobClient({ failPut: true });
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
    });
    assert.equal(result.backup.status, "error");
    const attempt = await getLastBackupAttempt();
    assert.equal(attempt?.status, "error");
    assert.equal(typeof attempt?.durationMs, "number");
  });

  it("isBackupAttemptInterrupted: running quá 10 phút → true; mới chạy / đã xong → false", async () => {
    const now = Date.now();
    assert.equal(
      isBackupAttemptInterrupted({ at: new Date(now - 11 * 60 * 1000).toISOString(), status: "running", reason: "running" }, now),
      true,
      "running 11 phút = bị ngắt giữa chừng",
    );
    assert.equal(
      isBackupAttemptInterrupted({ at: new Date(now - 5 * 60 * 1000).toISOString(), status: "running", reason: "running" }, now),
      false,
      "running 5 phút vẫn đang chạy bình thường",
    );
    assert.equal(
      isBackupAttemptInterrupted({ at: new Date(now - 60 * 60 * 1000).toISOString(), status: "ok", reason: "ok" }, now),
      false,
      "đã xong thì không tính là ngắt",
    );
    assert.equal(isBackupAttemptInterrupted(null, now), false);
  });
});

// Ngày 30 A — mốc sau xác nhận: lưu số đã xác nhận, mốc = max(số
// đã xác nhận, bản sau at); bản ghi cũ/hỏng → mốc từ mọi bản.
describe("Ngày 30 A — xác nhận lưu số, mốc không mở toang", () => {
  const HEX32 = "d".repeat(32);

  async function writeHold(hold: {
    at: string;
    baselineOrders: number;
    baselineProducts: number;
    newOrders: number;
    newProducts: number;
  }): Promise<void> {
    await db.siteSetting.upsert({
      where: { key: BACKUP_HOLD_KEY },
      update: { value: JSON.stringify(hold) },
      create: { key: BACKUP_HOLD_KEY, value: JSON.stringify(hold) },
    });
  }

  it("xác nhận lưu {at, orders, products} lấy từ số mới của trạng thái giữ", async () => {
    const at = new Date().toISOString();
    await writeHold({
      at,
      baselineOrders: 100,
      baselineProducts: 100,
      newOrders: 100,
      newProducts: 40,
    });
    const confirmed = await confirmBackupCountsDrop(at);
    assert.equal(confirmed.ok, true, "xác nhận đúng hold.at phải thành công");
    const row = await db.siteSetting.findUnique({ where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY } });
    assert.ok(row, "phải ghi bản ghi xác nhận");
    const parsed = JSON.parse(row.value) as { at?: unknown; orders?: unknown; products?: unknown };
    assert.equal(typeof parsed.at, "string", "bản ghi xác nhận phải có thời điểm");
    assert.equal(parsed.orders, 100, "số đơn đã xác nhận = số mới của trạng thái giữ");
    assert.equal(parsed.products, 40, "số SP đã xác nhận = số mới của trạng thái giữ");
    assert.equal(await getBackupHold(), null, "xác nhận xong thì hết trạng thái giữ");
  });

  it("xác nhận khi trạng thái giữ đã đổi → từ chối (hold-changed), không ghi gì", async () => {
    const at = new Date().toISOString();
    await writeHold({
      at,
      baselineOrders: 100,
      baselineProducts: 100,
      newOrders: 100,
      newProducts: 40,
    });
    const confirmed = await confirmBackupCountsDrop("2000-01-01T00:00:00.000Z");
    assert.equal(confirmed.ok, false, "hold.at khác thì phải từ chối");
    assert.equal(
      (confirmed as { ok: false; reason: string }).reason,
      "hold-changed",
      "lý do phải là hold-changed để route trả 409",
    );
    assert.ok(await getBackupHold(), "từ chối thì trạng thái giữ vẫn còn");
    const row = await db.siteSetting.findUnique({ where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY } });
    assert.equal(row, null, "từ chối thì không được ghi mốc xác nhận");
  });

  it("bản ghi xác nhận định dạng cũ (chỉ có thời điểm) → mốc tính từ mọi bản (quay về giữ)", async () => {
    // Ghi thẳng chuỗi thời điểm (định dạng Ngày 29) thay vì JSON {at, orders, products}.
    await db.siteSetting.upsert({
      where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY },
      update: { value: new Date().toISOString() },
      create: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY, value: new Date().toISOString() },
    });
    const confirmation = await getBackupCountsConfirmation();
    assert.equal(confirmation, null, "định dạng cũ phải đọc ra null (không có số)");
    // 20 bản tốt o100-p100 + DB thật 3 đơn/21 SP → bản mới giảm
    // mạnh so với mốc 100/100 từ mọi bản → phải giữ.
    const mock = mockBlobClient({
      existing: 20,
      existingFileName: (i) =>
        `backup-202611${String(20 - i).padStart(2, "0")}-020000-o100-p100-${HEX32}.bin`,
    });
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
    });
    assert.equal(result.backup.status, "ok");
    assert.equal(result.backup.held, true, "bản ghi cũ/hỏng thì quay về giữ");
    assert.equal(mock.deleted.length, 0, "đang giữ thì không xóa bản nào");
  });

  it("xác nhận 100/40 rồi bản kế 0/0 → giữ, 0 xóa; bản kế 100/40 → dọn bình thường", async () => {
    const mock = mockBlobClient({
      existing: 20,
      existingFileName: (i) =>
        `backup-202611${String(20 - i).padStart(2, "0")}-020000-o100-p100-${HEX32}.bin`,
    });
    // Trạng thái giữ do bản mới 100/40 (giảm hợp lệ từ 100 SP).
    const at = new Date().toISOString();
    await writeHold({
      at,
      baselineOrders: 100,
      baselineProducts: 100,
      newOrders: 100,
      newProducts: 40,
    });
    const confirmed = await confirmBackupCountsDrop(at);
    assert.equal(confirmed.ok, true);
    const confirmation = await getBackupCountsConfirmation();
    assert.ok(confirmation, "phải đọc được bản ghi xác nhận mới");
    // Bản kế 0/0 (mất dữ liệu) — gọi trực tiếp uploadBackupToBlob
    // với số đã xác nhận đọc từ DB, như cron thật làm.
    const first = await uploadBackupToBlob({
      buffer: Buffer.from("x"),
      fileName: `backup-20261201-020000-o0-p0-${HEX32}.bin`,
      token: "mock-token-khong-that",
      client: mock.client as never,
      newCounts: { orders: 0, products: 0 },
      confirmedAtMs: confirmation ? Date.parse(confirmation.at) : undefined,
      confirmedCounts: confirmation
        ? { orders: confirmation.orders, products: confirmation.products }
        : undefined,
    });
    assert.equal(first.held, true, "mất dữ liệu sau xác nhận vẫn phải giữ");
    assert.equal(first.deletedCount, 0, "đang giữ thì 0 xóa");
    assert.deepEqual(first.baseline, { orders: 100, products: 40 });
    // Bản kế 100/40 (đúng mức đã xác nhận) → dọn bình thường.
    const second = await uploadBackupToBlob({
      buffer: Buffer.from("x"),
      fileName: `backup-20261201-020100-o100-p40-${HEX32}.bin`,
      token: "mock-token-khong-that",
      client: mock.client as never,
      newCounts: { orders: 100, products: 40 },
      confirmedAtMs: confirmation ? Date.parse(confirmation.at) : undefined,
      confirmedCounts: confirmation
        ? { orders: confirmation.orders, products: confirmation.products }
        : undefined,
    });
    assert.equal(second.held, false, "số liệu đúng mức đã xác nhận thì không giữ");
    assert.ok(second.deletedCount > 0, "phải dọn lại bình thường");
  });
});

// Ngày 31 A — holdAt bắt buộc: thiếu/rỗng/sai kiểu/lệch hold.at
// đều bị từ chối (hold-changed), không ghi gì; lần 0/0 kế tiếp
// sau khi bị từ chối vẫn giữ.
describe("Ngày 31 A — holdAt bắt buộc", () => {
  const HEX32 = "d".repeat(32);

  async function writeHold(hold: {
    at: string;
    baselineOrders: number;
    baselineProducts: number;
    newOrders: number;
    newProducts: number;
  }): Promise<void> {
    await db.siteSetting.upsert({
      where: { key: BACKUP_HOLD_KEY },
      update: { value: JSON.stringify(hold) },
      create: { key: BACKUP_HOLD_KEY, value: JSON.stringify(hold) },
    });
  }

  async function confirmedAuditCount(): Promise<number> {
    return db.settingsAudit.count({ where: { key: "backup:counts-confirmed" } });
  }

  it("giữ → gọi thiếu holdAt (undefined) → từ chối hold-changed, không ghi gì", async () => {
    const at = new Date().toISOString();
    await writeHold({
      at,
      baselineOrders: 100,
      baselineProducts: 100,
      newOrders: 100,
      newProducts: 40,
    });
    const auditBefore = await confirmedAuditCount();
    const confirmed = await confirmBackupCountsDrop(undefined as unknown as string);
    assert.equal(confirmed.ok, false, "thiếu holdAt phải bị từ chối");
    assert.equal(
      (confirmed as { ok: false; reason: string }).reason,
      "hold-changed",
      "lý do phải là hold-changed để route trả 409",
    );
    assert.ok(await getBackupHold(), "từ chối thì trạng thái giữ vẫn còn");
    const row = await db.siteSetting.findUnique({ where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY } });
    assert.equal(row, null, "từ chối thì không được ghi mốc xác nhận");
    assert.equal(
      await confirmedAuditCount(),
      auditBefore,
      "từ chối thì không được ghi audit 'đã xác nhận'",
    );
  });

  it("giữ → gọi holdAt rỗng '' → từ chối hold-changed, không ghi gì", async () => {
    const at = new Date().toISOString();
    await writeHold({
      at,
      baselineOrders: 100,
      baselineProducts: 100,
      newOrders: 100,
      newProducts: 40,
    });
    const confirmed = await confirmBackupCountsDrop("");
    assert.equal(confirmed.ok, false, "holdAt rỗng phải bị từ chối");
    assert.equal((confirmed as { ok: false; reason: string }).reason, "hold-changed");
    assert.ok(await getBackupHold(), "từ chối thì trạng thái giữ vẫn còn");
    const row = await db.siteSetting.findUnique({ where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY } });
    assert.equal(row, null, "từ chối thì không được ghi mốc xác nhận");
  });

  it("giữ → gọi holdAt sai kiểu (số) → từ chối hold-changed, không ghi gì", async () => {
    const at = new Date().toISOString();
    await writeHold({
      at,
      baselineOrders: 100,
      baselineProducts: 100,
      newOrders: 100,
      newProducts: 40,
    });
    const confirmed = await confirmBackupCountsDrop(123 as unknown as string);
    assert.equal(confirmed.ok, false, "holdAt sai kiểu phải bị từ chối");
    assert.equal((confirmed as { ok: false; reason: string }).reason, "hold-changed");
    assert.ok(await getBackupHold(), "từ chối thì trạng thái giữ vẫn còn");
    const row = await db.siteSetting.findUnique({ where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY } });
    assert.equal(row, null, "từ chối thì không được ghi mốc xác nhận");
  });

  it("giữ → gọi thiếu holdAt → bị từ chối → lần 0/0 kế tiếp vẫn giữ, xóa 0", async () => {
    const mock = mockBlobClient({
      existing: 20,
      existingFileName: (i) =>
        `backup-202611${String(20 - i).padStart(2, "0")}-020000-o100-p100-${HEX32}.bin`,
    });
    // Admin thấy trạng thái giữ 100/40 lúc t1; sau đó trạng thái giữ
    // đổi thành 0/0 (lần chạy sau mất dữ liệu) lúc t2.
    await writeHold({
      at: "2026-12-01T00:00:00.000Z",
      baselineOrders: 100,
      baselineProducts: 100,
      newOrders: 100,
      newProducts: 40,
    });
    await writeHold({
      at: "2026-12-01T01:00:00.000Z",
      baselineOrders: 100,
      baselineProducts: 100,
      newOrders: 0,
      newProducts: 0,
    });
    const confirmed = await confirmBackupCountsDrop(undefined as unknown as string);
    assert.equal(confirmed.ok, false, "thiếu holdAt phải bị từ chối");
    assert.equal((confirmed as { ok: false; reason: string }).reason, "hold-changed");
    assert.ok(await getBackupHold(), "từ chối thì trạng thái giữ vẫn còn");
    assert.equal(await getBackupCountsConfirmation(), null, "từ chối thì không có mốc xác nhận");
    // Lần 0/0 kế tiếp — gọi trực tiếp uploadBackupToBlob với số đã
    // xác nhận đọc từ DB (null), như cron thật làm.
    const next = await uploadBackupToBlob({
      buffer: Buffer.from("x"),
      fileName: `backup-20261201-020000-o0-p0-${HEX32}.bin`,
      token: "mock-token-khong-that",
      client: mock.client as never,
      newCounts: { orders: 0, products: 0 },
      confirmedAtMs: undefined,
      confirmedCounts: undefined,
    });
    assert.equal(next.held, true, "sau khi bị từ chối, lần 0/0 kế tiếp vẫn phải giữ");
    assert.equal(next.deletedCount, 0, "đang giữ thì 0 xóa");
    assert.deepEqual(next.baseline, { orders: 100, products: 100 });
  });
});

// Ngày 35 — Nhánh 2: race khi xác nhận (mức thấp số 5 của Ngày 31).
// Hai yêu cầu confirmBackupCountsDrop đồng thời với cùng holdAt:
// chỉ MỘT được xác nhận (ok:true), yêu cầu còn lại phải bị từ chối;
// chỉ MỘT dòng audit "đã xác nhận" được ghi. Trên code chưa sửa,
// cả hai đều đọc được trạng thái giữ trước khi bên nào xóa → cả hai
// đều ok:true và ghi 2 dòng audit → đỏ.
describe("Ngày 35 — race khi xác nhận", () => {
  async function writeHold(hold: {
    at: string;
    baselineOrders: number;
    baselineProducts: number;
    newOrders: number;
    newProducts: number;
  }): Promise<void> {
    await db.siteSetting.upsert({
      where: { key: BACKUP_HOLD_KEY },
      update: { value: JSON.stringify(hold) },
      create: { key: BACKUP_HOLD_KEY, value: JSON.stringify(hold) },
    });
  }

  async function confirmedAuditCount(): Promise<number> {
    return db.settingsAudit.count({ where: { key: "backup:counts-confirmed" } });
  }

  it("hai xác nhận đồng thời cùng holdAt → chỉ một ok:true, một dòng audit", async () => {
    const at = new Date().toISOString();
    await writeHold({
      at,
      baselineOrders: 100,
      baselineProducts: 100,
      newOrders: 100,
      newProducts: 40,
    });
    const auditBefore = await confirmedAuditCount();
    const [first, second] = await Promise.all([
      confirmBackupCountsDrop(at),
      confirmBackupCountsDrop(at),
    ]);
    const oks = [first, second].filter((r) => r.ok).length;
    assert.equal(oks, 1, "chỉ một yêu cầu được xác nhận, yêu cầu còn lại phải bị từ chối");
    assert.equal(await getBackupHold(), null, "xác nhận xong thì hết trạng thái giữ");
    const confirmation = await getBackupCountsConfirmation();
    assert.ok(confirmation, "phải có mốc xác nhận");
    assert.equal(confirmation.orders, 100);
    assert.equal(confirmation.products, 40);
    assert.equal(
      await confirmedAuditCount(),
      auditBefore + 1,
      "chỉ một dòng audit 'đã xác nhận' được ghi",
    );
  });
});

// Ngày 30 B — không xóa cảnh báo giữ khi chưa xét được (list()
// lỗi thì chưa có quyết định, trạng thái giữ phải còn nguyên).
describe("Ngày 30 B — list() lỗi thì giữ nguyên cảnh báo", () => {
  async function writeHold(): Promise<void> {
    await db.siteSetting.upsert({
      where: { key: BACKUP_HOLD_KEY },
      update: {
        value: JSON.stringify({
          at: new Date().toISOString(),
          baselineOrders: 100,
          baselineProducts: 100,
          newOrders: 3,
          newProducts: 21,
        }),
      },
      create: {
        key: BACKUP_HOLD_KEY,
        value: JSON.stringify({
          at: new Date().toISOString(),
          baselineOrders: 100,
          baselineProducts: 100,
          newOrders: 3,
          newProducts: 21,
        }),
      },
    });
  }

  it("list() lỗi → backup vẫn ok (có pruneWarning) nhưng trạng thái giữ còn nguyên", async () => {
    await writeHold();
    const mock = mockBlobClient({ existing: 0 });
    const failingListClient = {
      ...mock.client,
      list: async () => {
        throw new Error("mock blob list lỗi");
      },
    };
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: failingListClient as never,
    });
    assert.equal(result.backup.status, "ok", "tải thành công thì backup vẫn ok");
    assert.equal(result.backup.pruneWarning, "prune-failed", "lỗi dọn phải thành cảnh báo riêng");
    const hold = await getBackupHold();
    assert.ok(hold, "chưa xét được thì KHÔNG được xóa trạng thái giữ");
    assert.equal(hold.baselineOrders, 100);
  });

  it("list() ok + không giữ → trạng thái giữ bị xóa (số liệu đã hồi)", async () => {
    await writeHold();
    // 20 bản cũ o3-p21 (cùng số với DB thật) → bản mới 3/21 không
    // giảm → không giữ → trạng thái giữ cũ phải bị xóa.
    const mock = mockBlobClient({
      existing: 20,
      existingFileName: (i) =>
        `backup-202611${String(20 - i).padStart(2, "0")}-020000-o3-p21-${"e".repeat(32)}.bin`,
    });
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
    });
    assert.equal(result.backup.status, "ok");
    assert.equal(result.backup.held ?? false, false, "số liệu đã hồi thì không giữ");
    assert.equal(await getBackupHold(), null, "đã có quyết định không giữ thì xóa trạng thái giữ");
  });
});

// Ngày 30 C — dấu vết bị ngắt không bị ghi đè mất: lần chạy mới
// thấy running quá 10 phút thì lưu vào backup.lastInterrupted
// TRƯỚC khi ghi đè bằng lần thử mới.
describe("Ngày 30 C — lần bị ngắt được lưu lại trước khi ghi đè", () => {
  async function writeRunningAttempt(minutesAgo: number): Promise<string> {
    const at = new Date(Date.now() - minutesAgo * 60 * 1000).toISOString();
    await db.siteSetting.upsert({
      where: { key: LAST_ATTEMPT_KEY },
      update: { value: JSON.stringify({ at, status: "running", reason: "running" }) },
      create: { key: LAST_ATTEMPT_KEY, value: JSON.stringify({ at, status: "running", reason: "running" }) },
    });
    return at;
  }

  it("lần trước running 11 phút → chạy xong, lastInterrupted giữ đúng lần đó", async () => {
    const oldAt = await writeRunningAttempt(11);
    const mock = mockBlobClient();
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
    });
    assert.equal(result.backup.status, "ok");
    const interrupted = await getLastBackupInterrupted();
    assert.ok(interrupted, "phải lưu lại lần bị ngắt");
    assert.equal(interrupted.at, oldAt, "phải đúng lần bị ngắt (thời điểm cũ)");
    assert.equal(interrupted.status, "running");
    const attempt = await getLastBackupAttempt();
    assert.equal(attempt?.status, "ok", "lần thử mới vẫn ghi đè lastAttempt như thường");
  });

  it("lần trước running 5 phút (chưa ngắt) → không ghi lastInterrupted", async () => {
    await writeRunningAttempt(5);
    const mock = mockBlobClient();
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
    });
    assert.equal(result.backup.status, "ok");
    assert.equal(await getLastBackupInterrupted(), null, "chưa ngắt thì không lưu");
  });

  it("lần trước đã ok → không ghi lastInterrupted", async () => {
    await db.siteSetting.upsert({
      where: { key: LAST_ATTEMPT_KEY },
      update: { value: JSON.stringify({ at: new Date().toISOString(), status: "ok", reason: "ok" }) },
      create: { key: LAST_ATTEMPT_KEY, value: JSON.stringify({ at: new Date().toISOString(), status: "ok", reason: "ok" }) },
    });
    const mock = mockBlobClient();
    const result = await runDailyJobs({
      env: { ...process.env, BLOB_READ_WRITE_TOKEN: "mock-token-khong-that" },
      blobClient: mock.client as never,
    });
    assert.equal(result.backup.status, "ok");
    assert.equal(await getLastBackupInterrupted(), null, "lần trước ok thì không lưu");
  });
});
