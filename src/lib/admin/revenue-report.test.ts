// Unit test hàm tổng hợp báo cáo doanh thu (Ngày 57 C) — không cần DB.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  aggregateRevenueReport,
  type RevenueCompletedRow,
  type RevenueCreatedRow,
  type RevenueItemRow,
} from "./revenue-report";

describe("aggregateRevenueReport (Ngày 57 C)", () => {
  it("doanh thu theo ngày: đơn hoàn tất 2 lần chỉ tính 1 lần, ngày trống = 0", () => {
    const completed: RevenueCompletedRow[] = [
      { orderId: 1, total: 100000, completedAt: new Date("2026-12-01T02:00:00Z") }, // 01/12 VN (09:00)
      { orderId: 1, total: 100000, completedAt: new Date("2026-12-01T03:00:00Z") }, // hoàn tất lại cùng ngày
      { orderId: 2, total: 50000, completedAt: new Date("2026-12-02T10:00:00Z") }, // 02/12 VN (17:00)
      { orderId: 3, total: 70000, completedAt: new Date("2026-12-01T04:00:00Z") }, // hoàn tất ngày 01
      { orderId: 3, total: 70000, completedAt: new Date("2026-12-03T04:00:00Z") }, // hoàn tất lại ngày 03 — chỉ tính ngày 01
    ];
    const report = aggregateRevenueReport({
      from: "2026-12-01",
      to: "2026-12-03",
      completed,
      created: [],
      items: [],
    });
    assert.deepEqual(report.byDay, [
      { day: "2026-12-01", revenue: 170000, orderCount: 2 },
      { day: "2026-12-02", revenue: 50000, orderCount: 1 },
      { day: "2026-12-03", revenue: 0, orderCount: 0 },
    ]);
    assert.equal(report.totalRevenue, 220000);
    assert.equal(report.completedOrderCount, 3);
  });

  it("đơn theo trạng thái: đủ 6 trạng thái, trạng thái không có đơn = 0", () => {
    const created: RevenueCreatedRow[] = [
      { id: 1, status: "NEW", createdAt: new Date("2026-12-01T01:00:00Z") },
      { id: 2, status: "COMPLETED", createdAt: new Date("2026-12-01T02:00:00Z") },
      { id: 3, status: "COMPLETED", createdAt: new Date("2026-12-02T02:00:00Z") },
    ];
    const report = aggregateRevenueReport({
      from: "2026-12-01",
      to: "2026-12-02",
      completed: [],
      created,
      items: [],
    });
    assert.deepEqual(
      report.byStatus.map((s) => [s.status, s.count]),
      [
        ["NEW", 1],
        ["CONFIRMED", 0],
        ["PREPARING", 0],
        ["DELIVERING", 0],
        ["COMPLETED", 2],
        ["CANCELLED", 0],
      ],
    );
  });

  it("top sản phẩm: xếp theo doanh thu giảm dần, tối đa 10", () => {
    const items: RevenueItemRow[] = Array.from({ length: 12 }, (_, i) => ({
      productId: i + 1,
      name: `SP ${i + 1}`,
      revenue: (12 - i) * 10000,
      quantity: 12 - i,
    }));
    const report = aggregateRevenueReport({
      from: "2026-12-01",
      to: "2026-12-01",
      completed: [],
      created: [],
      items,
    });
    assert.equal(report.topProducts.length, 10);
    assert.equal(report.topProducts[0].name, "SP 1");
    assert.equal(report.topProducts[0].revenue, 120000);
    assert.equal(report.topProducts[9].name, "SP 10");
  });

  it("ngày hoàn tất tính theo giờ VN, không theo UTC", () => {
    // 2026-12-01T16:30Z = 23:30 giờ VN ngày 01/12 (vẫn ngày 01),
    // 2026-12-01T17:30Z = 00:30 giờ VN ngày 02/12.
    const completed: RevenueCompletedRow[] = [
      { orderId: 1, total: 10000, completedAt: new Date("2026-12-01T16:30:00Z") },
      { orderId: 2, total: 20000, completedAt: new Date("2026-12-01T17:30:00Z") },
    ];
    const report = aggregateRevenueReport({
      from: "2026-12-01",
      to: "2026-12-02",
      completed,
      created: [],
      items: [],
    });
    assert.deepEqual(report.byDay, [
      { day: "2026-12-01", revenue: 10000, orderCount: 1 },
      { day: "2026-12-02", revenue: 20000, orderCount: 1 },
    ]);
  });
});
