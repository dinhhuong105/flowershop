// Thông báo email (Ngày 26 Phần C): hàng đợi email_outbox + gửi qua
// SMTP (nodemailer). Mặc định TẮT: thiếu SMTP_URL/EMAIL_FROM, hoặc
// công tắc notify.enabled = false, thì không ghi hàng nào và không
// gửi gì — hành vi đặt hàng không đổi.
//
// BẢO MẬT:
// - Bí mật SMTP chỉ ở biến môi trường SMTP_URL/EMAIL_FROM, không bao
//   giờ lưu DB, không hiện giao diện/log/báo cáo. Hàm này chỉ trả cờ
//   "đã đặt/chưa đặt", không trả giá trị.
// - Bắt buộc TLS (smtps://). Ngoại lệ duy nhất: smtp:// trần ở chế
//   độ kiểm thử cục bộ (không có biến VERCEL) — để test dùng máy chủ
//   SMTP giả trên localhost; trên Vercel smtp:// trần bị từ chối.
// - Mọi trường vào tiêu đề/địa chỉ đều loại CR/LF (chống chèn tiêu
//   đề thư); địa chỉ nhận phải qua kiểm hợp lệ; From cố định từ env.
// - lastError đã làm sạch ≤ 200 ký tự, đã che email + URL có thông
//   tin đăng nhập; log chỉ ghi địa chỉ đã che.
// - Giới hạn: toàn cục 200 email/ngày (cửa sổ 24 giờ lăn) và mỗi
//   địa chỉ khách ≤ 3 email/ngày (chỉ áp cho thư xác nhận khách).
// - Email chủ shop KHÔNG chứa SĐT/địa chỉ/tên khách; email khách
//   KHÔNG chứa địa chỉ giao hay SĐT đầy đủ.

import nodemailer from "nodemailer";
import type { Prisma } from "@prisma/client";
import { siteConfig } from "@/config/site";
import { deliveryConfig } from "@/config/delivery";
import { db } from "@/lib/db";
import { formatVND } from "@/lib/format";
import { isValidEmail } from "@/lib/checkout-validation";
import { maskEmail, readSettingsFromDb } from "@/lib/settings";
import { escapeHtml } from "@/lib/telegram";

export const EMAIL_SEND_TIMEOUT_MS = 8000;
export const EMAIL_DAILY_GLOBAL_LIMIT = 200;
export const EMAIL_DAILY_PER_ADDRESS_LIMIT = 3;
export const EMAIL_MAX_ATTEMPTS = 3;
export const EMAIL_MAX_ERROR_LENGTH = 200;
export const EMAIL_RETRY_LIMIT = 10;

export type EmailOutboxKind = "OWNER_NEW_ORDER" | "CUSTOMER_CONFIRMATION" | "TEST";

// Loại CR/LF khỏi mọi trường vào tiêu đề/địa chỉ (chống chèn tiêu
// đề thư, vd "\r\nBcc: ...").
export function stripCrLf(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

// Làm sạch thông báo lỗi trước khi lưu/log: loại CR/LF, che địa chỉ
// email, gỡ mọi URL dạng smtps?://... (có thể chứa thông tin đăng
// nhập), cắt ≤ 200 ký tự.
export function sanitizeErrorMessage(error: unknown): string {
  let text =
    error instanceof Error ? error.message : typeof error === "string" ? error : "Lỗi không rõ.";
  text = text.replace(/[\r\n]+/g, " ").trim();
  text = text.replace(/smtps?:\/\/[^\s"'<>]*/gi, "[smtp-url]");
  text = text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, (m) => maskEmail(m));
  if (text.length > EMAIL_MAX_ERROR_LENGTH) text = text.slice(0, EMAIL_MAX_ERROR_LENGTH);
  return text;
}

export type ParsedSmtp = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
};

// Phân tích SMTP_URL. Trả { ok: false, error } khi thiếu/sai định
// dạng hoặc không dùng TLS ở môi trường không phải kiểm thử cục bộ.
// KHÔNG BAO GIỜ đưa mật khẩu vào error.
export function parseSmtpUrl(
  raw: string | undefined,
  env: Record<string, string | undefined> = process.env,
): { ok: true; smtp: ParsedSmtp } | { ok: false; error: string } {
  const value = (raw ?? "").trim();
  if (value === "") return { ok: false, error: "Chưa cấu hình SMTP_URL." };
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, error: "SMTP_URL không đúng định dạng URL." };
  }
  if (url.protocol === "smtps:") {
    // TLS bắt buộc — hợp lệ.
  } else if (url.protocol === "smtp:") {
    // Ngoại lệ chỉ cho kiểm thử cục bộ (không có VERCEL), như cờ
    // SAFE_FETCH_*: máy chủ SMTP giả trên localhost trong test.
    if (env.VERCEL) {
      return { ok: false, error: "SMTP phải dùng TLS (smtps://)." };
    }
  } else {
    return { ok: false, error: "SMTP_URL phải bắt đầu bằng smtps:// (hoặc smtp:// khi kiểm thử cục bộ)." };
  }
  const host = url.hostname;
  if (host === "") return { ok: false, error: "SMTP_URL thiếu máy chủ." };
  const port =
    url.port !== ""
      ? Number(url.port)
      : url.protocol === "smtps:"
        ? 465
        : 25;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { ok: false, error: "SMTP_URL có cổng không hợp lệ." };
  }
  const user = decodeURIComponent(url.username);
  const pass = decodeURIComponent(url.password);
  if (user === "" || pass === "") {
    return { ok: false, error: "SMTP_URL thiếu tên đăng nhập hoặc mật khẩu." };
  }
  return { ok: true, smtp: { host, port, secure: url.protocol === "smtps:", user, pass } };
}

