// Test CÓ DB thật (Ngày 9 D9-6) — chạy riêng, KHÔNG nằm trong
// `npm test` (unit test thường vẫn chạy không cần DB).
//   npm run test:db
// Chỉ chạy khi DATABASE_URL trỏ localhost; ngược lại file báo lỗi
// rõ và dừng (không bao giờ chạy lên DB production).
// Các ca kiểm: truy vấn danh sách/lọc/đếm tab trên Postgres thật,
// hồi quy lỗi enum 42883 của D8-3 (tham số text so cột enum → 500),
// thông báo lỗi chuyển trạng thái dùng nhãn tiếng Việt, số liệu
// dashboard. Dữ liệu tự tạo (mã DBTST00001/02) rồi tự xóa.

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";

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
import {
  getAdminOrder,
  listAdminOrders,
  transitionOrder,
} from "./orders";
import { getAdminDashboardStats, getOrderStatusCounts, getRecentOrders } from "./dashboard";

const CODE_A = "DBTST00001"; // NEW, COD, UNPAID
const CODE_B = "DBTST00002"; // CONFIRMED, BANK_TRANSFER, PAID
const CODE_C = "DBTST00003"; // COMPLETED, sự kiện hoàn tất cách đây 3 ngày
const CODE_D = "DBTST00004"; // COMPLETED, sự kiện hoàn tất cách đây 8 ngày
const CODE_E = "DBTST00005"; // COMPLETED, HAI sự kiện hoàn tất cùng lúc
const CODE_F = "DBTST00006"; // NEW, BANK_TRANSFER, UNPAID, giao hôm nay
const CODE_G = "DBTST00007"; // CANCELLED, BANK_TRANSFER, UNPAID, giao hôm nay
const TEST_CODES = [CODE_A, CODE_B, CODE_C, CODE_D, CODE_E, CODE_F, CODE_G];

// Tạo đơn COMPLETED với các sự kiện STATUS_CHANGE → COMPLETED tại
// đúng thời điểm cho trước (sửa 12 mục verdict Ngày 9, mục 9+10).
// Trả về đơn đã tạo (kèm total để test đối chiếu delta doanh thu).
async function createCompletedTestOrder(code: string, eventDates: Date[]) {
  const product = await db.product.findFirst({
    where: { id: 1 },
    select: { id: true, name: true, salePrice: true, price: true },
  });
  assert.ok(product, "cần sản phẩm id 1 (chạy seed gốc trước)");
  const unitPrice = product.salePrice ?? product.price;
  return db.order.create({
    data: {
      code,
      senderName: "DB Test",
      senderPhone: "0900000011",
      senderEmail: null,
      receiverName: "Người Nhận DB",
      receiverPhone: "0900000012",
      address: "1 đường DB Test",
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
      paidAt: null,
      status: "COMPLETED",
      items: {
        create: [
          {
            productId: product.id,
            name: product.name,
            price: unitPrice,
            quantity: 1,
            image: null,
          },
        ],
      },
      events: {
        create: eventDates.map((createdAt) => ({
          type: "STATUS_CHANGE" as const,
          fromStatus: "DELIVERING" as const,
          toStatus: "COMPLETED" as const,
          note: null,
          createdAt,
        })),
      },
    },
  });
}

const daysAgo = (n: number): Date =>
  new Date(Date.now() - n * 24 * 60 * 60 * 1000);

async function createTestOrder(code: string, status: "NEW" | "CONFIRMED") {
  const product = await db.product.findFirst({
    where: { id: 1 },
    select: { id: true, name: true, salePrice: true, price: true },
  });
  assert.ok(product, "cần sản phẩm id 1 (chạy seed gốc trước)");
  const unitPrice = product.salePrice ?? product.price;
  return db.order.create({
    data: {
      code,
      senderName: "DB Test",
      senderPhone: "0900000011",
      senderEmail: null,
      receiverName: "Người Nhận DB",
      receiverPhone: "0900000012",
      address: "1 đường DB Test",
      area: "Khu vực trung tâm",
      deliveryDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
      deliverySlot: "08:00 – 10:00",
      deliveryMethod: "SCHEDULED",
      deliverySurcharge: 0,
      subtotal: unitPrice,
      shippingFee: 25000,
      total: unitPrice + 25000,
      paymentMethod: status === "NEW" ? "COD" : "BANK_TRANSFER",
      paymentStatus: status === "NEW" ? "UNPAID" : "PAID",
      paidAt: status === "NEW" ? null : new Date(),
      status,
      items: {
        create: [
          {
            productId: product.id,
            name: product.name,
            price: unitPrice,
            quantity: 1,
            image: null,
          },
        ],
      },
    },
  });
}

