// Test DB cho Ngày 23 A2: products.images / products.tags mặc định [].
// - Tạo SP không truyền images/tags → DB lưu '{}'.
// - Hàng NULL cũ (tạo bằng SQL thô) được migration chuyển thành '{}'
//   (kiểm lại bằng cách chèn NULL rồi chạy câu UPDATE của migration).
// Chỉ chạy khi DATABASE_URL trỏ localhost.
// Chạy: npx tsx --test src/lib/product-arrays.db.test.ts
process.loadEnvFile(".env");

import assert from "node:assert/strict";
import { describe, it } from "node:test";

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

import { db } from "@/lib/db";

describe("Ngày 23 A2: images/tags mặc định []", () => {
  it("tạo SP không truyền images/tags → DB lưu '{}'", async () => {
    const created = await db.product.create({
      data: {
        categoryId: 1,
        name: "SP A2 Test",
        slug: "sp-a2-test",
        price: 100000,
        sku: "A2-TEST",
      },
    });
    try {
      const row = await db.$queryRawUnsafe(
        `SELECT images, tags FROM products WHERE id = ${created.id}`,
      ) as Array<{ images: string[] | null; tags: string[] | null }>;
      assert.deepEqual(row[0].images, []);
      assert.deepEqual(row[0].tags, []);
    } finally {
      await db.product.delete({ where: { id: created.id } });
    }
  });

  it("hàng NULL cũ → câu UPDATE của migration chuyển thành '{}'", async () => {
    await db.$executeRawUnsafe(
      `INSERT INTO products ("categoryId", name, slug, price, images, tags, sku, "createdAt", "updatedAt") VALUES (1, 'SP A2 NULL', 'sp-a2-null', 100000, NULL, NULL, 'A2-NULL', NOW(), NOW())`,
    );
    try {
      const before = await db.$queryRawUnsafe(
        `SELECT images, tags FROM products WHERE slug = 'sp-a2-null'`,
      ) as Array<{ images: string[] | null; tags: string[] | null }>;
      assert.equal(before[0].images, null);
      assert.equal(before[0].tags, null);
      // Chạy đúng câu UPDATE của migration
      // 20261129100000_day23_a2_product_arrays.
      await db.$executeRawUnsafe(
        `UPDATE "products" SET "images" = '{}' WHERE "images" IS NULL`,
      );
      await db.$executeRawUnsafe(
        `UPDATE "products" SET "tags" = '{}' WHERE "tags" IS NULL`,
      );
      const after = await db.$queryRawUnsafe(
        `SELECT images, tags FROM products WHERE slug = 'sp-a2-null'`,
      ) as Array<{ images: string[] | null; tags: string[] | null }>;
      assert.deepEqual(after[0].images, []);
      assert.deepEqual(after[0].tags, []);
    } finally {
      await db.$executeRawUnsafe(`DELETE FROM products WHERE slug = 'sp-a2-null'`);
    }
  });
});
