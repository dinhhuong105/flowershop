// Test CÓ DB thật cho thông báo email (Ngày 26 Phần C) — chạy riêng,
// KHÔNG nằm trong `npm test`:
//   npm run test:db
// Chỉ chạy khi DATABASE_URL trỏ localhost; ngược lại báo lỗi rõ và
// dừng (không bao giờ chạy lên DB production).
//
// Máy chủ SMTP giả viết bằng node:net (không thêm phụ thuộc): bắt
// thư thật qua SMTP, ghi lại RCPT + nội dung. Không dùng SMTP thật,
// không gửi email thật.

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { randomBytes } from "node:crypto";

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

import { db } from "./db";
import { createOrder, type CreateOrderInput } from "./order";
import {
  retryFailedOutbox,
  sendOutboxRow,
  sendPendingOrderEmails,
} from "./email";
import { maskEmail, saveSettingsToDb } from "./settings";

// ---- Máy chủ SMTP giả (node:net) ----
type CapturedMail = { rcpts: string[]; from: string; data: string };

class FakeSmtp {
  private server = net.createServer();
  port = 0;
  down = false;
  mails: CapturedMail[] = [];
  rcptCommands = 0;

  async start(): Promise<void> {
    this.server.on("connection", (socket) => {
      if (this.down) {
        socket.destroy();
        return;
      }
      socket.write("220 localhost FakeSMTP\r\n");
      let buf = "";
      let inData = false;
      let dataLines: string[] = [];
      let cur: CapturedMail = { rcpts: [], from: "", data: "" };
      let authStep = 0;
      socket.on("data", (chunk: Buffer) => {
        buf += chunk.toString("utf8");
        let idx: number;
        while ((idx = buf.indexOf("\r\n")) >= 0) {
          const line = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          if (inData) {
            if (line === ".") {
              inData = false;
              cur.data = dataLines.join("\r\n");
              this.mails.push(cur);
              dataLines = [];
              socket.write("250 OK\r\n");
            } else {
              dataLines.push(line);
            }
            continue;
          }
          const up = line.toUpperCase();
          if (up.startsWith("EHLO") || up.startsWith("HELO")) {
            socket.write("250-localhost\r\n250 AUTH PLAIN LOGIN\r\n");
          } else if (up.startsWith("AUTH PLAIN")) {
            socket.write("235 OK\r\n");
          } else if (up.startsWith("AUTH LOGIN")) {
            authStep = 1;
            socket.write("334 VXNlcm5hbWU6\r\n");
          } else if (authStep === 1) {
            authStep = 2;
            socket.write("334 UGFzc3dvcmQ6\r\n");
          } else if (authStep === 2) {
            authStep = 0;
            socket.write("235 OK\r\n");
          } else if (up.startsWith("MAIL FROM:")) {
            cur = { rcpts: [], from: line, data: "" };
            socket.write("250 OK\r\n");
          } else if (up.startsWith("RCPT TO:")) {
            cur.rcpts.push(line);
            this.rcptCommands += 1;
            socket.write("250 OK\r\n");
          } else if (up === "DATA") {
            inData = true;
            socket.write("354 Go ahead\r\n");
          } else if (up === "QUIT") {
            socket.write("221 Bye\r\n");
            socket.end();
          } else {
            socket.write("250 OK\r\n");
          }
        }
      });
    });
    await new Promise<void>((resolve) => this.server.listen(0, "127.0.0.1", resolve));
    this.port = (this.server.address() as net.AddressInfo).port;
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }
}

const smtp = new FakeSmtp();
const OWNER_EMAIL = "owner@example.com";
const CUSTOMER_EMAIL = "khach@example.com";
const TEST_SMTP_PASS = "mat-khau-smtp-gia-123";

const createdOrderCodes: string[] = [];
const createdCartIds: string[] = [];
const createdOutboxIds: number[] = [];
const createdAuditIds: number[] = [];
let productId = 0;
let htmlZoneId: number | null = null;
let phoneSeq = 700;

const origEnv = {
  SMTP_URL: process.env.SMTP_URL,
  EMAIL_FROM: process.env.EMAIL_FROM,
  VERCEL: process.env.VERCEL,
};