// Đơn test cho link thẻ dashboard (Ngày 10 D10-2): chuyển khoản chưa
// thu + trạng thái + ngày giao tùy chọn — để kiểm số đếm dashboard
// khớp total danh sách đích khi dùng bộ lọc mới (method + exclude).
async function createLinkTestOrder(
  code: string,
  status: "NEW" | "CANCELLED",
  deliveryDate: Date,
) {
  const product = await db.product.findFirst({
    where: { id: 1 },
    select: { id: true, name: true, salePrice: true, price: true },
  });
  assert.ok(product, "cần sản phẩm id 1 (chạy seed gốc trước)");
  const unitPrice = product.salePrice ?? product.price;
  return db.order.create({
    data: {
      code,
      senderName: "DB Test",
      senderPhone: "0900000011",
      senderEmail: null,
      receiverName: "Người Nhận DB",
      receiverPhone: "0900000012",
      address: "1 đường DB Test",
      area: "Khu vực trung tâm",
      deliveryDate,
      deliverySlot: "08:00 – 10:00",
      deliveryMethod: "SCHEDULED",
      deliverySurcharge: 0,
      subtotal: unitPrice,
      shippingFee: 25000,
      total: unitPrice + 25000,
      paymentMethod: "BANK_TRANSFER",
      paymentStatus: "UNPAID",
      paidAt: null,
      status,
      items: {
        create: [
          {
            productId: product.id,
            name: product.name,
            price: unitPrice,
            quantity: 1,
            image: null,
          },
        ],
      },
    },
  });
}

before(async () => {
  await db.order.deleteMany({
    where: { code: { in: TEST_CODES } },
  });
  await createTestOrder(CODE_A, "NEW");
  await createTestOrder(CODE_B, "CONFIRMED");
});

after(async () => {
  await db.order.deleteMany({
    where: { code: { in: TEST_CODES } },
  });
  await db.$disconnect();
});

describe("listAdminOrders trên Postgres thật (Ngày 9 D9-6)", () => {
  // Hồi quy lỗi D8-3: lọc payment và tab trạng thái từng trả HTTP 500
  // (tham số text so cột enum, Postgres 42883) vì thiếu ép kiểu
  // ::"PaymentStatus" / ::"OrderStatus". Nếu ép kiểu mất đi, các
  // gọi dưới đây ném lỗi ngay — test này bắt đúng lỗi đó.
  it("lọc payment + tab trạng thái không ném 42883", async () => {
    const byPayment = await listAdminOrders({ payment: "PAID", q: "DBTST" });
    assert.equal(byPayment.total, 1);
    assert.equal(byPayment.orders[0].code, CODE_B);
    const unpaid = await listAdminOrders({ payment: "UNPAID", q: "DBTST" });
    assert.equal(unpaid.total, 1);
    assert.equal(unpaid.orders[0].code, CODE_A);
    const tabNew = await listAdminOrders({ tab: "NEW", q: "DBTST" });
    assert.equal(tabNew.total, 1);
    assert.equal(tabNew.orders[0].code, CODE_A);
    const tabConfirmed = await listAdminOrders({ tab: "CONFIRMED", q: "DBTST" });
    assert.equal(tabConfirmed.total, 1);
    assert.equal(tabConfirmed.orders[0].code, CODE_B);
  });

  it("tìm theo mã + số đếm tab khớp dữ liệu", async () => {
    const all = await listAdminOrders({ tab: "all", q: "DBTST" });
    assert.equal(all.total, 2);
    assert.equal(all.counts.NEW, 1);
    assert.equal(all.counts.CONFIRMED, 1);
    assert.equal(all.counts.all, 2);
    assert.equal(all.counts.CANCELLED, 0);
    const one = await listAdminOrders({ q: CODE_A });
    assert.equal(one.total, 1);
    assert.equal(one.orders[0].code, CODE_A);
  });

  it("phân trang: page=99 trả 0 đơn, giữ nguyên tổng", async () => {
    const page99 = await listAdminOrders({ tab: "all", q: "DBTST", page: 99 });
    assert.equal(page99.orders.length, 0);
    assert.equal(page99.total, 2);
    assert.equal(page99.totalPages, 1);
    assert.equal(page99.page, 99);
  });
});

