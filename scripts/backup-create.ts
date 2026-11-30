// Tạo một bản sao lưu mã hóa mới từ DB hiện tại và ghi ra tệp
// (Ngày 28 D5 — diễn tập local cần tệp sao lưu mà tài liệu §5.3
// trước đây chỉ cho hai nguồn: Blob trên Vercel và nút tải trong
// admin, cả hai đều không có trên máy local).
//   npm run backup:create [-- <tên-tệp>]   # mặc định backup-<yyyyMMdd-HHmmss>-<32 hex>.bin trong thư mục hiện tại
// Tệp ghi ra giống hệt tệp cron tải lên Blob (cùng createBackup).
// Khóa từ BACKUP_ENCRYPTION_KEY trong .env — KHÔNG BAO GIỜ in
// giá trị khóa ra log.

import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { db } from "../src/lib/db";
import { createBackup } from "../src/lib/backup/index";

async function main(): Promise<void> {
  process.loadEnvFile(".env");
  const arg = process.argv.slice(2).find((a) => !a.startsWith("-"));
  const backup = await createBackup(db);
  const fileName = arg ?? backup.fileName;
  const filePath = resolve(process.cwd(), fileName);
  writeFileSync(filePath, backup.buffer);
  console.log(`[backup:create] đã ghi ${filePath} (${backup.byteSize} byte)`);
  console.log(`[backup:create] migration: ${backup.header.migration}`);
  console.log(`[backup:create] tổng số hàng: ${Object.values(backup.header.rowCounts).reduce((a, b) => a + b, 0)}`);
  await db.$disconnect();
}

main().catch(async (error) => {
  console.error("[backup:create] Lỗi:", error instanceof Error ? error.message : error);
  await db.$disconnect();
  process.exitCode = 1;
});
