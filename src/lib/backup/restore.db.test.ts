// Test CÓ DB thật cho khôi phục (Ngày 27 Phần B) — chạy riêng
// trong `npm run test:db`. Chỉ chạy khi DATABASE_URL trỏ localhost.
// Các ca kiểm:
//   - Từ chối B4: sai khóa, sửa 1 byte, cụt tệp, phiên bản lạ,
//     migration không khớp — đều throw và DB không đổi.
//   - Dry-run không ghi gì.
//   - --confirm trên DB chính (không trống) → từ chối, liệt kê
//     bảng + số hàng, DB không đổi.
//   - --confirm trên DB PHỤ trống (tạo/xóa trong test): khôi phục
//     đúng, giữ ID/thời gian, sequence đúng (SP mới lấy id tiếp
//     nối), lỗi giữa chừng → rollback toàn bộ.
// Khóa BACKUP chỉ sống trong tiến trình test này (sinh ngẫu nhiên,
// khác AUTH trong .env); không ghi khóa ra đĩa/log.

import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { gzipSync, type ZlibOptions } from "node:zlib";
import { spawnSync } from "node:child_process";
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

import { PrismaClient } from "@prisma/client";
import { db } from "../db";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Client giả lập DB chậm (Ngày 28 A1): mỗi truy vấn model chờ
// thêm `ms` — xem giải thích ở backup.db.test.ts.
function delayedClient(client: PrismaClient, ms: number): PrismaClient {
  return client.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          await sleep(ms);
          return query(args);
        },
      },
    },
  }) as unknown as PrismaClient;
}
import {
  createBackup,
  decryptBackup,
  encryptBackupPayload,
  getBackupKey,
  EXPORTED_MODELS,
} from "./index";
import { restoreBackup, topoSortCategories, countExportedTables } from "./restore";

const TEST_DB_NAME = "hoa_shop_backup_restore_test";

let savedBackupKey: string | undefined;
let backupBuffer: Buffer;
let testDbUrl: string;
let testClient: PrismaClient | null = null;

function buildTestDbUrl(): string {
  const url = new URL((process.env.DATABASE_URL ?? "").trim());
  url.pathname = `/${TEST_DB_NAME}`;
  return url.toString();
}

async function dropTestDbIfExists(): Promise<void> {
  const maintenance = new URL((process.env.DATABASE_URL ?? "").trim());
  maintenance.pathname = "/postgres";
  const admin = new PrismaClient({ datasources: { db: { url: maintenance.toString() } } });
  try {
    // Ngày 28 D: test trước có thể còn giữ pool kết nối tới DB phụ
    // (client chia sẻ testClient chỉ ngắt ở after()) — chấm dứt
    // các phiên đó trước rồi mới DROP, nếu không Postgres 55006.
    // Chỉ chạm DB phụ này, không chạm DB chính.
    await admin.$executeRawUnsafe(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${TEST_DB_NAME}' AND pid <> pg_backend_pid()`,
    );
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${TEST_DB_NAME}"`);
  } finally {
    await admin.$disconnect();
  }
}

async function createEmptyTestDb(): Promise<PrismaClient> {
  const maintenance = new URL((process.env.DATABASE_URL ?? "").trim());
  maintenance.pathname = "/postgres";
  const admin = new PrismaClient({ datasources: { db: { url: maintenance.toString() } } });
  try {
    await admin.$executeRawUnsafe(`CREATE DATABASE "${TEST_DB_NAME}"`);
  } finally {
    await admin.$disconnect();
  }
  testDbUrl = buildTestDbUrl();
  const migrated = spawnSync("node_modules/.bin/prisma", ["migrate", "deploy"], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: testDbUrl },
    encoding: "utf8",
  });
  assert.equal(
    migrated.status,
    0,
    `migrate deploy trên DB phụ thất bại: ${migrated.stdout}\n${migrated.stderr}`,
  );
  const client = new PrismaClient({ datasources: { db: { url: testDbUrl } } });
  testClient = client;
  return client;
}