export type EmailConfig = {
  configured: boolean;
  from: string;
  reason: string | null;
};

// Đọc cấu hình email từ biến môi trường (lúc gọi, để test đổi env
// được). configured = false khi thiếu/sai SMTP_URL hoặc EMAIL_FROM
// không hợp lệ — tính năng tự tắt, không throw. Kết quả KHÔNG chứa
// mật khẩu SMTP (mật khẩu chỉ đi từ parseSmtpUrl vào transporter
// trong hàm nội bộ getSmtpConfig, không qua đối tượng này).
export function getEmailConfig(
  env: Record<string, string | undefined> = process.env,
): EmailConfig {
  const from = (env.EMAIL_FROM ?? "").trim();
  if (!isValidEmail(from)) {
    return { configured: false, from: "", reason: "EMAIL_FROM chưa đặt hoặc không hợp lệ." };
  }
  const parsed = parseSmtpUrl(env.SMTP_URL, env);
  if (!parsed.ok) {
    return { configured: false, from: "", reason: parsed.error };
  }
  return { configured: true, from, reason: null };
}

// Lấy thông tin SMTP đã phân tích (kèm mật khẩu) — CHỈ dùng nội bộ
// để tạo transporter; không log, không trả ra ngoài module.
function getSmtpConfig(
  env: Record<string, string | undefined> = process.env,
): ParsedSmtp | null {
  const parsed = parseSmtpUrl(env.SMTP_URL, env);
  return parsed.ok ? parsed.smtp : null;
}

// Trạng thái cấu hình môi trường cho trang cài đặt: chỉ cờ
// "đã đặt/chưa đặt", không bao giờ trả giá trị.
export function getEmailEnvStatus(
  env: Record<string, string | undefined> = process.env,
): { smtpUrlSet: boolean; emailFromSet: boolean; configured: boolean } {
  const smtpUrlSet = (env.SMTP_URL ?? "").trim() !== "";
  const emailFromSet = isValidEmail((env.EMAIL_FROM ?? "").trim());
  return { smtpUrlSet, emailFromSet, configured: getEmailConfig(env).configured };
}

function formatVnDate(date: Date): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: deliveryConfig.timezone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function deliveryMethodLabel(method: string): string {
  return deliveryConfig.methods.find((m) => m.id === method)?.label ?? method;
}

function paymentMethodLabel(method: string): string {
  return method === "BANK_TRANSFER" ? "Chuyển khoản" : "Thanh toán khi nhận hàng (COD)";
}

function deliverySlotLabel(slot: string): string {
  return deliveryConfig.slots.find((s) => s.id === slot)?.label ?? slot;
}

export type OrderEmailData = {
  code: string;
  total: number;
  itemCount: number;
  deliveryDate: Date;
  deliverySlot: string;
  area: string;
  deliveryMethod: string;
  paymentMethod: string;
  senderEmail: string | null;
  // Ngày 58 P1.1: mức giảm + mã đã dùng (không có = đơn không dùng mã).
  discountAmount?: number;
  voucherCode?: string | null;
};

