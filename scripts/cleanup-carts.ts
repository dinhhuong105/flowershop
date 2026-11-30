// Script dọn giỏ hết hạn (mục 8 đặc tả Ngày 4; Ngày 27 Phần D:
// DÙNG CHUNG logic với cron qua src/lib/cleanup.ts — script chỉ
// còn là CLI mỏng gọi runDailyCleanup(), không chứa câu lệnh xóa
// của riêng nó nữa, để hai đường (tay + cron) không lệch nhau
// sau này).
//
// Xóa các giỏ ACTIVE đã hết hạn VÀ chưa gắn đơn hàng nào (dòng giỏ
// bị xóa theo nhờ onDelete: Cascade), in số giỏ đã xóa. Giỏ còn
// hạn và giỏ đã gắn đơn (CONVERTED) không bị đụng tới. Đồng thời
// dọn rate_limit_events cũ hơn 24h (cùng hàm lib với cron).
// Chạy: npm run cleanup:carts
import { existsSync } from "node:fs";
import { join } from "node:path";

import { db } from "../src/lib/db";
import { runDailyCleanup } from "../src/lib/cleanup";

// Nạp DATABASE_URL từ .env khi chạy ngoài Next (Prisma Client không
// tự đọc .env). Khi chạy trong container, biến môi trường đã có sẵn
// thì không đụng tới .env.
if (!process.env.DATABASE_URL && existsSync(join(process.cwd(), ".env"))) {
  process.loadEnvFile(".env");
}

async function main(): Promise<void> {
  const result = await runDailyCleanup();
  console.log(`Đã xóa ${result.cartsDeleted} giỏ hết hạn.`);
  console.log(`Đã xóa ${result.rateLimitEventsDeleted} sự kiện giới hạn tốc độ cũ hơn 24 giờ.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
