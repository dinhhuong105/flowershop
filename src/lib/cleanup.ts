// Dọn dẹp định kỳ (Ngày 27 Phần C, dùng chung cho cron và — từ
// Phần D — scripts/cleanup-carts.ts; script cũ đã chuyển sang gọi
// runDailyCleanup() ở Phần D, không còn mệnh đề deleteMany riêng).
//
//   runDailyCleanup(): { rateLimitEventsDeleted, cartsDeleted }
// - rate_limit_events cũ hơn 24h (y hệt pruneRateLimitEvents trong
//   src/lib/rate-limit.ts — mọi cửa sổ giới hạn tốc độ đều ≤ 1 giờ).
// - giỏ ACTIVE đã hết hạn VÀ chưa gắn đơn (y hệt
//   scripts/cleanup-carts.ts; dòng giỏ xóa theo nhờ onDelete:
//   Cascade). Giỏ còn hạn, giỏ CONVERTED, giỏ đã gắn đơn không
//   bị đụng. KHÔNG đụng đơn hàng và email_outbox.

import { db } from "./db";
import { pruneRateLimitEvents } from "./rate-limit";

export type DailyCleanupResult = {
  rateLimitEventsDeleted: number;
  cartsDeleted: number;
};

export async function runDailyCleanup(): Promise<DailyCleanupResult> {
  const rateLimitEventsDeleted = await pruneRateLimitEvents();
  const { count: cartsDeleted } = await db.cart.deleteMany({
    where: {
      status: "ACTIVE",
      expiresAt: { lte: new Date() },
      order: { is: null },
    },
  });
  return { rateLimitEventsDeleted, cartsDeleted };
}