// Dòng giảm giá dùng chung cho cả hai mẫu email (null khi đơn không
// dùng mã) — dạng "Giảm giá (mã X): −N" để khớp các nơi khác.
function discountTextLine(order: OrderEmailData): string | null {
  if (!order.voucherCode || !order.discountAmount) return null;
  return `Giảm giá (mã ${order.voucherCode}): −${formatVND(order.discountAmount)}`;
}

export type BuiltEmail = { subject: string; text: string; html: string };

function wrapHtml(title: string, lines: Array<{ label: string; value: string }>, footer: string): string {
  const rows = lines
    .map(
      (l) =>
        `<tr><td style="padding:6px 12px 6px 0;color:#64748b;white-space:nowrap;">${escapeHtml(l.label)}</td><td style="padding:6px 0;color:#0f172a;">${escapeHtml(l.value)}</td></tr>`,
    )
    .join("");
  return (
    `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>` +
    `<body style="font-family:sans-serif;font-size:15px;line-height:1.6;color:#0f172a;">` +
    `<h1 style="font-size:18px;">${escapeHtml(title)}</h1>` +
    `<table>${rows}</table>` +
    `<p style="color:#64748b;font-size:13px;">${escapeHtml(footer)}</p>` +
    `</body></html>`
  );
}

// Email báo chủ shop: KHÔNG đưa SĐT/địa chỉ/tên khách — mở admin để xem.
export function buildOwnerNewOrderEmail(order: OrderEmailData, adminOrderUrl: string): BuiltEmail {
  const subject = stripCrLf(`Đơn mới ${order.code} — ${formatVND(order.total)}`);
  const discount = discountTextLine(order);
  const lines = [
    { label: "Mã đơn", value: order.code },
    { label: "Số sản phẩm", value: String(order.itemCount) },
    { label: "Tổng tiền", value: formatVND(order.total) },
    ...(discount
      ? [{ label: `Giảm giá (mã ${order.voucherCode})`, value: `−${formatVND(order.discountAmount ?? 0)}` }]
      : []),
    { label: "Ngày giao", value: `${formatVnDate(order.deliveryDate)} (${deliverySlotLabel(order.deliverySlot)})` },
    { label: "Khu vực", value: order.area },
    { label: "Giao hàng", value: deliveryMethodLabel(order.deliveryMethod) },
    { label: "Thanh toán", value: paymentMethodLabel(order.paymentMethod) },
    { label: "Chi tiết đơn", value: adminOrderUrl },
  ];
  const text =
    `Đơn mới ${order.code}\n` +
    `Số sản phẩm: ${order.itemCount}\n` +
    `Tổng tiền: ${formatVND(order.total)}\n` +
    (discount ? `${discount}\n` : "") +
    `Ngày giao: ${formatVnDate(order.deliveryDate)} (${deliverySlotLabel(order.deliverySlot)})\n` +
    `Khu vực: ${order.area}\n` +
    `Giao hàng: ${deliveryMethodLabel(order.deliveryMethod)}\n` +
    `Thanh toán: ${paymentMethodLabel(order.paymentMethod)}\n` +
    `Chi tiết đơn: ${adminOrderUrl}\n`;
  return {
    subject,
    text,
    html: wrapHtml(
      `Đơn mới ${order.code}`,
      lines,
      "Mở trang quản trị để xem tên, số điện thoại và địa chỉ của khách.",
    ),
  };
}

