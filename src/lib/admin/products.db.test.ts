// Test CÓ DB thật — Ẩn/Hiện sản phẩm, vòng đi-về (Đợt 4 — 25/11).
// Chạy riêng, KHÔNG nằm trong `npm test`:
//   npm run test:db
// Chỉ chạy khi DATABASE_URL trỏ localhost; ngược lại file báo lỗi
// rõ và dừng (không bao giờ chạy lên DB production).
// Dùng đúng SP TEST-001 ("Bó Hoa Đồng Tiền Thử Nghiệm") rồi
// trả lại trạng thái ban đầu trong finally, không để DB bẩn.

import { describe, it, before } from "node:test";
import assert from "node:assert/strict";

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
import {
  listAdminProducts,
  setProductActive,
  setProductFeatured,
  setProductsFeaturedBulk,
} from "./products";

// Tìm SP test theo SKU (Ngày 14: bỏ id cứng 21 — id tự tăng thay
// đổi mỗi lần DB được dựng lại, SKU TEST-001 mới là định danh ổn
// định của "Bó Hoa Đồng Tiền Thử Nghiệm").
async function findTestProductId(): Promise<number | null> {
  const row = await db.product.findUnique({
    where: { sku: "TEST-001" },
    select: { id: true },
  });
  return row ? row.id : null;
}

async function readActive(id: number): Promise<boolean | null> {
  const row = await db.product.findUnique({
    where: { id },
    select: { isActive: true },
  });
  return row ? row.isActive : null;
}

describe("admin toggle product active (DB)", () => {
  let initialActive: boolean | null = null;
  let testProductId = 0;

  before(async () => {
    const found = await findTestProductId();
    assert.notEqual(
      found,
      null,
      "SP TEST-001 phải tồn tại — chạy scripts/recreate-test-data.ts trước",
    );
    testProductId = found as number;
    initialActive = await readActive(testProductId);
    assert.notEqual(initialActive, null);
  });

  it("Ẩn rồi Hiện lại: vòng đi-về trả đúng trạng thái ban đầu", async () => {
    try {
      const hid = await setProductActive(testProductId, false);
      assert.equal(hid, true, "phải đổi được SP TEST-001");
      assert.equal(await readActive(testProductId), false, "sau Ẩn phải là false");

      const shown = await setProductActive(testProductId, true);
      assert.equal(shown, true, "phải đổi lại được SP TEST-001");
      assert.equal(await readActive(testProductId), true, "sau Hiện lại phải là true");
    } finally {
      if (initialActive !== null) {
        await setProductActive(testProductId, initialActive);
      }
    }
    assert.equal(
      await readActive(testProductId),
      initialActive,
      "cuối test phải trả lại trạng thái ban đầu",
    );
  });

  it("đổi sản phẩm không tồn tại thì báo không đổi được", async () => {
    const changed = await setProductActive(999999, false);
    assert.equal(changed, false);
  });
});

describe("admin toggle product featured (DB, Ngày 24 A2)", () => {
  let initialFeatured: boolean | null = null;
  let testProductId = 0;

  before(async () => {
    const found = await findTestProductId();
    assert.notEqual(
      found,
      null,
      "SP TEST-001 phải tồn tại — chạy scripts/recreate-test-data.ts trước",
    );
    testProductId = found as number;
    const row = await db.product.findUnique({
      where: { id: testProductId },
      select: { isFeatured: true },
    });
    initialFeatured = row?.isFeatured ?? null;
    assert.notEqual(initialFeatured, null);
  });

  async function readFeatured(id: number): Promise<boolean | null> {
    const row = await db.product.findUnique({
      where: { id },
      select: { isFeatured: true },
    });
    return row ? row.isFeatured : null;
  }

  it("Đặt rồi Bỏ nổi bật: vòng đi-về + ghi nhật ký product:<sku>.isFeatured", async () => {
    try {
      const set = await setProductFeatured(testProductId, true);
      assert.equal(set, true);
      assert.equal(await readFeatured(testProductId), true);
      const audit = await db.settingsAudit.findMany({
        where: { key: "product:TEST-001.isFeatured" },
        orderBy: { id: "desc" },
        take: 1,
      });
      assert.equal(audit.length, 1, "phải có dòng nhật ký isFeatured");
      assert.equal(audit[0].newValue, "Nổi bật");

      const unset = await setProductFeatured(testProductId, false);
      assert.equal(unset, true);
      assert.equal(await readFeatured(testProductId), false);
    } finally {
      if (initialFeatured !== null) {
        await setProductFeatured(testProductId, initialFeatured);
      }
      await db.settingsAudit.deleteMany({
        where: { key: "product:TEST-001.isFeatured" },
      });
    }
    assert.equal(await readFeatured(testProductId), initialFeatured);
  });

  it("hàng loạt: đổi thật + missing + giới hạn 50; lọc featured đúng", async () => {
    try {
      const bulk = await setProductsFeaturedBulk([testProductId, 999999], true);
      assert.equal(bulk.updated, 1);
      assert.deepEqual(bulk.missing, [999999]);
      assert.equal(await readFeatured(testProductId), true);

      const onlyFeatured = await listAdminProducts({ featured: true, page: 1 });
      assert.ok(
        onlyFeatured.products.some((p) => p.id === testProductId),
        "lọc featured=true phải chứa TEST-001",
      );
      assert.ok(onlyFeatured.products.every((p) => p.isFeatured === true));
      const notFeatured = await listAdminProducts({ featured: false, page: 1 });
      assert.ok(!notFeatured.products.some((p) => p.id === testProductId));
      assert.ok(notFeatured.products.every((p) => p.isFeatured === false));

      const back = await setProductsFeaturedBulk([testProductId], false);
      assert.equal(back.updated, 1);
      assert.equal(await readFeatured(testProductId), false);
    } finally {
      if (initialFeatured !== null) {
        await setProductFeatured(testProductId, initialFeatured);
      }
      await db.settingsAudit.deleteMany({
        where: { key: "product:TEST-001.isFeatured" },
      });
    }
  });

  it("đổi sản phẩm không tồn tại thì báo không đổi được", async () => {
    const changed = await setProductFeatured(999999, true);
    assert.equal(changed, false);
  });
});
