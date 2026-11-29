// Xuất dữ liệu CSV cho quản trị (Ngày 24 C): đơn hàng + sản phẩm.
//   GET /admin/orders/export, GET /admin/products/export
// Quy tắc:
// - CSV UTF-8 CÓ BOM (Excel đọc được tiếng Việt), dòng kết thúc \r\n.
// - Vô hiệu công thức: ô bắt đầu bằng =, +, -, @, tab, CR được thêm
//   dấu nháy đơn ở đầu (kẻ tấn công có thể chèn công thức qua tên
//   khách / ghi chú / tên SP).
// - Tối đa EXPORT_MAX_ROWS hàng/lần; vượt → route trả 400 bảo thu hẹp
//   bộ lọc (không cắt lặng).
// - Bộ lọc xuất DÙNG CHUNG hàm lọc của danh sách (buildOrderFilters /
//   buildAdminProductConditions) để số hàng xuất khớp đúng danh sách.
// - Ghi nhật ký mỗi lần xuất vào settings_audit (khóa export:orders /
//   export:products): ai, giờ, bộ lọc, số hàng — KHÔNG ghi nội dung
//   (tên/SĐT/địa chỉ không bao giờ vào nhật ký hay URL).

import { Prisma } from "@prisma/client";
import type { OrderStatus } from "@prisma/client";
import { db } from "../db";
import { orderStatusLabel } from "../order-labels";
import {
  AdminNotConfiguredError,
  clientIpFromHeaders,
  requireAdmin,
} from "./auth";
import { hashIp } from "./rate-limit";
import { checkRateLimitFailClosed } from "../rate-limit";
import {
  buildOrderFilters,
  tabCondition,
  type ListAdminOrdersOpts,
  type OrderTab,
  ORDER_TABS,
} from "./orders";
import { buildAdminProductConditions, type ListAdminProductsOpts } from "./products";

export const EXPORT_MAX_ROWS = 5000;
export const EXPORT_RATE_LIMIT = 10; // lần/giờ/IP (đã băm)
export const EXPORT_RATE_WINDOW_MS = 60 * 60 * 1000;
export const EXPORT_RATE_KEY_PREFIX = "export:ip:";

const VN_TZ = "Asia/Ho_Chi_Minh";

// --- Hàm thuần (CSV + ngày giờ VN) ---

// Ký tự đầu ô khiến Excel/Sheets coi ô là công thức (đặc tả C).
const FORMULA_LEADERS = new Set(["=", "+", "-", "@", "\t", "\r"]);

// Vô hiệu công thức: ô bắt đầu bằng ký tự công thức thì thêm dấu
// nháy đơn ở đầu — Excel hiển thị đúng chữ, không chạy công thức.
export function neutralizeFormulaCell(value: string): string {
  if (value.length === 0) return value;
  return FORMULA_LEADERS.has(value[0]) ? `'${value}` : value;
}

// Thoát một ô CSV: vô hiệu công thức trước, rồi trích dẫn khi ô chứa
// dấu phẩy, nháy kép, xuống dòng hay CR (nháy kép nhân đôi).
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const text = neutralizeFormulaCell(String(value));
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

// Dựng CSV hoàn chỉnh: BOM + tiêu đề + các hàng, dòng kết thúc \r\n.
export function buildCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const lines = [headers, ...rows].map((r) => r.map(escapeCsvCell).join(","));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

const vnDateFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: VN_TZ,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const vnTimeFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: VN_TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

// Ngày VN dạng DD/MM/YYYY (vd 29/11/2026).
export function formatVnDate(date: Date): string {
  return vnDateFmt.format(date);
}

// Ngày giờ VN dạng DD/MM/YYYY HH:mm (vd 29/11/2026 07:00).
export function formatVnDateTime(date: Date): string {
  return `${vnDateFmt.format(date)} ${vnTimeFmt.format(date)}`;
}

// Tên tệp xuất: don-hang-20261129-1530.csv (giờ VN, chỉ ASCII).
export function exportFileName(kind: "orders" | "products", now: Date = new Date()): string {
  const vn = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const p = (n: number, len = 2) => String(n).padStart(len, "0");
  const stamp = `${vn.getUTCFullYear()}${p(vn.getUTCMonth() + 1)}${p(vn.getUTCDate())}-${p(vn.getUTCHours())}${p(vn.getUTCMinutes())}`;
  return kind === "orders" ? `don-hang-${stamp}.csv` : `san-pham-${stamp}.csv`;
}