describe("thông báo lỗi dùng nhãn tiếng Việt (Ngày 9 D9-5)", () => {
  it("chuyển sai bước: 'Đã tiếp nhận' → 'Đã giao', không có mã enum", async () => {
    const result = await transitionOrder(CODE_A, "COMPLETED", "NEW");
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(
        result.error,
        "Không thể chuyển đơn từ Đã tiếp nhận sang Đã giao.",
      );
      assert.ok(!result.error.includes("NEW"));
      assert.ok(!result.error.includes("COMPLETED"));
    }
  });
});

describe("số liệu dashboard trên DB thật (Ngày 9 D9-8)", () => {
  it("getAdminDashboardStats trả số, đơn cần xử lý ≥ 2 đơn test", async () => {
    const stats = await getAdminDashboardStats();
    assert.equal(typeof stats.pendingCount, "number");
    assert.equal(typeof stats.todayDeliveryCount, "number");
    assert.equal(typeof stats.unpaidBankTransferCount, "number");
    assert.equal(typeof stats.revenueToday, "number");
    assert.equal(typeof stats.revenue7Days, "number");
    assert.ok(stats.pendingCount >= 2, `pendingCount = ${stats.pendingCount}`);
    assert.ok(stats.revenue7Days >= stats.revenueToday);
  });

  // Ranh giới ngày (sửa 12 mục verdict Ngày 9, mục 9): trước đây
  // seed đặt cả 5 sự kiện COMPLETED ở "now" nên doanh thu hôm nay
  // luôn bằng doanh thu 7 ngày — test này chưa chứng minh được ranh
  // giới. Đơn hoàn tất 3 ngày trước chỉ tính vào 7 ngày (không tính
  // vào hôm nay); đơn hoàn tất 8 ngày trước bị loại khỏi cả hai.
  // Đối chiếu bằng delta trước/sau để không phụ thuộc dữ liệu có sẵn
  // trong DB (vd đơn mẫu Ngày 7).
  it("ranh giới ngày: đơn 3 ngày trước chỉ vào 7 ngày, đơn 8 ngày trước bị loại", async () => {
    const before = await getAdminDashboardStats();
    const threeDays = await createCompletedTestOrder(CODE_C, [daysAgo(3)]);
    // Đơn 8 ngày trước chỉ cần tồn tại (không cộng vào đâu) nên không
    // cần giữ biến.
    await createCompletedTestOrder(CODE_D, [daysAgo(8)]);
    try {
      const afterStats = await getAdminDashboardStats();
      assert.equal(
        afterStats.revenueToday,
        before.revenueToday,
        "đơn 3 ngày và 8 ngày trước không được tính vào hôm nay",
      );
      assert.equal(
        afterStats.revenue7Days,
        before.revenue7Days + threeDays.total,
        "chỉ đơn 3 ngày trước cộng vào 7 ngày, đơn 8 ngày trước bị loại",
      );
      assert.ok(
        afterStats.revenue7Days > afterStats.revenueToday,
        "sau khi thêm đơn 3 ngày trước, doanh thu 7 ngày phải lớn hơn hôm nay",
      );
    } finally {
      await db.order.deleteMany({
        where: { code: { in: [CODE_C, CODE_D] } },
      });
    }
  });

  // Hồi quy tính trùng doanh thu (sửa 12 mục verdict Ngày 9, mục 10):
  // trước sửa, dashboard cộng theo từng sự kiện STATUS_CHANGE →
  // COMPLETED nên một đơn hoàn tất 2 lần bị tính 2 lần. Sau sửa phải
  // gom theo orderId, chỉ tính 1 lần.
  it("một đơn có 2 sự kiện COMPLETED chỉ tính doanh thu 1 lần", async () => {
    const before = await getAdminDashboardStats();
    const now = new Date();
    const order = await createCompletedTestOrder(CODE_E, [now, now]);
    try {
      const afterStats = await getAdminDashboardStats();
      assert.equal(
        afterStats.revenueToday,
        before.revenueToday + order.total,
        "đơn có 2 sự kiện hoàn tất cùng lúc chỉ cộng 1 lần vào hôm nay",
      );
      assert.equal(
        afterStats.revenue7Days,
        before.revenue7Days + order.total,
        "đơn có 2 sự kiện hoàn tất cùng lúc chỉ cộng 1 lần vào 7 ngày",
      );
    } finally {
      await db.order.deleteMany({ where: { code: CODE_E } });
    }
  });
});

