// Server Action đặt hàng (mục 6 đặc tả Ngày 5). Dùng với
// useActionState (giữ lại giá trị đã nhập khi lỗi) và cả form thường
// khi tắt JS. Mọi số tiền tính lại ở máy chủ — không nhận số tiền nào
// từ trình duyệt (D5-16).

"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { db } from "@/lib/db";
import { CART_COOKIE } from "@/config/cart";
import { deliveryConfig } from "@/config/delivery";
import { getCart, getValidCartId } from "@/lib/cart";
import { hashIp } from "@/lib/admin/rate-limit";
import { clientIpFromHeaders } from "@/lib/admin/ip";
import { checkRateLimitFailClosed } from "@/lib/rate-limit";
import {
  effectiveReceiver,
  validateCheckoutForm,
  type CheckoutFormValues,
} from "@/lib/checkout-validation";
import { initialCheckoutState, type CheckoutState } from "@/lib/checkout-state";
import { resolveDelivery } from "@/lib/delivery-rules";
import {
  createOrder,
  DuplicateOrderError,
  EmptyCartError,
  InvalidCartError,
  RateLimitError,
  UnavailableProductsError,
  VoucherError,
} from "@/lib/order";
import { isBankConfiguredFromSettings } from "@/lib/bank";
import { getSettings } from "@/lib/settings-cache";
import {
  normalizeVoucherCode,
  validateVoucherForCustomer,
  VOUCHER_PREVIEW_RATE_LIMIT,
  VOUCHER_PREVIEW_RATE_WINDOW_MS,
  voucherPreviewRateLimitKey,
} from "@/lib/voucher";
import { sendOrderNotification } from "@/lib/telegram";
import { sendPendingOrderEmails } from "@/lib/email";

export type { CheckoutState } from "@/lib/checkout-state";

// Trạng thái khởi đầu (initialCheckoutState, emptyCheckoutValues) nằm
// ở @/lib/checkout-state — file "use server" chỉ được export hàm async.

function formDataToRecord(formData: FormData): Record<string, string> {
  const record: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") record[key] = value;
  }
  return record;
}

function fail(
  values: CheckoutFormValues,
  fieldErrors: CheckoutState["fieldErrors"],
  formError: string | null = null,
): CheckoutState {
  return { ok: false, fieldErrors, formError, values, duplicateCode: null };
}

// Ngày 58 P1.2: giới hạn xem trước mã giảm giá theo IP — 10
// lần/phút, fail-closed (bộ đếm DB lỗi thì ĐÓNG, "Hệ thống đang
// bận"), dùng module rate-limit chung. Trả thông báo lỗi khi bị
// chặn, null khi được phép. Dùng chung cho cả xem trước mã và gửi
// đơn có mã để một IP không dò mã qua cả hai đường.
async function checkVoucherPreviewLimit(): Promise<string | null> {
  const ip = clientIpFromHeaders(await headers());
  const limited = await checkRateLimitFailClosed({
    key: voucherPreviewRateLimitKey(hashIp(ip)),
    limit: VOUCHER_PREVIEW_RATE_LIMIT,
    windowMs: VOUCHER_PREVIEW_RATE_WINDOW_MS,
  });
  if (limited.allowed) return null;
  return limited.counterUnavailable
    ? "Hệ thống đang bận, vui lòng thử lại sau."
    : "Bạn đã thử mã giảm giá quá nhiều lần, vui lòng thử lại sau.";
}

