// Xuất dữ liệu CSV cho quản trị (Ngày 24 C, siết lại Ngày 25 C):
//   POST /api/admin/orders/export (cần nhập lại mật khẩu + mã TOTP khi
//   2FA bật, mỗi lần xuất), GET /admin/products/export (giữ như cũ).
// Quy tắc:
// - CSV UTF-8 CÓ BOM (Excel đọc được tiếng Việt), dòng kết thúc \r\n.
// - Vô hiệu công thức: ô bắt đầu bằng =, +, -, @, tab, CR được thêm
//   dấu nháy đơn ở đầu (kẻ tấn công có thể chèn công thức qua tên
//   khách / ghi chú / tên SP).
// - Đơn hàng: tối đa 5.000 hàng/lần + tối đa 92 ngày (ngày tạo) mỗi
//   lần xuất (Ngày 53 V2 đổi từ 90 ngày); 11 cột cố định (Ngày 53
//   V2 thay quyết định cột tối thiểu Ngày 25 C2 — nay gồm cả SĐT +
//   địa chỉ người nhận, tóm tắt sản phẩm, tiền hàng, phí ship).
//   Sản phẩm: 5.000 hàng.
// - Bộ lọc xuất DÙNG CHUNG hàm lọc của danh sách (buildOrderFilters /
//   buildAdminProductConditions) để số hàng xuất khớp đúng danh sách.
// - Ghi nhật ký mỗi lần xuất vào settings_audit (khóa export:orders /
//   export:products): ai, giờ, khoảng ngày, số hàng, có/không cột liên
//   hệ — KHÔNG ghi nội dung (tên/SĐT/địa chỉ không bao giờ vào nhật
//   ký hay URL); thất bại xác thực lại cũng ghi.

import { Prisma } from "@prisma/client";
import type { OrderStatus } from "@prisma/client";
import { db } from "../db";
import { orderStatusLabel } from "../order-labels";
import {
  AdminNotConfiguredError,
  clientIpFromHeaders,
  getAdminConfig,
  requireAdmin,
} from "./auth";
import { verifyAdminPassword } from "./password";
import {
  checkAdminLoginLimit,
  hashIp,
  recordAdminLoginAttempt,
} from "./rate-limit";
import { isTotpLoginRequired, verifyTotpOrRecoveryCode } from "./totp-store";
import { checkRateLimitFailClosed, resetRateLimit } from "../rate-limit";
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

// Ngày 53 V2 — xuất đơn hàng: tối đa 5.000 hàng/lần và tối đa 92
// ngày (ngày tạo) mỗi lần xuất (đổi từ 90 ngày Ngày 25 delta B1).
// Xuất sản phẩm giữ 5.000 hàng như cũ (C4 — không chứa dữ liệu cá nhân).
export const EXPORT_ORDERS_MAX_ROWS = 5000;
export const EXPORT_MAX_DAYS = 92;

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

// --- Xác thực lại khi xuất đơn hàng (Ngày 25 C1) ---
// Dùng đúng cơ chế của đăng nhập + lưu ngân hàng (Ngày 19):
// mật khẩu kiểm bằng verifyAdminPassword với cùng bộ đếm giới hạn
// thử sai của đăng nhập (checkAdminLoginLimit: 5 lần/15 phút/IP,
// bộ đếm lỗi → ĐÓNG); khi 2FA đang bật thì thêm mã TOTP với bộ đếm
// riêng `totp:export:ip:<hash>` (5 lần/15 phút, bộ đếm lỗi → ĐÓNG),
// giống `totp:bank:ip:` của lưu ngân hàng. Thất bại → không tạo tệp.
export async function verifyExportReauth(input: {
  password: string;
  totpCode?: string;
  ipHash: string;
}): Promise<
  | { ok: true }
  | { ok: false; status: 401 | 429; message: string }
