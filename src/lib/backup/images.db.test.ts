// Test CÓ DB thật cho backup:images (Ngày 27 Phần E) — chạy
// riêng trong `npm run test:db`, KHÔNG nằm trong `npm test`.
// Chỉ chạy khi DATABASE_URL trỏ localhost.
// Tạo danh mục + sản phẩm test trỏ tới máy chủ HTTP giả local
// (node:http, KHÔNG gọi mạng ngoài), chạy collect + download,
// rồi XÓA SẠCH dữ liệu test (trả DB về baseline 21 SP / 4 danh mục).

import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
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
import { collectImageReferences, downloadImageReferences } from "./images";

const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

let server: Server;
let baseUrl = "";
let testCategoryId = 0;
let testProductId = 0;
let outDir = "";

before(async () => {
  server = createServer((req, res) => {
    if (req.url === "/anh-test.png") {
      res.writeHead(200, { "Content-Type": "image/png" });
      res.end(PNG_1PX);
      return;
    }
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("not found");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const port = typeof addr === "object" && addr !== null ? addr.port : 0;
  baseUrl = `http://127.0.0.1:${port}`;

  const category = await db.category.create({
    data: {
      name: "Danh mục test backup-images",
      slug: "test-backup-images",
      coverImage: `${baseUrl}/anh-test.png`,
    },
    select: { id: true },
  });
  testCategoryId = category.id;
  const product = await db.product.create({
    data: {
      categoryId: testCategoryId,
      name: "SP test backup-images",
      slug: "sp-test-backup-images",
      sku: "TEST-BACKUP-IMAGES-001",
      price: 100000,
      images: [`${baseUrl}/anh-test.png`, `${baseUrl}/khong-co.png`],
    },
    select: { id: true },
  });
  testProductId = product.id;
  outDir = await mkdtemp(path.join(tmpdir(), "backup-images-db-"));
});

after(async () => {
  if (testProductId !== 0) {
    await db.product.deleteMany({ where: { id: testProductId } }).catch(() => undefined);
  }
  if (testCategoryId !== 0) {
    await db.category.deleteMany({ where: { id: testCategoryId } }).catch(() => undefined);
  }
  await rm(outDir, { recursive: true, force: true }).catch(() => undefined);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.$disconnect();
});

describe("backup:images trên DB local", () => {
  it("liệt kê ảnh test từ DB; tải được ảnh 200, báo ảnh thiếu 404", async () => {
    const refs = await collectImageReferences(db);
    const mine = refs.filter(
      (r) =>
        r.source.startsWith(`Product#${testProductId}.`) ||
        r.source.startsWith(`Category#${testCategoryId}.`),
    );
    // SP test: 2 ảnh; danh mục test: 1 ảnh bìa (trùng URL với ảnh SP).
    assert.equal(mine.length, 3);
    assert.ok(mine.some((r) => r.source === `Product#${testProductId}.images[0]`));
    assert.ok(mine.some((r) => r.source === `Category#${testCategoryId}.coverImage`));

    const summary = await downloadImageReferences(refs, {
      outDir,
      publicDir: "public",
      // Máy chủ giả chạy loopback: chỉ test mới được bật cờ này.
      allowLoopbackForTest: true,
    });
    // Ảnh 200 duy nhất (trùng URL ở 2 ref) tải 1 lần; ảnh 404 thiếu.
    const missing404 = summary.missing.filter((m) => m.url === `${baseUrl}/khong-co.png`);
    assert.equal(missing404.length, 1);
    assert.equal(missing404[0].source, `Product#${testProductId}.images[1]`);
    assert.ok(missing404[0].reason.includes("404"));
    assert.ok(summary.downloaded >= 1);
    const saved = await readFile(path.join(outDir, `products/${testProductId}/anh-test.png`));
    assert.deepEqual(saved, PNG_1PX);
    const manifest = JSON.parse(await readFile(path.join(outDir, "manifest.json"), "utf8")) as {
      entries: Array<{ source: string; status: string }>;
    };
    assert.equal(
      manifest.entries.find((e) => e.source === `Product#${testProductId}.images[1]`)?.status,
      "missing",
    );
  });
});