function setSmtpEnv(): void {
  process.env.SMTP_URL = `smtp://shop:${TEST_SMTP_PASS}@127.0.0.1:${smtp.port}`;
  process.env.EMAIL_FROM = "shop@example.com";
  delete process.env.VERCEL;
}

async function setNotify(values: {
  enabled: boolean;
  ownerEmail: string;
  sendCustomerConfirmation: boolean;
}): Promise<void> {
  await db.siteSetting.upsert({
    where: { key: "notify.enabled" },
    update: { value: values.enabled ? "true" : "false", updatedBy: "test" },
    create: { key: "notify.enabled", value: values.enabled ? "true" : "false", updatedBy: "test" },
  });
  await db.siteSetting.upsert({
    where: { key: "notify.ownerEmail" },
    update: { value: values.ownerEmail, updatedBy: "test" },
    create: { key: "notify.ownerEmail", value: values.ownerEmail, updatedBy: "test" },
  });
  await db.siteSetting.upsert({
    where: { key: "notify.sendCustomerConfirmation" },
    update: {
      value: values.sendCustomerConfirmation ? "true" : "false",
      updatedBy: "test",
    },
    create: {
      key: "notify.sendCustomerConfirmation",
      value: values.sendCustomerConfirmation ? "true" : "false",
      updatedBy: "test",
    },
  });
}

async function clearNotify(): Promise<void> {
  await db.siteSetting.deleteMany({
    where: { key: { in: ["notify.enabled", "notify.ownerEmail", "notify.sendCustomerConfirmation"] } },
  });
}

// Ngày 38-1: lưu/trả 3 khóa notify lúc bắt đầu/kết thúc chạy file —
// after() trước đây xóa hẳn chúng, làm lần chạy test-db sau chỉ còn
// 25 khóa cài đặt (thay vì 28) và rớt test restore ghi cứng 28 hàng.
let savedNotify: Array<{ key: string; value: string; updatedBy: string | null }> = [];

async function saveNotify(): Promise<void> {
  savedNotify = await db.siteSetting.findMany({
    where: { key: { in: ["notify.enabled", "notify.ownerEmail", "notify.sendCustomerConfirmation"] } },
  });
}

async function restoreNotify(): Promise<void> {
  await clearNotify();
  if (savedNotify.length > 0) {
    await db.siteSetting.createMany({ data: savedNotify });
  }
}

function nextPhones(): { senderPhone: string; receiverPhone: string } {
  phoneSeq += 1;
  return {
    senderPhone: `0907000${String(phoneSeq).padStart(3, "0")}`,
    receiverPhone: `0908000${String(phoneSeq).padStart(3, "0")}`,
  };
}

async function makeCart(): Promise<string> {
  const cart = await db.cart.create({
    data: {
      token: `email-test-${randomBytes(6).toString("hex")}`,
      status: "ACTIVE",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      items: { create: [{ productId, quantity: 2 }] },
    },
    select: { id: true },
  });
  createdCartIds.push(cart.id);
  return cart.id;
}

