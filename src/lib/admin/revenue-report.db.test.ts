// Test CÓ DB thật (Ngày 57 C) — báo cáo doanh thu theo kỳ:
//   npm run test:db
// Chỉ chạy khi DATABASE_URL trỏ localhost; ngược lại file báo lỗi
// rõ và dừng (không bao giờ chạy lên DB production).
// Các ca kiểm: doanh thu theo ngày khớp đơn hoàn tất trong khoảng
// (đơn hoàn tất 2 lần cùng ngày chỉ tính 1 lần); đơn ngoài khoảng
// không tính; đơn theo trạng thái khớp số đơn tạo trong khoảng
// (cộng thêm 3 đơn NEW baseline có sẵn); top sản phẩm khớp doanh
// thu dòng đơn của đơn hoàn tất trong khoảng. Dữ liệu tự tạo
// (mã RPT57*) rồi tự xóa.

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
import { getRevenueReport, vnDayOf } from "./revenue-report";

const CODES = ["RPT5700001", "RPT5700002", "RPT5700003", "RPT5700004", "RPT5700005"];
let tempProductId: number | null = null;

// Ngày VN (YYYY-MM-DD) cách hôm nay n ngày.
function vnDayMinus(n: number): string {
  const today = vnDayOf(new Date());
  const [y, m, d] = today.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - n);
  return dt.toISOString().slice(0, 10);
}

// 10:00 giờ VN của ngày VN cho trước → Date (17:00 UTC hôm trước
// là 00:00 VN; 10:00 VN = 03:00 UTC cùng ngày).
function vn10am(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 3, 0, 0));
}

async function createTestOrder(
  code: string,
  status: "NEW" | "COMPLETED" | "CANCELLED",
  day: string,
  completionDays: string[],
) {
  assert.ok(tempProductId);
  const order = await db.order.create({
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
      subtotal: 100000,
      shippingFee: 25000,
      total: 125000,
      paymentMethod: "COD",
      paymentStatus: "UNPAID",
      status,
      createdAt: vn10am(day),
      items: {
        create: [{ productId: tempProductId, name: "SP tạm báo cáo T57", price: 100000, quantity: 1, image: null }],
      },
    },
  });
  for (const cDay of completionDays) {
    await db.orderEvent.create({
      data: {
        orderId: order.id,
        type: "STATUS_CHANGE",
        fromStatus: "DELIVERING",
        toStatus: "COMPLETED",
        createdAt: vn10am(cDay),
      },
    });
  }
  return order;
}

before(async () => {
  const category = await db.category.findFirst({ select: { id: true } });
  assert.ok(category, "cần ít nhất 1 danh mục (chạy seed gốc trước)");
  const product = await db.product.create({
    data: {
      name: "SP tạm báo cáo T57",
      slug: "sp-tam-bao-cao-t57",
      price: 100000,
      salePrice: null,
      categoryId: category.id,
      isActive: true,
      inStock: true,
      images: [],
    },
    select: { id: true },
  });
  tempProductId = product.id;
  const day2 = vnDayMinus(2);
  const day8 = vnDayMinus(8);
  // 2 đơn hoàn tất cách đây 2 ngày (đơn 2 có 2 sự kiện hoàn tất
  // cùng ngày), 1 đơn hoàn tất cách đây 8 ngày (ngoài khoảng),
  // 1 đơn NEW + 1 đơn CANCELLED tạo cách đây 2 ngày.
  await createTestOrder(CODES[0], "COMPLETED", day2, [day2]);
  await createTestOrder(CODES[1], "COMPLETED", day2, [day2, day2]);
  await createTestOrder(CODES[2], "COMPLETED", day8, [day8]);
  await createTestOrder(CODES[3], "NEW", day2, []);
  await createTestOrder(CODES[4], "CANCELLED", day2, []);
});

after(async () => {
  await db.orderEvent.deleteMany({
    where: { order: { code: { in: CODES } } },
  });
  await db.order.deleteMany({ where: { code: { in: CODES } } });
  if (tempProductId !== null) {
    await db.product.delete({ where: { id: tempProductId } });
  }
});

describe("getRevenueReport (Ngày 57 C)", () => {
  it("khoảng 3 ngày: doanh thu = 2 đơn hoàn tất trong khoảng, đơn ngoài khoảng không tính", async () => {
    const from = vnDayMinus(3);
    const to = vnDayMinus(0);
    const result = await getRevenueReport(from, to);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    const { report } = result;
    // Tổng doanh thu: 2 đơn × 125000 (đơn 2 tính 1 lần dù 2 sự kiện).
    assert.equal(report.totalRevenue, 250000);
    assert.equal(report.completedOrderCount, 2);
    const day2 = report.byDay.find((d) => d.day === vnDayMinus(2));
    assert.ok(day2, "phải có dòng ngày cách đây 2 ngày");
    assert.equal(day2.revenue, 250000);
    assert.equal(day2.orderCount, 2);
    // Đơn theo trạng thái: NEW = 3 baseline (tạo hôm nay) + 1 đơn
    // test; COMPLETED = 2; CANCELLED = 1.
    const byStatus = new Map(report.byStatus.map((s) => [s.status, s.count]));
    assert.equal(byStatus.get("NEW"), 4);
    assert.equal(byStatus.get("COMPLETED"), 2);
    assert.equal(byStatus.get("CANCELLED"), 1);
    assert.equal(byStatus.get("CONFIRMED"), 0);
    // Top sản phẩm: chỉ tính đơn hoàn tất trong khoảng (đơn ngoài
    // khoảng không tính) — 2 dòng × 100000.
    const top = report.topProducts.find((p) => p.name === "SP tạm báo cáo T57");
    assert.ok(top, "sản phẩm test phải có trong top");
    assert.equal(top.revenue, 200000);
    assert.equal(top.quantity, 2);
  });

  it("khoảng ngày sai → lỗi rõ, không ném", async () => {
    const result = await getRevenueReport("2026-12-10", "2026-12-01");
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /Từ ngày/);
  });
});