before(async () => {
  savedBackupKey = process.env.BACKUP_ENCRYPTION_KEY;
  process.env.BACKUP_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  const created = await createBackup(db);
  backupBuffer = created.buffer;
});

after(async () => {
  if (testClient) await testClient.$disconnect();
  await dropTestDbIfExists();
  if (savedBackupKey === undefined) delete process.env.BACKUP_ENCRYPTION_KEY;
  else process.env.BACKUP_ENCRYPTION_KEY = savedBackupKey;
  await db.$disconnect();
});

describe("topoSortCategories (thuần, không cần DB)", () => {
  it("cha trước con sau; con không có cha trong danh sách vẫn giữ", () => {
    const rows = [
      { id: 3, name: "Con", parentId: 1 },
      { id: 1, name: "Cha", parentId: null },
      { id: 2, name: "Độc lập", parentId: null },
      { id: 4, name: "Con của con", parentId: 3 },
    ];
    const sorted = topoSortCategories(rows);
    const ids = sorted.map((r) => r.id);
    assert.ok(ids.indexOf(1) < ids.indexOf(3));
    assert.ok(ids.indexOf(3) < ids.indexOf(4));
    assert.deepEqual([...ids].sort(), [1, 2, 3, 4]);
  });

  it("chu trình parentId → từ chối", () => {
    assert.throws(
      () => topoSortCategories([
        { id: 1, parentId: 2 },
        { id: 2, parentId: 1 },
      ]),
      /chu trình/,
    );
  });
});

describe("khôi phục: các ca từ chối (DB chính không đổi)", () => {
  it("dry-run: giải mã + in đúng header, KHÔNG ghi gì", async () => {
    const beforeCount = await db.product.count();
    const result = await restoreBackup(db, backupBuffer, { dryRun: true });
    assert.equal(result.dryRun, true);
    assert.equal(result.header.formatVersion, "2");
    assert.equal(result.counts.Product, 21);
    assert.equal(result.counts.Order, 3);
    assert.equal(await db.product.count(), beforeCount);
  });

  it("sai khóa → từ chối, DB không đổi", async () => {
    const saved = process.env.BACKUP_ENCRYPTION_KEY;
    process.env.BACKUP_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    try {
      await assert.rejects(
        restoreBackup(db, backupBuffer, { dryRun: false }),
        /giải mã thất bại/,
      );
    } finally {
      process.env.BACKUP_ENCRYPTION_KEY = saved;
    }
    assert.equal(await db.product.count(), 21);
  });

  it("sửa 1 byte (ciphertext) → từ chối, DB không đổi", async () => {
    const tampered = Buffer.from(backupBuffer);
    tampered[tampered.length - 1] ^= 0x01;
    await assert.rejects(
      restoreBackup(db, tampered, { dryRun: false }),
      /giải mã thất bại/,
    );
    assert.equal(await db.product.count(), 21);
  });

  it("cụt tệp → từ chối, DB không đổi", async () => {
    await assert.rejects(
      restoreBackup(db, backupBuffer.subarray(0, backupBuffer.length - 10), { dryRun: false }),
      /giải mã thất bại|cắt cụt/,
    );
    await assert.rejects(
      restoreBackup(db, backupBuffer.subarray(0, 10), { dryRun: false }),
      /quá ngắn|cắt cụt/,
    );
    assert.equal(await db.product.count(), 21);
  });

  it("phiên bản lạ (version byte 0x03 / sai magic) → từ chối", async () => {
    const badVersion = Buffer.from(backupBuffer);
    badVersion[4] = 0x03;
    await assert.rejects(
      restoreBackup(db, badVersion, { dryRun: false }),
      /phiên bản/,
    );
    const badMagic = Buffer.from(backupBuffer);
    badMagic[0] = 0x58;
    await assert.rejects(
      restoreBackup(db, badMagic, { dryRun: false }),
      /sai magic/,
    );
    assert.equal(await db.product.count(), 21);
  });

  it("migration không khớp → từ chối rõ ràng, DB không đổi", async () => {
    const { header } = decryptBackup(backupBuffer);
    const foreign = encryptBackupPayload(
      { Product: [], Category: [] },
      "99999999999999_migration_khong_ton_tai",
    );
    assert.notEqual(foreign.header.migration, header.migration);
    await assert.rejects(
      restoreBackup(db, foreign.buffer, { dryRun: false }),
      /migration không khớp/,
    );
    assert.equal(await db.product.count(), 21);
  });

  it("--confirm trên DB không trống → từ chối, liệt kê bảng + số hàng, DB không đổi", async () => {
    await assert.rejects(
      restoreBackup(db, backupBuffer, { dryRun: false }),
      (err: unknown) => {
        const msg = err instanceof Error ? err.message : "";
        assert.match(msg, /không trống/);
        assert.match(msg, /Product \(21 hàng\)/);
        assert.match(msg, /Category \(4 hàng\)/);
        assert.match(msg, /SiteSetting \(28 hàng\)/);
        return true;
      },
    );
    assert.equal(await db.product.count(), 21);
    assert.equal(await db.order.count(), 3);
  });
});

