// Gỡ hàng loạt sản phẩm EdenGift (Ngày 61, đặc tả Claude P2).
// Server-only (dùng db). Xóa mọi sản phẩm có khóa nguồn EdenGift
// (sourceName = "edengift-hoa-tuoi", tức lô import EdenGift) —
// theo đúng nguyên tắc hoàn tác C6 của undoImportBatch:
//   - Mặc định chỉ xóa SP còn chờ duyệt (needsReview=true).
//   - SP đã duyệt được GIỮ LẠI (đã là nội dung live của shop);
//     muốn xóa cả đã duyệt phải truyền includeReviewed: true.
//   - SP đã có đơn hàng tham chiếu được GIỮ LẠI (kể cả khi
//     includeReviewed) — như undoImportBatch.
//   - Ảnh mồ côi được dọn qua deleteOrphanImages (chỉ xóa ảnh
//     không còn SP nào dùng).
// Mặc định dry-run (không ghi gì). Chỉ xóa khi dryRun: false.
// Ghi audit vào settings_audit (key "edengift:undo") khi xóa thật.

import { db } from "@/lib/db";
import { deleteOrphanImages } from "@/lib/admin/import-batches";
import { writeCatalogAudits } from "@/lib/admin/catalog-audit";
import { EDENGIFT_BATCH_SOURCE_NAME } from "@/lib/import/edengift";

export type UndoEdenGiftResult = {
  /** true = chỉ xem trước, chưa xóa gì. */
  dryRun: boolean;
  /** Tổng SP có khóa nguồn EdenGift. */
  candidates: number;
  /** Số SP đã xóa (0 khi dry-run). */
  deleted: number;
  /** SP đã duyệt được giữ lại (0 khi includeReviewed). */
  keptReviewed: number;
  /** SP có đơn tham chiếu được giữ lại. */
  keptOrdered: number;
  /** ID SP đã xóa (rỗng khi dry-run). */
  deletedIds: number[];
};

export async function undoEdenGiftProducts(
  opts?: { dryRun?: boolean; includeReviewed?: boolean },
): Promise<UndoEdenGiftResult> {
  const dryRun = opts?.dryRun ?? true;
  const includeReviewed = opts?.includeReviewed ?? false;
  const candidates = await db.product.findMany({
    where: { sourceName: EDENGIFT_BATCH_SOURCE_NAME },
    select: { id: true, needsReview: true, images: true },
  });
  const reviewed = candidates.filter((p) => !p.needsReview);
  const inScope = includeReviewed
    ? candidates
    : candidates.filter((p) => p.needsReview);
  const deletable: typeof candidates = [];
  let keptOrdered = 0;
  for (const p of inScope) {
    const orderCount = await db.orderItem.count({
      where: { productId: p.id },
    });
    if (orderCount > 0) {
      keptOrdered += 1;
    } else {
      deletable.push(p);
    }
  }
  const keptReviewed = includeReviewed ? 0 : reviewed.length;
  if (dryRun) {
    return {
      dryRun: true,
      candidates: candidates.length,
      deleted: 0,
      keptReviewed,
      keptOrdered,
      deletedIds: [],
    };
  }
  const ids = deletable.map((p) => p.id);
  const allImages = deletable.flatMap((p) => p.images);
  await db.$transaction(async (tx) => {
    if (ids.length > 0) {
      await tx.product.deleteMany({ where: { id: { in: ids } } });
    }
    await writeCatalogAudits(tx, [
      {
        key: "edengift:undo",
        oldValue: null,
        newValue: `Gỡ hàng loạt EdenGift: xóa ${ids.length} SP (giữ lại ${keptReviewed} đã duyệt, ${keptOrdered} có đơn tham chiếu).`,
      },
    ]);
  });
  await deleteOrphanImages(allImages);
  return {
    dryRun: false,
    candidates: candidates.length,
    deleted: ids.length,
    keptReviewed,
    keptOrdered,
    deletedIds: ids,
  };
}