// Email xác nhận cho khách: mã đơn, tổng tiền, ngày giao, liên kết
// tra cứu, hotline, câu bỏ qua khi không phải đơn của mình. KHÔNG
// địa chỉ giao, KHÔNG số điện thoại đầy đủ của khách.
export function buildCustomerConfirmationEmail(
  order: OrderEmailData,
  lookupUrl: string,
  hotline: string,
): BuiltEmail {
  const subject = stripCrLf(`Xác nhận đơn hàng ${order.code}`);
  const discount = discountTextLine(order);
  const lines = [
    { label: "Mã đơn", value: order.code },
    { label: "Tổng tiền", value: formatVND(order.total) },
    ...(discount
      ? [{ label: `Giảm giá (mã ${order.voucherCode})`, value: `−${formatVND(order.discountAmount ?? 0)}` }]
      : []),
    { label: "Ngày giao", value: `${formatVnDate(order.deliveryDate)} (${deliverySlotLabel(order.deliverySlot)})` },
    { label: "Tra cứu đơn", value: lookupUrl },
  ];
  if (hotline !== "") lines.push({ label: "Hotline", value: hotline });
  const text =
    `Cảm ơn bạn đã đặt hoa tại ${siteConfig.name}.\n` +
    `Mã đơn: ${order.code}\n` +
    `Tổng tiền: ${formatVND(order.total)}\n` +
    (discount ? `${discount}\n` : "") +
    `Ngày giao: ${formatVnDate(order.deliveryDate)} (${deliverySlotLabel(order.deliverySlot)})\n` +
    `Tra cứu đơn: ${lookupUrl}\n` +
    (hotline !== "" ? `Hotline: ${hotline}\n` : "") +
    `Nếu bạn không đặt đơn này, hãy bỏ qua email này.\n`;
  return {
    subject,
    text,
    html: wrapHtml(
      `Xác nhận đơn hàng ${order.code}`,
      lines,
      "Nếu bạn không đặt đơn này, hãy bỏ qua email này.",
    ),
  };
}

export function buildTestEmail(siteName: string): BuiltEmail {
  const subject = "[TEST] Email thử từ shop";
  const text =
    `Đây là email thử từ shop ${siteName}.\n` +
    `Nếu bạn nhận được email này thì cấu hình SMTP đã đúng.\n`;
  return { subject, text, html: wrapHtml("Email thử từ shop", [], text.trim()) };
}

// Cài đặt notify đọc trong giao dịch (để ghi hàng outbox cùng giao
// dịch tạo đơn). Trả mặc định TẮT khi DB lỗi.
export async function readNotifySettingsFromTx(tx: Prisma.TransactionClient): Promise<{
  enabled: boolean;
  ownerEmail: string;
  sendCustomerConfirmation: boolean;
}> {
  try {
    const rows = await tx.siteSetting.findMany({
      where: { key: { in: ["notify.enabled", "notify.ownerEmail", "notify.sendCustomerConfirmation"] } },
    });
    const byKey = new Map(rows.map((r) => [r.key, r.value]));
    return {
      enabled: byKey.get("notify.enabled") === "true",
      ownerEmail: (byKey.get("notify.ownerEmail") ?? "").trim(),
      sendCustomerConfirmation: byKey.get("notify.sendCustomerConfirmation") === "true",
    };
  } catch {
    return { enabled: false, ownerEmail: "", sendCustomerConfirmation: false };
  }
}

type TxLike = Prisma.TransactionClient | typeof db;

async function countSentSince(client: TxLike, since: Date): Promise<number> {
  return client.emailOutbox.count({
    where: { status: "SENT", sentAt: { gte: since } },
  });
}

// Kiểm giới hạn trước khi gửi: toàn cục 200/ngày (cửa sổ 24 giờ lăn)
// và mỗi địa chỉ khách ≤ 3/ngày (chỉ thư xác nhận khách).
async function checkDailyCaps(
  client: TxLike,
  kind: EmailOutboxKind,
  toAddress: string,
  now: Date,
): Promise<"ok" | "global" | "address"> {
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  if ((await countSentSince(client, since)) >= EMAIL_DAILY_GLOBAL_LIMIT) return "global";
  if (kind === "CUSTOMER_CONFIRMATION") {
    const perAddress = await client.emailOutbox.count({
      where: { status: "SENT", toAddress, sentAt: { gte: since } },
    });
    if (perAddress >= EMAIL_DAILY_PER_ADDRESS_LIMIT) return "address";
  }
  return "ok";
}

// Ghi một hàng outbox. Địa chỉ không hợp lệ → trả null (không ghi,
// phía gọi log địa chỉ đã che). Dùng được trong giao dịch.
export async function enqueueEmail(
  tx: Prisma.TransactionClient,
  input: {
    kind: EmailOutboxKind;
    toAddress: string;
    subject: string;
    bodyText: string;
    bodyHtml?: string;
    orderId?: number | null;
  },
) {
  const toAddress = stripCrLf(input.toAddress);
  if (!isValidEmail(toAddress)) return null;
  return tx.emailOutbox.create({
    data: {
      kind: input.kind,
      toAddress,
      subject: stripCrLf(input.subject),
      bodyText: input.bodyText,
      bodyHtml: input.bodyHtml ?? null,
      status: "PENDING",
      orderId: input.orderId ?? null,
    },
  });
}

