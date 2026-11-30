// Server Actions lưu cài đặt shop (Ngày 11 B3/B4): chỉ quản trị
// (requireAdmin() đầu tiên — chưa đăng nhập thì redirect /login).
// Kiểm hợp lệ ở máy chủ (validate*Values), chỉ ghi khóa đã đổi,
// ghi nhật ký từng khóa, rồi revalidateTag("site-settings") để mặt
// shop cập nhật ngay + revalidate layout để mọi trang đọc lại.
// Trả về state cho useActionState (lỗi từng trường, giữ giá trị
// đã nhập nhờ defaultValue ở form).
"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { requireAdmin, clientIpFromHeaders, getAdminConfig } from "@/lib/admin/auth";
import { verifyAdminPassword } from "@/lib/admin/password";
import {
  checkAdminLoginLimit,
  hashIp,
  recordAdminLoginAttempt,
} from "@/lib/admin/rate-limit";
import { checkRateLimit, checkRateLimitFailClosed, resetRateLimit } from "@/lib/rate-limit";
import { isTotpLoginRequired, verifyTotpOrRecoveryCode } from "@/lib/admin/totp-store";
import {
  recordSettingsAudit,
  saveSettingsToDb,
  validateBankValues,
  validateContactValues,
  validateGeneralValues,
  validateNotifyValues,
  validateSeoValues,
  validateTelegramValues,
} from "@/lib/settings";
import { getSettings } from "@/lib/settings-cache";
import {
  bankNotifyAuditValue,
  sendBankChangeNotification,
  sendTelegramMessage,
} from "@/lib/telegram";
import { countUnpaidBankTransferOrders } from "@/lib/admin/orders";
import { bankSaveSuccessMessage } from "@/lib/admin/bank-warning";
import { formatVnDateTime } from "@/lib/vn-datetime";
import { db } from "@/lib/db";
import {
  buildTestEmail,
  getEmailConfig,
  resendOutboxRow,
  sendOutboxRow,
} from "@/lib/email";
import type { SettingsFormState } from "@/lib/admin/settings-form-state";

function formDataString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function formDataBoolean(formData: FormData, key: string): boolean {
  // Checkbox: chỉ gửi khi được chọn ("on"); radio "true"/"false".
  const value = formData.get(key);
  return value === "on" || value === "true";
}

export async function saveGeneralSettingsAction(
  _prevState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  await requireAdmin();
  const { values, errors } = validateGeneralValues({
    siteName: formDataString(formData, "siteName"),
    slogan: formDataString(formData, "slogan"),
    logo: formDataString(formData, "logo"),
    favicon: formDataString(formData, "favicon"),
  });
  if (Object.keys(errors).length > 0) {
    return { ok: false, message: "Kiểm tra lại các trường tô đỏ.", errors };
  }
  await saveSettingsToDb("general", values, "admin");
  revalidateTag("site-settings");
  revalidatePath("/", "layout");
  return { ok: true, message: "Đã lưu cài đặt chung.", errors: {} };
}

export async function saveContactSettingsAction(
  _prevState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  await requireAdmin();
  const { values, errors } = validateContactValues({
    hotline: formDataString(formData, "hotline"),
    zalo: formDataString(formData, "zalo"),
    email: formDataString(formData, "email"),
    address: formDataString(formData, "address"),
    openHours: formDataString(formData, "openHours"),
    facebook: formDataString(formData, "facebook"),
    instagram: formDataString(formData, "instagram"),
    tiktok: formDataString(formData, "tiktok"),
    topBarNote: formDataString(formData, "topBarNote"),
  });
  if (Object.keys(errors).length > 0) {
    return { ok: false, message: "Kiểm tra lại các trường tô đỏ.", errors };
  }
  await saveSettingsToDb("contact", values, "admin");
  revalidateTag("site-settings");
  revalidatePath("/", "layout");
  return { ok: true, message: "Đã lưu thông tin liên hệ.", errors: {} };
}