describe("khôi phục --confirm trên DB phụ trống", () => {
  it("khôi phục đúng, giữ ID/thời gian, sequence đúng", async () => {
    const client = await createEmptyTestDb();
    // Bài học Ngày 26: migration Phần D tự chèn sẵn 1 trang
    // ('chinh-sach-bao-mat') nên DB vừa migrate KHÔNG trống — quy
    // tắc từ chối của restore vẫn giữ nghiêm (test trên đã kiểm).
    // Để có DB TRỐNG thật cho ca --confirm này, xóa tường minh
    // hàng do migration chèn (bản sao lưu chứa đủ 4 trang nên
    // không mất gì — khôi phục sẽ ghi lại toàn bộ).
    const seededPages = await client.page.deleteMany();
    assert.equal(seededPages.count, 1, "kỳ vọng migration chèn sẵn đúng 1 trang");
    const emptyCounts = await countExportedTables(client);
    for (const model of EXPORTED_MODELS) {
      assert.equal(emptyCounts[model], 0, `bảng ${model} phải trống trước khi --confirm`);
    }
    const originalProduct = await db.product.findUniqueOrThrow({ where: { id: 1 } });
    const originalOrder = await db.order.findFirstOrThrow({ orderBy: { id: "asc" } });
    const originalCategory = await db.category.findFirstOrThrow({ orderBy: { id: "asc" } });

    const result = await restoreBackup(client, backupBuffer, { dryRun: false });
    assert.equal(result.dryRun, false);
    assert.deepEqual(result.verifiedCounts, { ...result.header.rowCounts });

    // Số hàng từng bảng khớp header.
    const delegates = client as unknown as Record<string, { count: () => Promise<number> }>;
    for (const model of EXPORTED_MODELS) {
      const delegate = model.charAt(0).toLowerCase() + model.slice(1);
      assert.equal(
        await delegates[delegate].count(),
        result.header.rowCounts[model],
        `số hàng ${model} sau khôi phục khác header`,
      );
    }
    // Giữ nguyên ID + thời gian.
    const restoredProduct = await client.product.findUniqueOrThrow({ where: { id: 1 } });
    assert.equal(restoredProduct.name, originalProduct.name);
    assert.equal(restoredProduct.slug, originalProduct.slug);
    assert.equal(restoredProduct.price, originalProduct.price);
    assert.equal(restoredProduct.createdAt.toISOString(), originalProduct.createdAt.toISOString());
    assert.equal(restoredProduct.updatedAt.toISOString(), originalProduct.updatedAt.toISOString());
    const restoredOrder = await client.order.findFirstOrThrow({ orderBy: { id: "asc" } });
    assert.equal(restoredOrder.code, originalOrder.code);
    assert.equal(restoredOrder.receiverName, originalOrder.receiverName);
    assert.equal(restoredOrder.total, originalOrder.total);
    assert.equal(restoredOrder.createdAt.toISOString(), originalOrder.createdAt.toISOString());
    assert.equal(
      restoredOrder.deliveryDate.toISOString(),
      originalOrder.deliveryDate.toISOString(),
    );
    const restoredCategory = await client.category.findFirstOrThrow({ orderBy: { id: "asc" } });
    assert.equal(restoredCategory.name, originalCategory.name);
    assert.equal(restoredCategory.slug, originalCategory.slug);

    // Sequence đúng: SP mới lấy id = max + 1 (không trùng).
    const maxProduct = await client.product.findFirstOrThrow({ orderBy: { id: "desc" } });
    const created = await client.product.create({
      data: {
        categoryId: restoredCategory.id,
        name: "SP kiểm tra sequence",
        slug: "sp-kiem-tra-sequence",
        price: 100000,
      },
    });
    assert.equal(created.id, maxProduct.id + 1);
    const maxCategory = await client.category.findFirstOrThrow({ orderBy: { id: "desc" } });
    const createdCat = await client.category.create({
      data: { name: "Danh mục kiểm tra sequence", slug: "dm-kiem-tra-sequence" },
    });
    assert.equal(createdCat.id, maxCategory.id + 1);
  });

  it("lỗi giữa chừng (trùng slug) → rollback toàn bộ, DB phụ vẫn trống", async () => {
    const client = testClient ?? (await createEmptyTestDb());
    // Dọn DB phụ về trống (test trước đã ghi vào đây).
    const delegates = client as unknown as Record<string, { deleteMany: () => Promise<unknown> }>;
    for (const model of [...EXPORTED_MODELS].reverse()) {
      const delegate = model.charAt(0).toLowerCase() + model.slice(1);
      await delegates[delegate].deleteMany();
    }
    const { tables } = decryptBackup(backupBuffer);
    const dupTables = JSON.parse(JSON.stringify(tables)) as typeof tables;
    const catId = (dupTables.Category[0] as { id: number }).id;
    dupTables.Product = [
      { id: 9001, categoryId: catId, name: "A", slug: "trung-slug", price: 1000 },
      { id: 9002, categoryId: catId, name: "B", slug: "trung-slug", price: 2000 },
    ];
    const bad = encryptBackupPayload(dupTables, "20261130170000_day26_d_policy_drafts");
    await assert.rejects(restoreBackup(client, bad.buffer, { dryRun: false }));
    // Rollback: mọi bảng vẫn trống (kể cả bảng đã chèn trước Product).
    const counters = client as unknown as Record<string, { count: () => Promise<number> }>;
    for (const model of EXPORTED_MODELS) {
      const delegate = model.charAt(0).toLowerCase() + model.slice(1);
      assert.equal(await counters[delegate].count(), 0, `bảng ${model} phải trống sau rollback`);
    }
  });
});