// Ghi hàng outbox cho một đơn vừa tạo (gọi TRONG giao dịch tạo đơn).
// Tắt/chưa cấu hình → không ghi hàng nào. Khách có email + bật xác
// nhận → thêm thư khách (một lần cho mỗi đơn: chỉ ghi khi chưa có
// hàng CUSTOMER_CONFIRMATION cho đơn này).
export async function enqueueOrderEmails(
  tx: Prisma.TransactionClient,
  order: OrderEmailData & { id: number },
  env: Record<string, string | undefined> = process.env,
): Promise<void> {
  const settings = await readNotifySettingsFromTx(tx);
  if (!settings.enabled) return;
  if (!getEmailConfig(env).configured) return;
  const baseUrl = siteConfig.url.replace(/\/$/, "");
  const adminUrl = `${baseUrl}/admin/orders/${order.code}`;
  const lookupUrl = `${baseUrl}/order/${order.code}`;
  if (settings.ownerEmail !== "" && isValidEmail(settings.ownerEmail)) {
    const mail = buildOwnerNewOrderEmail(order, adminUrl);
    await enqueueEmail(tx, {
      kind: "OWNER_NEW_ORDER",
      toAddress: settings.ownerEmail,
      subject: mail.subject,
      bodyText: mail.text,
      bodyHtml: mail.html,
      orderId: order.id,
    });
  }
  if (
    settings.sendCustomerConfirmation &&
    order.senderEmail &&
    isValidEmail(stripCrLf(order.senderEmail))
  ) {
    const existing = await tx.emailOutbox.findFirst({
      where: { orderId: order.id, kind: "CUSTOMER_CONFIRMATION" },
      select: { id: true },
    });
    if (!existing) {
      // Hotline lấy từ cài đặt liên hệ (đọc cùng giao dịch).
      let hotline = "";
      try {
        const row = await tx.siteSetting.findUnique({ where: { key: "contact.hotline" } });
        hotline = (row?.value ?? "").trim();
      } catch {
        hotline = "";
      }
      const mail = buildCustomerConfirmationEmail(order, lookupUrl, hotline);
      await enqueueEmail(tx, {
        kind: "CUSTOMER_CONFIRMATION",
        toAddress: order.senderEmail,
        subject: mail.subject,
        bodyText: mail.text,
        bodyHtml: mail.html,
        orderId: order.id,
      });
    }
  }
}

function createTransporter(smtp: ParsedSmtp) {
  return nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: { user: smtp.user, pass: smtp.pass },
    connectionTimeout: EMAIL_SEND_TIMEOUT_MS,
    greetingTimeout: EMAIL_SEND_TIMEOUT_MS,
    socketTimeout: EMAIL_SEND_TIMEOUT_MS,
    // TLS bắt buộc khi dùng smtps://; smtp:// trần chỉ tới máy chủ
    // giả cục bộ trong test nên không yêu cầu TLS ở đó.
    requireTLS: smtp.secure,
    tls: { rejectUnauthorized: true },
  });
}