// URL tuyệt đối cho ảnh SP: đã có domain thì giữ nguyên, chưa có thì
// thêm origin của shop, không thêm domain hai lần.
export function absoluteImageUrl(origin: string, path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = origin.replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

// --- Tóm tắt bộ lọc cho nhật ký (an toàn: không ghi giá trị tìm kiếm
// vì q có thể chứa tên/SĐT khách; chỉ ghi "có/không"). ---
export function exportFilterSummary(
  params: Record<string, string | undefined>,
  keys: string[],
): string {
  const parts: string[] = [];
  for (const key of keys) {
    const v = params[key];
    if (v === undefined || v === "") continue;
    parts.push(key === "q" ? "q=có" : `${key}=${v}`);
  }
  return parts.length > 0 ? parts.join(", ") : "không lọc";
}

export async function writeExportAudit(
  kind: "orders" | "products",
  filterSummary: string,
  rowCount: number,
): Promise<void> {
  const label = kind === "orders" ? "đơn hàng" : "sản phẩm";
  await db.settingsAudit.create({
    data: {
      key: `export:${kind}`,
      oldValue: null,
      newValue: `Xuất CSV ${label}: ${rowCount} hàng; bộ lọc: ${filterSummary}`,
      updatedBy: "admin",
    },
  });
}

// --- Kiểm tra truy cập cho route xuất (dùng chung 2 route) ---
// Thứ tự: phiên admin (S1) → giới hạn tốc độ (fail-closed).
// Chưa đăng nhập → 401 (không tiêu hao lượt giới hạn); quá giới hạn
// hoặc bộ đếm lỗi → 429 kèm Retry-After. Phiên "chờ xác minh" 2FA
// (cookie admin_pending) KHÔNG có phiên admin thật nên cũng 401.
export async function authorizeExportDownload(
  request: Request,
): Promise<{ ok: true } | { ok: false; response: Response }> {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) {
      return {
        ok: false,
        response: new Response("Chưa cấu hình quản trị.", {
          status: 503,
          headers: { "Cache-Control": "no-store" },
        }),
      };
    }
    if (isRedirectError(error)) {
      return {
        ok: false,
        response: new Response("Chưa đăng nhập.", {
          status: 401,
          headers: { "Cache-Control": "no-store" },
        }),
      };
    }
    throw error;
  }
  const ipHash = hashIp(clientIpFromHeaders(request.headers));
  const limited = await checkRateLimitFailClosed({
    key: `${EXPORT_RATE_KEY_PREFIX}${ipHash}`,
    limit: EXPORT_RATE_LIMIT,
    windowMs: EXPORT_RATE_WINDOW_MS,
  });
  if (!limited.allowed) {
    return {
      ok: false,
      response: new Response(
        limited.counterUnavailable
          ? "Hệ thống đang bận, vui lòng thử lại sau."
          : "Quá nhiều lần xuất, vui lòng thử lại sau.",
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(limited.retryAfterSeconds),
          },
        },
      ),
    };
  }
  return { ok: true };
}

// redirect() trong requireAdmin() ném lỗi có digest NEXT_REDIRECT —
// bắt để trả 401 thay vì redirect (mẫu theo
// src/app/api/admin/orders/new-count/route.ts).
function isRedirectError(error: unknown): boolean {
  return (
    error instanceof Error &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    ((error as { digest: string }).digest.startsWith("NEXT_REDIRECT") ||
      (error as { digest: string }).digest.startsWith("NEXT_NOT_FOUND"))
  );
}

// --- Xuất đơn hàng ---

export type ExportOrdersOpts = ListAdminOrdersOpts & {
  from?: string; // YYYY-MM-DD, ngày tạo (giờ VN) — từ ngày
  to?: string; // YYYY-MM-DD, ngày tạo (giờ VN) — đến ngày
};

