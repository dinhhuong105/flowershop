// Xuất CSV đơn hàng (Ngày 24 C, siết lại Ngày 25 C):
// POST /api/admin/orders/export — MỖI lần xuất phải nhập lại mật khẩu
// admin (và mã TOTP khi 2FA đang bật), dùng đúng cơ chế xác thực của
// đăng nhập/lưu ngân hàng. GET → 405 (không còn tải trực tiếp bằng
// link; mật khẩu không bao giờ đi qua URL).
// Bộ lọc theo đúng danh sách (tab, q, thanh toán, phương thức, loại
// trạng thái, ngày giao, quá hạn) + khoảng ngày tạo (from/to, BẮT
// BUỘC, tối đa 31 ngày). Tối đa 2.000 hàng/lần — vượt thì trả 400
// bảo thu hẹp bộ lọc (không cắt lặng).
// Chỉ 8 cột cần thiết; SĐT + địa chỉ chỉ khi tick "Gồm thông tin
// liên hệ" (mặc định không). Ghi nhật ký mỗi lần xuất (khoảng ngày +
// số hàng + có/không cột liên hệ, không ghi nội dung); thất bại xác
// thực lại cũng ghi.

import {
  authorizeExportDownload,
  buildExportOrdersCsv,
  exportFileName,
  exportFilterSummary,
  exportOrders,
  validateExportDateRange,
  verifyExportReauth,
  writeExportAudit,
  writeExportAuthFailureAudit,
  EXPORT_ORDERS_MAX_ROWS,
  type ExportOrdersOpts,
} from "@/lib/admin/export";
import { ORDER_TABS, type OrderTab } from "@/lib/admin/orders";
import { clientIpFromHeaders, getAdminSession } from "@/lib/admin/auth";
import { hashIp } from "@/lib/admin/rate-limit";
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

// Origin phải trùng Host (chống CSRF) — thiếu hoặc lạ → 403.
// Mẫu như /api/admin/login (Ngày 24 E-F3): trình duyệt luôn gửi
// Origin khi POST nên form/hộp thoại thật không bị ảnh hưởng.
function originMatches(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  return originHost === host;
}

// GET cũ (Ngày 24 C) đã bỏ: tải CSV đơn hàng chỉ qua POST + nhập lại
// mật khẩu. Giữ kiểm phiên trước (401 khi chưa đăng nhập) để kiểm
// S1 "phiên chờ xác minh bị từ chối" vẫn đúng; đã đăng nhập → 405.
export async function GET(): Promise<Response> {
  const session = await getAdminSession().catch(() => null);
  if (!session) {
    return new Response("Chưa đăng nhập.", {
      status: 401,
      headers: { "Cache-Control": "no-store" },
    });
  }
  return new Response(
    "Xuất CSV đơn hàng cần xác thực lại — dùng hộp thoại \"Xuất CSV\" trong trang đơn hàng.",
    { status: 405, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } },
  );
}

type ExportBody = {
  password?: unknown;
  totpCode?: unknown;
  includeContact?: unknown;
  from?: unknown;
  to?: unknown;
  tab?: unknown;
  q?: unknown;
  payment?: unknown;
  method?: unknown;
  exclude?: unknown;
  date?: unknown;
  overdue?: unknown;
};

export async function POST(request: Request): Promise<Response> {
  if (!originMatches(request)) {
    return new Response("Yêu cầu không hợp lệ.", {
      status: 403,
      headers: NO_STORE,
    });
  }

  // S1 + giới hạn 10 lần/giờ (fail-closed); chưa đăng nhập → 401,
  // phiên chờ xác minh 2FA cũng 401 (không có phiên admin thật).
  const auth = await authorizeExportDownload(request);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as ExportBody | null;
  if (body === null || typeof body !== "object") {
    return new Response("Dữ liệu gửi lên không hợp lệ.", {
      status: 400,
      headers: { ...NO_STORE, "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
  const password = typeof body.password === "string" ? body.password : "";
  const totpCode = str(body.totpCode);
  const includeContact = body.includeContact === true || body.includeContact === "on";
  const from = str(body.from) || undefined;
  const to = str(body.to) || undefined;

  const tab: OrderTab = ORDER_TABS.some((t) => t.id === str(body.tab))
    ? (str(body.tab) as OrderTab)
    : "pending";
  const q = str(body.q);
  const payment =
    str(body.payment) === "UNPAID" || str(body.payment) === "PAID"
      ? (str(body.payment) as "UNPAID" | "PAID")
      : "all";
  const method =
    str(body.method) === "BANK_TRANSFER" || str(body.method) === "COD"
      ? (str(body.method) as "BANK_TRANSFER" | "COD")
      : "all";
  const excludeRaw = str(body.exclude);
  const exclude = isOrderStatus(excludeRaw) ? excludeRaw : undefined;
  const date = str(body.date);
  const overdue = body.overdue === true || body.overdue === "1" || body.overdue === 1;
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

  // C1: xác thực lại TRƯỚC khi chạm dữ liệu; thất bại → không tạo tệp.
  const ipHash = hashIp(clientIpFromHeaders(request.headers));
  const reauth = await verifyExportReauth({ password, totpCode, ipHash });
  if (!reauth.ok) {
    await writeExportAuthFailureAudit();
    const headers: Record<string, string> = { ...NO_STORE, "Content-Type": "text/plain; charset=utf-8" };
    if (reauth.status === 429) headers["Retry-After"] = "900";
    return new Response(reauth.message, { status: reauth.status, headers });
  }

  // C2: khoảng ngày bắt buộc, tối đa 31 ngày.
  const range = validateExportDateRange(from, to);
  if (!range.ok) {
    return new Response(range.error, {
      status: 400,
      headers: { ...NO_STORE, "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const { rows, total, truncated } = await exportOrders(opts);
  if (truncated) {
    return new Response(
      `Có hơn ${EXPORT_ORDERS_MAX_ROWS.toLocaleString("vi-VN")} đơn khớp bộ lọc — vượt tối đa ${EXPORT_ORDERS_MAX_ROWS.toLocaleString("vi-VN")} hàng/lần xuất, hãy thu hẹp bộ lọc (thêm khoảng ngày, trạng thái hoặc thanh toán) rồi xuất lại.`,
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
    await writeExportAudit(
      "orders",
      filterSummary,
      total,
      `khoảng ngày: ${range.from} → ${range.to}; gồm thông tin liên hệ: ${includeContact ? "có" : "không"}`,
    );
  } catch {
    return new Response("Không ghi được nhật ký xuất — thử lại sau.", {
      status: 503,
      headers: NO_STORE,
    });
  }

  return new Response(buildExportOrdersCsv(rows, includeContact), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${exportFileName("orders")}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
