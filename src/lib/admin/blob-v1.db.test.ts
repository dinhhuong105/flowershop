// Harness kiểm V1 — Ảnh sản phẩm từ URL đến Blob thật, end-to-end
// (Đặc tả Ngày 53 §V1; chuẩn bị Ngày 54 P2).
//
// PHẠM VI — ĐỌC KỸ TRƯỚC KHI CHẠY:
// - File này CHỈ chạy phần ghi Blob thật khi môi trường đã có
//   BLOB_READ_WRITE_TOKEN (Henry tự đặt vào .env local, sau khi đã
//   đồng ý dùng một Blob store RIÊNG để thử — KHÔNG dùng token
//   Production). Khi chưa có token, toàn bộ suite SKIP sạch sẽ
//   (1 test pass ghi rõ lý do, exit 0), KHÔNG ghi gì lên Blob,
//   KHÔNG chạm DB.
// - Kết quả trên store thử CHƯA chứng minh cấu hình Production:
//   token Production, store Production và quyền của nó là cấu hình
//   khác; đạt ở đây chỉ chứng minh pipeline (safeFetch →
//   image-pipeline → storage adapter → Blob) chạy đúng.
// - Token KHÔNG BAO GIỜ được hardcode, in ra log, hay ghi ra file
//   bởi harness này: token chỉ đi qua biến môi trường vào SDK
//   @vercel/blob. Log chỉ ghi số lượng URL, tiền tố, mã lỗi đã
//   che — không ghi URL Blob đầy đủ (URL có thể lộ store id).
// - DỌN DẸP (Ngày 55 P1): mọi ảnh pipeline tạo ra nằm dưới
//   `uploads/` (adapter Blob cố định tiền tố này, KHÔNG nhận tiền
//   tố tùy chọn). Harness theo dõi URL qua helper blob-cleanup:
//   mỗi URL hiển thị -d.webp được mở rộng thành cả cặp -d/-t nên
//   bản thu nhỏ không còn sót (lỗi gốc verdict Ngày 54:
//   fetchRowImages chỉ trả saved.url). after() xóa URL đã theo
//   dõi rồi quét lại cả `uploads/` lẫn `e2e-d53/` để bắt phần sót
//   nếu test fail trước khi track — an toàn vì guard đầu đã đảm
//   bảo store trống lúc bắt đầu. Test cuối (V1.9) bắt buộc cả hai
//   tiền tố còn 0 file. Logic theo dõi/xóa/guard được kiểm bằng
//   test mock (src/lib/admin/blob-cleanup.test.ts, không cần token).
// - CHẶN CHẠY NHẦM STORE (Ngày 55 P1): before() liệt kê toàn
//   store (đi hết phân trang) và FAIL rõ ràng, không ghi gì, nếu
//   store đã có bất kỳ file nào — chặn cả trường hợp đặt nhầm
//   token Production đang có dữ liệu.
// - V1.1 (Ngày 55 P2): mở trang sản phẩm THẬT trên server
//   standalone và thấy ảnh hiển thị (không chỉ GET URL Blob).
//   Cần build trước (.next/standalone/server.js); thiếu build thì
//   V1.1 FAIL rõ ràng, không skip. SP import tạo ra ở trạng thái
//   isActive=false/needsReview=true nên harness bật hiển thị cho
//   đúng 3 SP V1.1 của mình (DB test) trước khi mở trang.
// - V1.2–V1.5 (Ngày 55 P2): đi qua import wizard (runImportCsv)
//   và khẳng định không có file mới nào được tải lên (snapshot
//   uploads/ trước/sau). BẪY: fetchRowImages truyền
//   allowLoopbackForTest=true khi đủ cả 2 biến env, nên ca V1.2
//   qua wizard phải TẮT 2 biến đó trong ca rồi khôi phục sau.
// - Chạy: npx tsx --test src/lib/admin/blob-v1.db.test.ts
//   (KHÔNG nối vào `npm test` mặc định — điều phối viên quyết.
//   Cần DB test localhost cho các ca qua import wizard.)
// - Các ca safeFetch-only (chặn SSRF, quá cỡ, HTML giả, 404,
//   timeout) không cần DB nhưng vẫn nằm trong suite LIVE vì chúng
//   là một phần của V1; chúng không ghi gì lên Blob.

process.loadEnvFile(".env");

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { existsSync } from "node:fs";
import http from "node:http";
import { createServer } from "node:net";
import { spawn, type ChildProcess } from "node:child_process";
import sharp from "sharp";
import { del as blobDel, head as blobHead, list as blobList, put as blobPut } from "@vercel/blob";
import { SafeFetchError, safeFetch } from "@/lib/safe-fetch";
import {
  assertBlobStoreEmpty,
  deleteBlobUrls,
  expandImageUrls,
  listAllBlobs,
  snapshotBlobPathnames,
  type BlobStoreClient,
} from "./blob-cleanup";

// Token chỉ đọc MỘT LẦN từ môi trường; không in, không ghi file.
// Chuỗi rỗng / chỉ khoảng trắng = chưa có token → SKIP.
const TOKEN = (process.env.BLOB_READ_WRITE_TOKEN ?? "").trim();
const HAS_TOKEN = TOKEN !== "";