describe("Ngày 28 D2 — DB vừa migrate deploy chỉ có đúng các hàng đã biết", () => {
  it("mọi bảng trống trừ đúng 1 trang chinh-sach-bao-mat", async () => {
    await dropTestDbIfExists();
    const client = await createEmptyTestDb();
    const counts = await countExportedTables(client);
    for (const model of EXPORTED_MODELS) {
      const expected = model === "Page" ? 1 : 0;
      assert.equal(counts[model], expected, `bảng ${model} phải có ${expected} hàng sau migrate deploy`);
    }
    const page = await client.page.findFirstOrThrow();
    assert.equal(page.slug, "chinh-sach-bao-mat");
    // Ngắt kết nối để after() drop được DB phụ này.
    await client.$disconnect();
  });
});

describe("Ngày 28 D1 — --clear-migration-rows", () => {
  it("DB chỉ có đúng hàng migration → --confirm + cờ dọn: khôi phục thành công, hàng migration cũ bị xóa rồi ghi lại từ bản sao lưu", async () => {
    await dropTestDbIfExists();
    const client = await createEmptyTestDb();
    try {
      // DB phụ mới chỉ có 1 trang chinh-sach-bao-mat do migration chèn.
      const before = await countExportedTables(client);
      assert.equal(before.Page, 1);
      const result = await restoreBackup(client, backupBuffer, {
        dryRun: false,
        clearMigrationRows: true,
      });
      assert.equal(result.dryRun, false);
      assert.ok(
        result.clearedMigrationRows?.some((r) => r.label.includes("chinh-sach-bao-mat")),
        "kết quả phải liệt kê hàng migration đã dọn",
      );
      // Trang trong bản sao lưu (DB chính có 4 trang) đã ghi lại.
      assert.equal(result.verifiedCounts?.Page, 4);
      assert.equal(await client.page.count(), 4);
    } finally {
      // Ngắt kết nối để test sau drop được DB phụ này (kể cả khi
      // khôi phục throw — đỏ thì cũng phải dọn).
      await client.$disconnect();
    }
  });

  it("DB có hàng migration + hàng khác → cờ dọn vẫn từ chối, DB không đổi", async () => {
    await dropTestDbIfExists();
    const client = await createEmptyTestDb();
    try {
      await client.page.create({
        data: { slug: "trang-khac", title: "Trang khác", content: "", isPublished: false },
      });
      await assert.rejects(
        restoreBackup(client, backupBuffer, { dryRun: false, clearMigrationRows: true }),
        /không trống/,
      );
      // DB không đổi: vẫn 2 trang (migration + trang khác).
      assert.equal(await client.page.count(), 2);
    } finally {
      await client.$disconnect();
    }
  });

  it("dry-run + cờ dọn: báo hàng sẽ dọn nhưng không xóa", async () => {
    await dropTestDbIfExists();
    const client = await createEmptyTestDb();
    try {
      const result = await restoreBackup(client, backupBuffer, {
        dryRun: true,
        clearMigrationRows: true,
      });
      assert.equal(result.dryRun, true);
      assert.equal(result.clearedMigrationRows?.length, 1);
      assert.equal(await client.page.count(), 1, "dry-run không được xóa hàng migration");
    } finally {
      await client.$disconnect();
    }
  });
});

