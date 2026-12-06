// Test DB cho luồng import EdenGift (Ngày 61, viết lại theo đặc tả
// Claude): snapshot (từ crawl mock trên fixture TỰ VIẾT) → pha 2
// tạo lô kind="feed" → ánh xạ → xem trước → chạy chunk với ảnh giả
// local → SP needsReview/isActive=false, CẢ giá gốc + giá bán
// (quyết định của Henry 06/12 ~20:24; % khuyến mãi shop tự tính),
// KHÔNG mô tả/SKU, tên bỏ "EdenGift" → chạy lại không trùng
// → duyệt 1 mẫu → hoàn tác lô (giữ SP đã duyệt theo C6) → gỡ hàng
// loạt (dry-run không xóa; chỉ xóa SP chờ duyệt; includeReviewed
// xóa cả đã duyệt; SP seed không đụng). Chỉ chạy khi DATABASE_URL
// trỏ localhost. Dữ liệu tự tạo (sourceName "edengift-hoa-tuoi")
// rồi tự xóa, kể cả lô nhập, mapping đã nhớ và file ảnh disk.
// Chạy: npx tsx --test src/lib/admin/edengift-import.db.test.ts
process.loadEnvFile(".env");

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import http from "node:http";
import { readFileSync } from "node:fs";
import { unlink } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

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
import { ImportGateError } from "./import-gates";
import {
  approveImportedProducts,
  computePreview,
  getImportBatch,
  runImportChunk,
  saveImportMapping,
  undoImportBatch,
  DEFAULT_PRICE_OPTIONS,
} from "./import-batches";
import { runEdenGiftImportFromSnapshot } from "./edengift-import";
import { undoEdenGiftProducts } from "./edengift-undo";
import { getDisplayPrice } from "../pricing";
import {
  EDENGIFT_BATCH_SOURCE_NAME,
  EDENGIFT_CATEGORY_URL,
  crawlEdenGiftCatalog,
  type HtmlFetcher,
} from "../import/edengift";
import { snapshotFromCrawl } from "../import/edengift-snapshot";
import { diskFileNameFromUrl } from "../storage";

const FIX = path.join(process.cwd(), "src/lib/import/fixtures/edengift");
const catHtml = readFileSync(path.join(FIX, "category-page1.html"), "utf8");
const motHtml = readFileSync(
  path.join(FIX, "detail-mau-mot.html"),
  "utf8",
);
const haiHtml = readFileSync(
  path.join(FIX, "detail-mau-hai.html"),
  "utf8",
);

/** Trang chi tiết tối thiểu cho slug không có fixture: chỉ gallery
 *  + còn hàng, KHÔNG có giá (để giá lấy từ thẻ danh mục). */
function minimalDetailHtml(slug: string): string {
  return `<html><head><link rel="canonical" href="https://edengift.com.vn/products/${slug}"></head><body>` +
    `<h1>${slug}</h1><p>Giao nhanh nội thành</p><p>Còn hàng</p>` +
    `<a data-fancybox="product-gallery-1" data-src="https://account.vuatraicay.com.vn/web/image/product.template/999/image_1920?unique=1"></a></body></html>`;
}

/** Mock fetch: danh mục fixture tự viết (3 thẻ) + chi tiết. */
function mockFetch(): HtmlFetcher {
  return async (url) => {
    if (url === EDENGIFT_CATEGORY_URL) return { status: 200, body: catHtml };
    if (url === `${EDENGIFT_CATEGORY_URL}?page=2`) {
      return { status: 200, body: "<html><body></body></html>" };
    }
    if (url.endsWith("ke-hoa-mau-mot")) return { status: 200, body: motHtml };
    if (url.endsWith("gio-hoa-mau-hai")) return { status: 200, body: haiHtml };
    const slug = url.split("/products/")[1] ?? "x";
    return { status: 200, body: minimalDetailHtml(slug) };
  };
}