/** Tiền tố file thử trực tiếp trên Blob (đặc tả Ngày 53 V1). */
const E2E_PREFIX = "e2e-d53/";
/** Nguồn import trong DB test, để dọn đúng hàng của harness. */
const SRC = "V1-BLOB";
const CAT_SLUG = "hoa-tuoi";

function blobHostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "(url lỗi)";
  }
}

if (!HAS_TOKEN) {
  // Nhánh SKIP — không import module DB/import (tránh yêu cầu
  // DATABASE_URL), không mở server, không ghi Blob. Exit 0.
  describe("V1 Blob e2e (Ngày 53/54) — SKIP", () => {
    it("chưa có BLOB_READ_WRITE_TOKEN: bỏ qua, không ghi gì lên Blob", () => {
      console.log(
        "[blob-v1] SKIP: chưa có BLOB_READ_WRITE_TOKEN trong môi trường " +
          "(.env local có 0 dòng BLOB). V1 GIỮ NGUYÊN CHƯA KIỂM — chờ Henry " +
          "đồng ý dùng store riêng + tự đặt token vào .env local.",
      );
    });
  });
} else {
  // Nhánh LIVE — chỉ đăng ký khi đã có token. DB test + import
  // wizard được import động trong before() (không import ở đầu
  // file để nhánh SKIP không phụ thuộc DB).
  describe("V1 Blob e2e (Ngày 53/54) — LIVE trên store thử", () => {
    let imp: typeof import("./import-batches");
    let db: typeof import("@/lib/db").db;
    let server: http.Server;
    let port = 0;
    let catId = 0;
    let runId = "";
    // Server standalone phục vụ trang sản phẩm thật (V1.1, Ngày 55
    // P2) — khởi động lười trong V1.1, tắt ở after().
    let standalone: { server: ChildProcess; port: number; base: string } | null = null;
    // Mọi URL Blob pipeline tạo ra (uploads/...) — xóa đúng danh
    // sách này ở test dọn dẹp cuối (adapter không nhận tiền tố).
    // Danh sách đã MỞ RỘNG cả cặp -d/-t qua helper blob-cleanup
    // (Ngày 55 P1) nên bản thu nhỏ không còn sót.
    const createdBlobUrls: string[] = [];
    // File probe trực tiếp dưới e2e-d53/ (xóa + liệt kê lại).
    const probePathnames: string[] = [];
    // Client Blob thật cho helper (SDK @vercel/blob + token env).
    const realBlobClient: BlobStoreClient = {
      list: async (opts) => {
        const res = await blobList({
          prefix: opts.prefix,
          cursor: opts.cursor,
          limit: opts.limit,
          token: TOKEN,
        });
        return {
          blobs: res.blobs.map((b) => ({ pathname: b.pathname, url: b.url })),
          cursor: res.cursor,
        };
      },
      del: async (url) => {
        await blobDel(url, { token: TOKEN });
      },
    };

    const trackUrls = (urls: string[]): void => {
      for (const u of expandImageUrls(urls)) {
        if (u && !createdBlobUrls.includes(u)) createdBlobUrls.push(u);
      }
    };

    /** Ảnh chụp tập pathname dưới uploads/ (so sánh trước/sau). */
    const snapshotUploads = (): Promise<Set<string>> =>
      snapshotBlobPathnames(realBlobClient, "uploads/");

    before(async () => {
      // P1 Ngày 55 — chặn chạy nhầm store: FAIL rõ ràng, không ghi
      // gì, nếu store đã có bất kỳ file nào trước khi bắt đầu.
      await assertBlobStoreEmpty(realBlobClient);
      console.log("[blob-v1] guard: store trống lúc bắt đầu (0 file).");
      const dbHost = (() => {
        try {
          return new URL((process.env.DATABASE_URL ?? "").trim()).hostname;
        } catch {
          return "";
        }
      })();
      if (dbHost !== "localhost" && dbHost !== "127.0.0.1" && dbHost !== "::1") {
        throw new Error(
          `[blob-v1] Từ chối chạy: DATABASE_URL không phải localhost (host: ${dbHost || "(trống)"}).`,
        );
      }
      imp = await import("./import-batches");
      ({ db } = await import("@/lib/db"));
      runId = `${Date.now()}`;

      // Ảnh mẫu sinh bằng sharp (không tải từ internet).
      const jpg = await sharp({
        create: { width: 120, height: 90, channels: 3, background: { r: 200, g: 60, b: 40 } },
      })
        .jpeg()
        .toBuffer();
      const png = await sharp({
        create: { width: 100, height: 80, channels: 3, background: { r: 10, g: 20, b: 30 } },
      })
        .png()
        .toBuffer();
      const webp = await sharp({
        create: { width: 100, height: 80, channels: 3, background: { r: 40, g: 120, b: 200 } },
      })
        .webp()
        .toBuffer();
      // PNG hợp lệ + đệm 0 tới > 3 MB (giới hạn ảnh của safeFetch):
      // magic + IHDR đúng nên qua được kiểm đầu, rồi vượt maxBytes.
      const bigPng = Buffer.concat([png, Buffer.alloc(4 * 1024 * 1024)]);
      const htmlBody = Buffer.from(
        "<!doctype html><html><body>Khong phai anh</body></html>",
        "utf8",
      );

      server = http.createServer((req, res) => {
        if (req.url === "/valid.jpg") {
          res.writeHead(200, { "Content-Type": "image/jpeg" });
          res.end(jpg);
        } else if (req.url === "/valid.png") {
          res.writeHead(200, { "Content-Type": "image/png" });
          res.end(png);
        } else if (req.url === "/valid.webp") {
          res.writeHead(200, { "Content-Type": "image/webp" });
          res.end(webp);
        } else if (req.url === "/fake.jpg") {
          // Content-Type khai image/jpeg nhưng body là HTML.
          res.writeHead(200, { "Content-Type": "image/jpeg" });
          res.end(htmlBody);
        } else if (req.url === "/html.jpg") {
          res.writeHead(200, { "Content-Type": "text/html" });
          res.end(htmlBody);
        } else if (req.url === "/big.png") {
          res.writeHead(200, { "Content-Type": "image/png" });
          res.end(bigPng);
        } else if (req.url === "/redirect-internal") {
          // Chuyển hướng công khai → IP nội bộ (metadata cloud).
          res.writeHead(302, { Location: "http://169.254.169.254/latest/meta-data/" });
          res.end();
        } else if (req.url === "/slow") {
          // Không bao giờ trả lời — để safeFetch timeout cắt.
        } else {
          res.writeHead(404);
          res.end();
        }
      });
      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      port = (server.address() as { port: number }).port;

      // Cờ test-only cho safeFetch tới máy chủ giả loopback (đọc
      // tại thời điểm gọi; VERCEL=1 sẽ ép tắt — xem
      // isLoopbackTestAllowed, Ngày 21 A2).
      process.env.SAFE_FETCH_ALLOW_LOOPBACK = "1";
      process.env.SAFE_FETCH_TEST_MODE = "1";
      delete process.env.VERCEL;

      const cat = await db.category.findUnique({ where: { slug: CAT_SLUG } });
      assert.ok(cat, "cần danh mục seed hoa-tuoi");
      catId = cat.id;
      await db.product.deleteMany({ where: { source: "import", sku: { startsWith: "V1-" } } });
      await db.importBatch.deleteMany({ where: { fileName: { startsWith: "v1-" } } });
    });

    after(async () => {
      delete process.env.SAFE_FETCH_ALLOW_LOOPBACK;
      delete process.env.SAFE_FETCH_TEST_MODE;
      await new Promise<void>((resolve) => {
        server.closeAllConnections?.();
        server.close(() => resolve());
      });
      if (standalone) {
        standalone.server.kill("SIGTERM");
        await sleep(500);
        standalone = null;
      }
      // Best-effort: xóa URL Blob đã theo dõi (helper mở rộng cả
      // cặp -d/-t), rồi QUÉT LẠI cả `uploads/` lẫn `e2e-d53/` để
      // bắt phần sót nếu một test fail trước khi track. Quét này an
      // toàn vì guard đầu đã đảm bảo store trống lúc bắt đầu — mọi
      // file còn lại đều do harness tạo. Không ném lỗi ở after.
      try {
        const res = await deleteBlobUrls(realBlobClient, createdBlobUrls);
        if (res.failed.length > 0) {
          console.log(
            `[blob-v1] after(): ${res.failed.length} URL xóa lỗi, quét tiền tố sẽ thử lại.`,
          );
        }
      } catch {
        // Quét tiền tố bên dưới vẫn chạy.
      }
      for (const prefix of ["uploads/", E2E_PREFIX]) {
        try {
          const leftovers = await listAllBlobs(realBlobClient, prefix);
          for (const b of leftovers) {
            try {
              await blobDel(b.url, { token: TOKEN });
            } catch {
              // Đã mất / không xóa được — ghi nhận ở log dọn dẹp, không fail thêm.
            }
          }
          if (leftovers.length > 0) {
            console.log(
              `[blob-v1] after(): quét ${prefix} thấy ${leftovers.length} file sót, đã xóa best-effort.`,
            );
          }
        } catch {
          // Không liệt kê được — không fail thêm.
        }
      }
      try {
        await db.product.deleteMany({ where: { source: "import", sku: { startsWith: "V1-" } } });
        await db.importBatch.deleteMany({ where: { fileName: { startsWith: "v1-" } } });
      } catch {
        // DB test đã dọn hoặc không tới được — không fail thêm.
      }
    });

    async function runImportCsv(
      fileName: string,
      csv: string,
    ): Promise<{ batchId: number; run: import("./import-batches").RunChunkResult }> {
      const created = await imp.createImportBatch({
        sourceName: SRC,
        kind: "file",
        fileName,
        fileContent: csv,
        createdBy: "blob-v1-harness",
      });
      assert.equal(created.ok, true, created.ok ? "" : created.error);
      if (!created.ok) throw new Error("không tạo được lô import");
      const batch = await imp.getImportBatch(created.batchId);
      assert.ok(batch, "phải đọc lại được lô vừa tạo");
      const saved = await imp.saveImportMapping(
        created.batchId,
        batch.payload.mapping,
        { "Hoa tươi": catId },
        null,
        imp.DEFAULT_PRICE_OPTIONS,
      );
      assert.equal(saved.ok, true, saved.ok ? "" : saved.error);
      const rights = await imp.confirmImportRights(created.batchId, true, SRC);
      assert.equal(rights.ok, true, rights.ok ? "" : rights.error);
      const run = await imp.runImportChunk(created.batchId);
      assert.equal(run.ok, true, run.ok ? "" : run.error);
      return { batchId: created.batchId, run };
    }

    function sleep(ms: number): Promise<void> {
      return new Promise((r) => setTimeout(r, ms));
    }

    async function pickFreePort(): Promise<number> {
      return new Promise((resolve, reject) => {
        const probe = createServer();
        probe.once("error", reject);
        probe.listen(0, "127.0.0.1", () => {
          const p = (probe.address() as { port: number }).port;
          probe.close(() => resolve(p));
        });
      });
    }

    // Khởi động server standalone từ build hiện có (mẫu
    // bulk-toggle-auth.db.test.ts) và trả base URL. THIẾU BUILD thì
    // NÉM LỖI RÕ RÀNG — V1.1 FAIL thay vì skip lặng lẽ (Ngày 55 P2).
    async function ensureStandalone(): Promise<string> {
      if (standalone) return standalone.base;
      if (!existsSync(".next/standalone/server.js")) {
        throw new Error(
          "[blob-v1] V1.1 cần build standalone (.next/standalone/server.js) — " +
            "chạy `npm run build` trước. Không skip: chưa có build thì chưa chứng minh được ảnh hiện ở trang thật.",
        );
      }
      const PORT = await pickFreePort();
      const BASE = `http://127.0.0.1:${PORT}`;
      let childStderr = "";
      let childExit: { code: number | null; signal: NodeJS.Signals | null } | null = null;
      const child = spawn(
        process.execPath,
        ["--env-file=.env", ".next/standalone/server.js"],
        {
          cwd: process.cwd(),
          env: { ...process.env, PORT: String(PORT), HOSTNAME: "127.0.0.1" },
          stdio: ["ignore", "ignore", "pipe"],
        },
      );
      child.stderr?.on("data", (chunk: Buffer) => {
        childStderr += chunk.toString();
        if (childStderr.length > 8192) childStderr = childStderr.slice(-8192);
      });
      child.once("exit", (code, signal) => {
        childExit = { code, signal };
      });
      child.once("error", (err) => {
        childStderr += `spawn error: ${err.message}\n`;
        childExit ??= { code: null, signal: null };
      });
      const failIfExited = (): void => {
        if (!childExit) return;
        throw new Error(
          `server standalone thoát sớm trên cổng ${PORT} ` +
            `(code=${childExit.code}, signal=${childExit.signal})` +
            (childStderr.trim() ? ` — stderr: ${childStderr.trim()}` : " — không có stderr"),
        );
      };
      const deadline = Date.now() + 30_000;
      for (;;) {
        failIfExited();
        let ready = false;
        try {
          const res = await fetch(`${BASE}/`);
          if (res.ok && (res.headers.get("content-type") ?? "").includes("text/html")) ready = true;
        } catch {
          // Chưa lên — thử lại.
        }
        if (ready) break;
        failIfExited();
        if (Date.now() > deadline) throw new Error("server standalone không lên trong 30s");
        await sleep(500);
      }
      standalone = { server: child, port: PORT, base: BASE };
      return BASE;
    }

    it("V1.1: URL ảnh JPG, PNG, WebP hợp lệ qua import wizard → ảnh nằm trên Blob, HIỆN Ở TRANG SẢN PHẨM THẬT", async () => {
      const csv = [
        "sku,name,price,category,imageUrls",
        `V1-JPG,Bó Hoa V1 JPG,150000,Hoa tươi,http://127.0.0.1:${port}/valid.jpg`,
        `V1-PNG,Bó Hoa V1 PNG,150000,Hoa tươi,http://127.0.0.1:${port}/valid.png`,
        `V1-WEBP,Bó Hoa V1 WebP,150000,Hoa tươi,http://127.0.0.1:${port}/valid.webp`,
      ].join("\n");
      const { run } = await runImportCsv("v1-valid.csv", csv);
      assert.equal(run.ok, true);
      if (!run.ok) throw new Error("lô import lỗi");
      assert.equal(run.done, true, "lô 3 dòng phải chạy xong trong 1 khối");
      assert.equal(run.created, 3, `phải tạo 3 sản phẩm, thực tế created=${run.created} errors=${run.errors}`);
      const products = await db.product.findMany({
        where: { source: "import", sku: { in: ["V1-JPG", "V1-PNG", "V1-WEBP"] } },
        select: { sku: true, slug: true, images: true },
        orderBy: { sku: "asc" },
      });
      assert.equal(products.length, 3);
      for (const p of products) {
        assert.ok(p.images.length >= 1, `${p.sku} phải có ít nhất 1 ảnh`);
        for (const u of p.images) {
          assert.match(u, /blob\.vercel-storage\.com/i, `${p.sku}: ảnh phải là URL Blob, nhận host ${blobHostOf(u)}`);
        }
        trackUrls(p.images);
        // Ảnh hiện đúng ở trang sản phẩm: kiểm ở mức phục vụ được —
        // GET URL Blob công khai phải 200 + Content-Type image/*.
        for (const u of p.images) {
          const res = await fetch(u);
          assert.equal(res.status, 200, `${p.sku}: GET ảnh Blob phải 200`);
          assert.match(res.headers.get("content-type") ?? "", /^image\//, `${p.sku}: Content-Type phải là image/*`);
          await res.arrayBuffer();
        }
      }
      // Ngày 55 P2 — MỞ TRANG SẢN PHẨM THẬT, không chỉ GET URL Blob:
      // SP import tạo ra ở trạng thái isActive=false/needsReview=true
      // (ẩn khỏi shop) nên bật hiển thị cho đúng 3 SP V1.1 của mình
      // (DB test) rồi GET /hoa-tuoi/<slug> trên server standalone
      // và khẳng định URL ảnh Blob xuất hiện trong HTML (Gallery
      // render <img src="..."> cho ảnh chính).
      const base = await ensureStandalone();
      await db.product.updateMany({
        where: { source: "import", sku: { in: ["V1-JPG", "V1-PNG", "V1-WEBP"] } },
        data: { isActive: true, needsReview: false },
      });
      for (const p of products) {
        const pageRes = await fetch(`${base}/${CAT_SLUG}/${p.slug}`);
        assert.equal(pageRes.status, 200, `${p.sku}: GET /${CAT_SLUG}/${p.slug} phải 200, nhận ${pageRes.status}`);
        assert.match(
          pageRes.headers.get("content-type") ?? "",
          /text\/html/,
          `${p.sku}: trang sản phẩm phải trả text/html`,
        );
        const html = await pageRes.text();
        for (const u of p.images) {
          assert.ok(
            html.includes(u),
            `${p.sku}: trang sản phẩm phải chứa URL ảnh Blob ${blobHostOf(u)} trong HTML (ảnh hiển thị thật)`,
          );
        }
      }
      console.log(`[blob-v1] V1.1: 3 SP tạo, ${createdBlobUrls.length} URL Blob đã GET 200 (host: ${blobHostOf(createdBlobUrls[0] ?? "")}); cả 3 trang /${CAT_SLUG}/<slug> đều 200 và chứa URL ảnh Blob trong HTML.`);
    });

    it("V1.2: URL trỏ localhost / IP nội bộ / 169.254.169.254 bị từ chối QUA WIZARD, không tải lên", async () => {
      // (a) Trực tiếp: safeFetch chặn khi không có cờ loopback.
      const bad = [
        `http://localhost:${port}/valid.png`,
        `http://127.0.0.1:${port}/valid.png`,
        "http://10.0.0.5/x.png",
        "http://192.168.1.1/x.png",
        "http://169.254.169.254/latest/meta-data/",
      ];
      for (const url of bad) {
        await assert.rejects(
          () => safeFetch(url, { kind: "image" }),
          (err: unknown) =>
            err instanceof SafeFetchError && err.code === "blocked",
          `URL ${url} phải bị chặn (blocked)`,
        );
      }
      // (b) Qua import wizard — BẪY (Ngày 55 P2): fetchRowImages
      // truyền allowLoopbackForTest=true khi đủ cả 2 biến env, nên
      // trong ca này phải TẮT 2 biến đó (khôi phục ở finally) thì
      // wizard mới chặn localhost/127.0.0.1 như production.
      const beforeSet = await snapshotUploads();
      const savedAllow = process.env.SAFE_FETCH_ALLOW_LOOPBACK;
      const savedTest = process.env.SAFE_FETCH_TEST_MODE;
      try {
        delete process.env.SAFE_FETCH_ALLOW_LOOPBACK;
        delete process.env.SAFE_FETCH_TEST_MODE;
        const csv = [
          "sku,name,price,category,imageUrls",
          `V1-BLOCK-LOCAL,Bó Hoa V1 Chặn Local,150000,Hoa tươi,http://localhost:${port}/valid.png`,
          `V1-BLOCK-127,Bó Hoa V1 Chặn 127,150000,Hoa tươi,http://127.0.0.1:${port}/valid.png`,
          "V1-BLOCK-10,Bó Hoa V1 Chặn 10,150000,Hoa tươi,http://10.0.0.5/x.png",
          "V1-BLOCK-192,Bó Hoa V1 Chặn 192,150000,Hoa tươi,http://192.168.1.1/x.png",
          "V1-BLOCK-169,Bó Hoa V1 Chặn 169,150000,Hoa tươi,http://169.254.169.254/latest/meta-data/",
        ].join("\n");
        const { run } = await runImportCsv("v1-blocked.csv", csv);
        assert.equal(run.ok, true);
        if (!run.ok) throw new Error("lô import lỗi");
        assert.equal(run.created, 5, `5 dòng xấu vẫn tạo SP (thiếu ảnh), thực tế created=${run.created}`);
        assert.ok(run.errors >= 5, `mỗi dòng xấu phải tính 1 lỗi ảnh, thực tế errors=${run.errors}`);
        const blocked = await db.product.findMany({
          where: { source: "import", sku: { startsWith: "V1-BLOCK-" } },
          select: { sku: true, images: true },
        });
        assert.equal(blocked.length, 5);
        for (const p of blocked) {
          assert.equal(p.images.length, 0, `${p.sku} không được có ảnh`);
        }
      } finally {
        if (savedAllow !== undefined) process.env.SAFE_FETCH_ALLOW_LOOPBACK = savedAllow;
        else delete process.env.SAFE_FETCH_ALLOW_LOOPBACK;
        if (savedTest !== undefined) process.env.SAFE_FETCH_TEST_MODE = savedTest;
        else delete process.env.SAFE_FETCH_TEST_MODE;
      }
      const afterSet = await snapshotUploads();
      assert.deepEqual(
        afterSet,
        beforeSet,
        "wizard chặn localhost/IP nội bộ: không được tải file mới lên uploads/",
      );
      console.log(`[blob-v1] V1.2: ${bad.length} URL nội bộ/đặc dụng đều bị chặn trực tiếp; qua wizard: 5 SP tạo thiếu ảnh, errors>=5, snapshot uploads/ không đổi.`);
    });

    it("V1.3: URL chuyển hướng sang IP nội bộ bị từ chối QUA WIZARD, không tải lên", async () => {
      // (a) Trực tiếp: máy chủ giả local trả 302 → 169.254.169.254.
      // Bước đầu được phép nhờ cờ loopback test-only; bước redirect
      // kiểm lại toàn bộ quy tắc nên 169.254/16 vẫn bị chặn.
      await assert.rejects(
        () =>
          safeFetch(`http://127.0.0.1:${port}/redirect-internal`, {
            kind: "image",
            allowLoopbackForTest: true,
          }),
        (err: unknown) =>
          err instanceof SafeFetchError && err.code === "blocked",
        "redirect sang 169.254.169.254 phải bị chặn (blocked)",
      );
      // (b) Qua import wizard (cờ loopback BẬT để tới được máy chủ
      // giả ở bước đầu; bước redirect vẫn bị chặn như (a)).
      const beforeSet = await snapshotUploads();
      const csv = [
        "sku,name,price,category,imageUrls",
        `V1-REDIR,Bó Hoa V1 Chuyển Hướng,150000,Hoa tươi,http://127.0.0.1:${port}/redirect-internal`,
      ].join("\n");
      const { run } = await runImportCsv("v1-redirect.csv", csv);
      assert.equal(run.ok, true);
      if (!run.ok) throw new Error("lô import lỗi");
      assert.equal(run.created, 1, `dòng redirect vẫn tạo SP (thiếu ảnh), thực tế created=${run.created}`);
      assert.ok(run.errors >= 1, `dòng redirect phải tính lỗi, thực tế errors=${run.errors}`);
      const p = await db.product.findFirst({
        where: { source: "import", sku: "V1-REDIR" },
        select: { images: true },
      });
      assert.ok(p, "phải tạo được SP V1-REDIR");
      assert.equal(p.images.length, 0, "SP redirect không được có ảnh");
      const afterSet = await snapshotUploads();
      assert.deepEqual(afterSet, beforeSet, "redirect bị chặn: không được tải file mới lên uploads/");
      console.log("[blob-v1] V1.3: redirect sang IP nội bộ bị chặn trực tiếp và qua wizard; snapshot uploads/ không đổi.");
    });

    it("V1.4: file vượt giới hạn dung lượng bị từ chối QUA WIZARD, không tải lên", async () => {
      // (a) Trực tiếp.
      await assert.rejects(
        () =>
          safeFetch(`http://127.0.0.1:${port}/big.png`, {
            kind: "image",
            allowLoopbackForTest: true,
          }),
        (err: unknown) =>
          err instanceof SafeFetchError &&
          err.code === "too_large" &&
          /vượt giới hạn/.test(err.message),
        "ảnh > 3 MB phải lỗi too_large với thông báo rõ",
      );
      // (b) Qua import wizard.
      const beforeSet = await snapshotUploads();
      const csv = [
        "sku,name,price,category,imageUrls",
        `V1-BIG,Bó Hoa V1 Quá Cỡ,150000,Hoa tươi,http://127.0.0.1:${port}/big.png`,
      ].join("\n");
      const { run } = await runImportCsv("v1-oversize.csv", csv);
      assert.equal(run.ok, true);
      if (!run.ok) throw new Error("lô import lỗi");
      assert.equal(run.created, 1, `dòng quá cỡ vẫn tạo SP (thiếu ảnh), thực tế created=${run.created}`);
      assert.ok(run.errors >= 1, `dòng quá cỡ phải tính lỗi, thực tế errors=${run.errors}`);
      const p = await db.product.findFirst({
        where: { source: "import", sku: "V1-BIG" },
        select: { images: true },
      });
      assert.ok(p, "phải tạo được SP V1-BIG");
      assert.equal(p.images.length, 0, "SP quá cỡ không được có ảnh");
      const afterSet = await snapshotUploads();
      assert.deepEqual(afterSet, beforeSet, "ảnh quá cỡ: không được tải file mới lên uploads/");
      console.log("[blob-v1] V1.4: ảnh > 3 MB bị từ chối trực tiếp và qua wizard (too_large, có dòng lỗi rõ); snapshot uploads/ không đổi.");
    });

    it("V1.5: HTML giả đuôi .jpg bị từ chối QUA WIZARD, không tải lên", async () => {
      // (a) Trực tiếp, cả khi khai image/jpeg lẫn text/html.
      for (const path of ["/fake.jpg", "/html.jpg"]) {
        await assert.rejects(
          () =>
            safeFetch(`http://127.0.0.1:${port}${path}`, {
              kind: "image",
              allowLoopbackForTest: true,
            }),
          (err: unknown) =>
            err instanceof SafeFetchError && err.code === "bad_content_type",
          `${path} phải lỗi bad_content_type`,
        );
      }
      // (b) Qua import wizard.
      const beforeSet = await snapshotUploads();
      const csv = [
        "sku,name,price,category,imageUrls",
        `V1-FAKE,Bó Hoa V1 Giả JPG,150000,Hoa tươi,http://127.0.0.1:${port}/fake.jpg`,
        `V1-HTML,Bó Hoa V1 Giả HTML,150000,Hoa tươi,http://127.0.0.1:${port}/html.jpg`,
      ].join("\n");
      const { run } = await runImportCsv("v1-fake-html.csv", csv);
      assert.equal(run.ok, true);
      if (!run.ok) throw new Error("lô import lỗi");
      assert.equal(run.created, 2, `2 dòng giả vẫn tạo SP (thiếu ảnh), thực tế created=${run.created}`);
      assert.ok(run.errors >= 2, `mỗi dòng giả phải tính 1 lỗi, thực tế errors=${run.errors}`);
      const fakes = await db.product.findMany({
        where: { source: "import", sku: { in: ["V1-FAKE", "V1-HTML"] } },
        select: { sku: true, images: true },
      });
      assert.equal(fakes.length, 2);
      for (const p of fakes) {
        assert.equal(p.images.length, 0, `${p.sku} không được có ảnh`);
      }
      const afterSet = await snapshotUploads();
      assert.deepEqual(afterSet, beforeSet, "HTML giả: không được tải file mới lên uploads/");
      console.log("[blob-v1] V1.5: HTML giả .jpg bị từ chối trực tiếp (cả 2 dạng khai báo) và qua wizard; snapshot uploads/ không đổi.");
    });

    it("V1.6: URL 404 hoặc quá thời gian chờ → dòng đó lỗi, các dòng khác vẫn xử lý", async () => {
      await assert.rejects(
        () =>
          safeFetch(`http://127.0.0.1:${port}/missing.png`, {
            kind: "image",
            allowLoopbackForTest: true,
          }),
        (err: unknown) =>
          err instanceof SafeFetchError &&
          err.code === "network" &&
          /404/.test(err.message),
        "URL 404 phải lỗi network HTTP 404",
      );
      await assert.rejects(
        () =>
          safeFetch(`http://127.0.0.1:${port}/slow`, {
            kind: "image",
            allowLoopbackForTest: true,
            timeoutMs: 800,
          }),
        (err: unknown) =>
          err instanceof SafeFetchError && err.code === "timeout",
        "URL treo phải lỗi timeout",
      );
      // Qua import wizard: 1 dòng tốt + 1 dòng 404.
      const csv = [
        "sku,name,price,category,imageUrls",
        `V1-MIX-OK,Bó Hoa V1 Trộn Tốt,150000,Hoa tươi,http://127.0.0.1:${port}/valid.png`,
        `V1-MIX-404,Bó Hoa V1 Trộn 404,150000,Hoa tươi,http://127.0.0.1:${port}/missing.png`,
      ].join("\n");
      const { run } = await runImportCsv("v1-mixed.csv", csv);
      assert.equal(run.ok, true);
      if (!run.ok) throw new Error("lô import lỗi");
      assert.ok(run.errors >= 1, `phải có ít nhất 1 dòng lỗi, thực tế errors=${run.errors}`);
      const okProduct = await db.product.findFirst({
        where: { source: "import", sku: "V1-MIX-OK" },
        select: { sku: true, images: true },
      });
      assert.ok(okProduct, "dòng tốt vẫn phải tạo sản phẩm");
      assert.ok((okProduct.images ?? []).length >= 1, "dòng tốt phải có ảnh Blob");
      trackUrls(okProduct.images ?? []);
      console.log(
        `[blob-v1] V1.6: 404/timeout lỗi đúng mã; lô trộn: created=${run.created} errors=${run.errors} — dòng tốt vẫn có ảnh Blob.`,
      );
    });

    it("V1.7: chạy lại cùng file import — ghi nhận có tạo sản phẩm/ảnh trùng không", async () => {
      const csv = [
        "sku,name,price,category,imageUrls",
        `V1-DUP,Bó Hoa V1 Chạy Lại,150000,Hoa tươi,http://127.0.0.1:${port}/valid.png`,
      ].join("\n");
      const first = await runImportCsv("v1-rerun.csv", csv);
      assert.equal(first.run.ok, true);
      if (!first.run.ok) throw new Error("lần chạy 1 lỗi");
      const countAfterFirst = await db.product.count({
        where: { source: "import", sku: "V1-DUP" },
      });
      const second = await runImportCsv("v1-rerun.csv", csv);
      assert.equal(second.run.ok, true, "chạy lại phải hoàn tất không crash");
      if (!second.run.ok) throw new Error("lần chạy 2 lỗi");
      const countAfterSecond = await db.product.count({
        where: { source: "import", sku: "V1-DUP" },
      });
      const dupProduct = await db.product.findFirst({
        where: { source: "import", sku: "V1-DUP" },
        select: { images: true },
      });
      if (dupProduct) trackUrls(dupProduct.images ?? []);
      // GHI NHẬN (không khẳng định trước hành vi dedup của code):
      // trùng = số SP cùng SKU tăng; không trùng = cập nhật/bỏ qua.
      console.log(
        `[blob-v1] V1.7: chạy lại cùng file — lần 1: created=${first.run.created} updated=${first.run.updated} skipped=${first.run.skipped} errors=${first.run.errors} (SP cùng SKU: ${countAfterFirst}); ` +
          `lần 2: created=${second.run.created} updated=${second.run.updated} skipped=${second.run.skipped} errors=${second.run.errors} (SP cùng SKU: ${countAfterSecond}); ` +
          `KẾT LUẬN: ${countAfterSecond > countAfterFirst ? "CÓ TẠO SẢN PHẨM TRÙNG" : "KHÔNG TẠO SẢN PHẨM TRÙNG (cập nhật/bỏ qua)"}.`,
      );
      assert.ok(countAfterSecond >= 1, "phải còn ít nhất 1 SP sau 2 lần chạy");
    });

    it("V1.8: ghi/xóa trực tiếp dưới tiền tố e2e-d53/ — liệt kê lại còn 0", async () => {
      const probe = `${E2E_PREFIX}${runId}/probe.webp`;
      const body = await sharp({
        create: { width: 40, height: 30, channels: 3, background: { r: 9, g: 9, b: 9 } },
      })
        .webp()
        .toBuffer();
      const putRes = await blobPut(probe, body, {
        access: "public",
        contentType: "image/webp",
        addRandomSuffix: false,
        allowOverwrite: true,
        token: TOKEN,
      });
      probePathnames.push(putRes.url);
      const listed = await blobList({ prefix: E2E_PREFIX, token: TOKEN });
      assert.ok(
        listed.blobs.some((b) => b.pathname === probe),
        "file probe phải xuất hiện khi liệt kê e2e-d53/",
      );
      console.log(`[blob-v1] V1.8: đã ghi probe dưới ${E2E_PREFIX} (liệt kê thấy 1 file).`);
    });

    it("V1.9 (cuối): xóa sạch mọi file thử rồi liệt kê lại để xác nhận còn 0", async () => {
      // Xóa file probe e2e-d53/ + mọi URL Blob pipeline đã tạo.
      // createdBlobUrls đã mở rộng cả cặp -d/-t (Ngày 55 P1) nên
      // bản thu nhỏ cũng bị xóa, không chỉ bản hiển thị.
      for (const u of probePathnames) {
        await blobDel(u, { token: TOKEN });
      }
      for (const u of createdBlobUrls) {
        await blobDel(u, { token: TOKEN });
      }
      // Ngày 55 P1: bắt buộc CẢ HAI tiền tố còn 0 — liệt kê
      // uploads/ sẽ bắt được bản -t sót nếu trackUrls bỏ sót.
      const remainingUploads = await listAllBlobs(realBlobClient, "uploads/");
      assert.equal(
        remainingUploads.length,
        0,
        `tiền tố uploads/ phải còn 0 file sau khi xóa, thực tế còn ${remainingUploads.length}: ${remainingUploads.slice(0, 5).map((b) => b.pathname).join(", ")}`,
      );
      const remaining = await blobList({ prefix: E2E_PREFIX, token: TOKEN });
      assert.equal(
        remaining.blobs.length,
        0,
        `tiền tố ${E2E_PREFIX} phải còn 0 file sau khi xóa, thực tế còn ${remaining.blobs.length}`,
      );
      // Xác nhận từng URL pipeline đã xóa: head() phải báo không còn.
      for (const u of createdBlobUrls) {
        await assert.rejects(() => blobHead(u, { token: TOKEN }), "URL Blob đã xóa phải không còn head được");
      }
      console.log(
        `[blob-v1] V1.9: đã xóa ${probePathnames.length} file probe + ${createdBlobUrls.length} URL Blob pipeline (cả -d lẫn -t); ` +
          `liệt kê lại uploads/ còn 0 và ${E2E_PREFIX} còn 0; head() từng URL pipeline đều báo không còn.`,
      );
      createdBlobUrls.length = 0;
      probePathnames.length = 0;
    });
  });
}
