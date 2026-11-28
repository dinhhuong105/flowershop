// Test DB cho giới hạn ảnh + mã hóa lại WebP (Ngày 21 A3c/A3e):
// - Lô > 500 ảnh bị từ chối ngay lúc tạo.
// - Đổi ánh xạ sau khi tạo lô (cột ảnh khác, nhiều URL hơn) thì
//   các hàng vượt 500 ảnh thành lỗi ở xem trước/chạy (lưới an toàn).
// - Ảnh nhập được mã hóa lại sang WebP, tối đa 1600 px, bỏ EXIF.
// Chỉ chạy khi DATABASE_URL trỏ localhost. Máy chủ ảnh giả local
// (127.0.0.1) + cờ loopback test-only (đọc tại thời điểm gọi).
// Chạy: npx tsx --test src/lib/admin/import-images.db.test.ts
process.loadEnvFile(".env");

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import http from "node:http";
import { readFile, unlink } from "node:fs/promises";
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
  computePreview,
  confirmImportRights,
  createImportBatch,
  getImportBatch,
  runImportChunk,
  saveImportMapping,
  DEFAULT_PRICE_OPTIONS,
} from "./import-batches";

const SRC = "IMP IMG";
const CAT_SLUG = "hoa-tuoi";

function isWebp(buf: Buffer): boolean {
  return (
    buf.length > 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

describe("giới hạn ảnh + WebP (Ngày 21 A3c/A3e)", () => {
  let catId = 0;
  let server: http.Server;
  let port = 0;
  let smallPng: Buffer;
  let largePng: Buffer;
  let exifJpg: Buffer;
  const savedFiles: string[] = [];

  before(async () => {
    await db.product.deleteMany({ where: { source: "import" } });
    await db.importBatch.deleteMany({});
    const cat = await db.category.findUnique({ where: { slug: CAT_SLUG } });
    assert.ok(cat, "cần danh mục seed hoa-tuoi");
    catId = cat.id;
    smallPng = await sharp({
      create: { width: 100, height: 80, channels: 3, background: { r: 10, g: 20, b: 30 } },
    })
      .png()
      .toBuffer();
    largePng = await sharp({
      create: { width: 2000, height: 1200, channels: 3, background: { r: 200, g: 100, b: 50 } },
    })
      .png()
      .toBuffer();
    exifJpg = await sharp({
      create: { width: 50, height: 50, channels: 3, background: { r: 0, g: 255, b: 0 } },
    })
      .jpeg()
      .withMetadata({ exif: { IFD0: { Make: "TestCam" } } })
      .toBuffer();
    server = http.createServer((req, res) => {
      if (req.url === "/small.png") {
        res.writeHead(200, { "Content-Type": "image/png" });
        res.end(smallPng);
      } else if (req.url === "/large.png") {
        res.writeHead(200, { "Content-Type": "image/png" });
        res.end(largePng);
      } else if (req.url === "/exif.jpg") {
        res.writeHead(200, { "Content-Type": "image/jpeg" });
        res.end(exifJpg);
      } else {
        res.writeHead(404);
        res.end();
      }
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = (server.address() as { port: number }).port;
    // Cờ test-only cho safe-fetch tới loopback (đọc tại thời điểm
    // gọi — xem isLoopbackTestAllowed, Ngày 21 A2).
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
    await db.product.deleteMany({ where: { source: "import" } });
    await db.importBatch.deleteMany({});
    for (const name of savedFiles) {
      try {
        await unlink(path.join(process.cwd(), "public", "uploads", name));
      } catch {
        // File đã mất — bỏ qua.
      }
    }
  });

  it("A3c: lô 504 ảnh bị từ chối ngay lúc tạo (giới hạn 500)", async () => {
    const urls = Array.from({ length: 8 }, (_, i) => `http://127.0.0.1:${port}/small.png?${i}`).join("|");
    const lines = ["sku,name,price,category,imageUrls"];
    for (let i = 1; i <= 63; i++) {
      lines.push(`IMG-${i},Bó Hoa Ảnh ${i},150000,Hoa tươi,${urls}`);
    }
    const created = await createImportBatch({
      sourceName: SRC,
      kind: "file",
      fileName: "nhap-504-anh.csv",
      fileContent: lines.join("\n"),
      createdBy: "test",
    });
    assert.equal(created.ok, false, "lô 504 ảnh phải bị từ chối");
    if (!created.ok) {
      assert.match(created.error, /500 ảnh/);
    }
  });

  it("A3c: đổi ánh xạ sang cột nhiều ảnh hơn → hàng vượt 500 thành lỗi ở xem trước", async () => {
    const oneUrl = `http://127.0.0.1:${port}/small.png`;
    const eightUrls = Array.from({ length: 8 }, (_, i) => `${oneUrl}?${i}`).join("|");
    const lines = ["sku,name,price,category,imageUrls,extraImages"];
    for (let i = 1; i <= 70; i++) {
      lines.push(`IMG2-${i},Bó Hoa Ảnh ${i},150000,Hoa tươi,${oneUrl},${eightUrls}`);
    }
    const created = await createImportBatch({
      sourceName: SRC,
      kind: "file",
      fileName: "nhap-remap-anh.csv",
      fileContent: lines.join("\n"),
      createdBy: "test",
    });
    assert.equal(created.ok, true, created.ok ? "" : created.error);
    if (!created.ok) throw new Error("không tạo được lô");
    const batch = await getImportBatch(created.batchId);
    assert.ok(batch);
    // Lúc tạo: 70 ảnh (cột imageUrls) nên qua; đổi ánh xạ imageUrls
    // sang cột extraImages (8 ảnh/hàng → 560) rồi xem trước.
    const saved = await saveImportMapping(
      created.batchId,
      { ...batch.payload.mapping, imageUrls: "extraImages" },
      { "Hoa tươi": catId },
      null,
      DEFAULT_PRICE_OPTIONS,
    );
    assert.equal(saved.ok, true, saved.ok ? "" : saved.error);
    const preview = await computePreview(created.batchId);
    assert.ok(preview);
    // 62 hàng đầu × 8 = 496 ảnh; hàng 63 trở đi vượt 500 → lỗi.
    assert.equal(preview.errorTotal, 8, `phải có 8 hàng lỗi vượt 500 ảnh: ${JSON.stringify(preview.errorReasons)}`);
    assert.ok(
      Object.keys(preview.errorReasons).some((r) => r.includes("500 ảnh")),
      `lý do phải nói 500 ảnh: ${JSON.stringify(preview.errorReasons)}`,
    );
    assert.equal(preview.toCreate, 62);
  });

  it("A3e: ảnh nhập lưu thành WebP, ảnh lớn thu về ≤1600 px, bỏ EXIF", async () => {
    const csv = [
      "sku,name,price,category,imageUrls",
      `IMG-W1,Bó Hoa WebP Nhỏ,150000,Hoa tươi,http://127.0.0.1:${port}/small.png`,
      `IMG-W2,Bó Hoa WebP Lớn,150000,Hoa tươi,http://127.0.0.1:${port}/large.png`,
      `IMG-W3,Bó Hoa WebP Exif,150000,Hoa tươi,http://127.0.0.1:${port}/exif.jpg`,
    ].join("\n");
    const created = await createImportBatch({
      sourceName: SRC,
      kind: "file",
      fileName: "nhap-webp.csv",
      fileContent: csv,
      createdBy: "test",
    });
    assert.equal(created.ok, true, created.ok ? "" : created.error);
    if (!created.ok) throw new Error("không tạo được lô");
    const batch = await getImportBatch(created.batchId);
    assert.ok(batch);
    const saved = await saveImportMapping(
      created.batchId,
      batch.payload.mapping,
      { "Hoa tươi": catId },
      null,
      DEFAULT_PRICE_OPTIONS,
    );
    assert.equal(saved.ok, true, saved.ok ? "" : saved.error);
    const rights = await confirmImportRights(created.batchId, true, SRC);
    assert.equal(rights.ok, true, rights.ok ? "" : rights.error);
    const run = await runImportChunk(created.batchId);
    assert.equal(run.ok, true, run.ok ? "" : run.error);
    assert.equal(run.done, true, "lô 3 dòng phải chạy xong trong 1 khối");
    const products = await db.product.findMany({
      where: { source: "import", sku: { in: ["IMG-W1", "IMG-W2", "IMG-W3"] } },
      select: { sku: true, images: true },
      orderBy: { sku: "asc" },
    });
    assert.equal(products.length, 3);
    for (const p of products) {
      assert.equal(p.images.length, 1, `${p.sku} phải có đúng 1 ảnh`);
      assert.match(p.images[0], /\.webp$/, `${p.sku} phải lưu đuôi .webp`);
      const name = p.images[0].split("/").pop() as string;
      savedFiles.push(name);
      const buf = await readFile(path.join(process.cwd(), "public", "uploads", name));
      assert.ok(isWebp(buf), `${p.sku} phải là file WebP thật (RIFF....WEBP)`);
      const meta = await sharp(buf).metadata();
      assert.equal(meta.format, "webp");
      assert.equal(meta.exif, undefined, `${p.sku} không còn EXIF`);
    }
    const largeMeta = await sharp(
      await readFile(
        path.join(process.cwd(), "public", "uploads", products[1].images[0].split("/").pop() as string),
      ),
    ).metadata();
    assert.equal(largeMeta.width, 1600, "ảnh lớn thu về đúng 1600 px");
    assert.equal(largeMeta.height, 960);
  });
});
