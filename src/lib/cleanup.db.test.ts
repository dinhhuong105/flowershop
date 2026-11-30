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
});
