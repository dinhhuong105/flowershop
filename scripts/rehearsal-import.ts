// Diễn tập đường nhập CSV ở quy mô thật (Ngày 24 B4).
//   # 1. Chạy máy chủ ảnh giả (terminal riêng):
//   npx tsx scripts/rehearsal-image-server.ts
//   # 2. Chạy diễn tập (cần SAFE_FETCH_ALLOW_LOOPBACK=1 để đường
//   #    nhập được tải ảnh từ máy chủ ảnh giả local):
//   SAFE_FETCH_ALLOW_LOOPBACK=1 SAFE_FETCH_TEST_MODE=1 npx tsx scripts/rehearsal-import.ts
// Luồng giống hệt admin UI: tạo lô → xem trước → ánh xạ danh mục →
// xác nhận quyền → chạy từng chunk 10 hàng → duyệt hàng loạt 50 SP
// → hoàn tác lô (chỉ xóa SP còn chờ duyệt, SP đã duyệt được giữ).
// Kết quả ghi ~/workspace/day24-shots/rehearsal/import-result.json.
// Chỉ chạy khi DATABASE_URL trỏ localhost và NODE_ENV khác production.

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "../src/lib/db";
import {
  approveImportedProducts,
  computePreview,
  confirmImportRights,
  createImportBatch,
  getImportBatch,
  runImportChunk,
  saveImportMapping,
  undoImportBatch,
  DEFAULT_PRICE_OPTIONS,
} from "../src/lib/admin/import-batches";
import { detectFieldMapping } from "../src/lib/import/parse";

process.loadEnvFile(".env");
process.env.SAFE_FETCH_ALLOW_LOOPBACK = "1";
process.env.SAFE_FETCH_TEST_MODE = "1";

const SHOTS_DIR = path.join(process.env.HOME ?? "", "workspace/day24-shots/rehearsal");
const CSV_PATH = path.join(SHOTS_DIR, "import-80.csv");
const RESULT_PATH = path.join(SHOTS_DIR, "import-result.json");
const IMAGE_SERVER = "http://127.0.0.1:18777/img/csv-01.png";
const SOURCE_NAME = "Diễn tập CSV 80 hàng";

