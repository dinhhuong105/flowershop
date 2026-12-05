// Test CÓ DB thật + server standalone (Ngày 53 V2, test 1) —
// khách chưa đăng nhập gọi phiếu giao hàng hoặc CSV thì không nhận
// được dữ liệu:
//   npm run test:db
// Khối HTTP chạy trên server standalone (cần `npm run build` trước;
// nếu chưa build thì khối HTTP tự bỏ qua — mẫu theo
// new-orders.db.test.ts). Chỉ chạy khi DATABASE_URL trỏ localhost.
// Dữ liệu tự tạo (mã SLIP*) rồi tự xóa.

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

const CODE_SLIP = "53PRNT0006"; // COD, NEW, UNPAID — đơn in phiếu test (đúng ORDER_CODE_RE 10 ký tự Crockford)
const RECEIVER = "Người Nhận Phiếu Test";
const RECEIVER_PHONE = "0900000071";

before(async () => {
  const category = await db.category.findFirst({ select: { id: true } });
  assert.ok(category, "cần ít nhất 1 danh mục (chạy seed gốc trước)");
  const product = await db.product.findFirst({
    where: { id: 1 },
    select: { id: true, name: true, salePrice: true, price: true },
  });
  assert.ok(product, "cần sản phẩm id 1 (chạy seed gốc trước)");
  const unitPrice = product.salePrice ?? product.price;
  await db.order.create({
    data: {
      code: CODE_SLIP,
      senderName: "Người Gửi Phiếu Test",
      senderPhone: "0900000070",
      senderEmail: null,
      receiverName: RECEIVER,
      receiverPhone: RECEIVER_PHONE,
      address: "1 đường Phiếu Test",
      area: "Khu vực trung tâm",
      deliveryDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
      deliverySlot: "08:00 – 10:00",
      deliveryMethod: "SCHEDULED",
      deliverySurcharge: 0,
      subtotal: unitPrice,
      shippingFee: 25000,
      total: unitPrice + 25000,
      paymentMethod: "COD",
      paymentStatus: "UNPAID",
      status: "NEW",
      note: "Ghi chú phiếu test",
      items: { create: [{ productId: product.id, name: product.name, price: unitPrice, quantity: 1 }] },
    },
  });
});

after(async () => {
  await db.order.deleteMany({ where: { code: CODE_SLIP } });
  await db.$disconnect();
});

// --- Route HTTP trên server standalone (cần build trước) ---
const HAS_BUILD = existsSync(".next/standalone/server.js");
const describeHttp = HAS_BUILD ? describe : describe.skip;
if (!HAS_BUILD) {
  console.warn(
    "[delivery-slip.db.test] Bỏ qua khối HTTP: chưa có .next/standalone/server.js — chạy `npm run build` trước để kiểm route.",
  );
}

// Cổng động cho server standalone (mẫu new-orders.db.test.ts):
// xin cổng trống từ hệ điều hành thay vì hằng số cố định.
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

describeHttp("Phiếu giao hàng + CSV khi chưa đăng nhập (HTTP, standalone)", () => {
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

  it("GET phiếu giao hàng không phiên → chuyển về đăng nhập, không lộ dữ liệu", async () => {
    const res = await fetch(`${BASE}/admin/orders/${CODE_SLIP}/print`, {
      redirect: "manual",
    });
    assert.ok(
      res.status === 307 || res.status === 303,
      `phiếu chưa đăng nhập phải chuyển hướng, nhận ${res.status}`,
    );
    assert.match(res.headers.get("location") ?? "", /\/login/);
    const body = await res.text();
    assert.ok(!body.includes(RECEIVER), "phiếu chưa đăng nhập lộ tên người nhận");
    assert.ok(!body.includes(RECEIVER_PHONE), "phiếu chưa đăng nhập lộ SĐT");
    // Lưu ý: mã đơn nằm trong URL yêu cầu nên Next đưa cả segment
    // "code" vào cây router của phản hồi chuyển hướng — đó không phải
    // dữ liệu phiếu bị lộ (người gọi đã biết mã khi gõ URL); chỉ
    // kiểm tên/SĐT/địa chỉ (PII) không xuất hiện.
    assert.ok(!body.includes("1 đường Phiếu Test"), "phiếu chưa đăng nhập lộ địa chỉ");
  });

  it("POST xuất CSV không phiên → 401, không nhận được dữ liệu", async () => {
    const res = await fetch(`${BASE}/api/admin/orders/export`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE,
      },
      body: JSON.stringify({ password: "sai", from: "2026-11-01", to: "2026-11-30" }),
    });
    assert.equal(res.status, 401);
    assert.match(res.headers.get("cache-control") ?? "", /no-store/);
    const body = await res.text();
    assert.ok(!body.includes("Mã đơn"), "CSV chưa đăng nhập lộ tiêu đề");
    assert.ok(!body.includes(CODE_SLIP), "CSV chưa đăng nhập lộ mã đơn");
    assert.ok(!body.includes(RECEIVER), "CSV chưa đăng nhập lộ tên người nhận");
  });
});
