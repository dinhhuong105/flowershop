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
import { readdirSync } from "node:fs";
import path from "node:path";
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

import { Prisma, PrismaClient } from "@prisma/client";
import { db } from "../db";

// Tên migration mới nhất — đọc từ thư mục prisma/migrations (Ngày 61
// P3): không hardcode nữa, để lần sau thêm migration test vẫn xanh
// mà không cần sửa test. Dùng cho bản sao lưu hợp lệ mà restore phải
// chấp nhận (migration phải khớp DB); ca "migration không khớp" vẫn
// dùng tên bịa "99999999999999_migration_khong_ton_tai" như cũ.
function latestMigrationName(): string {
  const names = readdirSync(path.join(process.cwd(), "prisma/migrations"), {
    withFileTypes: true,
  })
    .filter((d) => d.isDirectory() && /^\d+_/.test(d.name))
    .map((d) => d.name)
    .sort();
  assert.ok(names.length > 0, "phải có ít nhất một migration");
  return names[names.length - 1];
}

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
import { createOrder } from "../order";
import { transitionOrder } from "../admin/orders";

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
    // Ngày 38-2: chỉ dừng backend CLIENT thuộc vai trò hiện tại của
    // đúng DB phụ — backend hệ thống (autovacuum...) thuộc superuser
    // nên pg_terminate_backend rớt 42501 nếu chạm tới chúng (flake
    // Ngày 37: 2 lần rớt ở test 1.200 sản phẩm). 42501 còn sót thì
    // thử lại một lần sau 300ms; vẫn rớt thì để lỗi nổi, không nuốt.
    const terminateSql = `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${TEST_DB_NAME}' AND pid <> pg_backend_pid() AND backend_type = 'client backend' AND usename = current_user`;
    try {
      await admin.$executeRawUnsafe(terminateSql);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "42501") {
        console.warn("[dropTestDbIfExists] terminate rớt 42501, thử lại 1 lần sau 300ms");
        await sleep(300);
        await admin.$executeRawUnsafe(terminateSql);
      } else {
        throw err;
      }
    }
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
    // Ngày 38-1: số hàng SiteSetting đọc thực tế lúc chạy, không ghi
    // cứng 28 — file email.db.test.ts xóa 3 khóa notify trong after()
    // của nó, và thứ tự chạy file của node:test làm số này khác nhau
    // giữa các lần chạy liên tiếp (lần 1: 28, lần sau: 25). Ý nghĩa
    // kiểm vẫn giữ nguyên: thông báo liệt kê đúng số hàng thật.
    const settingsCount = await db.siteSetting.count();
    await assert.rejects(
      restoreBackup(db, backupBuffer, { dryRun: false }),
      (err: unknown) => {
        const msg = err instanceof Error ? err.message : "";
        assert.match(msg, /không trống/);
        assert.match(msg, /Product \(21 hàng\)/);
        assert.match(msg, /Category \(4 hàng\)/);
        assert.match(msg, new RegExp(`SiteSetting \\(${settingsCount} hàng\\)`));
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
    const bad = encryptBackupPayload(dupTables, latestMigrationName());
    await assert.rejects(restoreBackup(client, bad.buffer, { dryRun: false }));
    // Rollback: mọi bảng vẫn trống (kể cả bảng đã chèn trước Product).
    const counters = client as unknown as Record<string, { count: () => Promise<number> }>;
    for (const model of EXPORTED_MODELS) {
      const delegate = model.charAt(0).toLowerCase() + model.slice(1);
      assert.equal(await counters[delegate].count(), 0, `bảng ${model} phải trống sau rollback`);
    }
  });
});

