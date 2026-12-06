// Banner hàng rào import (Ngày 63 P1) — hiện trên hàng đợi duyệt
// (/admin/products?source=review) khi còn mục đang hoãn chặn thao
// tác: nêu rõ mục nào đang chặn và chặn cái gì. Server component:
// đọc thẳng DEFERRED_ITEMS qua getImportGates() nên luôn đúng với
// hàng rào ở tầng máy chủ. Không có hàng rào nào thì không hiện.

import { getImportGates } from "@/lib/admin/import-gates";

export default function ImportGateBanner() {
  const gates = getImportGates();
  if (!gates.activationBlocked && !gates.bulkApproveBlocked) return null;
  return (
    <div
      data-testid="import-gate-banner"
      role="alert"
      className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4"
    >
      <p className="text-sm font-bold text-amber-900">
        Đang có mục hoãn chặn thao tác với sản phẩm import
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-800">
        {gates.activationBlockers.map((item) => (
          <li key={item.id}>
            <span data-testid={`import-gate-blocker-${item.id}`}>
              “{item.title}” — không hiện được sản phẩm import (duyệt kèm
              hiện, bật hiện lẻ/hàng loạt, lưu form bật hiện đều bị chặn).
            </span>
          </li>
        ))}
        {gates.bulkApproveBlockers.map((item) => (
          <li key={item.id}>
            <span data-testid={`import-gate-blocker-${item.id}`}>
              “{item.title}” — không duyệt hàng loạt được (vẫn duyệt lẻ
              từng sản phẩm, sản phẩm vẫn ẩn sau khi duyệt).
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-amber-800">
        Hoàn thành mục trong “Mục đang hoãn” ở trang tổng quan admin thì
        hàng rào tự mở.
      </p>
    </div>
  );
}
