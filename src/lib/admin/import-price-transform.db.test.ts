// Test DB cho Ngày 22 A4: lỗi giá sau hệ số/làm tròn phải hiện ở
// bước 3 (xem trước), không được thành "Lỗi khi chạy" ở bước 6.
// Tái hiện: giá 400 × hệ số 0,1 = 40 → làm tròn 1.000 = 0 (dưới
// 1.000 ₫) — lỗi dữ liệu, phải báo ở xem trước; lúc chạy chỉ còn
// lỗi hạ tầng (ảnh, trùng SKU, DB).
// Chạy: npx tsx --test src/lib/admin/import-price-transform.db.test.ts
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
import {
  computePreview,
  confirmImportRights,
  createImportBatch,
  getImportBatch,
  runImportChunk,
  saveImportMapping,
  type PriceOptions,
} from "./import-batches";

const SRC = "IMP TEST A4";
const CAT_SLUG = "hoa-tuoi";
// Dòng 6 (dòng dữ liệu thứ 6, dòng tệp 7) có giá 400 — sau hệ số
// 0,1 + làm tròn 1.000 thì thành 0, dưới 1.000 ₫.
const CSV_A4 = `sku,name,price,category,stock
IMP-A41,Bó Hoa A4 Một,250000,Hoa tươi,5
IMP-A42,Bó Hoa A4 Hai,320000,Hoa tươi,3
IMP-A43,Bó Hoa A4 Ba,180000,Hoa tươi,2
IMP-A44,Bó Hoa A4 Bốn,210000,Hoa tươi,1
IMP-A45,Bó Hoa A4 Năm,150000,Hoa tươi,4
IMP-A46,Bó Hoa A4 Sáu,400,Hoa tươi,1
`;
const PRICE_OPTIONS: PriceOptions = { multiplier: 0.1, rounding: "1000" };

const createdBatchIds: number[] = [];

async function cleanup() {
  await db.product.deleteMany({ where: { source: "import" } });
  await db.importBatch.deleteMany({});
  for (const id of createdBatchIds) {
    await db.settingsAudit.deleteMany({ where: { key: `import:${id}` } });
  }
  await db.settingsAudit.deleteMany({
    where: { key: { startsWith: "product:IMP-A4" } },
  });
}

describe("Ngày 22 A4 — giá sau hệ số/làm tròn lỗi ở xem trước", () => {
  let catId = 0;

  before(async () => {
    await cleanup();
    const cat = await db.category.findUnique({ where: { slug: CAT_SLUG } });
    assert.ok(cat, "cần danh mục seed hoa-tuoi");
    catId = cat.id;
  });

  after(async () => {
    await cleanup();
  });

  async function createAndMap() {
    const created = await createImportBatch({
      sourceName: SRC,
      kind: "file",
      fileName: "a4-test.csv",
      fileContent: CSV_A4,
      createdBy: "test",
    });
    assert.equal(created.ok, true, created.ok ? "" : created.error);
    if (!created.ok) throw new Error("không tạo được lô");
    createdBatchIds.push(created.batchId);
    const batch = await getImportBatch(created.batchId);
    assert.ok(batch, "lô vừa tạo phải đọc được");
    const saved = await saveImportMapping(
      created.batchId,
      batch.payload.mapping,
      { "Hoa tươi": catId },
      null,
      PRICE_OPTIONS,
    );
    assert.equal(saved.ok, true, saved.ok ? "" : saved.error);
    return created.batchId;
  }

  it("xem trước (bước 3) báo lỗi dòng 6 với đúng khoảng giá", async () => {
    const batchId = await createAndMap();
    const preview = await computePreview(batchId);
    assert.ok(preview, "phải tính được xem trước");
    // Dòng dữ liệu thứ 6 = dòng tệp 7.
    const line6 = preview.errors.find((e) => e.line === 7);
    assert.ok(line6, `xem trước phải có lỗi dòng 7, lỗi hiện có: ${JSON.stringify(preview.errors)}`);
    assert.equal(
      line6.reason,
      "Giá phải từ 1.000 ₫ đến 1.000.000.000 ₫",
    );
    // 5 dòng còn lại vẫn hợp lệ (giá sau chuyển đổi: 25000, 32000,
    // 18000, 21000, 15000 — đều ≥ 1.000 sau làm tròn 1.000).
    assert.equal(preview.valid, 5);
    assert.equal(preview.toCreate, 5);
  });

  it("chạy xong: lỗi dữ liệu không đếm vào 'Lỗi khi chạy'", async () => {
    const batchId = await createAndMap();
    const rights = await confirmImportRights(batchId, true, SRC);
    assert.equal(rights.ok, true, rights.ok ? "" : rights.error);
    const run = await runImportChunk(batchId);
    assert.equal(run.ok, true, run.ok ? "" : run.error);
    assert.equal(run.done, true);
    assert.equal(run.created, 5);
    // Lỗi dữ liệu (dòng 6) KHÔNG được tính là lỗi khi chạy.
    assert.equal(run.errors, 0);
    const batch = await getImportBatch(batchId);
    assert.ok(batch);
    assert.equal(batch.status, "DONE");
    assert.equal(batch.failed, 0);
    // ... mà phải nằm trong ô "Không nhập do lỗi dữ liệu"
    // (dataErrors — lỗi đọc ban đầu vẫn 0).
    assert.equal(batch.payload.errors.length, 0);
    assert.equal(batch.payload.dataErrors.length, 1);
    assert.equal(batch.payload.dataErrors[0].line, 7);
    assert.equal(
      batch.payload.dataErrors[0].reason,
      "Giá phải từ 1.000 ₫ đến 1.000.000.000 ₫",
    );
    // Danh sách "Lỗi lúc chạy" ở bước 6 phải trống (không còn lỗi
    // dữ liệu lẫn trong đó).
    assert.equal(batch.payload.runErrors.length, 0);
    // Không tạo sản phẩm từ dòng lỗi.
    const bad = await db.product.findFirst({
      where: { sku: "IMP-A46" },
      select: { id: true },
    });
    assert.equal(bad, null);
  });

  it("hệ số 0,1 + làm tròn 1.000: giá 400 thành 0 — kiểm trực tiếp applyPriceOptions", async () => {
    const { applyPriceOptions } = await import("./import-batches");
    const converted = applyPriceOptions(
      {
        externalId: "X",
        name: "Test",
        description: "",
        price: 400,
        salePrice: null,
        categoryName: "Hoa tươi",
        imageUrls: [],
        stock: 1,
        sku: null,
        formulaFlagged: false,
        flaggedFields: [],
        raw: {},
      },
      PRICE_OPTIONS,
    );
    assert.equal(converted.price, 0);
  });
});
