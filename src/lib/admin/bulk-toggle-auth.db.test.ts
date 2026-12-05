// Test CÓ DB thật (Ngày 54 P1.1, red-first) — replay request server
// action THẬT bulkToggleProductsAction (đặc tả Ngày 54, verdict
// Ngày 53 điểm 1):
//   1. Replay KHÔNG cookie → DB giữ nguyên (requireAdmin chặn).
//   2. Đối chứng CÓ cookie → DB đổi, trả updated:1 (action chạy thật).
//   3. Đối chứng âm: POST form thường CÓ cookie nhưng KHÔNG header
//      Next-Action (đúng dạng test cũ Ngày 53) → DB giữ nguyên:
//      request đó không dispatch action nào.
// Mã action lấy từ chunk JS của build đang kiểm — đọc từ đĩa
// (.next/static), không tải qua HTTP (xem ghi chú trong before:
// standalone chưa copy static nên chunk qua HTTP 404) — không
// hardcode, đổi build vẫn chạy. Thân multipart sao đúng dạng trình
// duyệt gửi (bằng chứng bắt thật bằng CDP, xem
// ~/workspace/day54-shots/pi-cdp-capture54.log — header
// Next-Action + các trường _1_productIds / _1_isActive / 0=prevState).
// Chạy: npx tsx --test --test-concurrency=1 src/lib/admin/bulk-toggle-auth.db.test.ts
// Khối HTTP chạy trên server standalone (cần `npm run build` trước;
// Ngày 55 P2: nếu chưa build thì FAIL rõ ràng thay vì tự bỏ qua).
// Chỉ chạy khi DATABASE_URL trỏ localhost.

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { randomBytes, createHash } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";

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

const NAME = "Bó Hoa Auth 54";
const SLUG = "bo-hoa-auth-54";
const SKU = "AUTH-54";
// Trạng thái khởi đầu của useActionState(bulkToggleProductsAction)
// (xem AdminProductsList) — trình duyệt gửi đúng chuỗi này ở trường "0".
const PREV_STATE = JSON.stringify([
  { ok: false, error: null, updated: 0, missing: [] },
  "$K1",
]);

let productNoCookie = 0;
let productWithCookie = 0;
let productControl = 0;
let sessionRowId = 0;
let adminCookie = "";

before(async () => {
  const category = await db.category.findFirst({
    select: { id: true },
  });
  assert.ok(category, "cần ít nhất 1 danh mục (chạy seed gốc trước)");
  await db.product.deleteMany({ where: { slug: SLUG } });
  const mk = (suffix: string) =>
    db.product.create({
      data: {
        name: `${NAME} ${suffix}`,
        slug: `${SLUG}-${suffix}`,
        sku: `${SKU}-${suffix.toUpperCase()}`,
        price: 100000,
        inStock: true,
        isActive: true,
        categoryId: category.id,
      },
    });
  productNoCookie = (await mk("a")).id;
  productWithCookie = (await mk("b")).id;
  productControl = (await mk("c")).id;
  // Mint phiên admin trực tiếp trong DB test (mẫu ~/AGENTS.md):
  // token random, chỉ lưu sha256; token chỉ giữ trong bộ nhớ.
  const token = randomBytes(32).toString("base64url");
  const session = await db.adminSession.create({
    data: {
      tokenHash: createHash("sha256").update(token).digest("hex"),
      expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000),
    },
  });
  sessionRowId = session.id;
  adminCookie = `admin_session=${token}`;
});

after(async () => {
  await db.product.deleteMany({
    where: {
      id: { in: [productNoCookie, productWithCookie, productControl] },
    },
  });
  if (sessionRowId) {
    await db.adminSession.deleteMany({ where: { id: sessionRowId } });
  }
  await db.$disconnect();
});

async function readIsActive(id: number): Promise<boolean | null> {
  const row = await db.product.findUnique({
    where: { id },
    select: { isActive: true },
  });
  return row?.isActive ?? null;
}

// --- Route HTTP trên server standalone (cần build trước) ---
// Ngày 55 P2: thiếu build thì FAIL rõ ràng thay vì bỏ qua khối HTTP
// (verify.sh chạy build TRƯỚC test-db nên build luôn mới; nếu ai đó
// chạy test này trực tiếp mà chưa build thì test báo lỗi, không xanh
// giả).
const HAS_BUILD = existsSync(".next/standalone/server.js");
const describeHttp = HAS_BUILD ? describe : describe.skip;
if (!HAS_BUILD) {
  console.warn(
    "[bulk-toggle-auth.db.test] Bỏ qua khối HTTP: chưa có .next/standalone/server.js — chạy `npm run build` trước để kiểm route.",
  );
  it("khối HTTP cần build mới — FAIL nếu chưa có .next/standalone/server.js", () => {
    assert.fail(
      "chưa có build — chạy `npm run build` trước (khối HTTP kiểm bản build mới, không bỏ qua).",
    );
  });
}