describe("Ngày 58 P2.2 — sao lưu/khôi phục có Voucher + VoucherRedemption", () => {
  it("vòng đủ: mã + đơn dùng mã + redemption khôi phục đúng, sequence nối tiếp", async () => {
    // Gieo dữ liệu voucher vào DB chính (tiền tố BK58, tự dọn ở
    // finally kể cả khi assert rớt).
    const category = await db.category.findFirstOrThrow({ select: { id: true } });
    const zone = await db.shippingZone.findUniqueOrThrow({ where: { id: 1 } });
    const product = await db.product.create({
      data: {
        name: "SP tạm sao lưu BK58",
        slug: "sp-tam-sao-luu-bk58",
        price: 200000,
        salePrice: null,
        categoryId: category.id,
        isActive: true,
        inStock: true,
        images: [],
      },
      select: { id: true },
    });
    const voucher = await db.voucher.create({
      data: {
        code: "BK58V10",
        type: "PERCENT",
        value: 10,
        minOrder: 0,
        maxUses: null,
        usedCount: 0,
        isActive: true,
      },
    });
    const cart = await db.cart.create({
      data: {
        token: randomBytes(16).toString("hex"),
        status: "ACTIVE",
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        items: { create: [{ productId: product.id, quantity: 1 }] },
      },
      select: { id: true },
    });
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    let orderCode = "";
    try {
      const created = await createOrder({
        cartId: cart.id,
        senderName: "Người Đặt BK58",
        senderPhone: "0905888001",
        senderEmail: null,
        receiverName: "Người Nhận BK58",
        receiverPhone: "0905888002",
        address: "1 đường BK58 Test",
        zoneId: zone.id,
        deliveryMethod: "SCHEDULED",
        deliveryDate: tomorrow,
        deliverySlot: "08:00 – 10:00",
        cardMessage: null,
        note: null,
        paymentMethod: "COD",
        voucherCode: "BK58V10",
      });
      orderCode = created.code;
      assert.equal(created.discountAmount, 20000);

      // Ngày 60 P4: hủy đơn trả lượt — refundedAt + usedCount 0 phải
      // đi-về qua sao lưu/khôi phục nguyên vẹn.
      const cancelled = await transitionOrder(orderCode, "CANCELLED", "NEW", {
        reason: "Hủy test BK58 — trả lượt mã",
      });
      assert.equal(cancelled.ok, true);

      // Bản sao lưu MỚI (sau khi gieo dữ liệu) rồi khôi phục vào
      // DB phụ trống dựng bằng migrate deploy hiện tại.
      const fresh = await createBackup(db);
      await dropTestDbIfExists();
      const client = await createEmptyTestDb();
      const seededPages = await client.page.deleteMany();
      assert.equal(seededPages.count, 1, "kỳ vọng migration chèn sẵn đúng 1 trang");
      const result = await restoreBackup(client, fresh.buffer, { dryRun: false });
      assert.equal(result.dryRun, false);

      const restoredVoucher = await client.voucher.findUniqueOrThrow({
        where: { code: "BK58V10" },
      });
      assert.equal(restoredVoucher.id, voucher.id);
      assert.equal(restoredVoucher.type, "PERCENT");
      assert.equal(restoredVoucher.value, 10);
      assert.equal(restoredVoucher.usedCount, 0, "đơn đã hủy → lượt đã trả về");
      const restoredOrder = await client.order.findUniqueOrThrow({ where: { code: orderCode } });
      assert.equal(restoredOrder.total, 200000 + zone.fee - 20000);
      const restoredRedemption = await client.voucherRedemption.findFirstOrThrow({
        where: { voucherId: restoredVoucher.id },
      });
      assert.equal(restoredRedemption.orderId, restoredOrder.id);
      assert.equal(restoredRedemption.code, "BK58V10");
      assert.equal(restoredRedemption.discountAmount, 20000);
      assert.ok(
        restoredRedemption.refundedAt instanceof Date,
        "refundedAt phải khôi phục nguyên vẹn",
      );

      // Sequence Voucher nối tiếp: mã mới lấy id = max + 1.
      const maxVoucher = await client.voucher.findFirstOrThrow({ orderBy: { id: "desc" } });
      const nextVoucher = await client.voucher.create({
        data: { code: "BK58SEQ", type: "FIXED", value: 1000, minOrder: 0, isActive: true },
      });
      assert.equal(nextVoucher.id, maxVoucher.id + 1);
      // Sequence VoucherRedemption nối tiếp: kiểm trực tiếp
      // last_value của sequence (tạo redemption mới cần đơn mới
      // nên không kiểm bằng cách chèn).
      const [seqName] = await client.$queryRaw<{ seq: string }[]>(
        Prisma.sql`SELECT pg_get_serial_sequence('voucher_redemptions', 'id') AS seq`,
      );
      const [seqVal] = await client.$queryRawUnsafe<{ last_value: string }[]>(
        `SELECT last_value::text AS last_value FROM ${seqName.seq}`,
      );
      const maxRedemption = await client.voucherRedemption.findFirstOrThrow({
        orderBy: { id: "desc" },
      });
      assert.equal(Number(seqVal.last_value), maxRedemption.id);
      await client.$disconnect();
    } finally {
      await db.voucherRedemption
        .deleteMany({ where: { order: { code: orderCode } } })
        .catch(() => undefined);
      if (orderCode !== "") {
        await db.order.deleteMany({ where: { code: orderCode } }).catch(() => undefined);
      }
      await db.cartItem.deleteMany({ where: { cartId: cart.id } }).catch(() => undefined);
      await db.cart.deleteMany({ where: { id: cart.id } }).catch(() => undefined);
      await db.voucher.deleteMany({ where: { code: "BK58V10" } }).catch(() => undefined);
      await db.product.deleteMany({ where: { id: product.id } }).catch(() => undefined);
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
    const big = encryptBackupPayload(tables, latestMigrationName());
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

// ---------- Fixup Ngày 28 (verdict Claude 01/12 ~08:20) ----------
// Lỗi chặn: deserializeRow gán null trần cho mọi giá trị null rồi
// đưa vào createMany. Prisma 6 từ chối null trần ở cột Json?
// (ImportBatch.mappingJson/payload, ImportRow.payload) — phải dùng
// Prisma.DbNull. App tự tạo trạng thái đó: cleanupStaleImportRowPayloads
// đặt payload = DbNull cho lô cũ hơn 7 ngày. Sao lưu vẫn báo thành
// công, nhưng --confirm lỗi + rollback toàn bộ; dry-run không phát
// hiện vì không chèn gì.
// R1: test đỏ trước — DB nguồn có lô nhập payload NULL + lô JSON thật.
const FIXUP_SOURCE_DB = "hoa_shop_fixup_source";
const FIXUP_TARGET_DB = "hoa_shop_fixup_target";

function fixupDbUrl(name: string): string {
  const url = new URL((process.env.DATABASE_URL ?? "").trim());
  url.pathname = `/${name}`;
  return url.toString();
}

async function dropFixupDb(name: string): Promise<void> {
  const maintenance = new URL((process.env.DATABASE_URL ?? "").trim());
  maintenance.pathname = "/postgres";
  const admin = new PrismaClient({ datasources: { db: { url: maintenance.toString() } } });
  try {
    await admin.$executeRawUnsafe(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${name}' AND pid <> pg_backend_pid()`,
    );
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${name}"`);
  } finally {
    await admin.$disconnect();
  }
}

async function createFixupDb(name: string): Promise<PrismaClient> {
  await dropFixupDb(name);
  const maintenance = new URL((process.env.DATABASE_URL ?? "").trim());
  maintenance.pathname = "/postgres";
  const admin = new PrismaClient({ datasources: { db: { url: maintenance.toString() } } });
  try {
    await admin.$executeRawUnsafe(`CREATE DATABASE "${name}"`);
  } finally {
    await admin.$disconnect();
  }
  const migrated = spawnSync("node_modules/.bin/prisma", ["migrate", "deploy"], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: fixupDbUrl(name) },
    encoding: "utf8",
  });
  assert.equal(
    migrated.status,
    0,
    `migrate deploy trên DB ${name} thất bại: ${migrated.stdout}\n${migrated.stderr}`,
  );
  return new PrismaClient({ datasources: { db: { url: fixupDbUrl(name) } } });
}

// DMMF để dựng hàng kiểm: mọi cột nullable đều NULL, cột bắt buộc
// điền dummy theo kiểu. Thêm cột mới mà builder chưa biết cách điền
// (kiểu lạ, FK lạ) thì throw → test đỏ đúng chỗ.
const FIXUP_DMMF_MODELS = new Map(
  Prisma.dmmf.datamodel.models.map((m) => [m.name, m]),
);
const FIXUP_DMMF_ENUMS = new Map(
  Prisma.dmmf.datamodel.enums.map((e) => [e.name, e.values.map((v) => v.name)]),
);

function fixupFkTarget(model: string, field: { name: string; relationName?: string }): string | null {
  const m = FIXUP_DMMF_MODELS.get(model);
  const rel = m?.fields.find((x) => x.kind === "object" && x.relationName === field.relationName);
  if (rel) return rel.type;
  if (field.name.endsWith("Id")) {
    const base = field.name.slice(0, -2);
    const guess = base.charAt(0).toUpperCase() + base.slice(1);
    if (FIXUP_DMMF_MODELS.has(guess)) return guess;
  }
  return null;
}

function buildGuardRow(
  model: string,
  ids: Map<string, string | number>,
): Record<string, unknown> {
  const m = FIXUP_DMMF_MODELS.get(model);
  if (!m) throw new Error(`không có model ${model} trong DMMF`);
  const row: Record<string, unknown> = {};
  for (const f of m.fields) {
    // DMMF: cột enum có kind "enum" (không phải "scalar") — vẫn là
    // cột dữ liệu, phải điền dummy / NULL như cột scalar.
    if (f.kind !== "scalar" && f.kind !== "enum") continue;
    if (f.isList) continue; // mọi cột list đều có @default → để DB tự điền
    if (f.isId && f.hasDefaultValue) continue; // autoincrement/cuid/@default(1)
    if (f.isUpdatedAt) continue;
    if (!f.isRequired) {
      row[f.name] = null; // cột nullable → NULL (điểm kiểm của test canh)
      continue;
    }
    if (f.hasDefaultValue) continue; // để default lo
    // FK: DMMF không gắn relationName lên cột scalar ở mọi trường
    // hợp (vd CartItem.cartId) nên nhận diện cả theo tên: <Model>Id.
    const nameTarget = f.name.endsWith("Id")
      ? f.name.slice(0, -2).charAt(0).toUpperCase() + f.name.slice(1, -2)
      : null;
    const fkTarget =
      (f.relationName ? fixupFkTarget(model, f) : null) ??
      (nameTarget && FIXUP_DMMF_MODELS.has(nameTarget) ? nameTarget : null);
    if (fkTarget) {
      const id = ids.get(fkTarget);
      if (id === undefined) throw new Error(`không có id đích cho FK ${model}.${f.name}`);
      row[f.name] = id;
      continue;
    }
    switch (f.type) {
      case "String":
        row[f.name] = `guard-${model}-${f.name}`;
        break;
      case "Int":
        row[f.name] = 1;
        break;
      case "Float":
        row[f.name] = 1.5;
        break;
      case "Boolean":
        row[f.name] = false;
        break;
      case "DateTime":
        row[f.name] = new Date("2026-01-01T00:00:00.000Z");
        break;
      case "Decimal":
        row[f.name] = new Prisma.Decimal("0");
        break;
      case "BigInt":
        row[f.name] = BigInt(0);
        break;
      case "Bytes":
        row[f.name] = Buffer.alloc(0);
        break;
      case "Json":
        row[f.name] = { guard: true };
        break;
      default: {
        const vals = FIXUP_DMMF_ENUMS.get(f.type);
        if (!vals || vals.length === 0) {
          throw new Error(`không điền được ${model}.${f.name} (kiểu ${f.type})`);
        }
        row[f.name] = vals[0];
      }
    }
  }
  return row;
}

function guardPkField(model: string): string {
  const m = FIXUP_DMMF_MODELS.get(model);
  const idField = m?.fields.find((f) => f.isId);
  if (!idField) throw new Error(`không có PK cho ${model}`);
  return idField.name;
}

describe("Fixup Ngày 28 R1/R2 — Json NULL qua vòng tròn sao lưu/khôi phục", () => {
  let source: PrismaClient | null = null;
  let target: PrismaClient | null = null;
  let fixupBuffer: Buffer;
  // PK các hàng kiểm trong DB nguồn (khôi phục giữ nguyên ID).
  const guardPks = new Map<string, string | number>();
  let batchNullId = 0;
  let batchJsonId = 0;

  before(async () => {
    source = await createFixupDb(FIXUP_SOURCE_DB);
    const delegates = source as unknown as Record<
      string,
      { create: (args: { data: Record<string, unknown> }) => Promise<Record<string, unknown>> }
    >;
    const ids = new Map<string, string | number>();
    // Một hàng kiểm cho MỌI bảng (mọi cột nullable = NULL), theo
    // đúng thứ tự khóa ngoại của EXPORTED_MODELS.
    for (const model of EXPORTED_MODELS) {
      const delegate = model.charAt(0).toLowerCase() + model.slice(1);
      const row = buildGuardRow(model, ids);
      const created = await delegates[delegate].create({ data: row });
      const pkField = guardPkField(model);
      const pk = created[pkField] as string | number;
      ids.set(model, pk);
      guardPks.set(model, pk);
    }
    // R1: lô nhập payload NULL (hàng kiểm ImportBatch đã NULL) +
    // 1 lô có JSON thật + 1 hàng payload JSON null (JsonNull).
    batchNullId = ids.get("ImportBatch") as number;
    const batchJson = await source.importBatch.create({
      data: {
        sourceName: "guard-batch-json",
        kind: "file",
        createdBy: "guard",
        mappingJson: { a: 1 },
        payload: { rows: 2 },
      },
    });
    batchJsonId = batchJson.id;
    await source.importRow.create({
      data: { batchId: batchJsonId, rowIndex: 1, externalId: "guard-json", payload: { x: "y" } },
    });
    await source.importRow.create({
      data: { batchId: batchJsonId, rowIndex: 2, externalId: "guard-json-null", payload: Prisma.JsonNull },
    });
    // Ngày 29 E: cột Json BẮT BUỘC (ImportMapping.mappingJson) chứa
    // JSON null — khôi phục phải giữ JSON null, không được ghi SQL
    // NULL (cột NOT NULL) cũng không được lỗi.
    await source.importMapping.create({
      data: { sourceName: "guard-json-null", mappingJson: Prisma.JsonNull },
    });
    const created = await createBackup(source);
    fixupBuffer = created.buffer;
  });

  after(async () => {
    if (source) await source.$disconnect();
    if (target) await target.$disconnect();
    await dropFixupDb(FIXUP_SOURCE_DB);
    await dropFixupDb(FIXUP_TARGET_DB);
  });

  it("R1: khôi phục lô nhập có payload NULL không lỗi, JSON thật còn nguyên", async () => {
    target = await createFixupDb(FIXUP_TARGET_DB);
    // Chưa sửa thì createMany ImportBatch ghi JSON null thay vì SQL
    // NULL (plain null → JSON null, không lỗi, không rollback — sai
    // khác với dự đoán ban đầu của Claude nhưng vẫn là lỗi: SQL NULL
    // bị biến thành JSON null lặng lẽ). Kiểm bằng SQL IS NULL vì
    // Prisma client đọc cả hai về đều thành JS null, không phân biệt.
    const result = await restoreBackup(target, fixupBuffer, {
      dryRun: false,
      clearMigrationRows: true,
    });
    assert.equal(result.dryRun, false);
    assert.deepEqual(result.verifiedCounts, { ...result.header.rowCounts });
    const isNull = async (table: string, pkCol: string, pk: number, col: string) => {
      const rows = (await target!.$queryRawUnsafe(
        `SELECT "${col}" IS NULL AS is_null FROM "${table}" WHERE "${pkCol}" = $1`,
        pk,
      )) as { is_null: boolean }[];
      assert.equal(rows.length, 1, `${table}.${col}: không tìm thấy hàng`);
      return rows[0].is_null;
    };
    assert.equal(await isNull("import_batches", "id", batchNullId, "mappingJson"), true);
    assert.equal(await isNull("import_batches", "id", batchNullId, "payload"), true);
    const restoredJson = await target.importBatch.findUniqueOrThrow({ where: { id: batchJsonId } });
    assert.deepEqual(restoredJson.mappingJson, { a: 1 });
    assert.deepEqual(restoredJson.payload, { rows: 2 });
    const rowJson = await target.importRow.findFirstOrThrow({ where: { externalId: "guard-json" } });
    assert.deepEqual(rowJson.payload, { x: "y" });
    // JSON null trong DB nguồn cũng khôi phục thành SQL NULL
    // (xem FORMAT.md — khi đọc từ DB, Prisma trả JSON null về thành
    // null thuần nên tệp chứa null, rồi DbNull ghi thành SQL NULL).
    const rowJsonNull = await target.importRow.findFirstOrThrow({
      where: { externalId: "guard-json-null" },
    });
    assert.equal(rowJsonNull.payload, null);
    const rowJsonNullId = rowJsonNull.id;
    assert.equal(await isNull("import_rows", "id", rowJsonNullId, "payload"), true);
    await target.$disconnect();
    target = null;
  });

  it("R2 canh: mọi cột nullable của mọi bảng trong EXPORTED_MODELS đều NULL sau khôi phục (kiểm bằng SQL IS NULL)", async () => {
    // Dùng lại DB đích ở test trước nếu còn, không thì khôi phục lại.
    if (!target) {
      target = await createFixupDb(FIXUP_TARGET_DB);
      await restoreBackup(target, fixupBuffer, { dryRun: false, clearMigrationRows: true });
    }
    for (const model of EXPORTED_MODELS) {
      const m = FIXUP_DMMF_MODELS.get(model)!;
      const table = m.dbName ?? model;
      const pkField = guardPkField(model);
      const pkDb = m.fields.find((f) => f.name === pkField)?.dbName ?? pkField;
      const pk = guardPks.get(model)!;
      for (const f of m.fields) {
        if ((f.kind !== "scalar" && f.kind !== "enum") || f.isList || f.isRequired) continue;
        const col = f.dbName ?? f.name;
        // Kiểm bằng IS NULL, KHÔNG so sánh giá trị đọc về: Prisma
        // trả JSON null về thành JS null giống hệt SQL NULL nên so
        // sánh giá trị không phân biệt được (bài học fixup: lần
        // kiểm đầu so giá trị đã cho xanh giả).
        const rows = await target.$queryRawUnsafe(
          `SELECT "${col}" IS NULL AS is_null FROM "${table}" WHERE "${pkDb}" = $1`,
          pk,
        ) as { is_null: boolean }[];
        assert.equal(rows.length, 1, `${model}.${f.name}: không tìm thấy hàng kiểm`);
        assert.equal(rows[0].is_null, true, `${model}.${f.name} sau khôi phục phải là SQL NULL`);
      }
    }
    await target.$disconnect();
    target = null;
  });

  it("Ngày 29 E: cột Json bắt buộc có JSON null khôi phục được, không thành SQL NULL", async () => {
    // Dùng lại DB đích ở test trước nếu còn, không thì khôi phục lại.
    if (!target) {
      target = await createFixupDb(FIXUP_TARGET_DB);
      await restoreBackup(target, fixupBuffer, { dryRun: false, clearMigrationRows: true });
    }
    // JSON null phải ở lại dạng JSON null: SQL IS NULL = false.
    const rows = (await target.$queryRawUnsafe(
      `SELECT "mappingJson" IS NULL AS is_null FROM "import_mappings" WHERE "sourceName" = $1`,
      "guard-json-null",
    )) as { is_null: boolean }[];
    assert.equal(rows.length, 1, "import_mappings: không tìm thấy hàng kiểm JsonNull");
    assert.equal(rows[0].is_null, false, "mappingJson bắt buộc không được thành SQL NULL");
    const restored = await target.importMapping.findUniqueOrThrow({
      where: { sourceName: "guard-json-null" },
    });
    assert.equal(restored.mappingJson, null, "JSON null đọc về thành JS null");
    await target.$disconnect();
    target = null;
  });
});
