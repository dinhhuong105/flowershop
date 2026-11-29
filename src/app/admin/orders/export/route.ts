// Xuất CSV đơn hàng (Ngày 24 C): GET /admin/orders/export
// Theo bộ lọc hiện tại của danh sách (tab, q, thanh toán, phương thức,
// loại trạng thái, ngày giao, quá hạn) + khoảng ngày tạo (from/to).
// Tối đa 5.000 hàng/lần — vượt thì trả 400 bảo thu hẹp bộ lọc.
// Chỉ phiên admin hợp lệ; giới hạn 10 lần/giờ (fail-closed);
// Content-Disposition: attachment, Cache-Control: no-store;
// ghi nhật ký mỗi lần xuất (bộ lọc + số hàng, không ghi nội dung).

import {
  authorizeExportDownload,
  buildExportOrdersCsv,
  exportFileName,
  exportFilterSummary,
  exportOrders,
  writeExportAudit,
  EXPORT_MAX_ROWS,
  type ExportOrdersOpts,
} from "@/lib/admin/export";
import { ORDER_TABS, type OrderTab } from "@/lib/admin/orders";
import type { OrderStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

function isOrderStatus(value: string): value is OrderStatus {
  return (
    value === "NEW" ||
    value === "CONFIRMED" ||
    value === "PREPARING" ||
    value === "DELIVERING" ||
    value === "COMPLETED" ||
    value === "CANCELLED"
  );
}

export async function GET(request: Request): Promise<Response> {
  const auth = await authorizeExportDownload(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const params = url.searchParams;
  const tab: OrderTab = ORDER_TABS.some((t) => t.id === params.get("tab"))
    ? (params.get("tab") as OrderTab)
    : "pending";
  const q = (params.get("q") ?? "").trim();
  const payment =
    params.get("payment") === "UNPAID" || params.get("payment") === "PAID"
      ? (params.get("payment") as "UNPAID" | "PAID")
      : "all";
  const method =
    params.get("method") === "BANK_TRANSFER" || params.get("method") === "COD"
      ? (params.get("method") as "BANK_TRANSFER" | "COD")
      : "all";
  const excludeRaw = params.get("exclude") ?? "";
  const exclude = isOrderStatus(excludeRaw) ? excludeRaw : undefined;
  const date = (params.get("date") ?? "").trim();
  const overdue = params.get("overdue") === "1";
  const from = (params.get("from") ?? "").trim() || undefined;
  const to = (params.get("to") ?? "").trim() || undefined;
  const opts: ExportOrdersOpts = {
    tab,
    q,
    payment,
    method,
    exclude,
    date,
    overdue: overdue ? true : undefined,
    from,
    to,
  };

  const { rows, total, truncated } = await exportOrders(opts);
  if (truncated) {
    return new Response(
      `Có hơn ${EXPORT_MAX_ROWS.toLocaleString("vi-VN")} đơn khớp bộ lọc — vượt tối đa ${EXPORT_MAX_ROWS.toLocaleString("vi-VN")} hàng/lần xuất, hãy thu hẹp bộ lọc (thêm khoảng ngày, trạng thái hoặc thanh toán) rồi xuất lại.`,
      { status: 400, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } },
    );
  }

  const filterSummary = exportFilterSummary(
    {
      tab,
      q,
      payment,
      method,
      exclude: exclude ?? undefined,
      date: date || undefined,
      overdue: overdue ? "1" : undefined,
      from,
      to,
    },
    ["tab", "q", "payment", "method", "exclude", "date", "overdue", "from", "to"],
  );
  try {
    await writeExportAudit("orders", filterSummary, total);
  } catch {
    return new Response("Không ghi được nhật ký xuất — thử lại sau.", {
      status: 503,
      headers: NO_STORE,
    });
  }

  return new Response(buildExportOrdersCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${exportFileName("orders")}"`,
      "Cache-Control": "no-store",
    },
  });
}