describe("link thẻ dashboard khớp số trên thẻ (Ngày 10 D10-2)", () => {
  // Trước sửa, 2 link thẻ sai: "Đơn giao hôm nay" trỏ tới
  // ?tab=all&date=... (lẫn đơn hủy, danh sách ra 12 trong khi thẻ
  // ghi 11); "Chuyển khoản chưa thu" trỏ tới ?tab=all&payment=UNPAID
  // (lẫn cả COD chưa thu, danh sách ra 24 trong khi thẻ ghi 7).
  // Sau sửa, link mới thêm method=BANK_TRANSFER + exclude=CANCELLED
  // (thẻ giao hôm nay chỉ thêm exclude). Test so delta số đếm
  // dashboard với delta total danh sách đích — dùng delta để không
  // phụ thuộc dữ liệu có sẵn trong DB.
  it("số đếm dashboard (delta) = total danh sách đích (delta) với bộ lọc mới", async () => {
    const before = await getAdminDashboardStats();
    const today = new Date(`${before.todayVn}T00:00:00Z`);
    const listBefore = {
      bank: await listAdminOrders({
        tab: "all",
        payment: "UNPAID",
        method: "BANK_TRANSFER",
        exclude: "CANCELLED",
        q: "DBTST",
      }),
      today: await listAdminOrders({
        tab: "all",
        date: before.todayVn,
        exclude: "CANCELLED",
        q: "DBTST",
      }),
      pending: await listAdminOrders({ tab: "pending", q: "DBTST" }),
    };
    // Đơn F (NEW, chuyển khoản chưa thu, giao hôm nay) cộng vào cả 3
    // số; đơn G (đã hủy, cùng phương thức + ngày giao) không cộng
    // vào đâu.
    await createLinkTestOrder(CODE_F, "NEW", today);
    await createLinkTestOrder(CODE_G, "CANCELLED", today);
    try {
      const after = await getAdminDashboardStats();
      assert.equal(
        after.pendingCount - before.pendingCount,
        1,
        "chỉ đơn F (NEW) cộng vào cần xử lý, đơn G đã hủy không cộng",
      );
      assert.equal(
        after.todayDeliveryCount - before.todayDeliveryCount,
        1,
        "chỉ đơn F cộng vào giao hôm nay, đơn G đã hủy không cộng",
      );
      assert.equal(
        after.unpaidBankTransferCount - before.unpaidBankTransferCount,
        1,
        "chỉ đơn F cộng vào chuyển khoản chưa thu, đơn G đã hủy không cộng",
      );
      const bankAfter = await listAdminOrders({
        tab: "all",
        payment: "UNPAID",
        method: "BANK_TRANSFER",
        exclude: "CANCELLED",
        q: "DBTST",
      });
      assert.equal(
        bankAfter.total - listBefore.bank.total,
        after.unpaidBankTransferCount - before.unpaidBankTransferCount,
        "link chuyển khoản chưa thu: delta danh sách = delta số trên thẻ",
      );
      const todayAfter = await listAdminOrders({
        tab: "all",
        date: after.todayVn,
        exclude: "CANCELLED",
        q: "DBTST",
      });
      assert.equal(
        todayAfter.total - listBefore.today.total,
        after.todayDeliveryCount - before.todayDeliveryCount,
        "link giao hôm nay: delta danh sách = delta số trên thẻ",
      );
      const pendingAfter = await listAdminOrders({ tab: "pending", q: "DBTST" });
      assert.equal(
        pendingAfter.total - listBefore.pending.total,
        after.pendingCount - before.pendingCount,
        "link cần xử lý: delta danh sách = delta số trên thẻ",
      );
      // Hồi quy link cũ (chỉ payment=UNPAID, không method, không
      // loại hủy): link này hiện nhiều hơn số trên thẻ (lẫn đơn COD
      // A và đơn hủy G) nên không được dùng nữa.
      const oldLink = await listAdminOrders({
        tab: "all",
        payment: "UNPAID",
        q: "DBTST",
      });
      assert.ok(
        oldLink.total >
          after.unpaidBankTransferCount - before.unpaidBankTransferCount,
        "link cũ payment=UNPAID hiện nhiều hơn số trên thẻ (lẫn COD + đơn hủy)",
      );
    } finally {
      await db.order.deleteMany({
        where: { code: { in: [CODE_F, CODE_G] } },
      });
    }
  });
});

