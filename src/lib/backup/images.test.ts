// Unit test cho backup:images (Ngày 27 Phần E) — không cần DB.
// Máy chủ HTTP giả local (node:http), KHÔNG gọi mạng ngoài.

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it, before, after } from "node:test";
import {
  classifyImageUrl,
  collectImageReferences,
  collectImageReferencesFromTables,
  downloadImageReferences,
  safeFileNameFromUrl,
  type ImageReference,
} from "./images";
import { decryptBackup, encryptBackupPayload } from "./index";

const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

let server: Server;
let baseUrl = "";

before(async () => {
  server = createServer((req, res) => {
    if (req.url === "/anh.png") {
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
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("classifyImageUrl", () => {
  it("http(s) → remote; //host → remote https; /… → local; khác → invalid", () => {
    assert.deepEqual(classifyImageUrl("https://cdn.example/a.png"), {
      kind: "remote",
      url: "https://cdn.example/a.png",
    });
    assert.deepEqual(classifyImageUrl("//cdn.example/a.png"), {
      kind: "remote",
      url: "https://cdn.example/a.png",
    });
    assert.deepEqual(classifyImageUrl("/uploads/abc.jpg"), {
      kind: "local",
      pathname: "/uploads/abc.jpg",
    });
    assert.equal(classifyImageUrl("").kind, "invalid");
    assert.equal(classifyImageUrl("data:image/png;base64,xxx").kind, "invalid");
    assert.equal(classifyImageUrl("/../etc/passwd").kind, "invalid");
  });
});

describe("safeFileNameFromUrl", () => {
  it("lấy basename, bỏ query, thay ký tự lạ", () => {
    assert.equal(safeFileNameFromUrl("https://x/a-b_c.png?v=1"), "a-b_c.png");
    assert.equal(safeFileNameFromUrl("https://x/"), "image");
  });
});

describe("collectImageReferences", () => {
  it("liệt kê đủ 5 nguồn; bỏ qua rỗng/null; thêm bản thu nhỏ -t của ảnh -d", async () => {
    const stub = {
      product: {
        findMany: async () => [
          { id: 1, images: [`${baseUrl}/anh.png`, "https://cdn.example/a-d.webp", ""] },
          { id: 2, images: [] },
        ],
      },
      category: { findMany: async () => [{ id: 3, coverImage: "/images/cat.jpg" }, { id: 4, coverImage: null }] },
      newsArticle: { findMany: async () => [{ id: 5, coverImage: "" }] },
      orderItem: { findMany: async () => [{ id: 6, image: `${baseUrl}/anh.png` }] },
      siteSetting: {
        findMany: async () => [
          { key: "general.logo", value: "https://cdn.example/logo.png" },
          { key: "seo.defaultOgImage", value: "" },
        ],
      },
    };
    const refs = await collectImageReferences(stub as never);
    const sources = refs.map((r) => r.source);
    assert.ok(sources.includes("Product#1.images[0]"));
    assert.ok(sources.includes("Product#1.images[1]"));
    // Ảnh -d.webp có thêm bản thu nhỏ -t.webp (derived).
    assert.ok(sources.includes("Product#1.images[1] (bản thu nhỏ)"));
    assert.ok(refs.find((r) => r.source.includes("bản thu nhỏ"))?.derived);
    assert.ok(refs.find((r) => r.source.includes("bản thu nhỏ"))?.url.endsWith("-t.webp"));
    assert.ok(sources.includes("Category#3.coverImage"));
    assert.ok(sources.includes("OrderItem#6.image"));
    assert.ok(sources.includes("SiteSetting:general.logo"));
    // Rỗng/null bị bỏ: không có NewsArticle, không có Category#4, không có OgImage trống.
    assert.equal(refs.filter((r) => r.source.startsWith("NewsArticle")).length, 0);
    assert.equal(refs.filter((r) => r.source.startsWith("Category#4")).length, 0);
    assert.equal(refs.length, 6);
  });
});

describe("collectImageReferencesFromTables (Ngày 28 E)", () => {
  it("lấy đủ 5 nguồn từ các bảng trong tệp sao lưu, không cần DB", async () => {
    const savedKey = process.env.BACKUP_ENCRYPTION_KEY;
    const savedAuth = process.env.AUTH_ENCRYPTION_KEY;
    process.env.BACKUP_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    process.env.AUTH_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    try {
      const { buffer } = encryptBackupPayload(
        {
          Product: [
            { id: 1, images: [`${baseUrl}/anh.png`, "https://cdn.example/a-d.webp", ""] },
            { id: 2, images: [] },
          ],
          Category: [
            { id: 3, coverImage: "/images/cat.jpg" },
            { id: 4, coverImage: null },
          ],
          NewsArticle: [{ id: 5, coverImage: "" }],
          OrderItem: [{ id: 6, image: `${baseUrl}/anh.png` }],
          SiteSetting: [
            { key: "general.logo", value: "https://cdn.example/logo.png" },
            { key: "seo.defaultOgImage", value: "" },
          ],
        },
        "m1",
      );
      const { tables } = decryptBackup(buffer);
      const refs = collectImageReferencesFromTables(tables);
      const sources = refs.map((r) => r.source);
      assert.ok(sources.includes("Product#1.images[0]"));
      assert.ok(sources.includes("Product#1.images[1]"));
      assert.ok(sources.includes("Product#1.images[1] (bản thu nhỏ)"));
      assert.ok(refs.find((r) => r.source.includes("bản thu nhỏ"))?.derived);
      assert.ok(sources.includes("Category#3.coverImage"));
      assert.ok(sources.includes("OrderItem#6.image"));
      assert.ok(sources.includes("SiteSetting:general.logo"));
      assert.equal(refs.filter((r) => r.source.startsWith("NewsArticle")).length, 0);
      assert.equal(refs.filter((r) => r.source.startsWith("Category#4")).length, 0);
      assert.equal(refs.length, 6);
    } finally {
      if (savedKey === undefined) delete process.env.BACKUP_ENCRYPTION_KEY;
      else process.env.BACKUP_ENCRYPTION_KEY = savedKey;
      if (savedAuth === undefined) delete process.env.AUTH_ENCRYPTION_KEY;
      else process.env.AUTH_ENCRYPTION_KEY = savedAuth;
    }
  });
});

describe("downloadImageReferences", () => {
  it("tải được ảnh remote + local; URL trùng chỉ tải 1 lần; ghi manifest", async () => {
    const outDir = await mkdtemp(path.join(tmpdir(), "backup-images-"));
    const publicDir = await mkdtemp(path.join(tmpdir(), "public-"));
    const { writeFile, mkdir } = await import("node:fs/promises");
    await mkdir(path.join(publicDir, "images"), { recursive: true });
    await writeFile(path.join(publicDir, "images", "local.png"), PNG_1PX);
    const refs: ImageReference[] = [
      { source: "Product#1.images[0]", url: `${baseUrl}/anh.png`, dir: "products/1" },
      { source: "OrderItem#2.image", url: `${baseUrl}/anh.png`, dir: "order-items/2" },
      { source: "Category#3.coverImage", url: "/images/local.png", dir: "categories/3" },
    ];
    try {
      const summary = await downloadImageReferences(refs, {
        outDir,
        publicDir,
        // Máy chủ giả chạy loopback: chỉ test mới được bật cờ này.
        allowLoopbackForTest: true,
      });
      assert.equal(summary.totalReferences, 3);
      assert.equal(summary.uniqueUrls, 2);
      assert.equal(summary.downloaded, 2);
      assert.equal(summary.missing.length, 0);
      // Hai ref cùng URL trỏ chung một file (của ref đầu tiên).
      const manifest = JSON.parse(await readFile(path.join(outDir, "manifest.json"), "utf8")) as {
        entries: Array<{ source: string; file?: string; status: string }>;
      };
      const bySource = new Map(manifest.entries.map((e) => [e.source, e]));
      assert.equal(bySource.get("Product#1.images[0]")?.file, "products/1/anh.png");
      assert.equal(bySource.get("OrderItem#2.image")?.file, "products/1/anh.png");
      assert.equal(bySource.get("Category#3.coverImage")?.file, "categories/3/local.png");
      assert.deepEqual(await readFile(path.join(outDir, "products/1/anh.png")), PNG_1PX);
    } finally {
      await rm(outDir, { recursive: true, force: true });
      await rm(publicDir, { recursive: true, force: true });
    }
  });

  it("ảnh thiếu (404 / file local không có / URL lạ) được báo, ảnh còn lại vẫn tải", async () => {
    const outDir = await mkdtemp(path.join(tmpdir(), "backup-images-"));
    const publicDir = await mkdtemp(path.join(tmpdir(), "public-"));
    const refs: ImageReference[] = [
      { source: "Product#1.images[0]", url: `${baseUrl}/anh.png`, dir: "products/1" },
      { source: "Product#1.images[1]", url: `${baseUrl}/khong-co.png`, dir: "products/1" },
      { source: "Category#3.coverImage", url: "/images/khong-co.png", dir: "categories/3" },
      { source: "SiteSetting:general.logo", url: "data:image/png;base64,xxx", dir: "settings/general-logo" },
    ];
    try {
      const summary = await downloadImageReferences(refs, {
        outDir,
        publicDir,
        // Máy chủ giả chạy loopback: chỉ test mới được bật cờ này.
        allowLoopbackForTest: true,
      });
      assert.equal(summary.downloaded, 1);
      assert.equal(summary.missing.length, 3);
      const missingSources = summary.missing.map((m) => m.source);
      assert.ok(missingSources.includes("Product#1.images[1]"));
      assert.ok(missingSources.includes("Category#3.coverImage"));
      assert.ok(missingSources.includes("SiteSetting:general.logo"));
      assert.ok(summary.missing.find((m) => m.source === "Product#1.images[1]")?.reason.includes("404"));
    } finally {
      await rm(outDir, { recursive: true, force: true });
      await rm(publicDir, { recursive: true, force: true });
    }
  });

  it("hồi quy SSRF (Ngày 27 kiểm độc lập): mặc định KHÔNG tải URL loopback/metadata", async () => {
    const outDir = await mkdtemp(path.join(tmpdir(), "backup-images-"));
    const publicDir = await mkdtemp(path.join(tmpdir(), "public-"));
    const refs: ImageReference[] = [
      { source: "Product#1.images[0]", url: `${baseUrl}/anh.png`, dir: "products/1" },
      { source: "Product#1.images[1]", url: "http://169.254.169.254/latest/meta-data/", dir: "products/1" },
    ];
    try {
      // KHÔNG bật allowLoopbackForTest: đường mặc định phải chặn cả hai
      // trước khi kết nối (không tải được byte nào từ máy chủ giả).
      const summary = await downloadImageReferences(refs, { outDir, publicDir });
      assert.equal(summary.downloaded, 0);
      assert.equal(summary.missing.length, 2);
      assert.ok(summary.missing.every((m) => m.reason.includes("bị chặn")));
    } finally {
      await rm(outDir, { recursive: true, force: true });
      await rm(publicDir, { recursive: true, force: true });
    }
  });
});
