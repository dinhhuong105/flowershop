// Test CÓ DB thật (Ngày 27 Phần A) — chạy riêng, KHÔNG nằm trong
// `npm test` (unit test thường vẫn chạy không cần DB).
//   npm run test:db
// Chỉ chạy khi DATABASE_URL trỏ localhost; ngược lại file báo lỗi
// rõ và dừng (không bao giờ chạy lên DB production).
// Các ca kiểm: export trên DB local hiện tại — số hàng từng bảng
// trong header khớp count thật, bảng loại vắng mặt, AdminTwoFactor
// có mặt trong danh sách gồm, dữ liệu giải mã khớp nội dung DB
// (tên SP, mã đơn), tệp mã hóa không chứa dữ liệu dạng rõ.
// Khóa BACKUP chỉ sống trong tiến trình test này (sinh ngẫu nhiên,
// khác AUTH trong .env); không ghi khóa ra đĩa/log.

import { randomBytes } from "node:crypto";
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

import { db } from "../db";
import { createBackup, decryptBackup, EXPORTED_MODELS, EXCLUDED_MODELS } from "./index";

let savedBackupKey: string | undefined;

before(() => {
  savedBackupKey = process.env.BACKUP_ENCRYPTION_KEY;
  process.env.BACKUP_ENCRYPTION_KEY = randomBytes(32).toString("base64");
});

after(async () => {
  if (savedBackupKey === undefined) delete process.env.BACKUP_ENCRYPTION_KEY;
  else process.env.BACKUP_ENCRYPTION_KEY = savedBackupKey;
  await db.$disconnect();
});

describe("createBackup trên DB local", () => {
  it("header khớp count thật từng bảng; bảng loại vắng mặt; AdminTwoFactor được gồm", async () => {
    const { buffer, header } = await createBackup(db);
    assert.equal(header.formatVersion, "1");
    assert.equal(header.migration, "20261130170000_day26_d_policy_drafts");
    assert.deepEqual(header.models, [...EXPORTED_MODELS]);
    for (const excluded of EXCLUDED_MODELS) {
      assert.ok(!(header.models as string[]).includes(excluded), `bảng loại ${excluded} không được có mặt`);
      assert.ok(!(excluded in header.rowCounts), `rowCounts không được có ${excluded}`);
    }
    assert.ok(header.models.includes("AdminTwoFactor"), "AdminTwoFactor phải được gồm");

    // Số hàng trong header khớp count thật của từng bảng.
    const delegates = db as unknown as Record<string, { count: () => Promise<number> }>;
    for (const model of EXPORTED_MODELS) {
      const delegate = model.charAt(0).toLowerCase() + model.slice(1);
      const real = await delegates[delegate].count();
      assert.equal(header.rowCounts[model], real, `số hàng ${model} trong header khác count thật`);
    }
    // Baseline seed (Ngày 27): 21 SP / 3 đơn / 4 danh mục / 4 trang / email_outbox 0.
    assert.equal(header.rowCounts.Product, 21);
    assert.equal(header.rowCounts.Order, 3);
    assert.equal(header.rowCounts.Category, 4);
    assert.equal(header.rowCounts.Page, 4);
    assert.equal(header.rowCounts.EmailOutbox, 0);
    assert.ok(buffer.length > 0);
  });

  it("dữ liệu giải mã khớp nội dung DB (tên SP, mã đơn); tệp mã hóa không chứa dạng rõ", async () => {
    const { buffer } = await createBackup(db);
    const { header, tables } = decryptBackup(buffer);
    assert.equal(tables.Product.length, header.rowCounts.Product);

    const product1 = await db.product.findUnique({ where: { id: 1 } });
    assert.ok(product1, "cần sản phẩm id 1 (chạy seed gốc trước)");
    const row1 = tables.Product.find((r) => r.id === 1);
    assert.ok(row1, "thiếu SP id 1 trong bản sao lưu");
    assert.equal(row1.name, product1.name);
    assert.equal(row1.slug, product1.slug);
    assert.equal(row1.price, product1.price);
    assert.equal(row1.createdAt, product1.createdAt.toISOString());

    const orders = await db.order.findMany({ orderBy: { id: "asc" } });
    assert.equal(tables.Order.length, orders.length);
    for (const order of orders) {
      const row = tables.Order.find((r) => r.id === order.id);
      assert.ok(row, `thiếu đơn id ${order.id} trong bản sao lưu`);
      assert.equal(row.code, order.code);
      assert.equal(row.receiverName, order.receiverName);
      assert.equal(row.total, order.total);
    }

    const category = await db.category.findFirst({ orderBy: { id: "asc" } });
    assert.ok(category);
    assert.equal(tables.Category[0].name, category.name);

    // Tệp mã hóa không chứa tên SP hay mã đơn dạng rõ.
    assert.equal(buffer.includes(Buffer.from(product1.name, "utf8")), false);
    for (const order of orders) {
      assert.equal(buffer.includes(Buffer.from(order.code, "utf8")), false);
    }
  });
});
