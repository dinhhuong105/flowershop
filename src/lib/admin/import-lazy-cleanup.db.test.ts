// Test DB cho dọn lười payload import_rows (Ngày 21 A3b): tạo lô
// mới qua createImportBatch phải dọn payload của lô cũ hơn 7 ngày.
// File riêng vì test B9 trong import-batches.db.test.ts dựa vào
// đúng 5 lô/giờ — test tích hợp này tạo thêm lô nên phải chạy
// độc lập (before hook dọn toàn bộ lô nhập trước khi chạy).
// Chạy: npx tsx --test src/lib/admin/import-lazy-cleanup.db.test.ts
process.loadEnvFile(".env");

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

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
import { createImportBatch } from "./import-batches";

const CSV = `sku,name,price,category,stock
IMP-LAZY-1,Bó Hoa Dọn Lười Một,150000,Hoa tươi,2
`;

describe("dọn lười payload import_rows (Ngày 21 A3b)", () => {
  before(async () => {
    await db.product.deleteMany({ where: { source: "import" } });
    await db.importBatch.deleteMany({});
  });

  after(async () => {
    await db.product.deleteMany({ where: { source: "import" } });
    await db.importBatch.deleteMany({});
  });

  it("tạo lô mới dọn payload của lô cũ hơn 7 ngày, lô mới giữ payload", async () => {
    const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
    const oldBatch = await db.importBatch.create({
      data: {
        sourceName: "IMP-LAZY-OLD",
        kind: "file",
        sourceKind: "CSV",
        createdBy: "test",
        createdAt: eightDaysAgo,
      },
    });
    await db.importRow.create({
      data: {
        batchId: oldBatch.id,
        rowIndex: 0,
        externalId: "OLD-1",
        status: "CREATED",
        payload: { a: 1 } as unknown as object,
      },
    });
    const created = await createImportBatch({
      sourceName: "IMP LAZY",
      kind: "file",
      fileName: "nhap-lazy.csv",
      fileContent: CSV,
      createdBy: "test",
    });
    assert.equal(created.ok, true, created.ok ? "" : created.error);
    if (!created.ok) throw new Error("không tạo được lô mới");
    const oldRows = await db.importRow.findMany({
      where: { batchId: oldBatch.id },
      select: { payload: true },
    });
    assert.equal(oldRows.length, 1);
    assert.equal(oldRows[0].payload, null, "payload lô cũ phải về NULL sau khi tạo lô mới");
    const newRows = await db.importRow.findMany({
      where: { batchId: created.batchId },
      select: { payload: true },
    });
    assert.equal(newRows.length, 1);
    assert.notEqual(newRows[0].payload, null, "payload lô mới giữ nguyên");
  });
});