describe("số liệu cột phải dashboard (thiết kế lại admin 25/11)", () => {
  const CODE_H = "DBTST00008"; // NEW
  const CODE_I = "DBTST00009"; // CANCELLED

  // Đếm theo trạng thái: đủ 6 trạng thái, tổng bằng tổng số đơn,
  // delta đúng khi thêm đơn mới/hủy. Dùng delta để không phụ thuộc
  // dữ liệu có sẵn trong DB (đơn mẫu Ngày 7, đơn seed).
  it("getOrderStatusCounts: đủ 6 trạng thái, tổng = tổng số đơn", async () => {
    const before = await getOrderStatusCounts();
    const totalBefore = await db.order.count();
    assert.equal(before.length, 6, "phải trả đủ 6 trạng thái");
    assert.equal(
      before.reduce((sum, row) => sum + row.count, 0),
      totalBefore,
      "tổng số đếm theo trạng thái phải bằng tổng số đơn",
    );
    await createTestOrder(CODE_H, "NEW");
    await createLinkTestOrder(CODE_I, "CANCELLED", new Date());
    try {
      const after = await getOrderStatusCounts();
      const byStatus = new Map(after.map((row) => [row.status, row.count]));
      const beforeMap = new Map(before.map((row) => [row.status, row.count]));
      assert.equal(
        (byStatus.get("NEW") ?? 0) - (beforeMap.get("NEW") ?? 0),
        1,
        "thêm 1 đơn NEW thì đếm NEW tăng 1",
      );
      assert.equal(
        (byStatus.get("CANCELLED") ?? 0) - (beforeMap.get("CANCELLED") ?? 0),
        1,
        "thêm 1 đơn CANCELLED thì đếm CANCELLED tăng 1",
      );
      assert.equal(
        after.reduce((sum, row) => sum + row.count, 0),
        totalBefore + 2,
        "tổng tăng đúng 2",
      );
    } finally {
      await db.order.deleteMany({
        where: { code: { in: [CODE_H, CODE_I] } },
      });
    }
  });

  // Đơn mới nhất: đơn vừa tạo phải đứng đầu, giới hạn đúng số lượng.
  it("getRecentOrders: đơn mới tạo đứng đầu, tôn trọng giới hạn", async () => {
    await createTestOrder(CODE_H, "NEW");
    try {
      const latest = await getRecentOrders(1);
      assert.equal(latest.length, 1);
      assert.equal(latest[0].code, CODE_H, "đơn mới tạo phải đứng đầu");
      assert.equal(latest[0].status, "NEW");
      const two = await getRecentOrders(2);
      assert.equal(two.length, 2);
      assert.equal(two[0].code, CODE_H);
    } finally {
      await db.order.deleteMany({ where: { code: CODE_H } });
    }
  });
});

