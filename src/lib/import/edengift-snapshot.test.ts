// Test snapshot EdenGift (Ngày 61, red-first): pha 1 ghi JSON,
// pha 2 đọc lại. Mọi test không gọi mạng thật (ảnh tải qua máy
// chủ giả loopback local).
// Chạy: npx tsx --test src/lib/import/edengift-snapshot.test.ts
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import http from "node:http";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  downloadSnapshotImages,
  readEdenGiftSnapshot,
  snapshotFromCrawl,
  snapshotRowToNormalizedRow,
  writeEdenGiftSnapshot,
  type EdenGiftSnapshot,
} from "./edengift-snapshot";
import type { EdenGiftCrawlResult } from "./edengift";
import type { NormalizedRow } from "./parse";

function sampleCrawl(): EdenGiftCrawlResult {
  const row = (over: Partial<NormalizedRow>): NormalizedRow => ({
    externalId: "ke-hoa-mau-mot",
    name: "Kệ Hoa Mẫu Một",
    description: "",
    price: 2000000,
    salePrice: 1900000,
    categoryName: "Hoa tươi",
    imageUrls: ["https://example.com/a.jpg"],
    stock: null,
    sku: null,
    formulaFlagged: false,
    flaggedFields: [],
    raw: {
      slug: "ke-hoa-mau-mot",
      tags: ["khai-truong"],
      isFastDelivery: true,
      sourceUrl: "https://edengift.com.vn/products/ke-hoa-mau-mot",
    },
    ...over,
  });
  return {
    rows: [
      row({}),
      row({
        externalId: "gio-hoa-mau-hai",
        name: "Giỏ Hoa Mẫu Hai",
        price: 1500000,
        salePrice: null,
        imageUrls: [],
        raw: {
          slug: "gio-hoa-mau-hai",
          tags: [],
          isFastDelivery: false,
          sourceUrl: "https://edengift.com.vn/products/gio-hoa-mau-hai",
        },
      }),
    ],
    pagesFetched: 2,
    productsFound: 2,
    blocked: false,
    detailErrors: [],
    skipped: [],
  };
}

describe("snapshotFromCrawl / write / read", () => {
  it("chỉ giữ trường trong phạm vi P2 (tên, giá gốc, giá bán, danh mục, ảnh)", () => {
    const s = snapshotFromCrawl(sampleCrawl(), "2026-12-06T12:00:00.000Z");
    assert.equal(s.version, 1);
    assert.equal(s.rows.length, 2);
    assert.equal(s.rows[0].slug, "ke-hoa-mau-mot");
    assert.equal(s.rows[0].price, 2000000);
    assert.equal(s.rows[0].salePrice, 1900000);
    assert.equal("description" in s.rows[0], false);
    assert.equal("sku" in s.rows[0], false);
    assert.deepEqual(s.rows[0].tags, ["khai-truong"]);
    assert.equal(s.rows[0].inStock, true);
    assert.equal(s.rows[0].sourceUrl, "https://edengift.com.vn/products/ke-hoa-mau-mot");
    assert.deepEqual(s.rows[0].imageFiles, []);
    assert.equal(s.rows[1].price, 1500000);
    assert.equal(s.rows[1].salePrice, null);
    assert.equal(s.rows[1].inStock, true);
  });

  it("ghi rồi đọc lại giống hệt; sai phiên bản / thiếu trường → ném lỗi", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "eden-snap-"));
    try {
      const s = snapshotFromCrawl(sampleCrawl());
      const file = writeEdenGiftSnapshot(dir, s);
      const back = readEdenGiftSnapshot(file);
      assert.deepEqual(back, s);
      assert.equal(JSON.parse(readFileSync(file, "utf8")).version, 1);

      const badVersion = { ...s, version: 99 };
      const badFile = path.join(dir, "bad.json");
      writeFileSync(badFile, JSON.stringify(badVersion), "utf8");
      assert.throws(() => readEdenGiftSnapshot(badFile), /phiên bản/);

      const badRow = { ...s, rows: [{ slug: "", name: "", price: 0 }] };
      writeFileSync(badFile, JSON.stringify(badRow), "utf8");
      assert.throws(() => readEdenGiftSnapshot(badFile), /thiếu trường/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("snapshotRowToNormalizedRow", () => {
  it("khôi phục dòng nhập: cả 2 giá, không mô tả/SKU, đúng dấu nguồn", () => {
    const s = snapshotFromCrawl(sampleCrawl());
    const row = snapshotRowToNormalizedRow(s.rows[0]);
    assert.ok(row);
    assert.equal(row.externalId, "ke-hoa-mau-mot");
    assert.equal(row.price, 2000000);
    assert.equal(row.salePrice, 1900000);
    assert.equal(row.description, "");
    assert.equal(row.sku, null);
    assert.equal(row.stock, null);
    assert.equal((row.raw as Record<string, unknown>).edengiftSource, "edengift");
  });

  it("hết hàng → stock 0; tên/giá không hợp lệ → null", () => {
    const s = snapshotFromCrawl(sampleCrawl());
    const out = snapshotRowToNormalizedRow({ ...s.rows[0], inStock: false });
    assert.ok(out);
    assert.equal(out.stock, 0);
    assert.equal(snapshotRowToNormalizedRow({ ...s.rows[0], price: 0 }), null);
    assert.equal(snapshotRowToNormalizedRow({ ...s.rows[0], name: "ab" }), null);
  });
});

describe("downloadSnapshotImages (máy chủ giả local)", () => {
  // PNG 1x1 trong suốt (magic bytes PNG hợp lệ).
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );
  let server: http.Server;
  let port = 0;

  before(async () => {
    server = http.createServer((req, res) => {
      if (req.url === "/a.png") {
        res.writeHead(200, { "Content-Type": "image/png" });
        res.end(png);
      } else {
        res.writeHead(404);
        res.end();
      }
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = (server.address() as { port: number }).port;
  });

  after(async () => {
    await new Promise<void>((resolve) => {
      server.closeAllConnections?.();
      server.close(() => resolve());
    });
  });

  it("tải ảnh về thư mục images/, ghi tên file vào row; URL hỏng chỉ ghi failed", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "eden-img-"));
    try {
      const s: EdenGiftSnapshot = snapshotFromCrawl(sampleCrawl());
      s.rows[0].imageUrls = [`http://127.0.0.1:${port}/a.png`];
      s.rows[1].imageUrls = [`http://127.0.0.1:${port}/khong-co.png`];
      const res = await downloadSnapshotImages(s, dir, {
        delayMs: 0,
        allowLoopbackForTest: true,
      });
      assert.equal(res.downloaded, 1);
      assert.equal(res.failed.length, 1);
      assert.equal(res.failed[0].slug, "gio-hoa-mau-hai");
      assert.equal(s.rows[0].imageFiles.length, 1);
      assert.match(s.rows[0].imageFiles[0], /^ke-hoa-mau-mot-1\.png$/);
      const saved = readFileSync(path.join(dir, "images", s.rows[0].imageFiles[0]));
      assert.ok(saved.equals(png));
      assert.deepEqual(s.rows[1].imageFiles, []);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
