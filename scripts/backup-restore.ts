// Khôi phục bản sao lưu mã hóa (Ngày 27 Phần B) — chạy tay,
// KHÔNG chạy trong build.
//   npx tsx scripts/backup-restore.ts <tệp.bin>            # dry-run: giải mã + in header, KHÔNG ghi gì
//   npx tsx scripts/backup-restore.ts <tệp.bin> --confirm  # ghi thật vào DB ĐÃ MIGRATE và TRỐNG
//   npx tsx scripts/backup-restore.ts <tệp.bin> --confirm --clear-migration-rows  # như trên, dọn đúng hàng do
//     migration chèn (hiện 1 trang chinh-sach-bao-mat) trong cùng transaction; còn hàng nào khác thì vẫn từ chối
// Đích không phải localhost yêu cầu thêm --i-know-this-is-production.
// --confirm TỪ CHỐI khi DB đích có dữ liệu ở bất kỳ bảng nào trong
// EXPORTED_MODELS (trừ hàng migration đã biết khi có
// --clear-migration-rows), khi migration không khớp, sai khóa, tệp
// bị sửa/cụt, phiên bản lạ.
// Mọi lần ghi trong MỘT transaction: lỗi thì rollback toàn bộ.
// Khóa từ BACKUP_ENCRYPTION_KEY trong .env (xem getBackupKey) —
// KHÔNG BAO GIỜ in giá trị khóa ra log.

import { readFileSync } from "node:fs";
import { db } from "../src/lib/db";
import { isProductionDatabaseUrl } from "../src/lib/seed-guard";
import { EXPORTED_MODELS } from "../src/lib/backup/index";
import { restoreBackup } from "../src/lib/backup/restore";

function printHeader(header: {
  formatVersion: string;
  createdAt: string;
  migration: string;
  models: readonly string[];
  rowCounts: Record<string, number>;
  contentSha256: string;
  commit?: string;
}): void {
  console.log(`[sao lưu] phiên bản định dạng: ${header.formatVersion}`);
  console.log(`[sao lưu] thời điểm sao lưu: ${header.createdAt}`);
  console.log(`[sao lưu] migration: ${header.migration}`);
  if (header.commit) console.log(`[sao lưu] commit: ${header.commit}`);
  console.log(`[sao lưu] checksum nội dung: ${header.contentSha256}`);
  console.log("[sao lưu] số hàng từng bảng:");
  let total = 0;
  for (const model of EXPORTED_MODELS) {
    const n = header.rowCounts[model] ?? 0;
    total += n;
    console.log(`  - ${model}: ${n}`);
  }
  console.log(`[sao lưu] tổng số hàng: ${total}`);
}

