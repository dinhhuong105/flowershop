// Test CÓ DB thật (Ngày 53 V3, red-first 1 + 3) — ẩn/hiện hàng loạt:
//   1. Sản phẩm đã ẩn phải vắng mặt khỏi danh mục, tìm kiếm, gợi ý,
//      sitemap và trang chi tiết; hiện lại thì xuất hiện lại.
//   3. Request không có phiên admin không đổi được dữ liệu (khối HTTP).
// Test 2 (SP trong giỏ rồi bị ẩn → không tạo đơn) đã có sẵn:
//   src/lib/order.db.test.ts — "sản phẩm đã ẩn → không tạo đơn, giỏ giữ ACTIVE".
// Chạy: npm run test:db
// Khối HTTP chạy trên server standalone (cần `npm run build` trước;
// nếu chưa build thì khối HTTP tự bỏ qua — mẫu theo
// delivery-slip.db.test.ts). Chỉ chạy khi DATABASE_URL trỏ localhost.

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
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
import { getCategoryPage } from "../catalog";
import { searchProducts, searchSuggestions } from "../search";
import { getProduct } from "../product";
import sitemap from "../../app/sitemap";

const NAME = "Bó Hoa Ẩn Hàng Loạt 53";
const SLUG = "bo-hoa-an-hang-loat-53";
const SKU = "V3-HIDE-53";
const QUERY = "Ẩn Hàng Loạt 53";

let hiddenId = 0;
let categorySlug = "";

before(async () => {
  const category = await db.category.findFirst({
    select: { id: true, slug: true },
  });
  assert.ok(category, "cần ít nhất 1 danh mục (chạy seed gốc trước)");
  categorySlug = category.slug;
  const created = await db.product.create({
    data: {
      name: NAME,
      slug: SLUG,
      sku: SKU,
      price: 100000,
      inStock: true,
      isActive: false,
      categoryId: category.id,
    },
  });
  hiddenId = created.id;
});

after(async () => {
  await db.product.deleteMany({ where: { id: hiddenId } });
  await db.$disconnect();
});

describe("Ẩn hàng loạt — sản phẩm ẩn vắng mặt khỏi mọi mặt tiền (Ngày 53 V3)", () => {
  it("sản phẩm ẩn không xuất hiện ở danh mục, tìm kiếm, gợi ý, sitemap, trang chi tiết", async () => {
    assert.equal(await getProduct(categorySlug, SLUG), null);
    const page = await getCategoryPage(categorySlug, {
      dip: null,
      gia: null,
      sx: null,
      trang: 1,
    });
    assert.ok(page, "danh mục phải tồn tại");
    assert.ok(!page.products.some((p) => p.id === hiddenId));
    const found = await searchProducts(QUERY, { page: 1 });
    assert.ok(!found.products.some((p) => p.id === hiddenId));
    const suggestions = await searchSuggestions(QUERY);
    assert.ok(!suggestions.some((s) => s.slug === SLUG));
    const map = await sitemap();
    assert.ok(!map.some((entry) => entry.url.includes(SLUG)));
  });

  it("hiện lại thì xuất hiện lại đúng trạng thái, rồi ẩn lại như cũ", async () => {
    await db.product.update({ where: { id: hiddenId }, data: { isActive: true } });
    const shown = await getProduct(categorySlug, SLUG);
    assert.ok(shown, "hiện lại thì trang chi tiết phải đọc được");
    assert.equal(shown.id, hiddenId);
    const page = await getCategoryPage(categorySlug, {
      dip: null,
      gia: null,
      sx: null,
      trang: 1,
    });
    assert.ok(page?.products.some((p) => p.id === hiddenId));
    const found = await searchProducts(QUERY, { page: 1 });
    assert.ok(found.products.some((p) => p.id === hiddenId));
    const suggestions = await searchSuggestions(QUERY);
    assert.ok(suggestions.some((s) => s.slug === SLUG));
    const map = await sitemap();
    assert.ok(map.some((entry) => entry.url.includes(SLUG)));
    // Khôi phục đúng trạng thái ban đầu (ẩn) để không rò dữ liệu test.
    await db.product.update({ where: { id: hiddenId }, data: { isActive: false } });
    assert.equal(await getProduct(categorySlug, SLUG), null);
  });
});

// --- Route HTTP trên server standalone (cần build trước) ---
const HAS_BUILD = existsSync(".next/standalone/server.js");
const describeHttp = HAS_BUILD ? describe : describe.skip;
if (!HAS_BUILD) {
  console.warn(
    "[bulk-hide.db.test] Bỏ qua khối HTTP: chưa có .next/standalone/server.js — chạy `npm run build` trước để kiểm route.",
  );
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

describeHttp("Ẩn/hiện hàng loạt khi chưa đăng nhập (HTTP, standalone)", () => {
  let PORT = 0;
  let BASE = "";
  let server: ChildProcess | null = null;
  let childStderr = "";
  let childExit: { code: number | null; signal: NodeJS.Signals | null } | null =
    null;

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
          await new Promise((r) => setTimeout(r, 100));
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
      await new Promise((r) => setTimeout(r, 500));
    }
  });

  after(async () => {
    if (server) {
      server.kill("SIGTERM");
      await new Promise((r) => setTimeout(r, 500));
    }
  });

  it("GET /admin/products không phiên → chuyển về đăng nhập", async () => {
    const res = await fetch(`${BASE}/admin/products`, { redirect: "manual" });
    assert.ok(
      res.status === 307 || res.status === 303,
      `trang admin chưa đăng nhập phải chuyển hướng, nhận ${res.status}`,
    );
    assert.match(res.headers.get("location") ?? "", /\/login/);
  });

  it("POST ẩn/hiện không phiên → không đổi dữ liệu", async () => {
    const form = new FormData();
    form.append("productIds", String(hiddenId));
    form.append("isActive", "true");
    const res = await fetch(`${BASE}/admin/products`, {
      method: "POST",
      body: form,
      redirect: "manual",
    });
    assert.ok(
      res.status !== 200,
      `POST chưa đăng nhập không được thành công, nhận ${res.status}`,
    );
    const row = await db.product.findUnique({
      where: { id: hiddenId },
      select: { isActive: true },
    });
    assert.ok(row, "sản phẩm test phải còn");
    assert.equal(row.isActive, false, "POST chưa đăng nhập đã đổi trạng thái");
  });
});