function dbHostIsLocalhost(): boolean {
  try {
    const host = new URL((process.env.DATABASE_URL ?? "").trim()).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    console.error("[rehearsal-import] Từ chối chạy khi NODE_ENV=production.");
    process.exitCode = 1;
    return;
  }
  if (!dbHostIsLocalhost()) {
    console.error("[rehearsal-import] Từ chối chạy: DATABASE_URL không phải localhost.");
    process.exitCode = 1;
    return;
  }
  // Máy chủ ảnh giả phải chạy trước (đường nhập tải ảnh qua URL).
  try {
    const res = await fetch(IMAGE_SERVER);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch {
    console.error(
      "[rehearsal-import] Không với tới máy chủ ảnh giả — chạy trước: npx tsx scripts/rehearsal-image-server.ts",
    );
    process.exitCode = 1;
    return;
  }
  const csv = await readFile(CSV_PATH, "utf8");

  const created = await createImportBatch({
    sourceName: SOURCE_NAME,
    kind: "file",
    fileName: "import-80.csv",
    fileContent: csv,
    createdBy: "rehearsal",
  });
  if (!created.ok) {
    console.error("[rehearsal-import] Tạo lô lỗi:", created.error);
    process.exitCode = 1;
    return;
  }
  const batchId = created.batchId;
  console.log(`[rehearsal-import] Lô #${batchId} "${SOURCE_NAME}" đã tạo.`);

  const preview = await computePreview(batchId);
  if (!preview) {
    console.error("[rehearsal-import] Không tính được xem trước.");
    process.exitCode = 1;
    return;
  }
  console.log(
    `[rehearsal-import] Xem trước: tổng ${preview.total}, tạo ${preview.toCreate}, cập nhật ${preview.toUpdate}, bỏ qua ${preview.toSkip}, lỗi ${preview.errorTotal}.`,
  );
  for (const e of preview.errors) {
    console.log(`  - dòng ${e.line ?? "?"}: ${e.reason}`);
  }
  console.log(`[rehearsal-import] Danh mục trong file: ${preview.distinctCategoryValues.join(" | ")}`);

  // Ánh xạ: 6 danh mục diễn tập → id thật; "Danh mục không có thật"
  // ánh xạ "skip" (saveImportMapping bắt buộc mọi giá trị đều có
  // ánh xạ) nên hàng 47 thành "bỏ qua", không phải lỗi cứng.
  const categories = await db.category.findMany({
    where: { slug: { startsWith: "rehearsal-" } },
    select: { id: true, name: true },
  });
  const categoryMapping: Record<string, number | "skip"> = {};
  for (const c of categories) categoryMapping[c.name] = c.id;
  // "Danh mục không có thật" (hàng 47, lỗi cố ý) phải ánh xạ "skip":
  // saveImportMapping bắt buộc mọi giá trị danh mục trong file đều có
  // ánh xạ — hàng này thành "bỏ qua" chứ không phải lỗi cứng.
  categoryMapping["Danh mục không có thật"] = "skip";
  const header = csv.split("\n")[0].split(",");
  const mapping = detectFieldMapping(header);
  const saved = await saveImportMapping(batchId, mapping, categoryMapping, null, DEFAULT_PRICE_OPTIONS);
  if (!saved.ok) {
    console.error("[rehearsal-import] Lưu ánh xạ lỗi:", saved.error);
    process.exitCode = 1;
    return;
  }
  const confirmed = await confirmImportRights(batchId, true, SOURCE_NAME);
  if (!confirmed.ok) {
    console.error("[rehearsal-import] Xác nhận quyền lỗi:", confirmed.error);
    process.exitCode = 1;
    return;
  }

  // Chạy từng chunk 10 hàng cho tới DONE.
  let chunks = 0;
  let total = { created: 0, updated: 0, skipped: 0, errors: 0 };
  const chunkTimes: number[] = [];
  for (;;) {
    const start = performance.now();
    const r = await runImportChunk(batchId);
    chunkTimes.push(performance.now() - start);
    if (!r.ok) {
      console.error("[rehearsal-import] Chạy chunk lỗi:", r.error);
      process.exitCode = 1;
      return;
    }
    chunks += 1;
    total = {
      created: total.created + r.created,
      updated: total.updated + r.updated,
      skipped: total.skipped + r.skipped,
      errors: total.errors + r.errors,
    };
    console.log(
      `[rehearsal-import] Chunk ${chunks}: đã xử lý ${r.processed}/${r.total} (tạo ${r.created}, cập nhật ${r.updated}, bỏ qua ${r.skipped}, lỗi ${r.errors}).`,
    );
    if (r.done) break;
    if (chunks > 30) {
      console.error("[rehearsal-import] Chạy quá 30 chunk — dừng để kiểm tra.");
      process.exitCode = 1;
      return;
    }
  }
  const batch = await getImportBatch(batchId);
  console.log(`[rehearsal-import] Lô xong: trạng thái ${batch?.status}, ${chunks} chunk, chunk chậm nhất ${Math.max(...chunkTimes).toFixed(0)} ms.`);

  // Kiểm: SP RH-CSV-* đã tạo + có ảnh tải qua máy chủ giả.
  const imported = await db.product.findMany({
    where: { sku: { startsWith: "RH-CSV-" } },
    select: { id: true, sku: true, images: true, needsReview: true },
    orderBy: { sku: "asc" },
  });
  const withImages = imported.filter((p) => p.images.length > 0).length;
  console.log(`[rehearsal-import] SP nhập: ${imported.length} (có ảnh ${withImages}, chờ duyệt ${imported.filter((p) => p.needsReview).length}).`);
  console.log(`[rehearsal-import] SKU thiếu (6 hàng lỗi cố ý): ${["RH-CSV-005", "RH-CSV-012", "RH-CSV-020", "RH-CSV-033", "RH-CSV-047", "RH-CSV-060"].filter((sku) => !imported.some((p) => p.sku === sku)).join(", ") || "không có — KIỂM LẠI"}.`);

  // Duyệt hàng loạt các SP còn chờ duyệt (từng đợt ≤50), rồi — trừ khi
  // REHEARSAL_IMPORT_UNDO=0 (lần chạy lại, giữ SP cho B3) — hoàn tác
  // lô: SP còn chờ duyệt bị xóa, SP đã duyệt được giữ.
  const pendingIds = imported.filter((p) => p.needsReview).map((p) => p.id);
  let approvedTotal = 0;
  let missingTotal = 0;
  for (let i = 0; i < pendingIds.length; i += 50) {
    const approved = await approveImportedProducts(pendingIds.slice(i, i + 50), true);
    approvedTotal += approved.approved;
    missingTotal += approved.missing.length;
  }
  console.log(`[rehearsal-import] Duyệt hàng loạt: ${approvedTotal} SP (thiếu ${missingTotal}).`);
  let undone: { deleted: number; kept: number } | null = null;
  if (process.env.REHEARSAL_IMPORT_UNDO !== "0") {
    const u = await undoImportBatch(batchId);
    if (!u.ok) {
      console.error("[rehearsal-import] Hoàn tác lỗi:", u.error);
      process.exitCode = 1;
      return;
    }
    undone = { deleted: u.deleted, kept: u.kept.length };
    console.log(`[rehearsal-import] Hoàn tác lô: xóa ${u.deleted} SP, giữ lại ${u.kept.length} SP (${u.kept.slice(0, 3).map((k) => k.reason).join(", ")}…).`);
  } else {
    console.log("[rehearsal-import] Bỏ qua hoàn tác (REHEARSAL_IMPORT_UNDO=0) — giữ SP cho B3.");
  }
  const remaining = await db.product.count({ where: { sku: { startsWith: "RH-CSV-" } } });
  console.log(`[rehearsal-import] SP RH-CSV-* còn lại sau hoàn tác: ${remaining} (đều đã duyệt).`);

  await writeFile(
    RESULT_PATH,
    JSON.stringify(
      {
        batchId,
        sourceName: SOURCE_NAME,
        preview: {
          total: preview.total,
          toCreate: preview.toCreate,
          toUpdate: preview.toUpdate,
          toSkip: preview.toSkip,
          errorTotal: preview.errorTotal,
          errors: preview.errors,
          errorReasons: preview.errorReasons,
        },
        chunks,
        chunkMaxMs: Math.round(Math.max(...chunkTimes)),
        run: total,
        importedCount: imported.length,
        withImages,
        approvedCount: approvedTotal,
        undo: undone,
        remainingCsvProducts: remaining,
      },
      null,
      2,
    ),
    "utf8",
  );
  console.log(`[rehearsal-import] XONG — kết quả ở ${RESULT_PATH}`);
}

main()
  .catch((error) => {
    console.error("[rehearsal-import] LỖI:", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
