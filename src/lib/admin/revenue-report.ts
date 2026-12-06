// Báo cáo doanh thu theo kỳ trong admin (Ngày 57 C).
//   - Doanh thu theo ngày: tổng tiền các đơn HOÀN TẤT trong khoảng,
//     theo ngày hoàn tất (giờ VN), cộng theo ĐƠN (distinct theo
//     orderId — một đơn hoàn tất 2 lần chỉ tính 1 lần, như dashboard
//     Ngày 9). Ngày không có đơn nào vẫn hiện 0.
//   - Đơn theo trạng thái: đơn TẠO trong khoảng, đủ 6 trạng thái.
//   - Top sản phẩm: doanh thu từ dòng đơn của các đơn hoàn tất
//     trong khoảng, tối đa 10, xếp giảm dần.
// Hàm tổng hợp là thuần (unit-test được); getRevenueReport chỉ đọc
// DB rồi đưa hàng vào hàm thuần. Khoảng ngày tối đa 92 ngày như
// xuất CSV (Ngày 53 V2).

import { Prisma, type OrderStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { deliveryConfig } from "@/config/delivery";
import { vnDateRangeToUtc } from "@/lib/admin/export";

export const REVENUE_MAX_DAYS = 92;

export type RevenueCompletedRow = {
  orderId: number;
  total: number;
  completedAt: Date;
};

export type RevenueCreatedRow = {
  id: number;
  status: OrderStatus;
  createdAt: Date;
};

export type RevenueItemRow = {
  productId: number | null;
  name: string;
  revenue: number;
  quantity: number;
};

export type RevenueDayRow = { day: string; revenue: number; orderCount: number };
export type RevenueStatusRow = { status: OrderStatus; count: number };
export type RevenueTopRow = {
  productId: number | null;
  name: string;
  revenue: number;
  quantity: number;
};

export type RevenueReport = {
  from: string;
  to: string;
  byDay: RevenueDayRow[];
  byStatus: RevenueStatusRow[];
  topProducts: RevenueTopRow[];
  totalRevenue: number;
  completedOrderCount: number;
  createdOrderCount: number;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const STATUS_ORDER: OrderStatus[] = [
  "NEW",
  "CONFIRMED",
  "PREPARING",
  "DELIVERING",
  "COMPLETED",
  "CANCELLED",
];

// Ngày VN (YYYY-MM-DD) của một thời điểm — cùng cách tính với
// vnDayBounds ở dashboard (en-CA + Asia/Ho_Chi_Minh).
export function vnDayOf(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: deliveryConfig.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function eachDay(from: string, to: string): string[] {
  const days: string[] = [];
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const cur = new Date(Date.UTC(fy, fm - 1, fd));
  const end = new Date(Date.UTC(ty, tm - 1, td));
  while (cur <= end) {
    days.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

export function parseRevenueRange(
  from?: string,
  to?: string,
): { ok: true; from: string; to: string } | { ok: false; error: string } {
  // Mặc định: 30 ngày gần nhất, kết thúc hôm nay (giờ VN).
  const today = vnDayOf(new Date());
  const defFrom = (() => {
    const [y, m, d] = today.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() - 29);
    return dt.toISOString().slice(0, 10);
  })();
  const f = from === undefined || from === "" ? defFrom : from;
  const t = to === undefined || to === "" ? today : to;
  if (!DATE_RE.test(f) || !DATE_RE.test(t)) {
    return { ok: false, error: "Ngày không đúng định dạng YYYY-MM-DD." };
  }
  const [fy, fm, fd] = f.split("-").map(Number);
  const [ty, tm, td] = t.split("-").map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) {
    return { ok: false, error: "Ngày không hợp lệ." };
  }
  if (fromMs > toMs) {
    return { ok: false, error: "Từ ngày phải trước hoặc bằng đến ngày." };
  }
  if ((toMs - fromMs) / (24 * 60 * 60 * 1000) > REVENUE_MAX_DAYS - 1) {
    return { ok: false, error: `Khoảng ngày tối đa ${REVENUE_MAX_DAYS} ngày — hãy thu hẹp khoảng ngày rồi xem lại.` };
  }
  return { ok: true, from: f, to: t };
}

export function aggregateRevenueReport(input: {
  from: string;
  to: string;
  completed: RevenueCompletedRow[];
  created: RevenueCreatedRow[];
  items: RevenueItemRow[];
}): RevenueReport {
  const days = eachDay(input.from, input.to);
  const byDayMap = new Map<string, { revenue: number; orderCount: number }>();
  for (const d of days) byDayMap.set(d, { revenue: 0, orderCount: 0 });
  // Cộng theo ĐƠN: đơn hoàn tất nhiều lần chỉ tính 1 lần, vào ngày
  // hoàn tất ĐẦU TIÊN trong khoảng (như dashboard Ngày 9 — cộng
  // theo sự kiện sẽ tính trùng).
  const countedOrderIds = new Set<number>();
  const completedByDay = new Map<string, { revenue: number; orderIds: Set<number> }>();
  for (const row of input.completed) {
    if (countedOrderIds.has(row.orderId)) continue;
    const day = vnDayOf(row.completedAt);
    if (!byDayMap.has(day)) continue; // sự kiện ngoài khoảng (phòng thủ)
    countedOrderIds.add(row.orderId);
    if (!completedByDay.has(day)) {
      completedByDay.set(day, { revenue: 0, orderIds: new Set() });
    }
    const bucket = completedByDay.get(day)!;
    bucket.orderIds.add(row.orderId);
    bucket.revenue += row.total;
  }
  const byDay: RevenueDayRow[] = days.map((day) => {
    const bucket = completedByDay.get(day);
    return {
      day,
      revenue: bucket?.revenue ?? 0,
      orderCount: bucket?.orderIds.size ?? 0,
    };
  });
  const statusCounts = new Map<OrderStatus, number>();
  for (const s of STATUS_ORDER) statusCounts.set(s, 0);
  for (const row of input.created) {
    statusCounts.set(row.status, (statusCounts.get(row.status) ?? 0) + 1);
  }
  const byStatus: RevenueStatusRow[] = STATUS_ORDER.map((status) => ({
    status,
    count: statusCounts.get(status) ?? 0,
  }));
  const topProducts: RevenueTopRow[] = [...input.items]
    .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
    .slice(0, 10)
    .map((i) => ({
      productId: i.productId,
      name: i.name,
      revenue: i.revenue,
      quantity: i.quantity,
    }));
  return {
    from: input.from,
    to: input.to,
    byDay,
    byStatus,
    topProducts,
    totalRevenue: byDay.reduce((sum, d) => sum + d.revenue, 0),
    completedOrderCount: byDay.reduce((sum, d) => sum + d.orderCount, 0),
    createdOrderCount: input.created.length,
  };
}

export async function getRevenueReport(
  from?: string,
  to?: string,
): Promise<
  | { ok: true; report: RevenueReport }
  | { ok: false; error: string }
> {
  const parsed = parseRevenueRange(from, to);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const { fromUtc, toUtcExclusive } = vnDateRangeToUtc(parsed.from, parsed.to);
  const [completed, created, items] = await Promise.all([
    db.orderEvent.findMany({
      where: {
        type: "STATUS_CHANGE",
        toStatus: "COMPLETED",
        createdAt: { gte: fromUtc, lt: toUtcExclusive },
      },
      select: { orderId: true, createdAt: true, order: { select: { total: true } } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
    db.order.findMany({
      where: { createdAt: { gte: fromUtc, lt: toUtcExclusive } },
      select: { id: true, status: true, createdAt: true },
    }),
    db.$queryRaw<RevenueItemRow[]>(
      Prisma.sql`
        SELECT oi."productId", oi."name",
          CAST(SUM(oi."price" * oi."quantity") AS INTEGER) AS "revenue",
          CAST(SUM(oi."quantity") AS INTEGER) AS "quantity"
        FROM "order_items" AS oi
        JOIN "orders" AS o ON o."id" = oi."orderId"
        WHERE EXISTS (
          SELECT 1 FROM "order_events" AS e
          WHERE e."orderId" = o."id"
            AND e."type" = 'STATUS_CHANGE'
            AND e."toStatus" = 'COMPLETED'
            AND e."createdAt" >= ${fromUtc}
            AND e."createdAt" < ${toUtcExclusive}
        )
        GROUP BY oi."productId", oi."name"
        ORDER BY "revenue" DESC, "quantity" DESC
        LIMIT 10`,
    ),
  ]);
  return {
    ok: true,
    report: aggregateRevenueReport({
      from: parsed.from,
      to: parsed.to,
      completed: completed.map((r) => ({
        orderId: r.orderId,
        total: r.order.total,
        completedAt: r.createdAt,
      })),
      created,
      items,
    }),
  };
}
