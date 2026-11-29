// Test DB cho Ngày 23 C1: giá lúc thêm vào giỏ (priceAtAdd) + dọn dòng
// không còn bán. Chạy: npx tsx --test src/lib/cart-price.db.test.ts
// Chỉ chạy khi DATABASE_URL trỏ localhost.
process.loadEnvFile(".env");

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { randomBytes } from "node:crypto";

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

import { db } from "@/lib/db";
import { addItem, removeUnavailableItems } from "@/lib/cart";
import { createOrder, type CreateOrderInput } from "@/lib/order";

const createdOrderCodes: string[] = [];
const createdCartIds: string[] = [];
const createdProductIds: number[] = [];

async function makeProduct(price: number, suffix: string) {
  const p = await db.product.create({
    data: {
      categoryId: 1,
      name: `SP Test Giá ${suffix}`,
      slug: `dbcart-price-${suffix}`,
      price,
      salePrice: null,
      images: [],
      tags: [],
      sku: `DBCART-${suffix}`,
      isActive: true,
      inStock: true,
    },
    select: { id: true },
  });
  createdProductIds.push(p.id);
  return p.id;
}

async function makeCart() {
  const cart = await db.cart.create({
    data: {
      token: randomBytes(32).toString("hex"),
      status: "ACTIVE",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
    select: { id: true },
  });
  createdCartIds.push(cart.id);
  return cart.id;
}

function tomorrow(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

let phoneSeq = 500;
function baseInput(cartId: string): CreateOrderInput {
  phoneSeq += 1;
  return {
    cartId,
    senderName: "Người Đặt DB",
    senderPhone: `0905000${String(phoneSeq).padStart(3, "0")}`,
    senderEmail: null,
    receiverName: "Người Nhận DB",
    receiverPhone: `0906000${String(phoneSeq).padStart(3, "0")}`,
    address: "1 đường DB Test",
    zoneId: 1,
    deliveryMethod: "SCHEDULED",
    deliveryDate: tomorrow(),
    deliverySlot: "08:00 – 10:00",
    cardMessage: null,
    note: null,
    paymentMethod: "COD",
  };
}

before(async () => {
  const category = await db.category.findFirst({ where: { id: 1 }, select: { id: true } });
  assert.ok(category, "cần danh mục id 1 (chạy seed gốc trước)");
});

after(async () => {
  if (createdOrderCodes.length > 0) {
    await db.order.deleteMany({ where: { code: { in: createdOrderCodes } } });
  }
  if (createdCartIds.length > 0) {
    await db.cartItem.deleteMany({ where: { cartId: { in: createdCartIds } } });
    await db.cart.deleteMany({ where: { id: { in: createdCartIds } } });
  }
  if (createdProductIds.length > 0) {
    await db.product.deleteMany({ where: { id: { in: createdProductIds } } });
  }
  await db.$disconnect();
});

describe("Ngày 23 C1: priceAtAdd", () => {
  it("addItem lưu giá lúc thêm; thêm lần 2 giữ giá cũ + cộng dồn SL (kẹp 20)", async () => {
    const productId = await makeProduct(100000, "a");
    const cartId = await makeCart();
    await addItem(cartId, productId, 2, 100000);
    let row = await db.cartItem.findFirstOrThrow({ where: { cartId, productId } });
    assert.equal(row.priceAtAdd, 100000);
    assert.equal(row.quantity, 2);
    // Thêm lần 2 với giá mới 120000: số lượng cộng dồn, priceAtAdd GIỮ 100000.
    await addItem(cartId, productId, 3, 120000);
    row = await db.cartItem.findFirstOrThrow({ where: { cartId, productId } });
    assert.equal(row.priceAtAdd, 100000);
    assert.equal(row.quantity, 5);
    // Cộng dồn vượt 20 thì kẹp ở 20.
    await addItem(cartId, productId, 30, 120000);
    row = await db.cartItem.findFirstOrThrow({ where: { cartId, productId } });
    assert.equal(row.quantity, 20);
    assert.equal(row.priceAtAdd, 100000);
  });

  it("giá đổi giữa lúc thêm giỏ và đặt hàng → đơn dùng giá MỚI", async () => {
    const productId = await makeProduct(100000, "b");
    const cartId = await makeCart();
    await addItem(cartId, productId, 2, 100000);
    // Đổi giá SP sau khi thêm vào giỏ.
    await db.product.update({ where: { id: productId }, data: { price: 120000 } });
    const created = await createOrder(baseInput(cartId));
    createdOrderCodes.push(created.code);
    const order = await db.order.findUniqueOrThrow({ where: { code: created.code } });
    const items = await db.orderItem.findMany({ where: { orderId: order.id } });
    assert.equal(items.length, 1);
    assert.equal(items[0].price, 120000, "đơn phải chốt giá mới, không dùng giá lúc thêm");
    assert.equal(order.subtotal, 240000);
    const zone = await db.shippingZone.findUniqueOrThrow({ where: { id: 1 } });
    assert.equal(order.total, 240000 + zone.fee);
  });
});

describe("Ngày 23 C1: dọn dòng không còn bán", () => {
  it("removeUnavailableItems chỉ dọn dòng ẩn/hết hàng, giữ dòng còn bán", async () => {
    const okId = await makeProduct(100000, "c1");
    const hiddenId = await makeProduct(100000, "c2");
    const oosId = await makeProduct(100000, "c3");
    const cartId = await makeCart();
    await addItem(cartId, okId, 1, 100000);
    await addItem(cartId, hiddenId, 2, 100000);
    await addItem(cartId, oosId, 3, 100000);
    await db.product.update({ where: { id: hiddenId }, data: { isActive: false } });
    await db.product.update({ where: { id: oosId }, data: { inStock: false } });
    const removed = await removeUnavailableItems(cartId);
    assert.equal(removed, 2);
    const remaining = await db.cartItem.findMany({ where: { cartId } });
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].productId, okId);
    assert.equal(remaining[0].quantity, 1);
    // Giỏ đã sạch: gọi lại thì dọn 0 dòng.
    assert.equal(await removeUnavailableItems(cartId), 0);
  });
});
