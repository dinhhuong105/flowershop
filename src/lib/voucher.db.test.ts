// Test CÓ DB thật (Ngày 57 B) — mã giảm giá khi tạo đơn + nhất quán
// tổng tiền ở đơn → xuất CSV → chi tiết admin:
//   npm run test:db
// Chỉ chạy khi DATABASE_URL trỏ localhost; ngược lại file báo lỗi
// rõ và dừng (không bao giờ chạy lên DB production).
// Các ca kiểm: PERCENT giảm đúng; FIXED giảm đúng; chưa đủ đơn tối
// thiểu / hết hạn / đã tắt / mã không tồn tại → VoucherError, không
// tạo đơn; mã 1 lượt: đơn thứ hai bị chặn, usedCount vẫn 1; tổng
// tiền đơn = tiền hàng + ship − giảm; exportOrders trả đúng total +
// discountAmount; getAdminOrder trả đúng mức giảm + mã. Dữ liệu tự
// tạo (mã T57*) rồi tự xóa. Ngày 60 P2: dọn theo dấu vết test (tiền
// tố mã T57/T58 + slug SP tạm), không phụ thuộc danh sách ghi trong
// bộ nhớ — 1 test fail giữa chừng cũng không để lại rác làm hỏng
// lần chạy sau; `before` cũng dọn trước để chữa rác của lần chạy
// trước bị ngắt.

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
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
import { createOrder, VoucherError, type CreateOrderInput } from "./order";
import { VOUCHER_GENERIC_ERROR } from "./voucher";
import { getAdminOrder, transitionOrder } from "./admin/orders";
import { exportOrders } from "./admin/export";

const createdOrderCodes: string[] = [];
const createdCartIds: string[] = [];
let tempProductId: number | null = null;
let cheapProductId: number | null = null;
let zoneFee = 0;
const VOUCHER_CODE_PREFIXES = ["T57", "T58"];