function tomorrow(): string {
  return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function baseInput(cartId: string, overrides: Partial<CreateOrderInput> = {}): CreateOrderInput {
  const phones = nextPhones();
  return {
    cartId,
    senderName: "Người Đặt Email",
    senderPhone: phones.senderPhone,
    senderEmail: null,
    receiverName: "Người Nhận Email",
    receiverPhone: phones.receiverPhone,
    address: "1 đường Email Test",
    zoneId: 1,
    deliveryMethod: "SCHEDULED",
    deliveryDate: tomorrow(),
    deliverySlot: "08-10",
    cardMessage: null,
    note: null,
    paymentMethod: "COD",
    ...overrides,
  };
}

async function outboxForOrder(orderId: number) {
  return db.emailOutbox.findMany({ where: { orderId }, orderBy: { id: "asc" } });
}

before(async () => {
  await smtp.start();
  setSmtpEnv();
  await saveNotify();
  const category = await db.category.findFirst({ where: { id: 1 }, select: { id: true } });
  assert.ok(category, "cần danh mục id 1 (chạy seed gốc trước)");
  const p = await db.product.create({
    data: {
      categoryId: category.id,
      name: "Hoa Email Test",
      slug: `email-test-${randomBytes(4).toString("hex")}`,
      price: 100000,
      salePrice: null,
      images: [],
      tags: [],
      sku: `EMAIL-${randomBytes(4).toString("hex")}`,
      isActive: true,
      inStock: true,
    },
    select: { id: true },
  });
  productId = p.id;
  const zone = await db.shippingZone.create({
    data: {
      name: "Khu <script>alert(1)</script>",
      fee: 25000,
      isActive: true,
      sortOrder: 98,
    },
    select: { id: true },
  });
  htmlZoneId = zone.id;
});

after(async () => {
  if (createdOutboxIds.length > 0) {
    await db.emailOutbox.deleteMany({ where: { id: { in: createdOutboxIds } } });
  }
  // Dọn mọi hàng outbox còn sót của các đơn test (kể cả hàng seed cap).
  if (createdOrderCodes.length > 0) {
    const orders = await db.order.findMany({
      where: { code: { in: createdOrderCodes } },
      select: { id: true },
    });
    await db.emailOutbox.deleteMany({ where: { orderId: { in: orders.map((o) => o.id) } } });
    await db.order.deleteMany({ where: { code: { in: createdOrderCodes } } });
  }
  await db.emailOutbox.deleteMany({ where: { toAddress: { in: ["seed-cap@example.com", "cap-khach@example.com"] } } });
  if (createdAuditIds.length > 0) {
    await db.settingsAudit.deleteMany({ where: { id: { in: createdAuditIds } } });
  }
  await restoreNotify();
  if (createdCartIds.length > 0) {
    await db.cartItem.deleteMany({ where: { cartId: { in: createdCartIds } } });
    await db.cart.deleteMany({ where: { id: { in: createdCartIds } } });
  }
  if (htmlZoneId !== null) await db.shippingZone.delete({ where: { id: htmlZoneId } });
  if (productId) await db.product.delete({ where: { id: productId } });
  await smtp.stop();
  await db.$disconnect();
  if (origEnv.SMTP_URL === undefined) delete process.env.SMTP_URL;
  else process.env.SMTP_URL = origEnv.SMTP_URL;
  if (origEnv.EMAIL_FROM === undefined) delete process.env.EMAIL_FROM;
  else process.env.EMAIL_FROM = origEnv.EMAIL_FROM;
  if (origEnv.VERCEL !== undefined) process.env.VERCEL = origEnv.VERCEL;
});

describe("thông báo email qua đơn thật (Ngày 26 Phần C)", () => {
  it("đặt đơn → có hàng outbox + thư đến chủ shop; không email khách thì không thư khách", async () => {
    await setNotify({ enabled: true, ownerEmail: OWNER_EMAIL, sendCustomerConfirmation: false });
    const before = smtp.mails.length;
    const created = await createOrder(baseInput(await makeCart()));
    createdOrderCodes.push(created.code);
    const order = await db.order.findUniqueOrThrow({ where: { code: created.code } });
    const rows = await outboxForOrder(order.id);
    createdOutboxIds.push(...rows.map((r) => r.id));
    assert.equal(rows.length, 1, "chỉ 1 hàng OWNER_NEW_ORDER");
    assert.equal(rows[0].kind, "OWNER_NEW_ORDER");
    assert.equal(rows[0].toAddress, OWNER_EMAIL);
    assert.equal(rows[0].status, "PENDING");
    assert.ok(rows[0].subject.startsWith(`Đơn mới ${created.code} — `));
    assert.ok(rows[0].bodyText.includes(`/admin/orders/${created.code}`));
    assert.ok(!rows[0].bodyText.includes("090"), "email chủ shop không có SĐT khách");

    const result = await sendPendingOrderEmails(order.id);
    assert.deepEqual(result, { sent: 1, failed: 0 });
    assert.equal(smtp.mails.length, before + 1);
    const mail = smtp.mails[smtp.mails.length - 1];
    assert.deepEqual(mail.rcpts, [`RCPT TO:<${OWNER_EMAIL}>`]);
    // Tiêu đề có dấu được nodemailer mã hóa MIME (encoded-word) nên
    // chỉ kiểm có header Subject + mã đơn (ASCII) trong thư.
    assert.ok(mail.data.includes("Subject:"));
    assert.ok(mail.data.includes(created.code));
    const sent = await db.emailOutbox.findUniqueOrThrow({ where: { id: rows[0].id } });
    assert.equal(sent.status, "SENT");
    assert.ok(sent.sentAt !== null);
  });

  it("có email khách + bật xác nhận → có thư khách, một lần cho mỗi đơn", async () => {
    await setNotify({ enabled: true, ownerEmail: OWNER_EMAIL, sendCustomerConfirmation: true });
    const before = smtp.mails.length;
    const created = await createOrder(
      baseInput(await makeCart(), { senderEmail: CUSTOMER_EMAIL }),
    );
    createdOrderCodes.push(created.code);
    const order = await db.order.findUniqueOrThrow({ where: { code: created.code } });
    const rows = await outboxForOrder(order.id);
    createdOutboxIds.push(...rows.map((r) => r.id));
    assert.equal(rows.length, 2);
    const customer = rows.find((r) => r.kind === "CUSTOMER_CONFIRMATION");
    assert.ok(customer);
    assert.equal(customer.toAddress, CUSTOMER_EMAIL);
    assert.ok(customer.bodyText.includes("Nếu bạn không đặt đơn này, hãy bỏ qua email này"));
    assert.ok(customer.bodyText.includes(`/order/${created.code}`));
    assert.ok(!customer.bodyText.includes("1 đường Email Test"), "email khách không có địa chỉ giao");

    const result = await sendPendingOrderEmails(order.id);
    assert.deepEqual(result, { sent: 2, failed: 0 });
    assert.equal(smtp.mails.length, before + 2);
    // Gửi lại lần nữa không gửi trùng (không còn hàng PENDING).
    const again = await sendPendingOrderEmails(order.id);
    assert.deepEqual(again, { sent: 0, failed: 0 });
    assert.equal(smtp.mails.length, before + 2);
  });

  it("SMTP lỗi → hàng FAILED, ĐƠN VẪN TẠO, thử lại thành công khi SMTP hồi phục", async () => {
    await setNotify({ enabled: true, ownerEmail: OWNER_EMAIL, sendCustomerConfirmation: false });
    smtp.down = true;
    const created = await createOrder(baseInput(await makeCart()));
    createdOrderCodes.push(created.code);
    const order = await db.order.findUniqueOrThrow({ where: { code: created.code } });
    assert.ok(order, "đơn vẫn tạo khi SMTP lỗi");
    const rows = await outboxForOrder(order.id);
    createdOutboxIds.push(...rows.map((r) => r.id));
    assert.equal(rows.length, 1);
    const result = await sendPendingOrderEmails(order.id);
    assert.deepEqual(result, { sent: 0, failed: 1 });
    const failed = await db.emailOutbox.findUniqueOrThrow({ where: { id: rows[0].id } });
    assert.equal(failed.status, "FAILED");
    assert.equal(failed.attempts, 2, "thử lại 1 lần → 2 lần thử");
    assert.ok(failed.lastError && failed.lastError.length <= 200);
    assert.ok(!failed.lastError.includes(TEST_SMTP_PASS), "lastError không rò mật khẩu SMTP");

    smtp.down = false;
    const before = smtp.mails.length;
    const resent = await sendOutboxRow(rows[0].id);
    assert.equal(resent, true);
    assert.equal(smtp.mails.length, before + 1);
    const sent = await db.emailOutbox.findUniqueOrThrow({ where: { id: rows[0].id } });
    assert.equal(sent.status, "SENT");
  });

  it("payload chèn tiêu đề trong tên/email/ghi chú bị vô hiệu (không dòng Bcc:, chỉ 1 RCPT)", async () => {
    await setNotify({ enabled: true, ownerEmail: OWNER_EMAIL, sendCustomerConfirmation: true });
    const rcptBefore = smtp.rcptCommands;
    const mailsBefore = smtp.mails.length;
    const created = await createOrder(
      baseInput(await makeCart(), {
        senderName: "Kẻ Xấu\r\nBcc: evil@example.com",
        senderEmail: "khach2@example.com",
        note: "Ghi chú\r\nBcc: evil@example.com",
      }),
    );
    createdOrderCodes.push(created.code);
    const order = await db.order.findUniqueOrThrow({ where: { code: created.code } });
    const rows = await outboxForOrder(order.id);
    createdOutboxIds.push(...rows.map((r) => r.id));
    const result = await sendPendingOrderEmails(order.id);
    assert.equal(result.sent, 2);
    assert.equal(smtp.rcptCommands, rcptBefore + 2, "mỗi thư đúng 1 người nhận");
    const fresh = smtp.mails.slice(mailsBefore);
    assert.equal(fresh.length, 2);
    for (const mail of fresh) {
      const headerLines = mail.data.split("\r\n");
      assert.ok(!headerLines.some((l) => l.toLowerCase().startsWith("bcc:")), "không có header Bcc chèn vào");
      assert.ok(!mail.rcpts.some((r) => r.includes("evil@example.com")));
    }
  });

  it("HTML escape qua đơn thật: tên khu vực chứa <script> được thoát trong bản HTML", async () => {
    await setNotify({ enabled: true, ownerEmail: OWNER_EMAIL, sendCustomerConfirmation: false });
    const created = await createOrder(
      baseInput(await makeCart(), { zoneId: htmlZoneId as number }),
    );
    createdOrderCodes.push(created.code);
    const order = await db.order.findUniqueOrThrow({ where: { code: created.code } });
    const rows = await outboxForOrder(order.id);
    createdOutboxIds.push(...rows.map((r) => r.id));
    assert.equal(rows.length, 1);
    assert.ok(rows[0].bodyHtml);
    assert.ok(!rows[0].bodyHtml.includes("<script>alert(1)</script>"));
    assert.ok(rows[0].bodyHtml.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
    const result = await sendPendingOrderEmails(order.id);
    assert.deepEqual(result, { sent: 1, failed: 0 });
  });

  it("giới hạn 200/ngày toàn cục và 3/địa chỉ/ngày cho thư khách", async () => {
    await setNotify({ enabled: true, ownerEmail: OWNER_EMAIL, sendCustomerConfirmation: true });
    const now = new Date();
    // Seed 200 thư đã gửi hôm nay → vượt giới hạn toàn cục.
    await db.emailOutbox.createMany({
      data: Array.from({ length: 200 }, () => ({
        kind: "OWNER_NEW_ORDER" as const,
        toAddress: "seed-cap@example.com",
        subject: "seed",
        bodyText: "seed",
        status: "SENT" as const,
        attempts: 1,
        sentAt: now,
        createdAt: now,
      })),
    });
    const blocked = await db.emailOutbox.create({
      data: {
        kind: "OWNER_NEW_ORDER",
        toAddress: OWNER_EMAIL,
        subject: "Đơn mới TEST — 100.000 ₫",
        bodyText: "x",
        status: "PENDING",
      },
    });
    createdOutboxIds.push(blocked.id);
    assert.equal(await sendOutboxRow(blocked.id), false);
    const blockedRow = await db.emailOutbox.findUniqueOrThrow({ where: { id: blocked.id } });
    assert.equal(blockedRow.status, "FAILED");
    assert.ok(blockedRow.lastError?.includes("200 email/ngày"));
    // Dọn seed toàn cục để ca dưới không bị chặn bởi giới hạn này.
    await db.emailOutbox.deleteMany({ where: { toAddress: "seed-cap@example.com" } });

    // Seed 3 thư khách đã gửi cho cùng một địa chỉ hôm nay.
    await db.emailOutbox.createMany({
      data: Array.from({ length: 3 }, () => ({
        kind: "CUSTOMER_CONFIRMATION" as const,
        toAddress: "cap-khach@example.com",
        subject: "seed",
        bodyText: "seed",
        status: "SENT" as const,
        attempts: 1,
        sentAt: now,
        createdAt: now,
      })),
    });
    const blockedCustomer = await db.emailOutbox.create({
      data: {
        kind: "CUSTOMER_CONFIRMATION",
        toAddress: "cap-khach@example.com",
        subject: "Xác nhận đơn hàng TEST",
        bodyText: "x",
        status: "PENDING",
      },
    });
    createdOutboxIds.push(blockedCustomer.id);
    assert.equal(await sendOutboxRow(blockedCustomer.id), false);
    const blockedCustomerRow = await db.emailOutbox.findUniqueOrThrow({
      where: { id: blockedCustomer.id },
    });
    assert.equal(blockedCustomerRow.status, "FAILED");
    assert.ok(blockedCustomerRow.lastError?.includes("3 email/ngày"));
    // Dọn ngay hai hàng FAILED của ca này để ca quét lười sau không
    // nhặt lại chúng (chúng vẫn đủ điều kiện <3 lần trong 24 giờ).
    await db.emailOutbox.deleteMany({ where: { id: { in: [blocked.id, blockedCustomer.id] } } });
    for (let i = createdOutboxIds.length - 1; i >= 0; i--) {
      if (createdOutboxIds[i] === blocked.id || createdOutboxIds[i] === blockedCustomer.id) {
        createdOutboxIds.splice(i, 1);
      }
    }
  });

  it("thiếu biến môi trường → tắt: đơn tạo, không ghi hàng outbox", async () => {
    await setNotify({ enabled: true, ownerEmail: OWNER_EMAIL, sendCustomerConfirmation: true });
    delete process.env.SMTP_URL;
    delete process.env.EMAIL_FROM;
    try {
      const created = await createOrder(
        baseInput(await makeCart(), { senderEmail: CUSTOMER_EMAIL }),
      );
      createdOrderCodes.push(created.code);
      const order = await db.order.findUniqueOrThrow({ where: { code: created.code } });
      assert.equal((await outboxForOrder(order.id)).length, 0);
    } finally {
      setSmtpEnv();
    }
  });

  it("mặc định TẮT (không có khóa notify) → đơn tạo, không ghi hàng, không gửi thư", async () => {
    await clearNotify();
    const before = smtp.mails.length;
    const created = await createOrder(
      baseInput(await makeCart(), { senderEmail: CUSTOMER_EMAIL }),
    );
    createdOrderCodes.push(created.code);
    const order = await db.order.findUniqueOrThrow({ where: { code: created.code } });
    assert.equal((await outboxForOrder(order.id)).length, 0);
    assert.equal(smtp.mails.length, before);
  });

  it("quét lười: chỉ thử lại FAILED <3 lần trong 24 giờ", async () => {
    await setNotify({ enabled: true, ownerEmail: OWNER_EMAIL, sendCustomerConfirmation: false });
    const now = new Date();
    const fresh = await db.emailOutbox.create({
      data: {
        kind: "OWNER_NEW_ORDER",
        toAddress: OWNER_EMAIL,
        subject: "Đơn mới TEST — 100.000 ₫",
        bodyText: "x",
        status: "FAILED",
        attempts: 1,
        lastError: "lỗi giả",
        createdAt: now,
      },
    });
    const exhausted = await db.emailOutbox.create({
      data: {
        kind: "OWNER_NEW_ORDER",
        toAddress: OWNER_EMAIL,
        subject: "Đơn mới TEST — 100.000 ₫",
        bodyText: "x",
        status: "FAILED",
        attempts: 3,
        lastError: "lỗi giả",
        createdAt: now,
      },
    });
    const old = await db.emailOutbox.create({
      data: {
        kind: "OWNER_NEW_ORDER",
        toAddress: OWNER_EMAIL,
        subject: "Đơn mới TEST — 100.000 ₫",
        bodyText: "x",
        status: "FAILED",
        attempts: 1,
        lastError: "lỗi giả",
        createdAt: new Date(now.getTime() - 25 * 60 * 60 * 1000),
      },
    });
    createdOutboxIds.push(fresh.id, exhausted.id, old.id);
    const before = smtp.mails.length;
    const result = await retryFailedOutbox();
    assert.equal(result.retried, 1, "chỉ 1 hàng đủ điều kiện");
    assert.equal(result.sent, 1);
    assert.equal(smtp.mails.length, before + 1);
    assert.equal(
      (await db.emailOutbox.findUniqueOrThrow({ where: { id: fresh.id } })).status,
      "SENT",
    );
    assert.equal(
      (await db.emailOutbox.findUniqueOrThrow({ where: { id: exhausted.id } })).status,
      "FAILED",
    );
    assert.equal(
      (await db.emailOutbox.findUniqueOrThrow({ where: { id: old.id } })).status,
      "FAILED",
    );
  });

  it("không rò bí mật trong log; nhật ký cài đặt che email chủ shop", async () => {
    // Ghi log lỗi gửi: SMTP đang sập → sendOutboxRow log tên lỗi +
    // địa chỉ đã che, không chứa mật khẩu/URL/email đầy đủ.
    await setNotify({ enabled: true, ownerEmail: OWNER_EMAIL, sendCustomerConfirmation: false });
    const row = await db.emailOutbox.create({
      data: {
        kind: "TEST",
        toAddress: OWNER_EMAIL,
        subject: "[TEST] Email thử từ shop",
        bodyText: "x",
        status: "PENDING",
      },
    });
    createdOutboxIds.push(row.id);
    const captured: string[] = [];
    const origError = console.error;
    console.error = (...args: unknown[]) => {
      captured.push(args.map(String).join(" "));
    };
    try {
      smtp.down = true;
      assert.equal(await sendOutboxRow(row.id), false);
    } finally {
      smtp.down = false;
      console.error = origError;
    }
    const joined = captured.join("\n");
    assert.ok(!joined.includes(TEST_SMTP_PASS), "log không chứa mật khẩu SMTP");
    assert.ok(!joined.includes("smtp://"), "log không chứa SMTP_URL");
    assert.ok(!joined.includes(OWNER_EMAIL), "log không chứa email đầy đủ");
    assert.ok(joined.includes(maskEmail(OWNER_EMAIL)), "log chỉ có email đã che");

    // Nhật ký cài đặt: giá trị mới của notify.ownerEmail đã che.
    // Đổi email trước để saveSettingsToDb thấy "đã đổi" và ghi nhật ký.
    await setNotify({ enabled: true, ownerEmail: "khac@example.com", sendCustomerConfirmation: false });
    const saved = await saveSettingsToDb(
      "notify",
      { notifyEnabled: true, notifyOwnerEmail: OWNER_EMAIL, notifySendCustomerConfirmation: false },
      "test",
    );
    assert.ok(saved.includes("notify.ownerEmail"));
    const audits = await db.settingsAudit.findMany({
      where: { key: "notify.ownerEmail" },
      orderBy: { id: "desc" },
      take: 1,
    });
    assert.equal(audits.length, 1);
    createdAuditIds.push(audits[0].id);
    assert.equal(audits[0].newValue, maskEmail(OWNER_EMAIL));
    assert.ok(!audits[0].newValue?.includes("owner@"));
    // Trả lại trạng thái tắt để các ca sau không bị ảnh hưởng.
    await db.siteSetting.deleteMany({
      where: { key: { in: ["notify.enabled", "notify.ownerEmail", "notify.sendCustomerConfirmation"] } },
    });
  });

  it("hàng TEST gửi được tới email chủ shop", async () => {
    await setNotify({ enabled: true, ownerEmail: OWNER_EMAIL, sendCustomerConfirmation: false });
    const before = smtp.mails.length;
    const row = await db.emailOutbox.create({
      data: {
        kind: "TEST",
        toAddress: OWNER_EMAIL,
        subject: "[TEST] Email thử từ shop",
        bodyText: "Đây là email thử.",
        status: "PENDING",
      },
    });
    createdOutboxIds.push(row.id);
    assert.equal(await sendOutboxRow(row.id), true);
    assert.equal(smtp.mails.length, before + 1);
    // "[TEST]" trong tiêu đề có dấu nên bị mã hóa MIME (encoded-word);
    // chữ TEST (ASCII) vẫn hiện trong thư.
    assert.ok(smtp.mails[smtp.mails.length - 1].data.includes("TEST"));
  });
});
