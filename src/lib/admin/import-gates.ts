// Hàng rào kỹ thuật cho SP import (Ngày 63 P1).
//
// Hai mục chặn mới ở Ngày 62 chỉ nằm ở tài liệu (DEFERRED_ITEMS)
// nên chưa chặn được gì thật. Module này suy ra hàng rào TỪ DANH
// SÁCH ĐÓ (thêm cờ blocksImportActivation / blocksBulkApprove vào
// từng mục) để không ghi sổ hai nơi: Henry gỡ mục khỏi danh sách
// thì hàng rào tự mở, không cần sửa code.
//
// - Hàng rào kích hoạt (mục edengift-image-rights): chặn mọi thao
//   tác đặt isActive=true cho SP có source = "import" (duyệt kèm
//   hiện, bật hiện lẻ/hàng loạt, lưu form bật hiện).
// - Hàng rào duyệt hàng loạt (mục edengift-promo-price): chặn
//   approveImportedProducts khi duyệt > 1 SP. Duyệt LẺ vẫn được:
//   "duyệt" (alsoShow=false) chỉ đổi trạng thái review, SP vẫn ẩn
//   (xem import-batches.ts) — hàng đợi duyệt chính là nơi Henry
//   kiểm từng giá trước khi bật hiện, nên duyệt lẻ không làm lộ
//   giá -5% ra ngoài.
//
// Các hàm quyết định thuần (nhận danh sách mục làm tham số, mặc
// định DEFERRED_ITEMS) để test được cả trường hợp "mục đã gỡ".
// Tầng lib vi phạm hàng rào thì NÉM ImportGateError; tầng action
// bắt lỗi này và trả về trạng thái lỗi cho giao diện.

import {
  DEFERRED_ITEMS,
  type DeferredItem,
} from "./deferred-items";

export type ImportGateKind = "activation" | "bulkApprove";

/** Lỗi vi phạm hàng rào — tầng action bắt riêng loại này. */
export class ImportGateError extends Error {
  gate: ImportGateKind;
  constructor(gate: ImportGateKind, message: string) {
    super(message);
    this.name = "ImportGateError";
    this.gate = gate;
  }
}

/** Chỉ SP có source = "import" mới bị hàng rào kích hoạt chặn. */
export function isImportedSource(source: string): boolean {
  return source === "import";
}

export type ImportGates = {
  activationBlocked: boolean;
  bulkApproveBlocked: boolean;
  activationBlockers: DeferredItem[];
  bulkApproveBlockers: DeferredItem[];
};

/** Suy ra trạng thái hàng rào từ danh sách mục đang hoãn. */
export function getImportGates(
  items: DeferredItem[] = DEFERRED_ITEMS,
): ImportGates {
  const activationBlockers = items.filter((i) => i.blocksImportActivation);
  const bulkApproveBlockers = items.filter((i) => i.blocksBulkApprove);
  return {
    activationBlocked: activationBlockers.length > 0,
    bulkApproveBlocked: bulkApproveBlockers.length > 0,
    activationBlockers,
    bulkApproveBlockers,
  };
}

function gateMessage(blockers: DeferredItem[], action: string): string {
  const names = blockers.map((i) => `“${i.title}”`).join(", ");
  return (
    `Không ${action} được: đang bị chặn bởi mục đang hoãn ${names}. ` +
    `Hoàn thành mục đó (xem “Mục đang hoãn” trong admin) rồi thử lại.`
  );
}

/** Ném lỗi khi hàng rào kích hoạt đang đóng. */
export function assertImportActivationAllowed(
  items: DeferredItem[] = DEFERRED_ITEMS,
): void {
  const { activationBlocked, activationBlockers } = getImportGates(items);
  if (activationBlocked) {
    throw new ImportGateError(
      "activation",
      gateMessage(activationBlockers, "hiện sản phẩm import"),
    );
  }
}

/** Ném lỗi khi duyệt hàng loạt (> 1 SP) mà hàng rào còn đóng. */
export function assertBulkApproveAllowed(
  count: number,
  items: DeferredItem[] = DEFERRED_ITEMS,
): void {
  if (count <= 1) return;
  const { bulkApproveBlocked, bulkApproveBlockers } = getImportGates(items);
  if (bulkApproveBlocked) {
    throw new ImportGateError(
      "bulkApprove",
      gateMessage(bulkApproveBlockers, "duyệt hàng loạt sản phẩm import"),
    );
  }
}