async function makeCart(productId: number, quantity: number): Promise<string> {
  const cart = await db.cart.create({
    data: {
      token: randomBytes(16).toString("hex"),
      status: "ACTIVE",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      items: { create: [{ productId, quantity }] },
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

let phoneSeq = 300;
function nextPhones(): { senderPhone: string; receiverPhone: string } {
  phoneSeq += 1;
  return {
    senderPhone: `0902000${String(phoneSeq).padStart(3, "0")}`,
    receiverPhone: `0903000${String(phoneSeq).padStart(3, "0")}`,
  };
}

function baseInput(
  cartId: string,
  overrides: Partial<CreateOrderInput> = {},
): CreateOrderInput {
  const phones = nextPhones();
  return {
    cartId,
    senderName: "Người Đặt DB",
    senderPhone: phones.senderPhone,
    senderEmail: null,
    receiverName: "Người Nhận DB",
    receiverPhone: phones.receiverPhone,
    address: "1 đường DB Test",
    zoneId: 1,
    deliveryMethod: "SCHEDULED",
    deliveryDate: tomorrow(),
    deliverySlot: "08:00 – 10:00",
    cardMessage: null,
    note: null,
    paymentMethod: "COD",
    ...overrides,
  };
}

// Hôm nay theo giờ VN (YYYY-MM-DD) để khoanh vùng xuất CSV.
function todayVn(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// Ngày 60 P2 — dọn dữ liệu test theo dấu vết (tiền tố mã
// T57/T58 trên bản chụp mã của redemption + slug SP tạm), KHÔNG
// phụ thuộc danh sách createdOrderCodes ghi trong bộ nhớ. Nhờ vậy
// 1 test fail giữa chừng cũng không để lại rác: vd ca tranh lượt
// fail ở assert thì mã đơn thắng chưa kịp push vào danh sách, và
// hook `after` cũ còn chết thêm vì FK
// voucher_redemptions_voucherId_fkey (đơn thắng + redemption còn
// sót giữ voucher T58ONCE) khiến lần chạy sau rớt ngay ở `before`.
// Thứ tự: đơn → voucher → SP (xóa redemption/đơn trước để FK
// voucher được thỏa; xóa đơn cascade sang redemption của nó).
async function cleanupTestData() {
  const prefixOr = VOUCHER_CODE_PREFIXES.map((p) => ({
    code: { startsWith: p },
  }));
  const testOrders = await db.order.findMany({
    where: { redemption: { OR: prefixOr } },
    select: { code: true },
  });
  const codes = testOrders.map((o) => o.code);
  if (codes.length > 0) {
    await db.voucherRedemption.deleteMany({
      where: { order: { code: { in: codes } } },
    });
    await db.order.deleteMany({ where: { code: { in: codes } } });
  }
  await db.voucher.deleteMany({
    where: { OR: prefixOr },
  });
  await db.product.deleteMany({
    where: { slug: { in: ["sp-tam-voucher-t57", "sp-re-voucher-t57"] } },
  });
}

before(async () => {
  // Dọn rác của lần chạy trước bị ngắt giữa chừng (vd `after` cũ
  // chết vì FK) để lần chạy này bắt đầu sạch.
  await cleanupTestData();
  const zone = await db.shippingZone.findUnique({ where: { id: 1 } });
  assert.ok(zone, "cần khu vực id 1 (chạy seed gốc trước)");
  zoneFee = zone.fee;
  const category = await db.category.findFirst({ select: { id: true } });
  assert.ok(category, "cần ít nhất 1 danh mục (chạy seed gốc trước)");
  const product = await db.product.create({
    data: {
      name: "SP tạm voucher T57",
      slug: "sp-tam-voucher-t57",
      price: 200000,
      salePrice: null,
      categoryId: category.id,
      isActive: true,
      inStock: true,
      images: [],
    },
    select: { id: true },
  });
  tempProductId = product.id;
  const cheap = await db.product.create({
    data: {
      name: "SP rẻ voucher T57",
      slug: "sp-re-voucher-t57",
      price: 100000,
      salePrice: null,
      categoryId: category.id,
      isActive: true,
      inStock: true,
      images: [],
    },
    select: { id: true },
  });
  cheapProductId = cheap.id;
  await db.voucher.createMany({
    data: [
      { code: "T57P10", type: "PERCENT", value: 10, minOrder: 0, maxUses: null, usedCount: 0, isActive: true },
      { code: "T57F50", type: "FIXED", value: 50000, minOrder: 200000, maxUses: null, usedCount: 0, isActive: true },
      { code: "T57ONCE", type: "PERCENT", value: 20, minOrder: 0, maxUses: 1, usedCount: 0, isActive: true },
      { code: "T57EXP", type: "PERCENT", value: 10, minOrder: 0, maxUses: null, usedCount: 0, expiresAt: new Date(Date.now() - 1000), isActive: true },
      { code: "T57OFF", type: "PERCENT", value: 10, minOrder: 0, maxUses: null, usedCount: 0, isActive: false },
      { code: "T58ONCE", type: "PERCENT", value: 20, minOrder: 0, maxUses: 1, usedCount: 0, isActive: true },
      // Ngày 60 P4: mã 1 lượt riêng cho vòng đời đặt → hủy → đặt lại.
      { code: "T58REFUND", type: "PERCENT", value: 20, minOrder: 0, maxUses: 1, usedCount: 0, isActive: true },
    ],
  });
});

after(async () => {
  await cleanupTestData();
  // Giỏ: token ngẫu nhiên, không có dấu vết tiền tố nên vẫn dọn
  // theo danh sách id ghi trong bộ nhớ; giỏ mồ côi (lần chạy bị
  // ngắt) vô hại với lần chạy sau nên không cần quét thêm.
  await db.cartItem.deleteMany({ where: { cartId: { in: createdCartIds } } });
  await db.cart.deleteMany({ where: { id: { in: createdCartIds } } });
});

describe("voucher khi tạo đơn (Ngày 57 B)", () => {
  it("PERCENT 10% trên tiền hàng 200000 → giảm 20000, total đã trừ, redemption + usedCount đúng", async () => {
    assert.ok(tempProductId);
    const cartId = await makeCart(tempProductId, 1);
    const created = await createOrder(baseInput(cartId, { voucherCode: "T57P10" }));
    createdOrderCodes.push(created.code);
    assert.equal(created.discountAmount, 20000);
    assert.equal(created.total, 200000 + zoneFee - 20000);
    const detail = await getAdminOrder(created.code);
    assert.equal(detail?.discountAmount, 20000);
    assert.equal(detail?.voucherCode, "T57P10");
    assert.equal(detail?.total, created.total);
    const voucher = await db.voucher.findUnique({ where: { code: "T57P10" } });
    assert.equal(voucher?.usedCount, 1);
  });

  it("FIXED 50000, đủ đơn tối thiểu → giảm đúng 50000", async () => {
    assert.ok(tempProductId);
    const cartId = await makeCart(tempProductId, 1);
    const created = await createOrder(baseInput(cartId, { voucherCode: "T57F50" }));
    createdOrderCodes.push(created.code);
    assert.equal(created.discountAmount, 50000);
    assert.equal(created.total, 200000 + zoneFee - 50000);
  });

  it("chưa đủ đơn tối thiểu → VoucherError, không tạo đơn (giữ câu riêng)", async () => {
    assert.ok(cheapProductId);
    const cartId = await makeCart(cheapProductId, 1);
    await assert.rejects(
      () => createOrder(baseInput(cartId, { voucherCode: "T57F50" })),
      (e: unknown) =>
        e instanceof VoucherError && /chưa đủ/.test(e.message),
    );
  });

  it("mã hết hạn / đã tắt / không tồn tại → VoucherError câu chung, không tạo đơn", async () => {
    assert.ok(tempProductId);
    for (const code of ["T57EXP", "T57OFF", "T57NOPE"]) {
      const cartId = await makeCart(tempProductId, 1);
      await assert.rejects(
        () => createOrder(baseInput(cartId, { voucherCode: code })),
        (e: unknown) =>
          e instanceof VoucherError && e.message === VOUCHER_GENERIC_ERROR,
        `mã ${code} phải bị từ chối bằng câu chung`,
      );
    }
  });

  it("mã 1 lượt: đơn thứ hai bị chặn bằng câu chung, usedCount vẫn 1", async () => {
    assert.ok(tempProductId);
    const cartId1 = await makeCart(tempProductId, 1);
    const first = await createOrder(baseInput(cartId1, { voucherCode: "T57ONCE" }));
    createdOrderCodes.push(first.code);
    assert.equal(first.discountAmount, 40000);
    const cartId2 = await makeCart(tempProductId, 1);
    await assert.rejects(
      () => createOrder(baseInput(cartId2, { voucherCode: "T57ONCE" })),
      (e: unknown) =>
        e instanceof VoucherError && e.message === VOUCHER_GENERIC_ERROR,
    );
    const voucher = await db.voucher.findUnique({ where: { code: "T57ONCE" } });
    assert.equal(voucher?.usedCount, 1);
  });

  // Ngày 58 P2.1: hai createOrder SONG SONG thật (Promise.all) cùng
  // mã 1 lượt — ca tuần tự Ngày 57 chỉ chứng minh validateVoucher
  // chặn đơn thứ hai, chưa chạm tới updateMany có điều kiện chống
  // tranh. Đúng 1 đơn thành công, usedCount = 1, đúng 1 redemption.
  it("tranh lượt cuối: hai đơn song song cùng mã 1 lượt → 1 thành công, usedCount = 1, 1 redemption", async () => {
    assert.ok(tempProductId);
    const cartId1 = await makeCart(tempProductId, 1);
    const cartId2 = await makeCart(tempProductId, 1);
    const results = await Promise.allSettled([
      createOrder(baseInput(cartId1, { voucherCode: "T58ONCE" })),
      createOrder(baseInput(cartId2, { voucherCode: "T58ONCE" })),
    ]);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    // Ngày 60 P2: ghi đơn thắng vào danh sách dọn NGAY khi tạo,
    // trước mọi assert — assert rớt cũng không để đơn mồ côi.
    // (Dù vậy, `after` vẫn dọn được đơn này theo tiền tố mã.)
    if (fulfilled.length === 1) {
      createdOrderCodes.push(
        (fulfilled[0] as PromiseFulfilledResult<{ code: string }>).value.code,
      );
    }
    assert.equal(fulfilled.length, 1, "đúng 1 đơn thành công");
    assert.equal(rejected.length, 1, "đúng 1 đơn bị từ chối");
    assert.ok(
      rejected[0].status === "rejected" &&
        rejected[0].reason instanceof VoucherError &&
        rejected[0].reason.message === VOUCHER_GENERIC_ERROR,
      "đơn thua bị từ chối bằng VoucherError với câu chung",
    );
    const winnerCode = (
      fulfilled[0] as PromiseFulfilledResult<{ code: string }>
    ).value.code;
    const voucher = await db.voucher.findUnique({ where: { code: "T58ONCE" } });
    assert.equal(voucher?.usedCount, 1);
    const redemptions = await db.voucherRedemption.count({
      where: { voucherId: voucher!.id },
    });
    assert.equal(redemptions, 1);
    const redemption = await db.voucherRedemption.findFirst({
      where: { voucherId: voucher!.id },
      select: { orderId: true, discountAmount: true },
    });
    assert.ok(redemption);
    assert.equal(redemption.discountAmount, 40000);
    const winner = await db.order.findUnique({
      where: { code: winnerCode },
      select: { id: true },
    });
    assert.equal(redemption.orderId, winner?.id);
  });

  // Ngày 60 P4 — vòng đời đặt → hủy → đặt lại: hủy đơn trả lượt
  // (redemption đánh dấu refundedAt, usedCount về 0) thì mã 1 lượt
  // dùng lại được cho đơn mới.
  it("vòng đời đặt → hủy → đặt lại: hủy trả lượt, mã 1 lượt dùng lại được", async () => {
    assert.ok(tempProductId);
    const cartId1 = await makeCart(tempProductId, 1);
    const first = await createOrder(baseInput(cartId1, { voucherCode: "T58REFUND" }));
    createdOrderCodes.push(first.code);
    assert.equal(first.discountAmount, 40000);
    let voucher = await db.voucher.findUnique({ where: { code: "T58REFUND" } });
    assert.equal(voucher?.usedCount, 1);
    const cancelled = await transitionOrder(first.code, "CANCELLED", "NEW", {
      reason: "Khách đổi ý — trả lượt mã",
    });
    assert.equal(cancelled.ok, true);
    voucher = await db.voucher.findUnique({ where: { code: "T58REFUND" } });
    assert.equal(voucher?.usedCount, 0, "hủy phải trả lại lượt");
    const redemption = await db.voucherRedemption.findFirst({
      where: { voucherId: voucher!.id },
    });
    assert.ok(redemption, "redemption phải còn nguyên sau hủy");
    assert.ok(redemption!.refundedAt instanceof Date, "redemption phải đánh dấu refundedAt");
    // Đặt lại cùng mã phải thành công (lượt đã về).
    const cartId2 = await makeCart(tempProductId, 1);
    const second = await createOrder(baseInput(cartId2, { voucherCode: "T58REFUND" }));
    createdOrderCodes.push(second.code);
    assert.equal(second.discountAmount, 40000);
    voucher = await db.voucher.findUnique({ where: { code: "T58REFUND" } });
    assert.equal(voucher?.usedCount, 1);
  });

  it("exportOrders: total đã trừ giảm, discountAmount khớp, tiền hàng + ship − giảm = total", async () => {
    // Dùng đơn PERCENT đã tạo ở ca đầu (tìm theo mã đã lưu).
    const code = createdOrderCodes[0];
    assert.ok(code, "cần đơn đã tạo ở ca PERCENT");
    const today = todayVn();
    const { rows } = await exportOrders({ from: today, to: today, tab: "all" });
    const row = rows.find((r) => r.code === code);
    assert.ok(row, "đơn giảm giá phải có trong CSV xuất hôm nay");
    assert.equal(row.discountAmount, 20000);
    assert.equal(row.subtotal + row.shippingFee - row.discountAmount, row.total);
  });
});
