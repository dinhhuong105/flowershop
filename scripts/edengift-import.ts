// Nhập EdenGift — script quản trị (Ngày 61).
//
// Crawl toàn bộ danh mục hoa tươi EdenGift rồi tạo lô nhập kind="feed"
// (đi qua đúng luồng wizard: ánh xạ → xem trước → chạy chunk → duyệt).
// Đây là đường chạy ĐẦY ĐỦ, tin cậy cho 179 SP — Server Action
// "Nhập từ EdenGift" trong UI làm cùng việc nhưng có thể hết thời
// gian chờ trên Vercel Hobby (~15 s) vì crawl mất vài phút.
//
// Chạy (từ repo, DB local trong .env):
//   npx tsx scripts/edengift-import.ts
//
// Chỉ tạo LÔ (không chạy chunk, không duyệt — làm tiếp trong wizard
// /admin/products/import?batch=<id>). In ra id lô + số dòng + cảnh
// báo (lỗi chi tiết, hàng bỏ qua) để admin kiểm trước khi chạy.
// Yêu cầu DATABASE_URL trỏ localhost (không chạy lên production).
// Không ghi đè 21 SP hiện có: SP EdenGift tạo mới hoàn toàn, chờ
// duyệt (needsReview=true, isActive=false).
process.loadEnvFile(".env");

import { runEdenGiftImport } from "@/lib/admin/edengift-import";

const dbHost = (() => {
  try {
    return new URL((process.env.DATABASE_URL ?? "").trim()).hostname;
  } catch {
    return "";
  }
})();
if (dbHost !== "localhost" && dbHost !== "127.0.0.1" && dbHost !== "::1") {
  throw new Error(
    `[edengift-import] Từ chối chạy: DATABASE_URL không phải localhost (host: ${dbHost || "(trống)"}).`,
  );
}

async function main(): Promise<void> {
  const started = Date.now();
  console.log("[edengift-import] Bắt đầu crawl EdenGift…");
  const result = await runEdenGiftImport({ createdBy: "admin" });
  if (!result.ok) {
    console.error(`[edengift-import] LỖI: ${result.error}`);
    process.exitCode = 1;
    return;
  }
  console.log(
    `[edengift-import] Xong sau ${Math.round((Date.now() - started) / 1000)}s: ` +
      `lô #${result.batchId}, ${result.rows} dòng, ` +
      `${result.pagesFetched} trang danh mục, ${result.productsFound} SP tìm thấy.`,
  );
  if (result.detailErrors.length > 0) {
    console.log(
      `[edengift-import] Cảnh báo: ${result.detailErrors.length} SP lỗi trang chi tiết (giữ dữ liệu thẻ):`,
    );
    for (const e of result.detailErrors) {
      console.log(`  - ${e.slug}: ${e.reason}`);
    }
  }
  if (result.skipped.length > 0) {
    console.log(`[edengift-import] Bỏ qua ${result.skipped.length} SP thiếu tên/giá:`);
    for (const s of result.skipped) {
      console.log(`  - ${s.slug}: ${s.reason}`);
    }
  }
  console.log(
    `[edengift-import] Bước tiếp theo: mở /admin/products/import?batch=${result.batchId} ` +
      `→ kiểm ánh xạ (bước 2) → xem trước (bước 3) → chạy (bước 5) → duyệt SP (bước 6).`,
  );
}

await main();