> {
  const loginLimit = await checkAdminLoginLimit(input.ipHash);
  if (loginLimit.limited) {
    return {
      ok: false,
      status: 429,
      message: loginLimit.unavailable
        ? "Hệ thống đang bận, vui lòng thử lại sau."
        : "Quá nhiều lần thử sai, vui lòng thử lại sau 15 phút.",
    };
  }
  const config = getAdminConfig();
  const passwordOk =
    config !== null &&
    input.password !== "" &&
    input.password.length <= 1024 &&
    (await verifyAdminPassword(input.password, config.passwordHash));
  if (!passwordOk) {
    // Ghi lần sai vào cùng bộ đếm đăng nhập (như lưu ngân hàng);
    // ghi lỗi thì chỉ log (đã từ chối xuất).
    await recordAdminLoginAttempt(input.ipHash).catch((error: unknown) => {
      console.error(
        "[export reauth] Không ghi được lần sai vào bộ đếm:",
        error instanceof Error ? error.message : error,
      );
    });
    return { ok: false, status: 401, message: "Mật khẩu không đúng." };
  }
  if (await isTotpLoginRequired()) {
    const totpKey = `totp:export:ip:${input.ipHash}`;
    const totpLimit = await checkRateLimitFailClosed({
      key: totpKey,
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!totpLimit.allowed) {
      return {
        ok: false,
        status: 429,
        message: totpLimit.counterUnavailable
          ? "Hệ thống đang bận, vui lòng thử lại sau."
          : "Quá nhiều lần thử mã, vui lòng thử lại sau 15 phút.",
      };
    }
    const totpOk =
      (input.totpCode ?? "") !== "" &&
      (await verifyTotpOrRecoveryCode(input.totpCode ?? "")).ok;
    if (!totpOk) {
      return { ok: false, status: 401, message: "Mã xác thực không đúng." };
    }
    await resetRateLimit(totpKey).catch(() => undefined);
  }
  return { ok: true };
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
  // Ngày 25 C3: thêm khoảng ngày + có/không cột liên hệ (không PII).
  extra?: string,
): Promise<void> {
  const label = kind === "orders" ? "đơn hàng" : "sản phẩm";
  const suffix = extra !== undefined && extra !== "" ? `; ${extra}` : "";
  await db.settingsAudit.create({
    data: {
      key: `export:${kind}`,
      oldValue: null,
      newValue: `Xuất CSV ${label}: ${rowCount} hàng; bộ lọc: ${filterSummary}${suffix}`,
      updatedBy: "admin",
    },
  });
}

// Ngày 25 C3: thất bại xác thực lại cũng ghi nhật ký (không ghi
// mật khẩu/mã, không ghi nội dung đơn). Lỗi ghi thì chỉ log —
// việc xuất vốn đã bị từ chối.
export async function writeExportAuthFailureAudit(): Promise<void> {
  try {
    await db.settingsAudit.create({
      data: {
        key: "export:orders",
        oldValue: null,
        newValue: "Xác thực lại thất bại khi xuất CSV đơn hàng.",
        updatedBy: "admin",
      },
    });
  } catch (error) {
    console.error(
      "[export] Không ghi được nhật ký xác thực thất bại:",
      error instanceof Error ? error.message : error,
    );
  }
}

// --- Kiểm tra truy cập cho route xuất (dùng chung các route
// xuất/tải/xác nhận: xuất CSV, tải sao lưu, xác nhận số liệu giảm) ---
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

// Ngày 53 V2 — 11 cột cố định: mã đơn, thời điểm đặt, trạng thái,
// phương thức thanh toán, người nhận, SĐT, địa chỉ, tóm tắt sản
// phẩm ("Tên × SL; Tên × SL"), tiền hàng, phí ship, tổng tiền.
// Đã bỏ so với Ngày 25 C2: ngày giao, khu vực (không còn cột);
// SĐT + địa chỉ giờ LUÔN gồm (không còn tùy chọn includeContact).
export type ExportOrderRow = {
  code: string;
  createdAt: Date;
  status: OrderStatus;
  paymentMethod: string;
  receiverName: string;
  receiverPhone: string;
  address: string;
  subtotal: number;
  shippingFee: number; // Ngày 54 P1.2: phí ship + phụ phí giao (đã gộp)
  itemsSummary: string;
  // Ngày 57 B: số tiền đã giảm bằng mã (0 khi không dùng mã). KHÔNG
  // phải cột CSV riêng (vẫn 11 cột) — chỉ để test đối chiếu:
  // total = subtotal + shippingFee − discountAmount.
  discountAmount: number;
  total: number;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Delta B1 — khoảng ngày xuất đơn: from/to BẮT BUỘC, đúng định dạng
// YYYY-MM-DD, from ≤ to, tối đa 92 ngày dương lịch (to − from ≤ 91
// ngày, Ngày 53 V2 đổi từ 90). Không cho xuất không giới hạn ngày:
// đơn chứa dữ liệu cá nhân nên mỗi lần xuất phải khoanh vùng hẹp.
export function validateExportDateRange(
  from?: string,
  to?: string,
): { ok: true; from: string; to: string } | { ok: false; error: string } {
  if (from === undefined || from === "" || to === undefined || to === "") {
    return { ok: false, error: `Chọn khoảng ngày tạo (từ ngày – đến ngày) để xuất, tối đa ${EXPORT_MAX_DAYS} ngày.` };
  }
  if (!DATE_RE.test(from) || !DATE_RE.test(to)) {
    return { ok: false, error: "Ngày không đúng định dạng YYYY-MM-DD." };
  }
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) {
    return { ok: false, error: "Ngày không hợp lệ." };
  }
  if (fromMs > toMs) {
    return { ok: false, error: "Từ ngày phải trước hoặc bằng đến ngày." };
  }
  const days = (toMs - fromMs) / (24 * 60 * 60 * 1000);
  if (days > EXPORT_MAX_DAYS - 1) {
    return {
      ok: false,
      error: `Khoảng ngày tối đa ${EXPORT_MAX_DAYS} ngày — hãy thu hẹp khoảng ngày rồi xuất lại.`,
    };
  }
  return { ok: true, from, to };
}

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
  maxRows: number = EXPORT_ORDERS_MAX_ROWS,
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
      code: string;
      createdAt: Date;
      status: OrderStatus;
      paymentMethod: string;
      receiverName: string;
      receiverPhone: string;
      address: string;
      subtotal: number;
      shippingFee: number;
      deliverySurcharge: number;
      discountAmount: number | null;
      itemsSummary: string | null;
      total: number;
    }>
  >(Prisma.sql`
    SELECT o."code", o."createdAt", o."status",
      o."paymentMethod", o."receiverName",
      o."receiverPhone", o."address",
      o."subtotal", o."shippingFee", o."deliverySurcharge",
      vr."discountAmount" AS "discountAmount",
      (SELECT string_agg(oi."name" || ' × ' || oi."quantity", '; ' ORDER BY oi."id")
        FROM "order_items" AS oi WHERE oi."orderId" = o."id") AS "itemsSummary",
      o."total"
    FROM "orders" AS o
    LEFT JOIN "voucher_redemptions" AS vr ON vr."orderId" = o."id"
    ${where}
    ORDER BY o."createdAt" DESC, o."id" DESC
    LIMIT ${maxRows + 1}
  `);
  const truncated = rows.length > maxRows;
  const page = truncated ? rows.slice(0, maxRows) : rows;
  return {
    // Ngày 54 P1.2 — cột "Phí ship" gộp phụ phí giao vào phí ship
    // (total = subtotal + shippingFee + deliverySurcharge) để tiền
    // hàng + phí ship = tổng tiền; vẫn 11 cột, không thêm cột phụ phí.
    // Ngày 57 B: đơn dùng mã thì total đã trừ giảm giá, tức
    // total = subtotal + shippingFee − discountAmount (discountAmount
    // đọc từ voucher_redemptions, 0 khi không dùng mã).
    rows: page.map((r) => ({
      code: r.code,
      createdAt: r.createdAt,
      status: r.status,
      paymentMethod: r.paymentMethod,
      receiverName: r.receiverName,
      receiverPhone: r.receiverPhone,
      address: r.address,
      subtotal: r.subtotal,
      shippingFee: r.shippingFee + r.deliverySurcharge,
      itemsSummary: r.itemsSummary ?? "",
      discountAmount: r.discountAmount ?? 0,
      total: r.total,
    })),
    total: page.length,
    truncated,
  };
}

