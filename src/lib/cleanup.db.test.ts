// Test CÓ DB thật (Ngày 27 Phần C) — runDailyCleanup:
// rate_limit_events cũ hơn 24h bị xóa, mới hơn còn; giỏ ACTIVE
// hết hạn chưa gắn đơn bị xóa, giỏ còn hạn / CONVERTED / đã gắn
// đơn còn. Chỉ chạy khi DATABASE_URL trỏ localhost.
import assert from "node:assert/strict";
import { describe, it, after } from "node:test";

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
import { runDailyCleanup } from "./cleanup";
import { enqueueEmail } from "./email";

const PREFIX = "c27-test:";
const CART_TOKEN = "c27-cleanup-token";

after(async () => {
  await db.cart.deleteMany({ where: { token: { startsWith: CART_TOKEN } } });
  await db.rateLimitEvent.deleteMany({ where: { key: { startsWith: PREFIX } } });
  await db.$disconnect();
});

describe("runDailyCleanup (DB)", () => {
  it("xóa rate_limit_events cũ >24h, giữ hàng mới hơn", async () => {
    const key = `${PREFIX}prune:${Date.now()}`;
    await db.rateLimitEvent.create({
      data: { key, createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000) },
    });
    await db.rateLimitEvent.create({
      data: { key, createdAt: new Date(Date.now() - 23 * 60 * 60 * 1000) },
    });
    await db.rateLimitEvent.create({ data: { key } });
    const result = await runDailyCleanup();
    assert.ok(result.rateLimitEventsDeleted >= 1, "phải xóa ít nhất hàng cũ");
    const left = await db.rateLimitEvent.count({ where: { key } });
    assert.equal(left, 2, "giữ hàng 23h và hàng mới");
    await db.rateLimitEvent.deleteMany({ where: { key } });
  });

  it("xóa giỏ ACTIVE hết hạn chưa gắn đơn; giữ giỏ còn hạn, CONVERTED, đã gắn đơn", async () => {
    const stamp = Date.now();
    const past = new Date(Date.now() - 60_000);
    const future = new Date(Date.now() + 60 * 60 * 1000);
    const expired = await db.cart.create({
      data: { token: `${CART_TOKEN}-expired-${stamp}`, status: "ACTIVE", expiresAt: past },
    });
    const fresh = await db.cart.create({
      data: { token: `${CART_TOKEN}-fresh-${stamp}`, status: "ACTIVE", expiresAt: future },
    });
    const converted = await db.cart.create({
      data: { token: `${CART_TOKEN}-converted-${stamp}`, status: "CONVERTED", expiresAt: past },
    });
    // Giỏ hết hạn nhưng đã gắn đơn: tạo đơn tối thiểu gắn cartId.
    const category = await db.category.findFirst({ select: { id: true } });
    assert.ok(category, "cần ít nhất một danh mục để tạo đơn gắn giỏ");
    const product = await db.product.findFirst({
      where: { categoryId: category.id },
      select: { id: true },
    });
    assert.ok(product, "cần ít nhất một sản phẩm để tạo đơn gắn giỏ");
    const attached = await db.cart.create({
      data: { token: `${CART_TOKEN}-attached-${stamp}`, status: "ACTIVE", expiresAt: past },
    });
    const zone = await db.shippingZone.findFirst({ select: { id: true } });
    assert.ok(zone, "cần ít nhất một khu vực giao hàng để tạo đơn gắn giỏ");
    const order = await db.order.create({
      data: {
        code: `C27T${stamp}`.slice(0, 10),
        cartId: attached.id,
        senderName: "C27 Test",
        senderPhone: "0900000000",
        receiverName: "C27 Test",
        receiverPhone: "0900000000",
        address: "Địa chỉ test",
        area: "Test",
        deliveryDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
        deliverySlot: "MORNING",
        paymentMethod: "COD",
        subtotal: 100000,
        shippingFee: 25000,
        total: 125000,
        items: { create: [{ productId: product.id, name: "SP test", quantity: 1, price: 100000 }] },
      },
    });

    const result = await runDailyCleanup();
    assert.ok(result.cartsDeleted >= 1, "phải xóa ít nhất giỏ hết hạn");
    assert.equal(await db.cart.findUnique({ where: { id: expired.id } }), null, "giỏ hết hạn bị xóa");
    assert.ok(await db.cart.findUnique({ where: { id: fresh.id } }), "giỏ còn hạn còn");
    assert.ok(await db.cart.findUnique({ where: { id: converted.id } }), "giỏ CONVERTED còn");
    assert.ok(await db.cart.findUnique({ where: { id: attached.id } }), "giỏ đã gắn đơn còn");

    // Dọn: đơn test + các giỏ còn lại (đơn xóa trước vì FK cart).
    await db.order.delete({ where: { id: order.id } });
    await db.cart.deleteMany({ where: { token: { startsWith: `${CART_TOKEN}-` } } });
  });

  it("ca biên 24h: hàng cũ hơn 24h đúng 5 giây bị xóa, hàng mới hơn 24h đúng 5 giây còn", async () => {
    // prune dùng `createdAt < now - 24h` (lt, không phải lte): hàng
    // đúng ngưỡng về lý thuyết còn, nhưng thời gian trôi giữa lúc
    // tạo và lúc dọn khiến "đúng 24h" không ổn định — kiểm hai phía
    // cách ngưỡng 5 giây thay cho đúng 24h.
    const stamp = Date.now();
    const keyOld = `${PREFIX}edge-old:${stamp}`;
    const keyNew = `${PREFIX}edge-new:${stamp}`;
    await db.rateLimitEvent.create({
      data: { key: keyOld, createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000 - 5_000) },
    });
    await db.rateLimitEvent.create({
      data: { key: keyNew, createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000 + 5_000) },
    });
    await runDailyCleanup();
    assert.equal(
      await db.rateLimitEvent.count({ where: { key: keyOld } }),
      0,
      "hàng 24h + 5 giây phải bị xóa",
    );
    assert.equal(
      await db.rateLimitEvent.count({ where: { key: keyNew } }),
      1,
      "hàng 24h − 5 giây phải còn",
    );
    await db.rateLimitEvent.deleteMany({ where: { key: keyNew } });
  });

  it("KHÔNG đụng đơn hàng và email_outbox (số hàng + nội dung còn nguyên)", async () => {
    const stamp = Date.now();
    const category = await db.category.findFirst({ select: { id: true } });
    assert.ok(category, "cần ít nhất một danh mục để tạo đơn");
    const product = await db.product.findFirst({
      where: { categoryId: category.id },
      select: { id: true },
    });
    assert.ok(product, "cần ít nhất một sản phẩm để tạo đơn");
    const zone = await db.shippingZone.findFirst({ select: { id: true } });
    assert.ok(zone, "cần ít nhất một khu vực giao hàng để tạo đơn");
    const cart = await db.cart.create({
      data: {
        token: `${CART_TOKEN}-keep-${stamp}`,
        status: "ACTIVE",
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    const order = await db.order.create({
      data: {
        code: `D27T${stamp}`.slice(0, 10),
        cartId: cart.id,
        senderName: "D27 Test",
        senderPhone: "0900000001",
        receiverName: "D27 Test",
        receiverPhone: "0900000001",
        address: "Địa chỉ test D27",
        area: "Test",
        deliveryDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
        deliverySlot: "MORNING",
        paymentMethod: "COD",
        subtotal: 100000,
        shippingFee: 25000,
        total: 125000,
        items: { create: [{ productId: product.id, name: "SP test D27", quantity: 1, price: 100000 }] },
      },
    });
    // Hai hàng outbox qua lib (enqueueEmail, không chèn SQL thô):
    // một gắn đơn, một độc lập.
    const subject = `D27 outbox ${stamp}`;
    const bodyText = `Nội dung test D27 ${stamp} — không được đụng.`;
    const linked = await db.$transaction((tx) =>
      enqueueEmail(tx, {
        kind: "OWNER_NEW_ORDER",
        toAddress: "d27-test@example.com",
        subject,
        bodyText,
        orderId: order.id,
      }),
    );
    const standalone = await db.$transaction((tx) =>
      enqueueEmail(tx, {
        kind: "TEST",
        toAddress: "d27-test@example.com",
        subject: `${subject} standalone`,
        bodyText,
      }),
    );
    assert.ok(linked, "phải ghi được hàng outbox gắn đơn");
    assert.ok(standalone, "phải ghi được hàng outbox độc lập");
    const ordersBefore = await db.order.count();
    const outboxBefore = await db.emailOutbox.count();

    await runDailyCleanup();

    assert.equal(await db.order.count(), ordersBefore, "số đơn không đổi");
    const orderAfter = await db.order.findUnique({ where: { id: order.id } });
    assert.ok(orderAfter, "đơn test còn nguyên");
    assert.equal(orderAfter.total, 125000, "nội dung đơn không đổi");
    assert.equal(orderAfter.code, order.code, "mã đơn không đổi");
    assert.equal(await db.emailOutbox.count(), outboxBefore, "số hàng outbox không đổi");
    const linkedAfter = await db.emailOutbox.findUnique({ where: { id: linked.id } });
    assert.ok(linkedAfter, "hàng outbox gắn đơn còn nguyên");
    assert.equal(linkedAfter.subject, subject, "tiêu đề outbox không đổi");
    assert.equal(linkedAfter.bodyText, bodyText, "nội dung outbox không đổi");
    assert.equal(linkedAfter.status, "PENDING", "trạng thái outbox không đổi");
    assert.equal(linkedAfter.orderId, order.id, "liên kết đơn không đổi");
    assert.ok(
      await db.emailOutbox.findUnique({ where: { id: standalone.id } }),
      "hàng outbox độc lập còn nguyên",
    );

    // Dọn: outbox → đơn → giỏ (đơn xóa trước vì FK cart; outbox
    // xóa trước vì FK order SetNull cũng được, nhưng xóa tường minh).
    await db.emailOutbox.deleteMany({ where: { id: { in: [linked.id, standalone.id] } } });
    await db.order.delete({ where: { id: order.id } });
    await db.cart.deleteMany({ where: { token: { startsWith: `${CART_TOKEN}-` } } });
  });
});