describe("xử lý một đơn không làm 'nhảy thứ tự' các đơn còn lại (Ngày 17, lỗi (b))", () => {
  // 4 đơn cùng ngày giao + cùng khung giờ + cùng createdAt (tạo cùng
  // lúc): chỉ khóa phụ id mới cho thứ tự toàn phần ổn định. Không có
  // khóa phụ, Postgres được trả hàng theo thứ tự tùy ý và danh sách
  // có thể đổi thứ tự giữa hai lần tải (hồi quy Ngày 17).
  // q="DBTST0001" chỉ khớp 4 mã này (không khớp DBTST00001..07).
  const CODE_H = "DBTST00011";
  const CODE_I = "DBTST00012";
  const CODE_J = "DBTST00013";
  const CODE_K = "DBTST00014";
  const ORDER_CODES = [CODE_H, CODE_I, CODE_J, CODE_K];
  const SAME_CREATED_AT = new Date("2026-11-27T10:00:00.000Z");
  const FAR_DELIVERY = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  async function createSameTimeOrder(code: string) {
    const product = await db.product.findFirst({
      where: { id: 1 },
      select: { id: true, name: true, salePrice: true, price: true },
    });
    assert.ok(product, "cần sản phẩm id 1 (chạy seed gốc trước)");
    const unitPrice = product.salePrice ?? product.price;
    return db.order.create({
      data: {
        code,
        senderName: "DB Test",
        senderPhone: "0900000011",
        senderEmail: null,
        receiverName: "Người Nhận DB",
        receiverPhone: "0900000012",
        address: "1 đường DB Test",
        area: "Khu vực trung tâm",
        deliveryDate: FAR_DELIVERY,
        deliverySlot: "08:00 – 10:00",
        deliveryMethod: "SCHEDULED",
        deliverySurcharge: 0,
        subtotal: unitPrice,
        shippingFee: 25000,
        total: unitPrice + 25000,
        paymentMethod: "COD",
        paymentStatus: "UNPAID",
        paidAt: null,
        status: "NEW",
        createdAt: SAME_CREATED_AT,
        items: {
          create: [
            {
              productId: product.id,
              name: product.name,
              price: unitPrice,
              quantity: 1,
              image: null,
            },
          ],
        },
      },
    });
  }

  async function pendingCodes(): Promise<string[]> {
    const list = await listAdminOrders({ tab: "pending", q: "DBTST0001" });
    return list.orders.map((o) => o.code);
  }

  before(async () => {
    await db.order.deleteMany({ where: { code: { in: ORDER_CODES } } });
    for (const code of ORDER_CODES) await createSameTimeOrder(code);
  });

  after(async () => {
    await db.order.deleteMany({ where: { code: { in: ORDER_CODES } } });
  });

  it("thứ tự ổn định khi tải lại + xử lý đơn đầu/giữa/cuối/xóa, đơn còn lại giữ nguyên", async () => {
    // createdAt giống hệt nhau → khóa phụ id DESC: đơn tạo sau (id
    // lớn hơn) đứng trước.
    const initial = await pendingCodes();
    assert.deepEqual(initial, [CODE_K, CODE_J, CODE_I, CODE_H]);
    assert.deepEqual(await pendingCodes(), initial, "tải lại phải ra cùng thứ tự");

    // Đơn đầu (K): xử lý hết luồng NEW → CONFIRMED → DELIVERING →
    // COMPLETED (rời tab "Cần xử lý"); 3 đơn còn lại giữ nguyên thứ tự.
    assert.equal((await transitionOrder(CODE_K, "CONFIRMED", "NEW")).ok, true);
    assert.equal((await transitionOrder(CODE_K, "DELIVERING", "CONFIRMED")).ok, true);
    assert.equal((await transitionOrder(CODE_K, "COMPLETED", "DELIVERING")).ok, true);
    assert.deepEqual(await pendingCodes(), [CODE_J, CODE_I, CODE_H]);

    // Đơn giữa (I): hủy với lý do (rời tab); 2 đơn còn lại giữ nguyên.
    const reason = "Khách đổi ý — hoàn tiền chuyển khoản";
    assert.equal(
      (await transitionOrder(CODE_I, "CANCELLED", "NEW", { reason })).ok,
      true,
    );
    assert.deepEqual(await pendingCodes(), [CODE_J, CODE_H]);

    // Đơn cuối (H): xóa trực tiếp khỏi DB; đơn còn lại (J) đứng yên.
    await db.order.delete({ where: { code: CODE_H } });
    assert.equal(await getAdminOrder(CODE_H), null);
    assert.deepEqual(await pendingCodes(), [CODE_J]);

    // Lý do hủy của đơn giữa ghi đúng vào nhật ký (lỗi (c)).
    const detailI = await getAdminOrder(CODE_I);
    const cancelEvent = detailI?.events.find(
      (e) => e.type === "STATUS_CHANGE" && e.toStatus === "CANCELLED",
    );
    assert.equal(cancelEvent?.note, reason);
  });
});