// Ngày 53 V2 — 11 cột cố định, SĐT + địa chỉ luôn gồm.
export const EXPORT_ORDER_HEADERS = [
  "Mã đơn",
  "Thời điểm đặt",
  "Trạng thái",
  "Thanh toán",
  "Người nhận",
  "Điện thoại",
  "Địa chỉ",
  "Tóm tắt sản phẩm",
  "Tiền hàng",
  "Phí ship",
  "Tổng tiền",
];

// SĐT giữ được số 0 đầu khi mở bằng Excel: thêm dấu nháy đơn ở đầu
// ô SĐT bắt đầu bằng "0" (Excel hiểu là chữ, không hiện dấu nháy).
// SĐT bắt đầu bằng "+" đã được neutralizeFormulaCell thêm "'" khi
// thoát ô; "'" không phải ký tự công thức nên không bị thêm đôi.
function formatPhoneCell(phone: string): string {
  return phone.startsWith("0") ? `'${phone}` : phone;
}

export function buildExportOrdersCsv(rows: ExportOrderRow[]): string {
  return buildCsv(
    EXPORT_ORDER_HEADERS,
    rows.map((r) => [
      r.code,
      formatVnDateTime(r.createdAt),
      orderStatusLabel(r.status),
      r.paymentMethod === "BANK_TRANSFER" ? "Chuyển khoản" : "COD",
      r.receiverName,
      formatPhoneCell(r.receiverPhone),
      r.address,
      r.itemsSummary,
      r.subtotal,
      r.shippingFee,
      r.total,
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