export async function saveBankSettingsAction(
  _prevState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  await requireAdmin();
  // B3: lưu bank đòi nhập lại mật khẩu admin (đúng hàm xác thực của
  // đăng nhập). Thử sai ghi vào cùng bảng giới hạn đăng nhập
  // (admin_login_attempts): quá 5 lần sai/15 phút theo IP (hoặc 20
  // lần toàn hệ thống) thì bị chặn cả đăng nhập — đúng "cơ chế sẵn có".
  const confirmPassword = formDataString(formData, "confirmPassword");
  const headersList = await headers();
  const ipHash = hashIp(clientIpFromHeaders(headersList));
  // Ngày 19 A4: bộ đếm DB lỗi → ĐÓNG (từ chối lưu, "Thử lại sau").
  const loginLimit = await checkAdminLoginLimit(ipHash);
  if (loginLimit.limited) {
    return {
      ok: false,
      message: loginLimit.unavailable
        ? "Hệ thống đang bận, vui lòng thử lại sau."
        : "Quá nhiều lần thử sai, vui lòng thử lại sau 15 phút.",
      errors: {},
    };
  }
  const config = getAdminConfig();
  const passwordOk =
    config !== null &&
    confirmPassword !== "" &&
    (await verifyAdminPassword(confirmPassword, config.passwordHash));
  if (!passwordOk) {
    // Ghi lần sai vào bộ đếm; ghi lỗi thì chỉ log (đã từ chối lưu).
    await recordAdminLoginAttempt(ipHash).catch((error: unknown) => {
      console.error(
        "[bank save] Không ghi được lần sai vào bộ đếm:",
        error instanceof Error ? error.message : error,
      );
    });
    return { ok: false, message: "Mật khẩu không đúng, chưa lưu thay đổi.", errors: {} };
  }
  // Ngày 19 Phần C: khi 2FA đang bật, lưu ngân hàng cần thêm mã
  // TOTP (ngoài nhập lại mật khẩu). Bộ đếm riêng totp:bank:ip để
  // không khóa màn đăng nhập: 5 lần sai/15 phút, bộ đếm lỗi → ĐÓNG.
  if (await isTotpLoginRequired()) {
    const totpLimit = await checkRateLimitFailClosed({
      key: `totp:bank:ip:${ipHash}`,
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!totpLimit.allowed) {
      return {
        ok: false,
        message: totpLimit.counterUnavailable
          ? "Hệ thống đang bận, vui lòng thử lại sau."
          : "Quá nhiều lần thử mã, vui lòng thử lại sau 15 phút.",
        errors: {},
      };
    }
    const totpCode = formDataString(formData, "totpCode");
    const totpOk =
      totpCode !== "" && (await verifyTotpOrRecoveryCode(totpCode)).ok;
    if (!totpOk) {
      return { ok: false, message: "Mã xác thực không đúng, chưa lưu thay đổi.", errors: {} };
    }
    await resetRateLimit(`totp:bank:ip:${ipHash}`).catch(() => undefined);
  }
  const { values, errors } = validateBankValues({
    bankCode: formDataString(formData, "bankCode"),
    accountNumber: formDataString(formData, "accountNumber"),
    accountName: formDataString(formData, "accountName"),
    transferNoteTemplate: formDataString(formData, "transferNoteTemplate"),
    bankEnabled: formDataBoolean(formData, "bankEnabled"),
  });
  if (Object.keys(errors).length > 0) {
    return { ok: false, message: "Kiểm tra lại các trường tô đỏ.", errors };
  }
  const saved = await saveSettingsToDb("bank", values, "admin");
  let message = "Đã lưu thông tin ngân hàng.";
  if (saved.length > 0) {
    // B5 (Ngày 14): N đơn chuyển khoản chưa thu tại thời điểm lưu —
    // ghi vào thông báo sau khi lưu và tin Telegram báo đổi ngân hàng.
    const unpaidCount = await countUnpaidBankTransferOrders();
    // B3: báo chủ shop 1 tin Telegram mỗi khi nhóm bank đổi (không
    // kèm số đầy đủ). Telegram lỗi thì KHÔNG chặn lưu — ghi nhận
    // vào nhật ký để Henry thấy trong audit.
    const notify = await sendBankChangeNotification(unpaidCount);
    await recordSettingsAudit(
      "bank.notify",
      null,
      bankNotifyAuditValue(notify),
      "admin",
    );
    // B4 (Ngày 15): chỉ tắt "Bật thanh toán chuyển khoản" thì câu
    // cảnh báo khác (QR biến mất, không phải QR mới).
    const onlyDisabled =
      saved.length === 1 && saved[0] === "bank.enabled" && values.bankEnabled === false;
    message = bankSaveSuccessMessage(unpaidCount, !notify.ok, onlyDisabled, notify.skipped ?? false);
  }
  revalidateTag("site-settings");
  revalidatePath("/", "layout");
  return { ok: true, message, errors: {} };
}

export async function saveTelegramSettingsAction(
  _prevState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  await requireAdmin();
  const { values, errors } = validateTelegramValues({
    telegramChatId: formDataString(formData, "telegramChatId"),
    telegramEnabled: formDataBoolean(formData, "telegramEnabled"),
  });
  if (Object.keys(errors).length > 0) {
    return { ok: false, message: "Kiểm tra lại các trường tô đỏ.", errors };
  }
  await saveSettingsToDb("telegram", values, "admin");
  revalidateTag("site-settings");
  revalidatePath("/", "layout");
  return { ok: true, message: "Đã lưu cài đặt Telegram.", errors: {} };
}

// Trạng thái nút "Gửi thử" (D2): form riêng, không dùng
// SettingsFormState (không có lỗi từng trường).
export type TelegramTestState = { ok: boolean; message: string };

export async function saveSeoSettingsAction(
  _prevState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  await requireAdmin();
  const { values, errors } = validateSeoValues({
    titleTemplate: formDataString(formData, "titleTemplate"),
    defaultDescription: formDataString(formData, "defaultDescription"),
    defaultOgImage: formDataString(formData, "defaultOgImage"),
    metaKeywords: formDataString(formData, "metaKeywords"),
    allowIndexing: formDataBoolean(formData, "allowIndexing"),
  });
  if (Object.keys(errors).length > 0) {
    return { ok: false, message: "Kiểm tra lại các trường tô đỏ.", errors };
  }
  await saveSettingsToDb("seo", values, "admin");
  revalidateTag("site-settings");
  revalidatePath("/", "layout");
  return { ok: true, message: "Đã lưu cài đặt SEO.", errors: {} };
}

export async function sendTelegramTestAction(): Promise<TelegramTestState> {
  await requireAdmin();
  const settings = await getSettings();
  const chatId = settings.telegramChatId.trim();
  if (chatId === "") {
    return { ok: false, message: "Chưa nhập chat id — lưu chat id trước rồi bấm Gửi thử." };
  }
  const result = await sendTelegramMessage(
    `[TEST] Tin thử từ shop ${settings.siteName} — ${formatVnDateTime(new Date())}.`,
  );
  if (result.ok) {
    return { ok: true, message: "Đã gửi tin thử, kiểm tra Telegram." };
  }
  return { ok: false, message: result.error ?? "Không gửi được tin Telegram." };
}

// ---- Thông báo email (Ngày 26 Phần C) ----
// Lưu nhóm notify (công tắc, email chủ shop, xác nhận khách). Bí mật
// SMTP chỉ ở biến môi trường, không qua form này.
export async function saveNotifySettingsAction(
  _prevState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  await requireAdmin();
  const { values, errors } = validateNotifyValues({
    notifyEnabled: formDataBoolean(formData, "notifyEnabled"),
    notifyOwnerEmail: formDataString(formData, "notifyOwnerEmail"),
    notifySendCustomerConfirmation: formDataBoolean(formData, "notifySendCustomerConfirmation"),
  });
  if (Object.keys(errors).length > 0) {
    return { ok: false, message: "Kiểm tra lại các trường tô đỏ.", errors };
  }
  await saveSettingsToDb("notify", values, "admin");
  revalidateTag("site-settings");
  revalidatePath("/", "layout");
  return { ok: true, message: "Đã lưu cài đặt thông báo email.", errors: {} };
}

export type NotifyTestState = { ok: boolean; message: string };

// Gửi email thử tới email chủ shop đã lưu. Giới hạn 5 lần/giờ (toàn
// cục — chỉ có một tài khoản quản trị). Ghi hàng TEST vào outbox rồi
// gửi ngay; lỗi SMTP trả rõ lý do, không lộ bí mật.
export async function sendNotifyTestAction(): Promise<NotifyTestState> {
  await requireAdmin();
  const settings = await getSettings();
  const ownerEmail = settings.notifyOwnerEmail.trim();
  if (ownerEmail === "") {
    return { ok: false, message: "Chưa nhập email chủ shop — lưu email trước rồi bấm Gửi email thử." };
  }
  const limit = await checkRateLimit({ key: "notify-test:global", limit: 5, windowMs: 60 * 60 * 1000 });
  if (!limit.allowed) {
    return { ok: false, message: "Đã gửi thử quá 5 lần trong một giờ, vui lòng thử lại sau." };
  }
  if (!getEmailConfig().configured) {
    return { ok: false, message: "Chưa cấu hình SMTP_URL/EMAIL_FROM — đặt biến môi trường trên Vercel rồi thử lại." };
  }
  const mail = buildTestEmail(settings.siteName);
  const row = await db.emailOutbox.create({
    data: {
      kind: "TEST",
      toAddress: ownerEmail,
      subject: mail.subject,
      bodyText: mail.text,
      bodyHtml: mail.html,
      status: "PENDING",
    },
  });
  const sent = await sendOutboxRow(row.id);
  if (sent) {
    return { ok: true, message: "Đã gửi email thử, kiểm tra hộp thư của email chủ shop." };
  }
  const failed = await db.emailOutbox.findUnique({ where: { id: row.id }, select: { lastError: true } });
  return { ok: false, message: failed?.lastError ?? "Không gửi được email thử." };
}

export type OutboxResendState = { ok: boolean; message: string };

// Gửi lại một hàng FAILED từ danh sách outbox (quản trị bấm tay).
export async function resendOutboxEmailAction(
  _prevState: OutboxResendState,
  formData: FormData,
): Promise<OutboxResendState> {
  await requireAdmin();
  const id = Number(formDataString(formData, "outboxId"));
  if (!Number.isInteger(id) || id < 1) {
    return { ok: false, message: "Email không hợp lệ." };
  }
  const sent = await resendOutboxRow(id);
  revalidatePath("/admin/settings/notifications");
  return sent
    ? { ok: true, message: "Đã gửi lại email." }
    : { ok: false, message: "Không gửi lại được — email đã gửi rồi, không còn ở trạng thái lỗi, hoặc SMTP chưa cấu hình." };
}