export type ExportOrderRow = {
  code: string;
  createdAt: Date;
  status: OrderStatus;
  paymentStatus: string;
  paymentMethod: string;
  senderName: string;
  senderPhone: string;
  receiverName: string;
  receiverPhone: string;
  address: string;
  area: string;
  deliveryDate: Date;
  deliverySlot: string;
  subtotal: number;
  shippingFee: number;
  deliverySurcharge: number;
  total: number;
  note: string | null;
  items: Array<{ name: string; quantity: number }>;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Đổi khoảng ngày VN (YYYY-MM-DD) thành cận UTC để so với cột
// createdAt — cột là `timestamp without time zone`, giá trị lưu là
// giờ UTC dạng naive, nên KHÔNG được dùng `AT TIME ZONE` trong SQL
// (nó hiểu nhầm giá trị naive là giờ VN rồi trừ 7h — sai một ngày).
// Ngày VN bắt đầu lúc 17:00 UTC hôm trước (giờ VN = UTC+7, không
// DST) — cùng cách tính với vnDayBounds ở dashboard.
export function vnDateRangeToUtc(
  from?: string,
  to?: string,
): { fromUtc?: Date; toUtcExclusive?: Date } {
  const parse = (value: string): Date | null => {
    if (!DATE_RE.test(value)) return null;
    const [y, m, d] = value.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d, -7, 0, 0));
  };
  const fromUtc = from !== undefined ? (parse(from) ?? undefined) : undefined;
  const toStart = to !== undefined ? (parse(to) ?? undefined) : undefined;
  const toUtcExclusive =
    toStart !== undefined ? new Date(toStart.getTime() + 24 * 60 * 60 * 1000) : undefined;
  return { fromUtc, toUtcExclusive };
}

function createdRangeConditions(from?: string, to?: string): Prisma.Sql[] {
  const { fromUtc, toUtcExclusive } = vnDateRangeToUtc(from, to);
  const conditions: Prisma.Sql[] = [];
  if (fromUtc !== undefined) {
    conditions.push(Prisma.sql`o."createdAt" >= ${fromUtc}`);
  }
  if (toUtcExclusive !== undefined) {
    conditions.push(Prisma.sql`o."createdAt" < ${toUtcExclusive}`);
  }
  return conditions;
}

