// Nhập EdenGift — nối crawl vào luồng import có sẵn (Ngày 61).
// Server-only (dùng db). Luồng: crawl danh mục (đọc) → tạo
// ImportBatch kind="feed" qua createImportBatchFromRows → wizard
// (ánh xạ → xem trước → xác nhận quyền → runImportChunk → duyệt)
// như mọi lô khác. KHÔNG có đường import riêng.
//
// Quyền: lô tạo sẵn ở trạng thái đã xác nhận quyền, căn cứ quyết
// định của Henry 06/12/2026 (EDENGIFT_RIGHTS_CONFIRMED_BY); bước
// xác nhận quyền trong wizard vẫn hiển thị trạng thái này (không
// cho xác nhận lại để khỏi ghi đè vết audit — xem confirmImportRights).
//
// Giới hạn: tạo lô vẫn chịu 5 lô/giờ + 20 lô/ngày toàn cục và tối
// đa 500 ảnh/lô (createImportBatchFromRows). Crawl toàn bộ danh mục
// (179 SP) mất vài phút — Server Action Vercel Hobby (~15 s) có thể
// hết thời gian chờ giữa chừng (không ghi gì vào DB khi đó, an toàn
// thử lại); đường chạy đầy đủ, tin cậy là script quản trị
// scripts/edengift-import.ts.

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
  crawlEdenGiftCatalog,
  fetchHtmlViaSafeFetch,
  type EdenGiftCrawlResult,
  type HtmlFetcher,
} from "@/lib/import/edengift";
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

export type RunEdenGiftImportResult =
  | {
      ok: true;
      batchId: number;
      rows: number;
      pagesFetched: number;
      productsFound: number;
      detailErrors: EdenGiftCrawlResult["detailErrors"];
      skipped: EdenGiftCrawlResult["skipped"];
    }
  | { ok: false; error: string; blocked?: boolean };

/** Chạy crawl EdenGift rồi tạo lô (không chạy chunk, không duyệt —
 *  hai bước đó admin làm tiếp trong wizard). Bị chặn 429/403 thì
 *  dừng và trả lỗi, không tạo lô dở. */
export async function runEdenGiftImport(opts?: {
  createdBy?: string;
  fetchHtml?: HtmlFetcher;
  maxPages?: number;
  delayMs?: number;
}): Promise<RunEdenGiftImportResult> {
  const fetchHtml = opts?.fetchHtml ?? fetchHtmlViaSafeFetch;
  const crawl = await crawlEdenGiftCatalog(fetchHtml, {
    maxPages: opts?.maxPages,
    delayMs: opts?.delayMs,
  });
  if (crawl.blocked) {
    return {
      ok: false,
      error:
        "EdenGift chặn truy cập (HTTP 429/403) — đã dừng crawl, thử lại sau.",
      blocked: true,
    };
  }
  if (crawl.rows.length === 0) {
    return { ok: false, error: "Không lấy được sản phẩm nào từ EdenGift." };
  }
  const created = await createEdenGiftImportBatch(
    crawl.rows,
    opts?.createdBy ?? "admin",
  );
  if (!created.ok) return { ok: false, error: created.error };
  return {
    ok: true,
    batchId: created.batchId,
    rows: crawl.rows.length,
    pagesFetched: crawl.pagesFetched,
    productsFound: crawl.productsFound,
    detailErrors: crawl.detailErrors,
    skipped: crawl.skipped,
  };
}
