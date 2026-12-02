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

// Ngày 38-1: trạng thái seo.allowIndexing lúc bắt đầu chạy file.
// (Khóa này trùng SETTING_KEYS.allowIndexing trong src/lib/settings.ts.)
const ALLOW_INDEXING_KEY = "seo.allowIndexing";
let savedAllowIndexing: { exists: boolean; value: string | null } = { exists: false, value: null };

describe("e2e-db: dọn trạng thái sao lưu (Ngày 33 A)", () => {
  before(async () => {
    savedHold = await db.siteSetting
      .findUnique({ where: { key: BACKUP_HOLD_KEY } })
      .then((r) => r?.value ?? null);
    savedConfirmedAt = await db.siteSetting
      .findUnique({ where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY } })
      .then((r) => r?.value ?? null);
    // Tự cô lập (Ngày 38-1): file này kiểm đường chuẩn
    // allowIndexing=false nên tự đặt về false, không phụ thuộc trạng
    // thái lúc bắt đầu chạy suite — node:test chạy file này TRƯỚC
    // settings.db.test.ts dù nó là đối số cuối, mà settings gieo mặc
    // định "true" nên mọi lần chạy test-db đều để DB ở "true" và lần
    // chạy sau rớt ở assert dòng 96 nếu không tự đặt ở đây.
    const allowRow = await db.siteSetting.findUnique({ where: { key: ALLOW_INDEXING_KEY } });
    savedAllowIndexing = { exists: allowRow !== null, value: allowRow?.value ?? null };
    await db.siteSetting.upsert({
      where: { key: ALLOW_INDEXING_KEY },
      update: { value: "false" },
      create: { key: ALLOW_INDEXING_KEY, value: "false" },
    });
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
    try {
      assert.equal(final.products, 21);
      assert.equal(final.orders, 3);
      assert.equal(final.categories, 4);
      assert.equal(final.allowIndexing, "false");
      assert.equal(final.backupHold, false);
      assert.equal(final.backupCountsConfirmedAt, false);
    } finally {
      // Trả allowIndexing về trạng thái lúc bắt đầu chạy file (Ngày 38-1).
      if (savedAllowIndexing.exists) {
        await db.siteSetting.upsert({
          where: { key: ALLOW_INDEXING_KEY },
          update: { value: savedAllowIndexing.value ?? "false" },
          create: { key: ALLOW_INDEXING_KEY, value: savedAllowIndexing.value ?? "false" },
        });
      } else {
        await db.siteSetting.deleteMany({ where: { key: ALLOW_INDEXING_KEY } });
      }
    }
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

  it("guard localhost: chấp nhận 127.0.0.1, [::1], localhost:port; từ chối localhost.evil.example", async () => {
    // Xây URL biến thể từ DATABASE_URL thật (giữ user/pass/db) để ca
    // chấp nhận nối được tới DB local thật.
    const base = new URL(process.env.DATABASE_URL ?? "");
    const variant = (hostname: string, port?: string) => {
      const u = new URL(base.toString());
      u.hostname = hostname;
      if (port !== undefined) u.port = port;
      return u.toString();
    };

    // 127.0.0.1: nối DB thật, baseline trả JSON, exit 0.
    const v4 = runCli(["baseline"], { DATABASE_URL: variant("127.0.0.1") });
    assert.equal(v4.status, 0);
    assert.equal(parseJson(v4.out).products, 21);

    // [::1]: WHATWG URL trả hostname "[::1]" (có ngoặc vuông) — guard
    // phải chuẩn hóa trước khi so. Nối DB thật, baseline trả JSON, exit 0.
    const v6 = runCli(["baseline"], { DATABASE_URL: variant("[::1]") });
    assert.equal(v6.status, 0);
    assert.equal(parseJson(v6.out).products, 21);

    // localhost:5433: không có DB nghe — guard phải CHẤP NHẬN (không in
    // "Từ chối chạy"); lỗi chỉ là không nối được DB.
    const port = runCli(["baseline"], { DATABASE_URL: variant("localhost", "5433") });
    assert.notEqual(port.status, 0);
    assert.doesNotMatch(port.out + port.err, /Từ chối chạy/);
    assert.match(port.out + port.err, /Can't reach database server/);

    // localhost.evil.example: hậu tố lừa — guard phải TỪ CHỐI trước khi
    // chạm DB (không nối ra ngoài).
    const evil = runCli(["baseline"], { DATABASE_URL: variant("localhost.evil.example") });
    assert.notEqual(evil.status, 0);
    assert.match(evil.out + evil.err, /Từ chối chạy/);
  });

  it("guard localhost (Ngày 35): chấp nhận [0:0:0:0:0:0:0:1]; từ chối [::ffff:127.0.0.1]", async () => {
    const base = new URL(process.env.DATABASE_URL ?? "");
    const variant = (hostname: string) => {
      const u = new URL(base.toString());
      u.hostname = hostname;
      return u.toString();
    };

    // [0:0:0:0:0:0:0:1]: WHATWG chuẩn hóa về [::1] — guard phải
    // chấp nhận. Nối DB thật, baseline trả JSON, exit 0.
    const full = runCli(["baseline"], { DATABASE_URL: variant("[0:0:0:0:0:0:0:1]") });
    assert.equal(full.status, 0);
    assert.equal(parseJson(full.out).products, 21);

    // [::ffff:127.0.0.1]: dạng IPv6 ánh xạ IPv4 — về mặt ngữ nghĩa
    // là 127.0.0.1, nhưng guard CỐ Ý từ chối (bảo thủ: chỉ chấp nhận
    // đúng 3 dạng localhost đã liệt kê, không suy diễn thêm).
    const mapped = runCli(["baseline"], { DATABASE_URL: variant("[::ffff:127.0.0.1]") });
    assert.notEqual(mapped.status, 0);
    assert.match(mapped.out + mapped.err, /Từ chối chạy/);
  });
});