export async function exportOrders(
  opts: ExportOrdersOpts = {},
  maxRows: number = EXPORT_MAX_ROWS,
): Promise<{ rows: ExportOrderRow[]; total: number; truncated: boolean }> {
  const tab: OrderTab =
    opts.tab && ORDER_TABS.some((t) => t.id === opts.tab) ? opts.tab : "pending";
  const conditions = [
    ...buildOrderFilters(opts),
    ...createdRangeConditions(opts.from, opts.to),
  ];
  const tabWhere = tabCondition(tab);
  if (tabWhere) conditions.push(tabWhere);
  const where =
    conditions.length > 0
      ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`
      : Prisma.sql``;
  const rows = await db.$queryRaw<
    Array<{
      id: number;
      code: string;
      createdAt: Date;
      status: OrderStatus;
      paymentStatus: string;
      paymentMethod: string;
      senderName: string;
      senderPhone: string;
      receiverName: string;
      receiverPhone: string;
      address: string;
      area: string;
      deliveryDate: Date;
      deliverySlot: string;
      subtotal: number;
      shippingFee: number;
      deliverySurcharge: number;
      total: number;
      note: string | null;
    }>
  >(Prisma.sql`
    SELECT o."id", o."code", o."createdAt", o."status", o."paymentStatus",
      o."paymentMethod", o."senderName", o."senderPhone", o."receiverName",
      o."receiverPhone", o."address", o."area", o."deliveryDate",
      o."deliverySlot", o."subtotal", o."shippingFee",
      o."deliverySurcharge", o."total", o."note"
    FROM "orders" AS o
    ${where}
    ORDER BY o."createdAt" DESC, o."id" DESC
    LIMIT ${maxRows + 1}
  `);
  const truncated = rows.length > maxRows;
  const page = truncated ? rows.slice(0, maxRows) : rows;
  const items =
    page.length > 0
      ? await db.$queryRaw<Array<{ orderId: number; name: string; quantity: number }>>(Prisma.sql`
          SELECT "orderId", "name", "quantity" FROM "order_items"
          WHERE "orderId" IN (${Prisma.join(page.map((r) => r.id))})
          ORDER BY "orderId" ASC, "id" ASC
        `)
      : [];
  const byOrder = new Map<number, Array<{ name: string; quantity: number }>>();
  for (const item of items) {
    const list = byOrder.get(item.orderId) ?? [];
    list.push({ name: item.name, quantity: item.quantity });
    byOrder.set(item.orderId, list);
  }
  return {
    rows: page.map((r) => ({ ...r, items: byOrder.get(r.id) ?? [] })),
    total: page.length,
    truncated,
  };
}

export const EXPORT_ORDER_HEADERS = [
  "Mã đơn",
  "Ngày tạo",
  "Trạng thái",
  "Thanh toán",
  "Phương thức",
  "Người đặt",
  "Người nhận",
  "Địa chỉ",
  "Khu vực",
  "Ngày giao",
  "Sản phẩm",
  "Tạm tính",
  "Phí giao",
  "Tổng",
  "Ghi chú",
];

export function buildExportOrdersCsv(rows: ExportOrderRow[]): string {
  return buildCsv(
    EXPORT_ORDER_HEADERS,
    rows.map((r) => [
      r.code,
      formatVnDateTime(r.createdAt),
      orderStatusLabel(r.status),
      r.paymentStatus === "PAID" ? "Đã thanh toán" : "Chưa thanh toán",
      r.paymentMethod === "BANK_TRANSFER" ? "Chuyển khoản" : "COD",
      `${r.senderName} - ${r.senderPhone}`,
      `${r.receiverName} - ${r.receiverPhone}`,
      r.address,
      r.area,
      `${formatVnDate(r.deliveryDate)} ${r.deliverySlot}`,
      r.items.map((i) => `${i.name} x${i.quantity}`).join("; "),
      r.subtotal,
      r.shippingFee + r.deliverySurcharge,
      r.total,
      r.note ?? "",
    ]),
  );
}

// --- Xuất sản phẩm ---

export type ExportProductRow = {
  name: string;
  sku: string | null;
  price: number;
  salePrice: number | null;
  description: string;
  categoryName: string;
  images: string[];
  isActive: boolean;
  needsReview: boolean;
  isFeatured: boolean;
  source: string;
};

export async function exportProducts(
  opts: ListAdminProductsOpts = {},
  maxRows: number = EXPORT_MAX_ROWS,
): Promise<{ rows: ExportProductRow[]; total: number; truncated: boolean }> {
  const conditions = buildAdminProductConditions(opts);
  const where =
    conditions.length > 0
      ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`
      : Prisma.sql``;
  const rows = await db.$queryRaw<
    Array<{
      name: string;
      sku: string | null;
      price: number;
      salePrice: number | null;
      description: string;
      categoryName: string;
      images: string[] | null;
      isActive: boolean;
      needsReview: boolean;
      isFeatured: boolean;
      source: string;
    }>
  >(Prisma.sql`
    SELECT p."name", p."sku", p."price", p."salePrice", p."description",
      c."name" AS "categoryName", p."images",
      p."isActive", p."needsReview", p."isFeatured", p."source"
    FROM "products" AS p
    JOIN "categories" AS c ON c."id" = p."categoryId"
    ${where}
    ORDER BY p."sortOrder" ASC, p."id" ASC
    LIMIT ${maxRows + 1}
  `);
  const truncated = rows.length > maxRows;
  const page = truncated ? rows.slice(0, maxRows) : rows;
  return {
    rows: page.map((r) => ({ ...r, images: r.images ?? [] })),
    total: page.length,
    truncated,
  };
}

export const EXPORT_PRODUCT_HEADERS = [
  "Tên",
  "SKU",
  "Giá",
  "Giá KM",
  "Mô tả",
  "Danh mục",
  "Ảnh",
  "Trạng thái",
  "Nổi bật",
  "Nguồn",
];

// Cột Ảnh: danh sách URL ảnh phân tách bằng `|` (đúng bộ tách của bộ
// nhập — xuất xong nhập lại được); đường dẫn tương đối được thêm
// origin của shop thành URL tuyệt đối.
export function buildExportProductsCsv(rows: ExportProductRow[], origin: string): string {
  return buildCsv(
    EXPORT_PRODUCT_HEADERS,
    rows.map((r) => [
      r.name,
      r.sku ?? "",
      r.price,
      r.salePrice ?? "",
      r.description,
      r.categoryName,
      r.images.map((u) => absoluteImageUrl(origin, u)).join("|"),
      r.needsReview ? "Chờ duyệt" : r.isActive ? "Đang bán" : "Đã ẩn",
      r.isFeatured ? "Có" : "Không",
      r.source,
    ]),
  );
}