describe("import EdenGift (Ngày 61)", () => {
  let catId = 0;
  let server: http.Server;
  let port = 0;
  let png: Buffer;
  let seedSnapshot: Array<{ slug: string; price: number }> = [];

  async function cleanup() {
    const imported = await db.product.findMany({
      where: { source: "import" },
      select: { images: true },
    });
    await db.product.deleteMany({ where: { source: "import" } });
    await db.importBatch.deleteMany({});
    await db.importMapping.deleteMany({
      where: { sourceName: EDENGIFT_BATCH_SOURCE_NAME },
    });
    await db.settingsAudit.deleteMany({
      where: { key: { startsWith: "import:" } },
    });
    await db.settingsAudit.deleteMany({
      where: { key: { startsWith: "edengift:" } },
    });
    for (const p of imported) {
      for (const url of p.images) {
        const name = diskFileNameFromUrl(url);
        if (name) {
          try {
            await unlink(path.join(process.cwd(), "public", "uploads", name));
          } catch {
            // File đã dọn hoặc chưa từng lưu.
          }
        }
      }
    }
  }

  before(async () => {
    await cleanup();
    const cat = await db.category.findUnique({ where: { slug: "hoa-tuoi" } });
    assert.ok(cat, "cần danh mục seed hoa-tuoi");
    catId = cat.id;
    seedSnapshot = (
      await db.product.findMany({
        where: { source: { not: "import" } },
        select: { slug: true, price: true },
        orderBy: { slug: "asc" },
      })
    ).map((p) => ({ slug: p.slug, price: p.price }));
    png = await sharp({
      create: { width: 100, height: 80, channels: 3, background: { r: 10, g: 20, b: 30 } },
    })
      .png()
      .toBuffer();
    server = http.createServer((req, res) => {
      if (req.url === "/eden.png") {
        res.writeHead(200, { "Content-Type": "image/png" });
        res.end(png);
      } else {
        res.writeHead(404);
        res.end();
      }
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = (server.address() as { port: number }).port;
    process.env.SAFE_FETCH_ALLOW_LOOPBACK = "1";
    process.env.SAFE_FETCH_TEST_MODE = "1";
    delete process.env.VERCEL;
  });

  after(async () => {
    delete process.env.SAFE_FETCH_ALLOW_LOOPBACK;
    delete process.env.SAFE_FETCH_TEST_MODE;
    await new Promise<void>((resolve) => {
      server.closeAllConnections?.();
      server.close(() => resolve());
    });
    await cleanup();
  });

  async function runChunksUntilDone(batchId: number) {
    for (let i = 0; i < 30; i++) {
      const run = await runImportChunk(batchId);
      assert.equal(run.ok, true, run.ok ? "" : run.error);
      if (!run.ok) throw new Error("chạy lô thất bại");
      if (run.done) return run;
    }
    throw new Error("lô chạy quá 30 khối mà chưa xong");
  }

  /** Snapshot từ crawl mock; ảnh trỏ về máy chủ giả local (luồng
   *  parser đã kiểm URL thật ở test unit). */
  async function buildLocalSnapshot() {
    const crawl = await crawlEdenGiftCatalog(mockFetch(), { delayMs: 0 });
    assert.equal(crawl.rows.length, 3);
    assert.equal(crawl.blocked, false);
    const snapshot = snapshotFromCrawl(crawl);
    const localImg = `http://127.0.0.1:${port}/eden.png`;
    for (const row of snapshot.rows) row.imageUrls = [localImg];
    return snapshot;
  }

  async function createAndRunBatch(
    opts?: { noImages?: boolean },
  ) {
    const snapshot = await buildLocalSnapshot();
    const created = await runEdenGiftImportFromSnapshot(snapshot, {
      createdBy: "test",
      noImages: opts?.noImages,
    });
    assert.equal(created.ok, true, created.ok ? "" : created.error);
    if (!created.ok) throw new Error("không tạo được lô EdenGift");
    return { batchId: created.batchId, snapshot };
  }

  it("pha 2 snapshot → lô feed → preview 3 tạo mới → chạy xong 3 SP chờ duyệt (cả 2 giá, không mô tả/SKU)", async () => {
    await cleanup();
    const { batchId } = await createAndRunBatch();

    const batch = await getImportBatch(batchId);
    assert.ok(batch);
    assert.equal(batch.sourceName, EDENGIFT_BATCH_SOURCE_NAME);
    assert.equal(batch.kind, "feed");
    assert.equal(batch.sourceKind, "FEED_URL");
    assert.equal(batch.sourceUrl, EDENGIFT_CATEGORY_URL);
    assert.equal(batch.rightsConfirmed, true);
    assert.equal(batch.rightsConfirmedBy, "Henry, 06/12/2026");
    assert.equal(batch.rowsTotal, 3);
    assert.equal(batch.payload.defaultCategoryId, catId);
    assert.equal(batch.payload.categoryMapping["Hoa tươi"], catId);

    const saved = await saveImportMapping(
      batchId,
      batch.payload.mapping,
      { "Hoa tươi": catId },
      catId,
      DEFAULT_PRICE_OPTIONS,
    );
    assert.equal(saved.ok, true, saved.ok ? "" : saved.error);

    const preview = await computePreview(batchId);
    assert.ok(preview);
    assert.equal(preview.total, 3);
    assert.equal(preview.toCreate, 3);
    assert.equal(preview.toUpdate, 0);

    const run = await runChunksUntilDone(batchId);
    assert.equal(run.created, 3);
    assert.equal(run.updated, 0);
    assert.equal(run.skipped, 0);
    assert.equal(run.errors, 0);

    const products = await db.product.findMany({
      where: { source: "import", sourceName: EDENGIFT_BATCH_SOURCE_NAME },
      orderBy: { slug: "asc" },
    });
    assert.equal(products.length, 3);
    for (const p of products) {
      assert.equal(p.needsReview, true);
      assert.equal(p.isActive, false);
      assert.equal(p.images.length, 1);
      assert.ok(!p.images[0].includes("vuatraicay.com.vn"));
      assert.ok(p.images[0].includes("/uploads/"));
      assert.equal(p.importBatchId, batchId);
      // Phạm vi P2 + quyết định của Henry 20:24: cả 2 giá, không
      // mô tả/SKU; % khuyến mãi shop tự tính từ 2 giá.
      assert.equal(p.description, "");
      assert.equal(p.sku, null);
      assert.doesNotMatch(p.name, /EdenGift/i);
    }
    const mot = products.find((p) => p.slug === "ke-hoa-mau-mot");
    assert.ok(mot, "phải có SP kệ hoa mẫu một");
    assert.equal(mot.name, "Kệ Hoa Mẫu Một");
    assert.equal(mot.price, 2000000);
    assert.equal(mot.salePrice, 1900000);
    assert.equal(getDisplayPrice(mot).discountPercent, 5);
    assert.equal(mot.sourceExternalId, "ke-hoa-mau-mot");
    assert.equal(mot.sourceUrl, "https://edengift.com.vn/products/ke-hoa-mau-mot");
    assert.equal(mot.isFastDelivery, true);
    assert.deepEqual(mot.tags, []);
    const hai = products.find((p) => p.slug === "gio-hoa-mau-hai");
    assert.ok(hai);
    assert.equal(hai.name, "Giỏ Hoa Mẫu Hai");
    assert.equal(hai.price, 1500000);
    assert.equal(hai.salePrice, null);
    assert.equal(getDisplayPrice(hai).discountPercent, null);
    const ba = products.find((p) => p.slug === "lang-hoa-mau-ba");
    assert.ok(ba);
    assert.equal(ba.price, 1200000);
    assert.equal(ba.salePrice, 1100000);
    assert.equal(getDisplayPrice(ba).discountPercent, 8);
    assert.equal(ba.images.length, 1);

    // 21 SP hệ thống/seed nguyên vẹn.
    const after = (
      await db.product.findMany({
        where: { source: { not: "import" } },
        select: { slug: true, price: true },
        orderBy: { slug: "asc" },
      })
    ).map((p) => ({ slug: p.slug, price: p.price }));
    assert.deepEqual(after, seedSnapshot);

    // Chạy lại cùng snapshot → 0 tạo mới, 3 cập nhật, không nhân đôi.
    const snapshot = await buildLocalSnapshot();
    const second = await runEdenGiftImportFromSnapshot(snapshot, {
      createdBy: "test",
    });
    assert.equal(second.ok, true, second.ok ? "" : second.error);
    if (!second.ok) throw new Error("không tạo được lô EdenGift lần 2");
    const preview2 = await computePreview(second.batchId);
    assert.ok(preview2);
    assert.equal(preview2.toCreate, 0);
    assert.equal(preview2.toUpdate, 3);
    const total = await db.product.count();
    assert.equal(total, seedSnapshot.length + 3);

    // Duyệt 1 mẫu (không hiện — duyệt kèm hiện bị hàng rào Ngày 63
    // chặn khi mục quyền ảnh còn mở) → hết chờ duyệt, vẫn ẩn; hoàn
    // tác lô 1 → xóa 2 chờ duyệt, giữ 1 đã duyệt.
    // (Lô 2 mới chỉ tạo + xem trước, chưa chạy chunk nên SP vẫn trỏ lô 1.)
    const approved = await approveImportedProducts([mot.id], false);
    assert.equal(approved.approved, 1);
    const motAfter = await db.product.findUnique({ where: { id: mot.id } });
    assert.equal(motAfter?.needsReview, false);
    assert.equal(motAfter?.isActive, false);
    const undo = await undoImportBatch(batchId);
    assert.equal(undo.ok, true, undo.ok ? "" : undo.error);
    if (!undo.ok) throw new Error("không hoàn tác được lô 1");
    assert.equal(undo.deleted, 2);
    assert.equal(undo.kept.length, 1);
    assert.equal(
      await db.product.count({ where: { source: "import" } }),
      1,
    );
    await cleanup();
  });

  it("--no-images: lô tạo từ snapshot không mang ảnh nào", async () => {
    await cleanup();
    const { batchId } = await createAndRunBatch({ noImages: true });
    const rows = await db.importRow.findMany({
      where: { batchId },
      orderBy: { rowIndex: "asc" },
    });
    assert.equal(rows.length, 3);
    for (const row of rows) {
      const payload = row.payload as { imageUrls?: unknown } | null;
      assert.deepEqual(payload?.imageUrls ?? null, []);
    }
    await cleanup();
  });

  it("gỡ hàng loạt: dry-run không xóa; chỉ xóa SP chờ duyệt; includeReviewed xóa cả đã duyệt; SP seed không đụng", async () => {
    await cleanup();
    const { batchId } = await createAndRunBatch();
    const batch = await getImportBatch(batchId);
    assert.ok(batch);
    const saved = await saveImportMapping(
      batchId,
      batch.payload.mapping,
      { "Hoa tươi": catId },
      catId,
      DEFAULT_PRICE_OPTIONS,
    );
    assert.equal(saved.ok, true, saved.ok ? "" : saved.error);
    await runChunksUntilDone(batchId);
    const products = await db.product.findMany({
      where: { source: "import", sourceName: EDENGIFT_BATCH_SOURCE_NAME },
      orderBy: { slug: "asc" },
    });
    assert.equal(products.length, 3);
    // Duyệt 1 mẫu (không hiện — duyệt kèm hiện bị hàng rào Ngày 63
    // chặn khi mục quyền ảnh còn mở).
    const approved = await approveImportedProducts([products[0].id], false);
    assert.equal(approved.approved, 1);

    // Dry-run (mặc định): không xóa gì.
    const dry = await undoEdenGiftProducts();
    assert.equal(dry.dryRun, true);
    assert.equal(dry.candidates, 3);
    assert.equal(dry.deleted, 0);
    assert.equal(dry.keptReviewed, 1);
    assert.equal(dry.keptOrdered, 0);
    assert.equal(
      await db.product.count({ where: { source: "import" } }),
      3,
    );

    // Áp dụng: chỉ xóa 2 SP chờ duyệt, giữ 1 đã duyệt.
    const applied = await undoEdenGiftProducts({ dryRun: false });
    assert.equal(applied.dryRun, false);
    assert.equal(applied.deleted, 2);
    assert.equal(applied.keptReviewed, 1);
    assert.deepEqual(applied.deletedIds.sort((a, b) => a - b), [
      products[1].id,
      products[2].id,
    ].sort((a, b) => a - b));
    assert.equal(
      await db.product.count({ where: { source: "import" } }),
      1,
    );
    const audit = await db.settingsAudit.findFirst({
      where: { key: "edengift:undo" },
    });
    assert.ok(audit, "phải ghi audit gỡ hàng loạt");

    // includeReviewed: xóa cả SP đã duyệt.
    const all = await undoEdenGiftProducts({
      dryRun: false,
      includeReviewed: true,
    });
    assert.equal(all.deleted, 1);
    assert.equal(all.keptReviewed, 0);
    assert.equal(
      await db.product.count({ where: { source: "import" } }),
      0,
    );

    // SP seed nguyên vẹn.
    const after = (
      await db.product.findMany({
        where: { source: { not: "import" } },
        select: { slug: true, price: true },
        orderBy: { slug: "asc" },
      })
    ).map((p) => ({ slug: p.slug, price: p.price }));
    assert.deepEqual(after, seedSnapshot);
    await cleanup();
  });
});