// Xem trước mã giảm giá ở checkout (Ngày 57 B): kiểm mã với tiền
// hàng hiện tại của giỏ, trả số tiền sẽ giảm. Chỉ để HIỂN THỊ —
// placeOrder/createOrder kiểm lại trong giao dịch rồi mới trừ tiền,
// nên mã vừa hết hạn/hết lượt sau lúc bấm "Áp dụng" vẫn bị chặn.
export async function previewVoucherAction(code: string): Promise<{
  ok: boolean;
  discount: number;
  error: string | null;
  code: string;
}> {
  const clean = normalizeVoucherCode(code);
  if (clean === "") {
    return { ok: false, discount: 0, error: "Nhập mã giảm giá.", code: "" };
  }
  const limitedError = await checkVoucherPreviewLimit();
  if (limitedError) {
    return { ok: false, discount: 0, error: limitedError, code: clean };
  }
  const cart = await getCart();
  if (cart.subtotal <= 0) {
    return { ok: false, discount: 0, error: "Giỏ hàng trống.", code: clean };
  }
  const voucher = await db.voucher.findUnique({ where: { code: clean } });
  const checked = validateVoucherForCustomer(voucher, cart.subtotal);
  if (!checked.ok) {
    return { ok: false, discount: 0, error: checked.error, code: clean };
  }
  return { ok: true, discount: checked.discount, error: null, code: clean };
}