describe("Ngày 28 C5 — tệp v1 mẫu vẫn khôi phục được", () => {
  it("khôi phục từ tệp v1 (không AAD) vào DB phụ trống: thành công, đủ số hàng", async () => {
    await dropTestDbIfExists();
    const client = await createEmptyTestDb();
    try {
      // Dựng tệp v1 từ bản sao lưu thật: cùng JSONL/header, mã hóa
      // lại KHÔNG dùng setAAD, version byte 0x01, formatVersion "1".
      const { header, tables } = decryptBackup(backupBuffer);
      const lines: string[] = [];
      for (const model of EXPORTED_MODELS) {
        for (const row of tables[model] ?? []) lines.push(JSON.stringify({ model, row }));
      }
      const jsonl = lines.length === 0 ? "" : lines.join("\n") + "\n";
      const v1Header = {
        formatVersion: "1",
        createdAt: header.createdAt,
        migration: header.migration,
        models: header.models,
        rowCounts: header.rowCounts,
        contentSha256: createHash("sha256").update(jsonl, "utf8").digest("hex"),
      };
      const headerJson = Buffer.from(JSON.stringify(v1Header), "utf8");
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", getBackupKey(), iv);
      const ciphertext = Buffer.concat([
        cipher.update(gzipSync(jsonl, { level: 9, mtime: 0 } as ZlibOptions)),
        cipher.final(),
      ]);
      const tag = cipher.getAuthTag();
      const headerLen = Buffer.alloc(4);
      headerLen.writeUInt32BE(headerJson.length, 0);
      const v1Buffer = Buffer.concat([
        Buffer.from("HFBK", "ascii"),
        Buffer.from([1]),
        headerLen,
        headerJson,
        iv,
        tag,
        ciphertext,
      ]);
      const result = await restoreBackup(client, v1Buffer, {
        dryRun: false,
        clearMigrationRows: true,
      });
      assert.equal(result.dryRun, false);
      assert.equal(result.header.formatVersion, "1");
      assert.equal(result.headerAuthenticated, false);
      assert.equal(result.verifiedCounts?.Product, 21);
      assert.equal(result.verifiedCounts?.Order, 3);
      assert.equal(await client.page.count(), 4);
    } finally {
      await client.$disconnect();
    }
  });
});

