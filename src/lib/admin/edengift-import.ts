// Nhập EdenGift — pha 2: snapshot → lô import (Ngày 61).
// Server-only (dùng db). Pha 1 (crawl) ghi snapshot ra thư mục
// ngoài repo; pha 2 (module này + script quản trị) đọc snapshot
// rồi tạo ImportBatch kind="feed" qua createImportBatchFromRows →
// wizard (ánh xạ → xem trước → xác nhận quyền → runImportChunk →
// duyệt) như mọi lô khác. KHÔNG có đường import riêng, KHÔNG crawl
// trong pha 2 — mọi dữ liệu nhập đều đã có trong snapshot và kiểm
// lại được trước khi ghi DB.
//
// Ảnh: pha 2 giữ imageUrls gốc trong snapshot để đi qua đúng
// luồng tải ảnh đã có (runImportChunk → safeFetch kind "image" →
// Blob/local); bản ảnh đã tải ở pha 1 trong snapshot/images/ là
// bản lưu kiểm chứng + dự phòng khi URL gốc mất. Cờ --no-images
// (script) bỏ toàn bộ imageUrls trước khi tạo lô.
//
// Quyền: lô tạo sẵn ở trạng thái đã xác nhận quyền, căn cứ quyết
// định của Henry 06/12/2026 (EDENGIFT_RIGHTS_CONFIRMED_BY); bước
// xác nhận quyền trong wizard vẫn hiển thị trạng thái này (không
// cho xác nhận lại để khỏi ghi đè vết audit — xem confirmImportRights).
//
// Giới hạn: tạo lô vẫn chịu 5 lô/giờ + 20 lô/ngày toàn cục và tối
// đa 500 ảnh/lô (createImportBatchFromRows).

import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import {
  createImportBatchFromRows,
  type CreateImportBatchResult,
} from "@/lib/admin/import-batches";
import {
  EDENGIFT_BATCH_SOURCE_NAME,
  EDENGIFT_CATEGORY_SLUG,
  EDENGIFT_CATEGORY_URL,
  EDENGIFT_RIGHTS_CONFIRMED_BY,
  EDENGIFT_RIGHTS_NOTE,
} from "@/lib/import/edengift";
import {
  snapshotRowToNormalizedRow,
  type EdenGiftSnapshot,
} from "@/lib/import/edengift-snapshot";
import type { NormalizedRow } from "@/lib/import/parse";

export type CreateEdenGiftBatchResult = CreateImportBatchResult;

/** Tạo lô EdenGift từ các dòng đã crawl: map tất cả về danh mục
 *  hoa-tuoi đã có (không tạo danh mục mới), quyền xác nhận sẵn theo
 *  quyết định của Henry. Trả lỗi khi thiếu danh mục hoa-tuoi. */
export async function createEdenGiftImportBatch(
  rows: NormalizedRow[],
  createdBy: string,
  now = new Date(),
): Promise<CreateEdenGiftBatchResult> {
  const category = await db.category.findUnique({
    where: { slug: EDENGIFT_CATEGORY_SLUG },
    select: { id: true },
  });
  if (!category) {
    return { ok: false, error: "Không tìm thấy danh mục hoa-tuoi." };
  }
  const fileSha256 = createHash("sha256")
    .update(
      JSON.stringify(
        rows.map((r) => ({
          externalId: r.externalId,
          name: r.name,
          price: r.price,
          salePrice: r.salePrice,
        })),
      ),
      "utf8",
    )
    .digest("hex");
  return createImportBatchFromRows({
    sourceName: EDENGIFT_BATCH_SOURCE_NAME,
    kind: "feed",
    sourceKind: "FEED_URL",
    fileName: null,
    fileSha256,
    sourceUrl: EDENGIFT_CATEGORY_URL,
    createdBy,
    rows,
    parseErrors: [],
    lines: rows.map((_r, i) => i + 1),
    now,
    rightsConfirmed: true,
    rightsConfirmedBy: EDENGIFT_RIGHTS_CONFIRMED_BY,
    rightsConfirmedAt: now,
    notes: EDENGIFT_RIGHTS_NOTE,
    mappingOverrides: {
      categoryMapping: { "Hoa tươi": category.id },
      defaultCategoryId: category.id,
    },
  });
}

export type RunEdenGiftImportFromSnapshotResult =
  | {
      ok: true;
      batchId: number;
      rows: number;
      skippedRows: number;
      noImages: boolean;
    }
  | { ok: false; error: string };

/** Pha 2: snapshot → lô import (không chạy chunk, không duyệt —
 *  hai bước đó admin làm tiếp trong wizard). snapshot đã kiểm ở
 *  readEdenGiftSnapshot; hàng nào không chuyển được thành dòng
 *  nhập thì bỏ qua và đếm vào skippedRows (không dừng cả lô). */
export async function runEdenGiftImportFromSnapshot(
  snapshot: EdenGiftSnapshot,
  opts?: { createdBy?: string; noImages?: boolean },
): Promise<RunEdenGiftImportFromSnapshotResult> {
  const rows: NormalizedRow[] = [];
  let skippedRows = 0;
  for (const snapRow of snapshot.rows) {
    const row = snapshotRowToNormalizedRow(snapRow);
    if (!row) {
      skippedRows += 1;
      continue;
    }
    if (opts?.noImages) row.imageUrls = [];
    rows.push(row);
  }
  if (rows.length === 0) {
    return { ok: false, error: "Snapshot không có hàng nào nhập được." };
  }
  const created = await createEdenGiftImportBatch(
    rows,
    opts?.createdBy ?? "admin",
  );
  if (!created.ok) return { ok: false, error: created.error };
  return {
    ok: true,
    batchId: created.batchId,
    rows: rows.length,
    skippedRows,
    noImages: opts?.noImages ?? false,
  };
}
