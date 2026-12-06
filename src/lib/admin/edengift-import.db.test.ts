// Test DB cho luồng import EdenGift (Ngày 61): crawl mock (fixture
// HTML thật) → tạo lô kind="feed" → ánh xạ → xem trước → chạy chunk
// với ảnh giả local → SP needsReview/isActive=false, slug/tags/
// isFastDelivery/sourceUrl theo EdenGift → chạy lại không trùng →
// duyệt 1 mẫu → hoàn tác (SP đã duyệt được giữ lại theo đúng luật
// undo). Chỉ chạy khi DATABASE_URL trỏ localhost. Dữ liệu tự tạo
// (sourceName "edengift-hoa-tuoi") rồi tự xóa, kể cả lô nhập,
// mapping đã nhớ và file ảnh disk.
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
import {
  approveImportedProducts,
  computePreview,
  confirmImportRights,
  getImportBatch,
  runImportChunk,
  saveImportMapping,
  undoImportBatch,
  DEFAULT_PRICE_OPTIONS,
} from "./import-batches";
import {
  createEdenGiftImportBatch,
  runEdenGiftImport,
} from "./edengift-import";
import {
  EDENGIFT_BATCH_SOURCE_NAME,
  EDENGIFT_CATEGORY_URL,
  crawlEdenGiftCatalog,
  type HtmlFetcher,
} from "../import/edengift";
import { diskFileNameFromUrl } from "../storage";

const FIX = path.join(process.cwd(), "src/lib/import/fixtures/edengift");
const catHtml = readFileSync(path.join(FIX, "category-page1.html"), "utf8");
const langHtml = readFileSync(
  path.join(FIX, "detail-lang-hoa-hong-sang-tuoi.html"),
  "utf8",
);
const boHtml = readFileSync(
  path.join(FIX, "detail-bo-hoa-hong-khai-truong-hong-phat.html"),
  "utf8",
);

function minimalDetailHtml(slug: string, sku: string, story: string): string {
  return `<html><head><link rel="canonical" href="https://edengift.com.vn/products/${slug}"></head><body>` +
    `<p>Giao nhanh nội thành</p><p>Còn hàng</p>` +
    `<span>SKU:</span><span>${sku}</span>` +
    `<h2>Câu chuyện phía sau món quà</h2>` +
    `<p>Một vài ghi chú để bạn hiểu rõ hơn về thiết kế, cách hoàn thiện và trải nghiệm nhận quà.</p>` +
    `<div class="prose"><div>${story}</div></div>` +
    `<a data-fancybox="product-gallery-1" data-src="https://account.vuatraicay.com.vn/web/image/product.template/999/image_1920?unique=1"></a>` +
    `<span>1.000.000 ₫</span><span>900.000 ₫</span></body></html>`;
}

/** Mock fetch: danh mục fixture thật + chi tiết (2 fixture thật,
 *  còn lại tự sinh với SKU duy nhất theo chỉ số). */