describe("Ngày 28 A1 — giới hạn thời gian transaction (khôi phục)", () => {
  it("khôi phục vẫn xong khi mỗi truy vấn chậm 250ms (tổng > 5s mặc định Prisma)", async () => {
    // DB phụ mới hoàn toàn (test trước đã dùng tên DB phụ cũ).
    await dropTestDbIfExists();
    const client = await createEmptyTestDb();
    await client.page.deleteMany(); // hàng do migration chèn sẵn
    // Trong transaction khôi phục có ~26 truy vấn model bị delay
    // (createMany + đếm lại) × 250ms ≈ 6,5s — vượt timeout mặc
    // định 5s. Chưa sửa thì test này đỏ với P2028.
    const result = await restoreBackup(delayedClient(client, 250), backupBuffer, {
      dryRun: false,
    });
    assert.equal(result.dryRun, false);
    assert.equal(result.verifiedCounts?.Product, 21);
    assert.equal(result.verifiedCounts?.Order, 3);
    // Ngắt kết nối để test sau drop được DB phụ này.
    await client.$disconnect();
  });
});

describe("Ngày 28 A5 — khôi phục chèn theo lô 500 hàng", () => {
  it("1.200 sản phẩm được chèn thành 3 lần createMany (500 + 500 + 200)", async () => {
    // Bản sao lưu giả lập: 1 danh mục + 1.200 SP (chỉ dùng dữ liệu
    // giả, không chạm DB chính). Chưa sửa thì createMany chỉ gọi
    // 1 lần với cả 1.200 hàng → test đỏ.
    const tables: Record<string, Record<string, unknown>[]> = {
      Category: [{ id: 1, name: "Lô", slug: "lo", description: null, sortOrder: 0, seoTitle: "", seoDescription: "", source: "seed", parentId: null, coverImage: null }],
      Product: Array.from({ length: 1200 }, (_, i) => ({
        id: i + 1,
        categoryId: 1,
        name: `SP lô ${i + 1}`,
        slug: `sp-lo-${i + 1}`,
        price: 100000,
      })),
    };
    const big = encryptBackupPayload(tables, "20261130170000_day26_d_policy_drafts");
    await dropTestDbIfExists();
    const client = await createEmptyTestDb();
    await client.page.deleteMany(); // hàng do migration chèn sẵn
    let productCreateManyCalls = 0;
    const counting = client.$extends({
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }) {
            if (model === "Product" && operation === "createMany") productCreateManyCalls += 1;
            return query(args);
          },
        },
      },
    }) as unknown as PrismaClient;
    const result = await restoreBackup(counting, big.buffer, { dryRun: false });
    assert.equal(result.verifiedCounts?.Product, 1200);
    assert.equal(await client.product.count(), 1200);
    assert.equal(productCreateManyCalls, 3, "1.200 hàng phải chèn thành 3 lô 500");
    // Ngắt kết nối để after() drop được DB phụ này.
    await client.$disconnect();
  });
});