// prevState là FormData khi form thường (tắt JS) gọi trực tiếp,
// là CheckoutState khi dùng useActionState.
export async function placeOrder(
  prevState: CheckoutState | FormData,
  formData?: FormData,
): Promise<CheckoutState> {
  const data = formData ?? (prevState as FormData);

  // Honeypot chống bot (mục 6.1): có giá trị thì bỏ qua yêu cầu —
  // không tạo đơn, không báo lỗi.
  if ((data.get("website")?.toString() ?? "") !== "") {
    return initialCheckoutState;
  }

  const input = formDataToRecord(data);
  const { fieldErrors, values } = validateCheckoutForm(input);
  if (Object.keys(fieldErrors).length > 0) {
    return fail(values, fieldErrors);
  }

  const cartId = await getValidCartId();
  if (!cartId) redirect("/cart");

  const now = new Date();
  const zoneId = Number(values.zoneId);
  const zone = Number.isInteger(zoneId)
    ? await db.shippingZone.findUnique({ where: { id: zoneId } })
    : null;
  if (!zone || !zone.isActive) {
    return fail(values, { zoneId: "Khu vực giao hàng không khả dụng, vui lòng chọn lại." });
  }
  const method = deliveryConfig.methods.find((m) => m.id === values.deliveryMethod);
  if (!method || !method.enabled) {
    return fail(values, { deliveryMethod: "Phương thức giao hàng không khả dụng, vui lòng chọn lại." });
  }
  const resolved = resolveDelivery(
    method.id,
    values.deliveryMethod === "SCHEDULED" ? values.deliveryDate : null,
    values.deliveryMethod === "SCHEDULED" ? values.deliverySlot : null,
    now,
  );
  if (!resolved) {
    return fail(values, {
      deliveryDate: "Ngày hoặc khung giờ giao đã chọn không còn khả dụng, vui lòng chọn lại.",
    });
  }
  if (values.paymentMethod !== "COD" && values.paymentMethod !== "BANK_TRANSFER") {
    return fail(values, { paymentMethod: "Phương thức thanh toán không hợp lệ." });
  }
  if (values.paymentMethod === "BANK_TRANSFER") {
    // B4: "Chuyển khoản" chỉ khả dụng khi ngân hàng đã cấu hình
    // trong cài đặt (nhóm bank, enabled = true).
    const settings = await getSettings();
    if (!isBankConfiguredFromSettings(settings)) {
      return fail(values, { paymentMethod: "Chuyển khoản hiện chưa khả dụng, vui lòng chọn thanh toán khi nhận hàng." });
    }
  }

  const receiver = effectiveReceiver(values);

  // Ngày 17 S8: giới hạn đặt hàng theo IP — 10 lần/10 phút, dùng
  // module rate-limit chung (S9). Kiểm SAU khi form hợp lệ (form
  // sai không tính vào quota) và TRƯỚC khi tạo đơn. Chỉ đếm IP đã
  // băm (hashIp), không lưu IP thô. Ngày 19 A4: bộ đếm DB lỗi thì
  // ĐÓNG (từ chối đặt hàng, "Thử lại sau") — không cho qua nữa.
  {
    const ip = clientIpFromHeaders(await headers());
    const limited = await checkRateLimitFailClosed({
      key: `order:ip:${hashIp(ip)}`,
      limit: 10,
      windowMs: 10 * 60 * 1000,
    });
    if (!limited.allowed) {
      return fail(
        values,
        {},
        limited.counterUnavailable
          ? "Hệ thống đang bận, vui lòng thử lại sau."
          : "Bạn đã đặt quá nhiều đơn trong thời gian ngắn, vui lòng thử lại sau.",
      );
    }
  }

  let order;
  // Ngày 58 P1.2: gửi đơn kèm mã cũng chịu giới hạn xem trước mã
  // (10 lần/phút/IP) — không dò mã bằng cách gửi đơn liên tục.
  if (values.voucherCode !== "") {
    const limitedError = await checkVoucherPreviewLimit();
    if (limitedError) {
      return fail(values, { voucherCode: limitedError });
    }
  }
  try {
    order = await createOrder({
      cartId,
      senderName: values.senderName,
      senderPhone: values.senderPhone,
      senderEmail: values.senderEmail === "" ? null : values.senderEmail,
      receiverName: receiver.name,
      receiverPhone: receiver.phone,
      address: values.address,
      zoneId: zone.id,
      deliveryMethod: method.id,
      deliveryDate: resolved.deliveryDate,
      deliverySlot: resolved.deliverySlot,
      cardMessage: values.cardMessage === "" ? null : values.cardMessage,
      note: values.note === "" ? null : values.note,
      paymentMethod: values.paymentMethod as "COD" | "BANK_TRANSFER",
      voucherCode: values.voucherCode === "" ? undefined : values.voucherCode,
    });
  } catch (error) {
    if (error instanceof VoucherError) {
      // Ngày 57 B: mã vừa hết hạn/hết lượt sau lúc khách bấm "Áp
      // dụng" — báo lỗi ở ô mã, không tạo đơn.
      return fail(values, { voucherCode: error.message });
    }
    if (error instanceof DuplicateOrderError) {
      return {
        ok: false,
        fieldErrors: {},
        formError: "Đơn này đã được đặt.",
        values,
        duplicateCode: error.code,
      };
    }
    if (error instanceof UnavailableProductsError) {
      return fail(
        values,
        {},
        `Sản phẩm ${error.names.join(", ")} hiện không còn bán, vui lòng kiểm tra lại giỏ hàng.`,
      );
    }
    if (error instanceof RateLimitError) {
      return fail(values, {}, error.message);
    }
    if (error instanceof InvalidCartError) {
      return fail(values, {}, error.message);
    }
    if (error instanceof EmptyCartError) {
      redirect("/cart");
    }
    console.error("[placeOrder] Lỗi không lường trước:", error instanceof Error ? error.message : error);
    return fail(values, {}, "Đã có lỗi xảy ra, vui lòng thử lại.");
  }

  // Sau khi giao dịch commit: xóa cookie giỏ, làm mới huy hiệu giỏ,
  // rồi chuyển tới trang đơn hàng NGAY — báo Telegram gửi nền bằng
  // after() (H-4a), không chờ trong lúc đặt hàng (trước đây await
  // sendOrderNotification làm khách đợi tới ~5 giây khi Telegram chậm).
  // redirect() là câu cuối — không đặt trong try.
  const store = await cookies();
  store.delete(CART_COOKIE);
  revalidatePath("/", "layout");
  after(() => sendOrderNotification(order.id));
  // Thông báo email (Ngày 26 Phần C): gửi nền sau commit, cùng
  // after() với Telegram — không làm khách đợi, lỗi không chặn đơn.
  after(() => sendPendingOrderEmails(order.id));
  redirect(`/order/${order.code}`);
}