function mockFetch(): HtmlFetcher {
  let detailIndex = 0;
  return async (url) => {
    if (url === EDENGIFT_CATEGORY_URL) return { status: 200, body: catHtml };
    if (url === `${EDENGIFT_CATEGORY_URL}?page=2`) {
      return { status: 200, body: "<html><body></body></html>" };
    }
    if (url.endsWith("lang-hoa-hong-sang-tuoi")) return { status: 200, body: langHtml };
    if (url.endsWith("bo-hoa-hong-khai-truong-hong-phat")) return { status: 200, body: boHtml };
    detailIndex += 1;
    const slug = url.split("/products/")[1] ?? "x";
    const sku = `PROD-T${String(detailIndex).padStart(7, "0")}`;
    return { status: 200, body: minimalDetailHtml(slug, sku, "Chuyện riêng của sản phẩm.") };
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

  it("crawl mock → lô feed → preview 24 tạo mới → chạy xong 24 SP chờ duyệt", async () => {
    const crawl = await crawlEdenGiftCatalog(mockFetch(), { delayMs: 0 });
    assert.equal(crawl.rows.length, 24);
    assert.equal(crawl.blocked, false);
    // Ảnh thật trỏ vuatraicay — test DB dùng ảnh giả local (luồng
    // parser đã kiểm URL thật ở test unit).
    const localImg = `http://127.0.0.1:${port}/eden.png`;
    const rows = crawl.rows.map((r) => ({
      ...r,
      imageUrls: [localImg],
      raw: { ...r.raw, imageUrls: [localImg] },
    }));
    const created = await createEdenGiftImportBatch(rows, "test");
    assert.equal(created.ok, true, created.ok ? "" : created.error);
    if (!created.ok) throw new Error("không tạo được lô EdenGift");
    const batchId = created.batchId;

    const batch = await getImportBatch(batchId);
    assert.ok(batch);
    assert.equal(batch.sourceName, EDENGIFT_BATCH_SOURCE_NAME);
    assert.equal(batch.kind, "feed");
    assert.equal(batch.sourceKind, "FEED_URL");
    assert.equal(batch.sourceUrl, EDENGIFT_CATEGORY_URL);
    assert.equal(batch.rightsConfirmed, true);
    assert.equal(batch.rightsConfirmedBy, "Henry, 06/12/2026");
    assert.equal(batch.rowsTotal, 24);
    assert.equal(batch.payload.defaultCategoryId, catId);
    assert.equal(batch.payload.categoryMapping["Hoa tươi"], catId);

    // Xác nhận lại quyền bị chặn (giữ vết audit của Henry).
    const reconfirm = await confirmImportRights(batchId, true, EDENGIFT_BATCH_SOURCE_NAME);
    assert.equal(reconfirm.ok, false);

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
    assert.equal(preview.total, 24);
    assert.equal(preview.toCreate, 24);
    assert.equal(preview.toUpdate, 0);

    const run = await runChunksUntilDone(batchId);
    assert.equal(run.created, 24);
    assert.equal(run.updated, 0);
    assert.equal(run.skipped, 0);
    assert.equal(run.errors, 0);

    const products = await db.product.findMany({
      where: { source: "import", sourceName: EDENGIFT_BATCH_SOURCE_NAME },
      orderBy: { slug: "asc" },
    });
    assert.equal(products.length, 24);
    for (const p of products) {
      assert.equal(p.needsReview, true);
      assert.equal(p.isActive, false);
      assert.equal(p.images.length, 1);
      assert.ok(!p.images[0].includes("vuatraicay.com.vn"));
      assert.ok(p.images[0].includes("/uploads/"));
      assert.equal(p.importBatchId, batchId);
    }
    const lang = products.find((p) => p.slug === "lang-hoa-hong-sang-tuoi");
    assert.ok(lang, "phải có SP lẵng hồng EdenGift");
    assert.equal(lang.name, "Lẵng Hoa Hồng Sáng Tươi");
    assert.equal(lang.price, 1795000);
    assert.equal(lang.salePrice, 1705000);
    assert.equal(lang.sku, "PROD-6C649721");
    assert.equal(lang.sourceExternalId, "lang-hoa-hong-sang-tuoi");
    assert.equal(lang.sourceUrl, "https://edengift.com.vn/products/lang-hoa-hong-sang-tuoi");
    assert.equal(lang.isFastDelivery, true);
    assert.deepEqual([...lang.tags].sort(), ["chuc-mung", "khai-truong", "sinh-nhat"]);
    assert.match(lang.description, /Lẵng hoa tuyệt đẹp/);
    assert.doesNotMatch(lang.description, /Một vài ghi chú/);

    // 21 SP hệ thống/seed nguyên vẹn.
    const after = (
      await db.product.findMany({
        where: { source: { not: "import" } },
        select: { slug: true, price: true },
        orderBy: { slug: "asc" },
      })
    ).map((p) => ({ slug: p.slug, price: p.price }));
    assert.deepEqual(after, seedSnapshot);

    // Chạy lại cùng nguồn → 0 tạo mới, 24 cập nhật, không nhân đôi.
    const second = await runEdenGiftImport({
      createdBy: "test",
      fetchHtml: mockFetch(),
      delayMs: 0,
    });
    // Ảnh lần 2 vẫn là URL thật — chạy chunk sẽ tải qua mạng thật;
    // test chỉ kiểm preview (phân loại), không chạy chunk lần 2.
    assert.equal(second.ok, true, second.ok ? "" : second.error);
    if (!second.ok) throw new Error("không tạo được lô EdenGift lần 2");
    const preview2 = await computePreview(second.batchId);
    assert.ok(preview2);
    assert.equal(preview2.toCreate, 0);
    assert.equal(preview2.toUpdate, 24);
    const total = await db.product.count();
    assert.equal(total, seedSnapshot.length + 24);

    // Duyệt 1 mẫu → hiện; hoàn tác lô 1 → xóa 23 chờ duyệt, giữ 1 đã duyệt.
    // (Lô 2 mới chỉ tạo + xem trước, chưa chạy chunk nên SP vẫn trỏ lô 1.)
    const approved = await approveImportedProducts([lang.id], true);
    assert.equal(approved.approved, 1);
    const langAfter = await db.product.findUnique({ where: { id: lang.id } });
    assert.equal(langAfter?.needsReview, false);
    assert.equal(langAfter?.isActive, true);
    const undo = await undoImportBatch(batchId);
    assert.equal(undo.ok, true, undo.ok ? "" : undo.error);
    if (!undo.ok) throw new Error("không hoàn tác được lô 1");
    assert.equal(undo.deleted, 23);
    assert.equal(undo.kept.length, 1);
    assert.equal(
      await db.product.count({ where: { source: "import" } }),
      1,
    );
  });
});