// Gửi một hàng outbox (đọc lại từ DB để lấy trạng thái mới nhất).
// Thử lại 1 lần khi gửi lỗi. Không bao giờ throw; log chỉ ghi địa
// chỉ đã che và tên lỗi.
export async function sendOutboxRow(
  rowId: number,
  env: Record<string, string | undefined> = process.env,
): Promise<boolean> {
  const config = getEmailConfig(env);
  const smtp = getSmtpConfig(env);
  const row = await db.emailOutbox.findUnique({ where: { id: rowId } });
  if (!row || row.status === "SENT") return row?.status === "SENT";
  if (!config.configured || !smtp) {
    await db.emailOutbox.update({
      where: { id: rowId },
      data: {
        status: "FAILED",
        attempts: { increment: 1 },
        lastError: "Chưa cấu hình SMTP.",
      },
    });
    return false;
  }
  const cap = await checkDailyCaps(db, row.kind, row.toAddress, new Date());
  if (cap !== "ok") {
    const message =
      cap === "global"
        ? "Đã vượt giới hạn 200 email/ngày."
        : "Đã vượt giới hạn 3 email/ngày cho địa chỉ này.";
    await db.emailOutbox.update({
      where: { id: rowId },
      data: { status: "FAILED", attempts: { increment: 1 }, lastError: message },
    });
    console.error(`[email] Không gửi tới ${maskEmail(row.toAddress)}: ${message}`);
    return false;
  }
  const transporter = createTransporter(smtp);
  let lastError = "";
  let tries = 0;
  for (let attempt = 0; attempt < 2; attempt++) {
    tries += 1;
    try {
      await transporter.sendMail({
        from: config.from,
        to: row.toAddress,
        subject: row.subject,
        text: row.bodyText,
        html: row.bodyHtml ?? undefined,
      });
      await db.emailOutbox.update({
        where: { id: rowId },
        data: { status: "SENT", attempts: { increment: tries }, sentAt: new Date(), lastError: null },
      });
      return true;
    } catch (error) {
      lastError = sanitizeErrorMessage(error);
      console.error(
        `[email] Gửi tới ${maskEmail(row.toAddress)} lỗi (${error instanceof Error ? error.name : "unknown"}).`,
      );
    }
  }
  await db.emailOutbox.update({
    where: { id: rowId },
    data: { status: "FAILED", attempts: { increment: tries }, lastError },
  });
  return false;
}

// Gửi các hàng PENDING của một đơn (gọi nền sau khi giao dịch tạo
// đơn đã commit, qua after()). Không bao giờ throw.
export async function sendPendingOrderEmails(
  orderId: number,
  env: Record<string, string | undefined> = process.env,
): Promise<{ sent: number; failed: number }> {
  const result = { sent: 0, failed: 0 };
  try {
    const rows = await db.emailOutbox.findMany({
      where: { orderId, status: "PENDING" },
      orderBy: { id: "asc" },
      select: { id: true },
    });
    for (const row of rows) {
      if (await sendOutboxRow(row.id, env)) result.sent += 1;
      else result.failed += 1;
    }
  } catch (error) {
    console.error(
      `[email] Gửi email đơn ${orderId} lỗi (${error instanceof Error ? error.name : "unknown"}).`,
    );
  }
  return result;
}

// Quét lười khi tải trang tổng quan admin: thử lại hàng FAILED còn
// dưới 3 lần trong 24 giờ (tối đa 10 hàng/lần). Tôn trọng công tắc
// notify + cấu hình SMTP; không bao giờ throw, không chặn trang.
export async function retryFailedOutbox(
  env: Record<string, string | undefined> = process.env,
): Promise<{ retried: number; sent: number }> {
  const result = { retried: 0, sent: 0 };
  try {
    let enabled = false;
    try {
      const partial = await readSettingsFromDb();
      enabled = partial.notifyEnabled === true;
    } catch {
      enabled = false;
    }
    if (!enabled) return result;
    if (!getEmailConfig(env).configured) return result;
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const rows = await db.emailOutbox.findMany({
      where: { status: "FAILED", attempts: { lt: EMAIL_MAX_ATTEMPTS }, createdAt: { gte: since } },
      orderBy: { createdAt: "asc" },
      take: EMAIL_RETRY_LIMIT,
      select: { id: true },
    });
    for (const row of rows) {
      result.retried += 1;
      if (await sendOutboxRow(row.id, env)) result.sent += 1;
    }
  } catch (error) {
    console.error(
      `[email] Quét lại email lỗi (${error instanceof Error ? error.name : "unknown"}).`,
    );
  }
  return result;
}

// Gửi lại một hàng FAILED từ trang cài đặt (quản trị bấm tay): đặt
// lại PENDING rồi gửi ngay. Trả false khi hàng không tồn tại hoặc
// không ở trạng thái FAILED.
export async function resendOutboxRow(
  rowId: number,
  env: Record<string, string | undefined> = process.env,
): Promise<boolean> {
  const row = await db.emailOutbox.findUnique({ where: { id: rowId } });
  if (!row || row.status !== "FAILED") return false;
  await db.emailOutbox.update({ where: { id: rowId }, data: { status: "PENDING" } });
  return sendOutboxRow(rowId, env);
}