async function main(): Promise<void> {
  process.loadEnvFile(".env");
  const startedAt = Date.now();
  const filePath = process.argv.slice(2).find((a) => !a.startsWith("-"));
  const confirm = process.argv.includes("--confirm");
  const confirmProd = process.argv.includes("--i-know-this-is-production");
  const clearMigrationRows = process.argv.includes("--clear-migration-rows");
  if (!filePath) {
    console.error(
      "[backup:restore] Thiếu đường dẫn tệp sao lưu. Dùng: npm run backup:restore -- <tệp.bin> [--confirm]",
    );
    process.exitCode = 1;
    return;
  }
  const url = process.env.DATABASE_URL ?? "";
  if (!url) {
    console.error("[backup:restore] Từ chối chạy: thiếu DATABASE_URL.");
    process.exitCode = 1;
    return;
  }
  if (isProductionDatabaseUrl(url) && !confirmProd) {
    console.error(
      "[backup:restore] Từ chối chạy: DATABASE_URL trỏ production — chạy lại với --i-know-this-is-production.",
    );
    process.exitCode = 1;
    return;
  }
  let buffer: Buffer;
  try {
    buffer = readFileSync(filePath);
  } catch {
    console.error(`[backup:restore] Không đọc được tệp: ${filePath}`);
    process.exitCode = 1;
    return;
  }
  console.log(`[backup:restore] tệp: ${filePath} (${buffer.length} byte)`);

  try {
    const result = await restoreBackup(db, buffer, {
      dryRun: !confirm,
      clearMigrationRows,
    });
    printHeader(result.header);
    // Ngày 28 C2: tệp v1 đọc được nhưng header không được xác thực.
    if (!result.headerAuthenticated) {
      console.log(
        "[cảnh báo] header của bản v1 không được xác thực — chỉ tin số hàng sau khi đối chiếu tay.",
      );
    }
    if (result.dryRun) {
      if ((result.nonEmptyTables ?? []).length > 0) {
        // Ngày 28 D5: cảnh báo cũ nói "--confirm sẽ bị từ chối" kể
        // cả khi có --clear-migration-rows và DB chỉ có đúng hàng
        // migration — gây hiểu lầm, người mới dừng lại ở bước 5.
        // Chỉ báo từ chối khi còn hàng NGOÀI hàng migration.
        const cleared = result.clearedMigrationRows ?? [];
        const clearedCount = cleared.length;
        const nonEmptyTotal = (result.nonEmptyTables ?? []).reduce(
          (sum, t) => sum + t.count,
          0,
        );
        if (clearMigrationRows && clearedCount > 0 && clearedCount === nonEmptyTotal) {
          console.log(
            `[kiểm tra] DB đích chỉ có đúng ${clearedCount} hàng do migration chèn — chạy --confirm --clear-migration-rows sẽ dọn và khôi phục được.`,
          );
        } else {
          console.log(
            `[cảnh báo] DB đích hiện KHÔNG trống: ${(result.nonEmptyTables ?? [])
              .map((t) => `${t.model} (${t.count} hàng)`)
              .join(", ")} — chạy --confirm sẽ bị từ chối.`,
          );
        }
      } else {
        console.log("[kiểm tra] DB đích đang trống — sẵn sàng khôi phục với --confirm.");
      }
      if ((result.clearedMigrationRows ?? []).length > 0) {
        const cleared = result.clearedMigrationRows ?? [];
        console.log(
          `[kiểm tra] --confirm --clear-migration-rows sẽ dọn: ${cleared
            .map((r) => `${r.label} (id=${r.id})`)
            .join(", ")} — còn hàng nào khác thì vẫn từ chối.`,
        );
      }
      console.log("[DRY-RUN] Chưa ghi gì vào DB. Thêm --confirm để ghi thật.");
    } else {
      if ((result.clearedMigrationRows ?? []).length > 0) {
        const cleared = result.clearedMigrationRows ?? [];
        console.log(
          `[khôi phục] Đã dọn hàng do migration chèn: ${cleared
            .map((r) => `${r.label} (id=${r.id})`)
            .join(", ")}.`,
        );
      }
      console.log("[khôi phục] Đã ghi xong. Đếm lại từng bảng đối chiếu header:");
      let total = 0;
      for (const model of EXPORTED_MODELS) {
        const n = result.verifiedCounts?.[model] ?? 0;
        total += n;
        const ok = n === result.header.rowCounts[model] ? "khớp" : "LỆCH";
        console.log(`  - ${model}: ${n} (${ok})`);
      }
      console.log(`[khôi phục] tổng số hàng đã ghi: ${total}`);
      console.log("[khôi phục] XONG — dữ liệu đã về DB đích, sequence đã đặt lại về max(id).");
    }
  } catch (error) {
    console.error(
      "[backup:restore] Từ chối khôi phục:",
      error instanceof Error ? error.message : error,
    );
    process.exitCode = 1;
    return;
  } finally {
    await db.$disconnect();
  }
  const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`[backup:restore] thời gian chạy: ${seconds} s`);
}

main().catch(async (error) => {
  console.error("[backup:restore] Lỗi:", error instanceof Error ? error.message : error);
  await db.$disconnect();
  process.exitCode = 1;
});
