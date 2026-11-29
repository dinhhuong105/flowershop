// Tạo 60 đơn diễn tập qua đúng hàm createOrder mà luồng đặt hàng thật
// dùng (Ngày 24 B4): giỏ thật → createOrder → chuyển trạng thái bằng
// transitionOrder (cùng hàm admin dùng). Người đặt "Nguyễn Diễn Tập"
// (để scripts/rehearsal-seed.ts --delete dọn được), mỗi đơn một SĐT
// riêng (giới hạn 5 đơn/SĐT/giờ), toàn COD (chuyển khoản đang TẮT),
// giao SCHEDULED ngày mai. Mã đơn ghi vào
// ~/workspace/day24-shots/rehearsal/orders.json.
//   npx tsx scripts/rehearsal-orders.ts
// Chỉ chạy khi DATABASE_URL trỏ localhost và NODE_ENV khác production.

import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "../src/lib/db";
import { createOrder } from "../src/lib/order";
import { listAdminOrders, transitionOrder } from "../src/lib/admin/orders";
import { deliveryConfig } from "../src/config/delivery";

process.loadEnvFile(".env");

const SHOTS_DIR = path.join(process.env.HOME ?? "", "workspace/day24-shots/rehearsal");
const ORDERS_PATH = path.join(SHOTS_DIR, "orders.json");
const SENDER_NAME = "Nguyễn Diễn Tập";
const COUNT = 60;

function dbHostIsLocalhost(): boolean {
  try {
    const host = new URL((process.env.DATABASE_URL ?? "").trim()).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

function vnTomorrow(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: deliveryConfig.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(tomorrow);
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    console.error("[rehearsal-orders] Từ chối chạy khi NODE_ENV=production.");
    process.exitCode = 1;
    return;
  }
  if (!dbHostIsLocalhost()) {
    console.error("[rehearsal-orders] Từ chối chạy: DATABASE_URL không phải localhost.");
    process.exitCode = 1;
    return;
  }
  const existing = await db.order.count({ where: { senderName: SENDER_NAME } });
  if (existing > 0) {
    console.error(`[rehearsal-orders] Đã có ${existing} đơn diễn tập — dọn trước bằng: npx tsx scripts/rehearsal-seed.ts --delete`);
    process.exitCode = 1;
    return;
  }
  const products = await db.product.findMany({
    where: { isActive: true, needsReview: false, inStock: true, sku: { startsWith: "RH-" } },
    select: { id: true },
    orderBy: { id: "asc" },
    take: 12,
  });
  if (products.length < 5) {
    console.error("[rehearsal-orders] Không đủ SP diễn tập đang bán — chạy rehearsal-seed trước.");
    process.exitCode = 1;
    return;
  }
  const zones = await db.shippingZone.findMany({
    where: { name: { startsWith: "Khu vực diễn tập" }, isActive: true },
    select: { id: true },
    orderBy: { id: "asc" },
  });
  if (zones.length === 0) {
    console.error("[rehearsal-orders] Không có khu vực diễn tập — chạy rehearsal-seed trước.");
    process.exitCode = 1;
    return;
  }
  const deliveryDate = vnTomorrow();
  const slots = deliveryConfig.slots.map((s) => s.label);
  const codes: string[] = [];
  const start = performance.now();
  for (let i = 0; i < COUNT; i++) {
    const product = products[i % products.length];
    const zone = zones[i % zones.length];
    const cart = await db.cart.create({
      data: {
        token: randomBytes(32).toString("hex"),
        status: "ACTIVE",
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        items: { create: [{ productId: product.id, quantity: 1 + (i % 2) }] },
      },
    });
    const order = await createOrder({
      cartId: cart.id,
      senderName: SENDER_NAME,
      senderPhone: `0901${String(100000 + i)}`,
      senderEmail: null,
      receiverName: SENDER_NAME,
      receiverPhone: `0902${String(100000 + i)}`,
      address: "123 Đường Diễn Tập, Phường Diễn Tập",
      zoneId: zone.id,
      deliveryMethod: "SCHEDULED",
      deliveryDate,
      deliverySlot: slots[i % slots.length],
      cardMessage: null,
      note: null,
      paymentMethod: "COD",
    });
    codes.push(order.code);
  }
  console.log(`[rehearsal-orders] Tạo ${codes.length} đơn NEW trong ${((performance.now() - start) / 1000).toFixed(1)} s (ngày giao ${deliveryDate}).`);

  // Chuyển trạng thái: 10 đơn đầu → CONFIRMED, 5 đơn tiếp → CONFIRMED
  // rồi DELIVERING (cùng hàm admin dùng, ghi event + audit).
  let confirmed = 0;
  let delivering = 0;
  for (let i = 0; i < 15; i++) {
    const r1 = await transitionOrder(codes[i], "CONFIRMED", "NEW");
    if (!r1.ok) {
      console.error(`[rehearsal-orders] Chuyển ${codes[i]} → CONFIRMED lỗi:`, r1.error);
      continue;
    }
    confirmed += 1;
    if (i >= 10) {
      const r2 = await transitionOrder(codes[i], "DELIVERING", "CONFIRMED");
      if (!r2.ok) {
        console.error(`[rehearsal-orders] Chuyển ${codes[i]} → DELIVERING lỗi:`, r2.error);
        continue;
      }
      delivering += 1;
    }
  }
  console.log(`[rehearsal-orders] Trạng thái: NEW ${COUNT - confirmed}, CONFIRMED ${confirmed - delivering}, DELIVERING ${delivering}.`);

  // Đo thời gian liệt kê admin (mức hàm lib, chưa gồm render):
  // trang 1/2/3 tab "pending" + tìm q="Diễn Tập" + lọc tab NEW.
  const timed = async (label: string, fn: () => Promise<unknown>) => {
    const t0 = performance.now();
    const r = (await fn()) as { total?: number; orders?: unknown[] };
    console.log(`[rehearsal-orders] ${label}: ${(performance.now() - t0).toFixed(0)} ms (tổng ${r.total ?? "?"}, dòng trang ${Array.isArray(r.orders) ? r.orders.length : "?"})`);
  };
  await timed("list tab pending trang 1", () => listAdminOrders({ page: 1 }));
  await timed("list tab pending trang 2", () => listAdminOrders({ page: 2 }));
  await timed("list tab pending trang 3", () => listAdminOrders({ page: 3 }));
  await timed('tìm q="Diễn Tập"', () => listAdminOrders({ q: "Diễn Tập" }));
  await timed("lọc tab NEW", () => listAdminOrders({ tab: "NEW" }));

  await writeFile(ORDERS_PATH, JSON.stringify({ senderName: SENDER_NAME, codes }, null, 2), "utf8");
  console.log(`[rehearsal-orders] XONG — mã đơn ở ${ORDERS_PATH}`);
}

main()
  .catch((error) => {
    console.error("[rehearsal-orders] LỖI:", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
