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
// - DỌN DẸP: mọi ảnh pipeline tạo ra nằm dưới `uploads/` (adapter
//   Blob cố định tiền tố này, KHÔNG nhận tiền tố tùy chọn) nên
//   harness ghi danh sách URL đã tạo và xóa đúng danh sách đó
//   (đúng điều khoản dự phòng của đặc tả Ngày 53 V1). Riêng file
//   probe trực tiếp dùng tiền tố `e2e-d53/`; test cuối liệt kê lại
//   tiền tố này và bắt buộc còn 0 file. after() dọn best-effort
//   phần còn sót nếu một test giữa chừng fail.
// - Chạy: npx tsx --test src/lib/admin/blob-v1.db.test.ts
//   (KHÔNG nối vào `npm test` mặc định — điều phối viên quyết.
//   Cần DB test localhost cho các ca qua import wizard.)
// - Các ca safeFetch-only (chặn SSRF, quá cỡ, HTML giả, 404,
//   timeout) không cần DB nhưng vẫn nằm trong suite LIVE vì chúng
//   là một phần của V1; chúng không ghi gì lên Blob.

process.loadEnvFile(".env");

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import http from "node:http";
import sharp from "sharp";
import { del as blobDel, head as blobHead, list as blobList, put as blobPut } from "@vercel/blob";
import { SafeFetchError, safeFetch } from "@/lib/safe-fetch";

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
    // Mọi URL Blob pipeline tạo ra (uploads/...) — xóa đúng danh
    // sách này ở test dọn dẹp cuối (adapter không nhận tiền tố).
    const createdBlobUrls: string[] = [];
    // File probe trực tiếp dưới e2e-d53/ (xóa + liệt kê lại).
    const probePathnames: string[] = [];

    const trackUrls = (urls: string[]): void => {
      for (const u of urls) {
        if (u && !createdBlobUrls.includes(u)) createdBlobUrls.push(u);
      }
    };

    before(async () => {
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
      // Best-effort: xóa URL Blob còn sót (nếu test dọn dẹp chưa
      // chạy hết vì fail giữa chừng). Không ném lỗi ở after.
      for (const u of [...createdBlobUrls, ...probePathnames.map((p) => p)]) {
        try {
          await blobDel(u, { token: TOKEN });
        } catch {
          // Đã mất / không xóa được — ghi nhận ở log dọn dẹp, không fail thêm.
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

    it("V1.1: URL ảnh JPG, PNG, WebP hợp lệ qua import wizard → ảnh nằm trên Blob, GET được 200", async () => {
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
        select: { sku: true, images: true },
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
      console.log(`[blob-v1] V1.1: 3 SP tạo, ${createdBlobUrls.length} URL Blob đã GET 200 (host: ${blobHostOf(createdBlobUrls[0] ?? "")}).`);
    });

    it("V1.2: URL trỏ localhost / IP nội bộ / 169.254.169.254 bị từ chối, không tải lên", async () => {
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
      console.log(`[blob-v1] V1.2: ${bad.length} URL nội bộ/đặc dụng đều bị chặn (blocked), không có upload.`);
    });

    it("V1.3: URL chuyển hướng sang IP nội bộ bị từ chối ở bước chuyển hướng", async () => {
      // Máy chủ giả local trả 302 → 169.254.169.254. Bước đầu được
      // phép nhờ cờ loopback test-only; bước redirect kiểm lại toàn
      // bộ quy tắc nên 169.254/16 vẫn bị chặn.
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
      console.log("[blob-v1] V1.3: redirect sang IP nội bộ bị chặn ở bước chuyển hướng.");
    });

    it("V1.4: file vượt giới hạn dung lượng bị từ chối, thông báo rõ dòng lỗi", async () => {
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
      console.log("[blob-v1] V1.4: ảnh > 3 MB bị từ chối (too_large, có dòng lỗi rõ).");
    });

    it("V1.5: HTML giả đuôi .jpg bị từ chối (cả khi khai image/jpeg lẫn text/html)", async () => {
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
      console.log("[blob-v1] V1.5: HTML giả .jpg bị từ chối cả 2 dạng khai báo.");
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
      for (const u of probePathnames) {
        await blobDel(u, { token: TOKEN });
      }
      for (const u of createdBlobUrls) {
        await blobDel(u, { token: TOKEN });
      }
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
        `[blob-v1] V1.9: đã xóa ${probePathnames.length} file probe + ${createdBlobUrls.length} URL Blob pipeline; ` +
          `liệt kê lại ${E2E_PREFIX} còn 0; head() từng URL pipeline đều báo không còn.`,
      );
      createdBlobUrls.length = 0;
      probePathnames.length = 0;
    });
  });
}
