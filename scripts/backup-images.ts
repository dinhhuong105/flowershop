// Tải mọi ảnh được DB tham chiếu về thư mục local
// (Ngày 27 Phần E) — ảnh Blob KHÔNG nằm trong tệp sao lưu mã hóa.
//   npm run backup:images [-- --out=<thư mục>]
// Mặc định: backup-images/<yyyyMMdd-HHmmss>/ (giờ local).
// In danh sách ảnh thiếu cuối cùng và thoát khác 0 nếu có ảnh
// thiếu — nhưng vẫn tải được những ảnh còn lại.
// CHỈ chạy với DATABASE_URL trỏ localhost (không bao giờ chạy lên
// DB production); chỉ đọc DB, không ghi gì vào DB.

import { db } from "../src/lib/db";
import { isProductionDatabaseUrl } from "../src/lib/seed-guard";
import { collectImageReferences, downloadImageReferences } from "../src/lib/backup/images";

function stamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}` +
    `-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
  );
}

async function main(): Promise<void> {
  process.loadEnvFile(".env");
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
  const outArg = process.argv.slice(2).find((a) => a.startsWith("--out="));
  const outDir = outArg
    ? outArg.slice("--out=".length)
    : `backup-images/${stamp(new Date())}`;
  try {
    const refs = await collectImageReferences(db);
    console.log(`[backup:images] tìm thấy ${refs.length} tham chiếu ảnh trong DB.`);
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
