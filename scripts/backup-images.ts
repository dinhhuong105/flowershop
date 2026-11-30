// Tải mọi ảnh được DB tham chiếu về thư mục local
// (Ngày 27 Phần E) — ảnh Blob KHÔNG nằm trong tệp sao lưu mã hóa.
//   npm run backup:images [-- --out=<thư mục>]
//   npm run backup:images -- --from-backup=<tệp.bin> [-- --out=<thư mục>]
//     (Ngày 28 E: giải mã tệp sao lưu, lấy tham chiếu ảnh từ các
//     bảng trong tệp — KHÔNG cần DB, nên không bị chặn bởi
//     DATABASE_URL trỏ production. Dùng để sao lưu ảnh của live
//     từ một bản sao lưu đã tải về.)
// Mặc định: backup-images/<yyyyMMdd-HHmmss>/ (giờ local).
// In danh sách ảnh thiếu cuối cùng và thoát khác 0 nếu có ảnh
// thiếu — nhưng vẫn tải được những ảnh còn lại.
// CHỈ chạy với DATABASE_URL trỏ localhost (không bao giờ chạy lên
// DB production); chỉ đọc DB, không ghi gì vào DB. Chế độ
// --from-backup không chạm DB nên không cần DATABASE_URL.

import { readFileSync } from "node:fs";
import { db } from "../src/lib/db";
import { isProductionDatabaseUrl } from "../src/lib/seed-guard";
import { decryptBackup } from "../src/lib/backup/index";
import {
  collectImageReferences,
  collectImageReferencesFromTables,
  downloadImageReferences,
  type ImageReference,
} from "../src/lib/backup/images";

function stamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}` +
    `-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
  );
}

async function main(): Promise<void> {
  process.loadEnvFile(".env");
  const outArg = process.argv.slice(2).find((a) => a.startsWith("--out="));
  const fromArg = process.argv.slice(2).find((a) => a.startsWith("--from-backup="));
  const outDir = outArg
    ? outArg.slice("--out=".length)
    : `backup-images/${stamp(new Date())}`;
  let refs: ImageReference[];
  if (fromArg) {
    // Ngày 28 E: lấy tham chiếu ảnh từ tệp sao lưu, không cần DB
    // — bỏ qua kiểm tra DATABASE_URL (không chạm DB).
    const filePath = fromArg.slice("--from-backup=".length);
    let buffer: Buffer;
    try {
      buffer = readFileSync(filePath);
    } catch {
      console.error(`[backup:images] Không đọc được tệp sao lưu: ${filePath}`);
      process.exitCode = 1;
      return;
    }
    const { header, tables } = decryptBackup(buffer);
    console.log(
      `[backup:images] nguồn: tệp sao lưu ${filePath} (tạo ${header.createdAt}, migration ${header.migration}) — không dùng DB.`,
    );
    refs = collectImageReferencesFromTables(tables);
    console.log(`[backup:images] tìm thấy ${refs.length} tham chiếu ảnh trong tệp sao lưu.`);
  } else {
    const url = process.env.DATABASE_URL ?? "";
    if (!url) {
      console.error("[backup:images] Từ chối chạy: thiếu DATABASE_URL.");
      process.exitCode = 1;
      return;
    }
    if (isProductionDatabaseUrl(url)) {
      console.error(
        "[backup:images] Từ chối chạy: DATABASE_URL trỏ production — chỉ chạy trên DB local.",
      );
      process.exitCode = 1;
      return;
    }
    refs = await collectImageReferences(db);
    console.log(`[backup:images] tìm thấy ${refs.length} tham chiếu ảnh trong DB.`);
  }
  try {
    const summary = await downloadImageReferences(refs, {
      outDir,
      publicDir: "public",
    });
    console.log(`[backup:images] thư mục: ${summary.outDir}`);
    console.log(`[backup:images] URL duy nhất: ${summary.uniqueUrls}`);
    console.log(`[backup:images] đã tải: ${summary.downloaded}`);
    console.log(`[backup:images] thiếu: ${summary.missing.length}`);
    if (summary.missing.length > 0) {
      console.log("[backup:images] DANH SÁCH ẢNH THIẾU:");
      for (const m of summary.missing) {
        console.log(`  - ${m.source}: ${m.url} (${m.reason})`);
      }
      console.log("[backup:images] CÓ ẢNH THIẾU — thoát 1 (những ảnh còn lại vẫn đã tải).");
      process.exitCode = 1;
    } else {
      console.log("[backup:images] XONG — không có ảnh thiếu.");
    }
  } finally {
    await db.$disconnect();
  }
}

main().catch(async (error) => {
  console.error("[backup:images] Lỗi:", error instanceof Error ? error.message : error);
  await db.$disconnect();
  process.exitCode = 1;
});