// Ngày 60 P4 — hủy đơn CÓ trả lại lượt mã (khuyến nghị của Claude,
// Henry quyết 06/12/2026 "theo khuyến nghị của Claude đi").
// Hành vi kỳ vọng (đặc tả ~/workspace/day60-shots/p4-dac-ta-huy-don-csv.md, §A1):
// trả lượt trong cùng transaction hủy đơn, idempotent (hủy hai lần
// chỉ trả một lần), đánh dấu redemption.refundedAt, không xóa
// redemption, không đụng tiền đơn.
describe("Ngày 60 P4 — hủy đơn trả lại lượt mã", () => {
  const CODE_R1 = "DBTST60001"; // mã 1 lượt (maxUses 1, usedCount 1)
  const CODE_R2 = "DBTST60002"; // mã 1 lượt, hủy lần 2
  const CODE_R3 = "DBTST60003"; // không dùng mã
  const CODE_R4 = "DBTST60004"; // mã nhiều lượt (maxUses 5, usedCount 2)
  const CODE_R5 = "DBTST60005"; // hai lần hủy song song
  const CODE_R6 = "DBTST60006"; // mã đã hết hạn/tắt sau lúc đặt
  const CODE_R7 = "DBTST60007"; // dữ liệu lệch: usedCount 0, redemption chưa đánh dấu
  const CODES = [CODE_R1, CODE_R2, CODE_R3, CODE_R4, CODE_R5, CODE_R6, CODE_R7];
  const VOUCHER_CODES = ["DB60R1", "DB60R2", "DB60R3", "DB60R4", "DB60R5", "DB60R6", "DB60R7"];
  const REASON = "Khách đổi ý — trả lại lượt mã";

  async function createVoucherOrder(
    code: string,
    voucherCode: string,
    opts: { maxUses?: number | null; usedCount?: number; expiresAt?: Date | null; isActive?: boolean } = {},
  ) {
    const voucher = await db.voucher.create({
      data: {
        code: voucherCode,
        type: "PERCENT",
        value: 10,
        minOrder: 0,
        maxUses: opts.maxUses ?? 1,
        usedCount: opts.usedCount ?? 1,
        expiresAt: opts.expiresAt ?? null,
        isActive: opts.isActive ?? true,
      },
    });
    const order = await createTestOrder(code, "NEW");
    await db.voucherRedemption.create({
      data: {
        voucherId: voucher.id,
        orderId: order.id,
        code: voucherCode,
        discountAmount: 20000,
      },
    });
    return { voucher, order };
  }

  async function voucherState(code: string) {
    const v = await db.voucher.findUniqueOrThrow({ where: { code } });
    const redemption = await db.voucherRedemption.findFirst({
      where: { voucherId: v.id },
    });
    return { usedCount: v.usedCount, redemption };
  }

  before(async () => {
    await db.order.deleteMany({ where: { code: { in: CODES } } });
    await db.voucher.deleteMany({ where: { code: { in: VOUCHER_CODES } } });
  });

  after(async () => {
    await db.order.deleteMany({ where: { code: { in: CODES } } });
    await db.voucher.deleteMany({ where: { code: { in: VOUCHER_CODES } } });
  });

  it("hủy 1 lần trả đúng 1 lượt: usedCount về 0, redemption đánh dấu refundedAt, KHÔNG bị xóa", async () => {
    await createVoucherOrder(CODE_R1, "DB60R1", { maxUses: 1, usedCount: 1 });
    const result = await transitionOrder(CODE_R1, "CANCELLED", "NEW", { reason: REASON });
    assert.equal(result.ok, true);
    const { usedCount, redemption } = await voucherState("DB60R1");
    assert.equal(usedCount, 0, "usedCount phải giảm đúng 1");
    assert.ok(redemption, "redemption phải còn nguyên, không bị xóa");
    assert.ok(
      redemption!.refundedAt instanceof Date,
      "redemption phải được đánh dấu refundedAt",
    );
    // Nhật ký đơn ghi nhận đã trả lượt.
    const detail = await getAdminOrder(CODE_R1);
    const cancelEvent = detail?.events.find(
      (e) => e.type === "STATUS_CHANGE" && e.toStatus === "CANCELLED",
    );
    assert.ok(cancelEvent?.note?.includes("Đã trả 1 lượt mã DB60R1"));
  });

  it("hủy lần 2 không trả thêm: lỗi như cũ, usedCount không đổi, refundedAt giữ nguyên", async () => {
    await createVoucherOrder(CODE_R2, "DB60R2", { maxUses: 1, usedCount: 1 });
    assert.equal(
      (await transitionOrder(CODE_R2, "CANCELLED", "NEW", { reason: REASON })).ok,
      true,
    );
    const before = await voucherState("DB60R2");
    assert.equal(before.usedCount, 0);
    const refundedAtBefore = before.redemption!.refundedAt!.getTime();
    const second = await transitionOrder(CODE_R2, "CANCELLED", "CANCELLED", {
      reason: REASON,
    });
    assert.equal(second.ok, false, "hủy lần 2 phải lỗi");
    const after = await voucherState("DB60R2");
    assert.equal(after.usedCount, 0, "không được trả thêm lượt");
    assert.equal(
      after.redemption!.refundedAt!.getTime(),
      refundedAtBefore,
      "refundedAt giữ nguyên",
    );
  });

  it("đơn không dùng mã hủy bình thường, không ảnh hưởng voucher nào", async () => {
    await db.voucher.create({
      data: {
        code: "DB60R3",
        type: "PERCENT",
        value: 10,
        minOrder: 0,
        maxUses: null,
        usedCount: 2,
        isActive: true,
      },
    });
    await createTestOrder(CODE_R3, "NEW");
    assert.equal(
      (await transitionOrder(CODE_R3, "CANCELLED", "NEW", { reason: REASON })).ok,
      true,
    );
    const { usedCount, redemption } = await voucherState("DB60R3");
    assert.equal(usedCount, 2, "voucher không liên quan phải giữ nguyên");
    assert.equal(redemption, null);
  });

  it("mã nhiều lượt chỉ trừ 1 (usedCount 2 → 1, không về 0)", async () => {
    await createVoucherOrder(CODE_R4, "DB60R4", { maxUses: 5, usedCount: 2 });
    assert.equal(
      (await transitionOrder(CODE_R4, "CANCELLED", "NEW", { reason: REASON })).ok,
      true,
    );
    const { usedCount } = await voucherState("DB60R4");
    assert.equal(usedCount, 1);
  });

  it("hai lần hủy song song: đúng 1 lần thành công, usedCount chỉ trừ 1", async () => {
    await createVoucherOrder(CODE_R5, "DB60R5", { maxUses: 1, usedCount: 1 });
    const [first, second] = await Promise.all([
      transitionOrder(CODE_R5, "CANCELLED", "NEW", { reason: REASON }),
      transitionOrder(CODE_R5, "CANCELLED", "NEW", { reason: REASON }),
    ]);
    const oks = [first.ok, second.ok].filter(Boolean).length;
    assert.equal(oks, 1, "chỉ đúng 1 lần hủy thành công");
    const { usedCount } = await voucherState("DB60R5");
    assert.equal(usedCount, 0, "chỉ trừ đúng 1 lượt dù bấm đúp");
  });

  it("mã đã hết hạn/tắt sau lúc đặt vẫn trả lượt bình thường", async () => {
    await createVoucherOrder(CODE_R6, "DB60R6", {
      maxUses: 1,
      usedCount: 1,
      expiresAt: new Date(Date.now() - 1000),
      isActive: false,
    });
    assert.equal(
      (await transitionOrder(CODE_R6, "CANCELLED", "NEW", { reason: REASON })).ok,
      true,
    );
    const { usedCount, redemption } = await voucherState("DB60R6");
    assert.equal(usedCount, 0);
    assert.ok(redemption!.refundedAt instanceof Date);
  });

  it("dữ liệu lệch (usedCount đã 0, redemption chưa đánh dấu): hủy vẫn ok, không âm", async () => {
    await createVoucherOrder(CODE_R7, "DB60R7", { maxUses: 1, usedCount: 0 });
    assert.equal(
      (await transitionOrder(CODE_R7, "CANCELLED", "NEW", { reason: REASON })).ok,
      true,
    );
    const { usedCount, redemption } = await voucherState("DB60R7");
    assert.equal(usedCount, 0, "usedCount không được âm");
    assert.ok(redemption!.refundedAt instanceof Date, "vẫn đánh dấu đã trả");
  });
});
