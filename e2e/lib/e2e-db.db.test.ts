// Test CÓ DB thật (Ngày 33 A) — e2e/lib/e2e-db.ts:
// baseline báo trạng thái giữ sao lưu (backup.hold /
// backup.countsConfirmedAt), cleanup dọn cả hai khóa; mọi lệnh
// bị từ chối khi DATABASE_URL không trỏ localhost.
// Chỉ chạy khi DATABASE_URL trỏ localhost.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { describe, it, before, after } from "node:test";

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

import { db } from "../../src/lib/db";
import {
  BACKUP_COUNTS_CONFIRMED_AT_KEY,
  BACKUP_HOLD_KEY,
} from "../../src/lib/backup/cron";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const tsxBin = path.join(repoRoot, "node_modules/.bin/tsx");
const helperPath = path.join(repoRoot, "e2e/lib/e2e-db.ts");

// Host không tồn tại — chỉ để chứng minh lệnh bị từ chối trước khi
// chạm DB (không bao giờ gọi được tới host này).
const NON_LOCAL_URL = "postgresql://e2e:khong-phai-mat-khau-that@db.example.invalid:5432/khong-ton-tai";

type CliResult = { status: number | null; out: string; err: string };

function runCli(args: string[], extraEnv: Record<string, string> = {}): CliResult {
  const r = spawnSync(tsxBin, [helperPath, ...args], {
    cwd: repoRoot,
    encoding: "utf-8",
    env: { ...process.env, ...extraEnv },
    timeout: 120_000,
  });
  return { status: r.status, out: r.stdout ?? "", err: r.stderr ?? "" };
}

function parseJson(out: string): Record<string, unknown> {
  const m = /\{[^}]*\}/.exec(out);
  assert.ok(m, `không thấy JSON trong đầu ra: ${out.slice(0, 200)}`);
  return JSON.parse(m[0]) as Record<string, unknown>;
}

let savedHold: string | null = null;
let savedConfirmedAt: string | null = null;

describe("e2e-db: dọn trạng thái sao lưu (Ngày 33 A)", () => {
  before(async () => {
    savedHold = await db.siteSetting
      .findUnique({ where: { key: BACKUP_HOLD_KEY } })
      .then((r) => r?.value ?? null);
    savedConfirmedAt = await db.siteSetting
      .findUnique({ where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY } })
      .then((r) => r?.value ?? null);
  });

  after(async () => {
    // Trả DB về trạng thái trước test (đường chuẩn: hai khóa không tồn tại).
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
    const final = parseJson(runCli(["baseline"]).out);
    assert.equal(final.products, 21);
    assert.equal(final.orders, 3);
    assert.equal(final.categories, 4);
    assert.equal(final.allowIndexing, "false");
    assert.equal(final.backupHold, false);
    assert.equal(final.backupCountsConfirmedAt, false);
  });

  it("baseline SAI khi còn hai khóa, cleanup dọn cả hai rồi baseline ĐÚNG", async () => {
    // Gieo trực tiếp hai khóa vào DB localhost (không qua seed-helper).
    await db.siteSetting.upsert({
      where: { key: BACKUP_HOLD_KEY },
      update: { value: JSON.stringify({ at: "2026-12-02T00:00:00.000Z", baselineOrders: 100, baselineProducts: 100, newOrders: 100, newProducts: 40 }) },
      create: {
        key: BACKUP_HOLD_KEY,
        value: JSON.stringify({ at: "2026-12-02T00:00:00.000Z", baselineOrders: 100, baselineProducts: 100, newOrders: 100, newProducts: 40 }),
      },
    });
    await db.siteSetting.upsert({
      where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY },
      update: { value: "2026-12-02T00:00:00.000Z" },
      create: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY, value: "2026-12-02T00:00:00.000Z" },
    });

    const before = parseJson(runCli(["baseline"]).out);
    assert.equal(before.backupHold, true);
    assert.equal(before.backupCountsConfirmedAt, true);

    const cleaned = parseJson(runCli(["cleanup"]).out);
    assert.equal(cleaned.backupHold, 1);
    assert.equal(cleaned.backupCountsConfirmedAt, 1);

    const afterCleanup = parseJson(runCli(["baseline"]).out);
    assert.equal(afterCleanup.backupHold, false);
    assert.equal(afterCleanup.backupCountsConfirmedAt, false);
  });

  it("từ chối baseline và cleanup khi DATABASE_URL không phải localhost", async () => {
    // Đảm bảo hai khóa đang không tồn tại để chứng minh lệnh bị
    // từ chối không chạm DB (sau lệnh, DB vẫn không có hai khóa).
    await db.siteSetting.deleteMany({ where: { key: BACKUP_HOLD_KEY } });
    await db.siteSetting.deleteMany({ where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY } });

    const base = runCli(["baseline"], { DATABASE_URL: NON_LOCAL_URL });
    assert.notEqual(base.status, 0);
    assert.match(base.out + base.err, /Từ chối chạy/);

    const clean = runCli(["cleanup"], { DATABASE_URL: NON_LOCAL_URL });
    assert.notEqual(clean.status, 0);
    assert.match(clean.out + clean.err, /Từ chối chạy/);

    const hold = await db.siteSetting.findUnique({ where: { key: BACKUP_HOLD_KEY } });
    const confirmed = await db.siteSetting.findUnique({
      where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY },
    });
    assert.equal(hold, null);
    assert.equal(confirmed, null);
  });
});