async function pickFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const port = (probe.address() as { port: number }).port;
      probe.close(() => resolve(port));
    });
  });
}

describeHttp(
  "Ẩn/hiện hàng loạt — replay request server action thật (Ngày 54 P1.1)",
  () => {
    let PORT = 0;
    let BASE = "";
    let server: ChildProcess | null = null;
    let childStderr = "";
    let childExit: { code: number | null; signal: NodeJS.Signals | null } | null =
      null;
    let actionId = "";

    before(async () => {
      PORT = await pickFreePort();
      BASE = `http://127.0.0.1:${PORT}`;
      const failIfExited = (): void => {
        if (!childExit) return;
        const tail = childStderr.trim();
        throw new Error(
          `server standalone thoát sớm trên cổng ${PORT} ` +
            `(code=${childExit.code}, signal=${childExit.signal})` +
            (tail ? ` — stderr: ${tail}` : " — không có stderr"),
        );
      };
      server = spawn(
        process.execPath,
        ["--env-file=.env", ".next/standalone/server.js"],
        {
          cwd: process.cwd(),
          env: { ...process.env, PORT: String(PORT), HOSTNAME: "127.0.0.1" },
          stdio: ["ignore", "ignore", "pipe"],
        },
      );
      server.stderr?.on("data", (chunk: Buffer) => {
        childStderr += chunk.toString();
        if (childStderr.length > 8192) childStderr = childStderr.slice(-8192);
      });
      server.once("exit", (code, signal) => {
        childExit = { code, signal };
      });
      server.once("error", (err) => {
        childStderr += `spawn error: ${err.message}\n`;
        if (childStderr.length > 8192) childStderr = childStderr.slice(-8192);
        childExit ??= { code: null, signal: null };
      });
      const deadline = Date.now() + 30_000;
      for (;;) {
        failIfExited();
        let ready = false;
        try {
          const res = await fetch(`${BASE}/`);
          if (
            res.ok &&
            (res.headers.get("content-type") ?? "").includes("text/html")
          )
            ready = true;
        } catch {
          // Chưa lên — thử lại.
        }
        if (ready) {
          const graceEnd = Date.now() + 2_000;
          let stillUp = true;
          while (Date.now() < graceEnd) {
            await sleep(100);
            failIfExited();
            try {
              const res = await fetch(`${BASE}/`);
              if (
                !res.ok ||
                !(res.headers.get("content-type") ?? "").includes("text/html")
              ) {
                stillUp = false;
                break;
              }
            } catch {
              stillUp = false;
              break;
            }
          }
          if (stillUp) break;
        }
        failIfExited();
        if (Date.now() > deadline) throw new Error("server standalone không lên");
        await sleep(500);
      }

      // Lấy mã action THẬT từ chunk JS mà trang admin đang phục vụ.
      const pageRes = await fetch(`${BASE}/admin/products`, {
        headers: { Cookie: adminCookie },
      });
      assert.ok(
        pageRes.ok,
        `GET /admin/products có cookie phải 200, nhận ${pageRes.status}`,
      );
      const html = await pageRes.text();
      const chunkMatch = html.match(
        /src="([^"]*\/app\/admin\/products\/page-[^"]+\.js)"/,
      );
      assert.ok(chunkMatch, "không tìm thấy chunk JS trang /admin/products");
      // Đọc chunk từ đĩa (.next/static) thay vì tải qua HTTP: server
      // standalone KHÔNG phục vụ được file tĩnh khi chưa copy
      // .next/static vào .next/standalone (bước copy của
      // start-standalone.sh) — battery chạy test:db TRƯỚC build nên
      // chunk qua HTTP sẽ 404 (battery 1 Ngày 54 fail đúng chỗ này).
      // Mã action vẫn là mã thật của build đang kiểm (cùng build sinh
      // ra server standalone mà test đang replay).
      const chunkPath = chunkMatch[1].replace(
        /^.*\/_next\/static\//,
        ".next/static/",
      );
      assert.ok(
        existsSync(chunkPath),
        `không thấy chunk trên đĩa: ${chunkPath}`,
      );
      const chunk = readFileSync(chunkPath, "utf8");
      const idMatch = chunk.match(
        /createServerReference\)\("([0-9a-f]{42})",[^)]*"bulkToggleProductsAction"\)/,
      );
      assert.ok(idMatch, "không tìm thấy mã action bulkToggleProductsAction");
      actionId = idMatch[1];
    });

    after(async () => {
      if (server) {
        server.kill("SIGTERM");
        await sleep(500);
      }
    });

    // Thân multipart đúng dạng trình duyệt gửi khi bấm Ẩn/Hiện
    // (xem pi-cdp-capture54.log): trường form có tiền tố _1_,
    // trường "0" là prevState của useActionState.
    function actionBody(productId: number, isActive: boolean): FormData {
      const form = new FormData();
      form.append("_1_productIds", String(productId));
      form.append("_1_isActive", isActive ? "true" : "false");
      form.append("0", PREV_STATE);
      return form;
    }

    async function replay(
      productId: number,
      withCookie: boolean,
    ): Promise<{
      status: number;
      text: string;
      location: string | null;
      actionRedirect: string | null;
    }> {
      const headers: Record<string, string> = {
        "Next-Action": actionId,
        Accept: "text/x-component",
      };
      if (withCookie) headers.Cookie = adminCookie;
      const res = await fetch(`${BASE}/admin/products`, {
        method: "POST",
        headers,
        body: actionBody(productId, false),
        redirect: "manual",
      });
      return {
        status: res.status,
        text: await res.text(),
        location: res.headers.get("location"),
        actionRedirect: res.headers.get("x-action-redirect"),
      };
    }

    it("lấy được mã action thật của bulkToggleProductsAction từ build đang chạy", async () => {
      assert.match(actionId, /^[0-9a-f]{42}$/);
    });

    it("replay request server action KHÔNG cookie → DB giữ nguyên", async () => {
      assert.equal(await readIsActive(productNoCookie), true);
      const { status, text, actionRedirect } = await replay(
        productNoCookie,
        false,
      );
      // Ngày 55 P2: assert đúng 303 về /login (requireAdmin redirect),
      // không chỉ "khác 200". LƯU Ý (đo thật, xem
      // ~/workspace/day55-shots/p2-probe-replay-01.log): redirect của
      // server action KHÔNG đặt header Location — Next.js trả 303 kèm
      // header x-action-redirect "/login;push" (trình duyệt đi theo
      // header này) + payload RSC của trang /login. Assert đúng cơ chế
      // thật đó thay vì Location (không bao giờ có).
      assert.equal(
        status,
        303,
        `replay không cookie phải 303 về /login, nhận ${status}`,
      );
      assert.ok(
        (actionRedirect ?? "").startsWith("/login"),
        `replay không cookie phải redirect về /login (x-action-redirect), nhận: ${actionRedirect ?? "(không có)"}`,
      );
      assert.ok(
        !text.includes('"updated":1'),
        "replay không cookie không được trả kết quả action",
      );
      assert.equal(
        await readIsActive(productNoCookie),
        true,
        "replay không cookie đã đổi trạng thái",
      );
    });

    it("đối chứng: replay CÓ cookie → DB đổi, action trả updated:1", async () => {
      assert.equal(await readIsActive(productWithCookie), true);
      const { status, text } = await replay(productWithCookie, true);
      assert.equal(status, 200, `replay có cookie phải 200, nhận ${status}`);
      assert.ok(
        text.includes('"updated":1'),
        "replay có cookie phải trả updated:1",
      );
      assert.equal(
        await readIsActive(productWithCookie),
        false,
        "replay có cookie phải ẩn sản phẩm",
      );
    });

    it("đối chứng âm: POST form thường CÓ cookie, không Next-Action → DB giữ nguyên", async () => {
      assert.equal(await readIsActive(productControl), true);
      const form = new FormData();
      form.append("productIds", String(productControl));
      form.append("isActive", "false");
      const res = await fetch(`${BASE}/admin/products`, {
        method: "POST",
        headers: { Cookie: adminCookie },
        body: form,
        redirect: "manual",
      });
      assert.ok(
        res.status !== 200,
        `POST không Next-Action không được thành công, nhận ${res.status}`,
      );
      const text = await res.text();
      assert.ok(
        !text.includes('"updated":1'),
        "POST không Next-Action không được trả kết quả action",
      );
      assert.equal(
        await readIsActive(productControl),
        true,
        "POST không Next-Action đã đổi trạng thái",
      );
    });
  },
);

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
