// Nhập EdenGift — script quản trị, hai pha (Ngày 61, đặc tả Claude).
//
// Pha 1 (crawl): crawl danh mục hoa tươi EdenGift → ghi snapshot
// (snapshot.json + ảnh trong images/) vào thư mục ngoài repo.
// Pha 2 (import): đọc snapshot → tạo lô nhập kind="feed" (đi qua
// đúng luồng wizard: ánh xạ → xem trước → chạy chunk → duyệt).
//
// Đây là đường chạy ĐẦY ĐỦ, tin cậy cho ~179 SP — không crawl trong
// Server Action (Vercel Hobby hết thời gian chờ ~15 s, crawl mất
// nhiều phút ở tốc độ 1 request/2 giây).
//
// Chạy (từ repo, DB local trong .env):
//   npx tsx scripts/edengift-import.ts crawl [--out <dir>]
//   npx tsx scripts/edengift-import.ts import <snapshot-dir>
//        [--apply] [--no-images]
//   npx tsx scripts/edengift-import.ts undo [--apply] [--include-reviewed]
//
// Mặc định pha 2 là dry-run (chỉ in tóm tắt, không ghi DB); chỉ
// ghi khi có --apply. --no-images bỏ toàn bộ ảnh khỏi lô.
// Lệnh undo gỡ hàng loạt SP có khóa nguồn EdenGift (mặc định
// dry-run; xem src/lib/admin/edengift-undo.ts).
//
// Thư mục snapshot mặc định: ~/workspace/day61-shots/edengift-snapshot
// (ngoài repo; ảnh + JSON nằm đó để kiểm lại trước khi import).
// Yêu cầu DATABASE_URL trỏ localhost (không chạy lên production).
// Không ghi đè 21 SP hiện có: SP EdenGift tạo mới hoàn toàn, chờ
// duyệt (needsReview=true, isActive=false).
process.loadEnvFile(".env");

import { homedir } from "node:os";
import path from "node:path";
import { crawlEdenGiftCatalog, fetchHtmlViaSafeFetch } from "@/lib/import/edengift";
import {
  downloadSnapshotImages,
  readEdenGiftSnapshot,
  snapshotFromCrawl,
  writeEdenGiftSnapshot,
} from "@/lib/import/edengift-snapshot";
import { runEdenGiftImportFromSnapshot } from "@/lib/admin/edengift-import";
import { undoEdenGiftProducts } from "@/lib/admin/edengift-undo";
import { isLoopbackTestAllowed } from "@/lib/admin/import-batches";

const DEFAULT_SNAPSHOT_DIR = path.join(
  homedir(),
  "workspace/day61-shots/edengift-snapshot",
);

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

const args = process.argv.slice(2);
const command = args[0] ?? "";
const has = (flag: string) => args.includes(flag);
function optValue(flag: string): string | null {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
}

async function crawlPhase(): Promise<void> {
  const out = optValue("--out") ?? DEFAULT_SNAPSHOT_DIR;
  const noImages = has("--no-images");
  const started = Date.now();
  console.log(`[edengift-import] Pha 1: crawl EdenGift → snapshot ${out}`);
  const crawl = await crawlEdenGiftCatalog(
    (url) => fetchHtmlViaSafeFetch(url, { allowLoopbackForTest: isLoopbackTestAllowed() }),
  );
  if (crawl.blocked) {
    console.error("[edengift-import] LỖI: EdenGift chặn truy cập (HTTP 429/403) — đã dừng, thử lại sau.");
    process.exitCode = 1;
    return;
  }
  const snapshot = snapshotFromCrawl(crawl);
  const file = writeEdenGiftSnapshot(out, snapshot);
  console.log(
    `[edengift-import] Crawl xong sau ${Math.round((Date.now() - started) / 1000)}s: ` +
      `${snapshot.rows.length} SP, ${snapshot.pagesFetched} trang, ` +
      `${snapshot.detailErrors.length} lỗi chi tiết, ${snapshot.skipped.length} SP bỏ qua.`,
  );
  console.log(`[edengift-import] Snapshot: ${file}`);
  if (noImages) {
    console.log("[edengift-import] --no-images: không tải ảnh.");
    return;
  }
  const dl = await downloadSnapshotImages(snapshot, out, {
    allowLoopbackForTest: isLoopbackTestAllowed(),
  });
  // Ghi lại snapshot kèm tên file ảnh đã tải.
  writeEdenGiftSnapshot(out, snapshot);
  console.log(
    `[edengift-import] Ảnh: tải được ${dl.downloaded}, lỗi ${dl.failed.length}.`,
  );
  for (const f of dl.failed.slice(0, 20)) {
    console.log(`  - ${f.slug}: ${f.url} (${f.reason})`);
  }
  if (dl.failed.length > 20) {
    console.log(`  … và ${dl.failed.length - 20} lỗi ảnh khác.`);
  }
}

async function importPhase(): Promise<void> {
  const dir = args[1] ?? DEFAULT_SNAPSHOT_DIR;
  const apply = has("--apply");
  const noImages = has("--no-images");
  const snapshot = readEdenGiftSnapshot(path.join(dir, "snapshot.json"));
  console.log(
    `[edengift-import] Pha 2: snapshot ${dir} — ${snapshot.rows.length} hàng ` +
      `(crawl lúc ${snapshot.crawledAt}).`,
  );
  if (!apply) {
    console.log(
      "[edengift-import] DRY-RUN (mặc định): chưa ghi gì. Thêm --apply để tạo lô thật.",
    );
    for (const row of snapshot.rows.slice(0, 5)) {
      console.log(`  - ${row.slug}: ${row.name} — ${row.price.toLocaleString("vi-VN")} ₫`);
    }
    if (snapshot.rows.length > 5) {
      console.log(`  … và ${snapshot.rows.length - 5} hàng khác.`);
    }
    return;
  }
  const result = await runEdenGiftImportFromSnapshot(snapshot, {
    createdBy: "admin",
    noImages,
  });
  if (!result.ok) {
    console.error(`[edengift-import] LỖI: ${result.error}`);
    process.exitCode = 1;
    return;
  }
  console.log(
    `[edengift-import] Đã tạo lô #${result.batchId}: ${result.rows} dòng` +
      `${result.skippedRows > 0 ? `, bỏ qua ${result.skippedRows} hàng` : ""}` +
      `${result.noImages ? " (không ảnh)" : ""}.`,
  );
  console.log(
    `[edengift-import] Bước tiếp theo: mở /admin/products/import?batch=${result.batchId} ` +
      `→ kiểm ánh xạ (bước 2) → xem trước (bước 3) → chạy (bước 5) → duyệt SP (bước 6).`,
  );
}

async function undoPhase(): Promise<void> {
  const apply = has("--apply");
  const includeReviewed = has("--include-reviewed");
  const result = await undoEdenGiftProducts({
    dryRun: !apply,
    includeReviewed,
  });
  console.log(
    `[edengift-import] Gỡ hàng loạt EdenGift ${result.dryRun ? "(DRY-RUN)" : ""}: ` +
      `${result.candidates} SP có khóa nguồn, đã xóa ${result.deleted}, ` +
      `giữ lại ${result.keptReviewed} đã duyệt, ${result.keptOrdered} có đơn tham chiếu.`,
  );
  if (result.dryRun) {
    console.log("[edengift-import] Chưa xóa gì. Thêm --apply để xóa thật.");
  }
}

async function main(): Promise<void> {
  if (command === "crawl") return crawlPhase();
  if (command === "import") return importPhase();
  if (command === "undo") return undoPhase();
  console.error(
    "Dùng: npx tsx scripts/edengift-import.ts crawl [--out <dir>] [--no-images]\n" +
      "     npx tsx scripts/edengift-import.ts import <snapshot-dir> [--apply] [--no-images]\n" +
      "     npx tsx scripts/edengift-import.ts undo [--apply] [--include-reviewed]",
  );
  process.exitCode = 1;
}

main().catch((err) => {
  console.error(
    `[edengift-import] LỖI: ${err instanceof Error ? err.message : String(err)}`,
  );
  process.exitCode = 1;
});
