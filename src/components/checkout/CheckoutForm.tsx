// Form thanh toán một trang (mục 5 đặc tả Ngày 5): dùng
// useActionState với Server Action placeOrder — lỗi thì giữ lại giá
// trị đã nhập và focus vào trường lỗi đầu tiên. Tắt JS vẫn đặt được:
// nút gửi chỉ bị vô hiệu hóa sau khi hydration (mounted), khối
// ngày/giờ mặc định mở, máy chủ kiểm tra lại toàn bộ.

"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { availableSlotsForDate } from "@/lib/delivery-rules";
import { deliveryConfig } from "@/config/delivery";
import { formatVND } from "@/lib/format";
import type { CartData } from "@/lib/cart";
import {
  placeOrder,
  previewVoucherAction,
} from "@/app/actions/order";
import { initialCheckoutState, type CheckoutState } from "@/lib/checkout-state";
import type { CheckoutFormValues } from "@/lib/checkout-validation";
import PersonFields, { FieldError, RequiredMark, inputClass } from "./PersonFields";
import DeliveryMethodPicker from "./DeliveryMethodPicker";
import SlotPicker from "./SlotPicker";
import PaymentMethodPicker from "./PaymentMethodPicker";
import OrderSummary from "./OrderSummary";

export type ZoneOption = { id: number; name: string; fee: number };

const FIELD_ORDER: Array<keyof CheckoutFormValues> = [
  "senderName",
  "senderPhone",
  "senderEmail",
  "receiverName",
  "receiverPhone",
  "address",
  "zoneId",
  "deliveryMethod",
  "deliveryDate",
  "deliverySlot",
  "cardMessage",
  "note",
  "paymentMethod",
  "voucherCode",
];

export default function CheckoutForm({
  cart,
  zones,
  bankConfigured,
  // Ngày 24 A5: khi nhóm chỉ còn đúng một lựa chọn (hiện tại: COD
  // duy nhất vì ngân hàng chưa cấu hình) thì chọn sẵn ngay ở trạng
  // thái khởi đầu phía server — người tắt JS cũng thấy COD đã chọn,
  // không phải chọn lại. Phương thức giao hàng có 3 lựa chọn nên
  // không chọn sẵn.
  defaultPaymentMethod = "",
}: {
  cart: CartData;
  zones: ZoneOption[];
  bankConfigured: boolean;
  defaultPaymentMethod?: string;
}) {
  const initialState: CheckoutState = defaultPaymentMethod
    ? {
        ...initialCheckoutState,
        values: { ...initialCheckoutState.values, paymentMethod: defaultPaymentMethod },
      }
    : initialCheckoutState;
  const [state, formAction, isPending] = useActionState<CheckoutState, FormData>(
    placeOrder,
    initialState,
  );
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Giá trị các trường (controlled) — đồng bộ từ state sau mỗi lần
  // gửi, để giá trị đã nhập không mất khi máy chủ trả lỗi.
  const [v, setV] = useState<CheckoutFormValues>(state.values);
  useEffect(() => {
    setV(state.values);
    // Ngày 57 B: mã vừa bị máy chủ từ chối khi đặt đơn (hết hạn /
    // hết lượt sau lúc bấm "Áp dụng") thì bỏ trạng thái đã áp dụng
    // để không hiện số giảm cũ cùng lúc với lỗi.
    if (state.fieldErrors.voucherCode) {
      setAppliedVoucher(null);
      setVoucherError(null);
    }
  }, [state]);

  // Ngày 57 B: mã giảm giá đã áp dụng (xem trước bằng
  // previewVoucherAction; placeOrder kiểm lại trong giao dịch).
  // Khởi đầu từ giá trị form đã gửi (giữ mã khi máy chủ trả lỗi).
  const [appliedVoucher, setAppliedVoucher] = useState<{
    code: string;
    discount: number;
  } | null>(
    state.values.voucherCode !== ""
      ? { code: state.values.voucherCode, discount: 0 }
      : null,
  );
  const [voucherInput, setVoucherInput] = useState(state.values.voucherCode);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [voucherApplying, setVoucherApplying] = useState(false);
  const discountAmount = appliedVoucher?.discount ?? 0;

  const applyVoucher = async () => {
    setVoucherApplying(true);
    setVoucherError(null);
    try {
      const r = await previewVoucherAction(voucherInput);
      if (r.ok) {
        setAppliedVoucher({ code: r.code, discount: r.discount });
      } else {
        setAppliedVoucher(null);
        setVoucherError(r.error);
      }
    } finally {
      setVoucherApplying(false);
    }
  };

  const removeVoucher = () => {
    setAppliedVoucher(null);
    setVoucherInput("");
    setVoucherError(null);
  };

  // Focus vào trường lỗi đầu tiên sau một lần gửi lỗi (D5-11).
  useEffect(() => {
    const first = FIELD_ORDER.find((f) => state.fieldErrors[f]);
    if (first) {
      document.getElementById(`field-${first}`)?.focus();
    }
  }, [state]);

  const errors = state.fieldErrors;
  const hasErrors = state.formError !== null || Object.keys(errors).length > 0;
  // Ngày 24 A5: tóm tắt lỗi không lặp nguyên văn từng ô (mỗi ô đã
  // có lỗi riêng bên dưới) — chỉ một dòng đếm số mục + link nhảy tới
  // ô lỗi đầu tiên. formError (lỗi chung, ví dụ giỏ trống/trùng
  // đơn) vẫn hiện nguyên văn vì không gắn với ô nào.
  const errorFields = FIELD_ORDER.filter((f) => errors[f]);
  const firstErrorField = errorFields[0];

  // Ngày 23 C2: tổng cộng hiện trên dòng tóm tắt thu gọn ở mobile —
  // cùng công thức với OrderSummary (tạm tính + phí khu vực + phụ phí
  // phương thức), tính lại ngay khi đổi khu vực/phương thức.
  const mobileSummaryZone = zones.find((z) => String(z.id) === v.zoneId);
  const mobileSummaryMethod = deliveryConfig.methods.find((m) => m.id === v.deliveryMethod);
  const mobileSummaryTotal =
    cart.subtotal +
    (mobileSummaryZone?.fee ?? 0) +
    (mobileSummaryMethod?.surcharge ?? 0) -
    discountAmount;

  const update = (field: keyof CheckoutFormValues, value: string | boolean) => {
    setV((prev) => ({ ...prev, [field]: value }));
  };

  const handleDateChange = (date: string) => {
    setV((prev) => {
      const next = { ...prev, deliveryDate: date };
      if (
        date !== "" &&
        prev.deliverySlot !== "" &&
        !availableSlotsForDate(date, new Date()).includes(prev.deliverySlot)
      ) {
        next.deliverySlot = "";
      }
      return next;
    });
  };

  // H-2 (Ngày 6): nút gửi LUÔN bấm được (trừ lúc đang gửi) — không
  // còn khóa khi chưa chọn đủ khu vực/phương thức/thanh toán. Gửi
  // thiếu thì máy chủ trả lỗi từng trường như các trường khác (xem
  // validateCheckoutForm). Chưa hydration thì nút cũng bật để tắt JS
  // vẫn gửi được.
  const dateSlotOpen = !mounted || v.deliveryMethod === "" || v.deliveryMethod === "SCHEDULED";

  return (
    <form action={formAction} className="mt-6">
      {/* Honeypot chống bot (mục 6.1): ẩn khỏi màn hình, bot điền vào
          thì yêu cầu bị bỏ qua, không tạo đơn, không báo lỗi. */}
      <input
        type="text"
        name="website"
        autoComplete="off"
        tabIndex={-1}
        aria-hidden="true"
        defaultValue=""
        className="absolute -left-[9999px] h-px w-px opacity-0"
      />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-8">
          {hasErrors ? (
            <div role="alert" className="rounded-[3px] border border-danger bg-white p-4">
              {state.formError ? (
                <p className="font-bold text-danger">{state.formError}</p>
              ) : null}
              {errorFields.length > 0 ? (
                <p className="text-sm text-danger">
                  Vui lòng kiểm tra {errorFields.length} mục được đánh dấu bên dưới.{" "}
                  <a
                    href={`#field-${firstErrorField}`}
                    className="font-semibold text-green-800 underline hover:no-underline"
                  >
                    Đi tới mục đầu tiên →
                  </a>
                </p>
              ) : null}
              {state.duplicateCode ? (
                <p className="mt-2 text-sm">
                  <Link
                    href={`/order/${state.duplicateCode}`}
                    className="font-semibold text-green-800 hover:underline"
                  >
                    Xem đơn hàng đã đặt →
                  </Link>
                </p>
              ) : null}
            </div>
          ) : null}

          <PersonFields values={v} errors={errors} onChange={update} />

          <div>
            <label htmlFor="field-zoneId" className="block text-sm font-semibold text-ink">
              Khu vực giao hàng
              <RequiredMark />
            </label>
            <select
              id="field-zoneId"
              name="zoneId"
              value={v.zoneId}
              onChange={(e) => update("zoneId", e.target.value)}
              aria-required="true"
              aria-invalid={!!errors.zoneId}
              aria-describedby={errors.zoneId ? "error-zoneId" : undefined}
              className={inputClass(!!errors.zoneId)}
            >
              <option value="">— Chọn khu vực giao hàng —</option>
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.name} – {formatVND(zone.fee)}
                </option>
              ))}
            </select>
            <FieldError id="error-zoneId" message={errors.zoneId} />
          </div>

          <DeliveryMethodPicker
            value={v.deliveryMethod}
            onChange={(id) => update("deliveryMethod", id)}
            error={errors.deliveryMethod}
          />

          {/* Khối ngày/khung giờ: mở bằng grid-template-rows 250ms khi
              chọn SCHEDULED (hoặc chưa chọn gì); thu lại khi chọn
              phương thức khác. SSR luôn mở để tắt JS vẫn thấy đủ trường;
              máy chủ bỏ qua ngày/giờ khi không phải SCHEDULED. */}
          <div
            className="grid transition-[grid-template-rows] duration-[250ms]"
            style={{ gridTemplateRows: dateSlotOpen ? "1fr" : "0fr" }}
          >
            <div className="min-h-0 overflow-hidden" inert={!dateSlotOpen ? true : undefined}>
              <SlotPicker
                date={v.deliveryDate}
                slot={v.deliverySlot}
                onDateChange={handleDateChange}
                onSlotChange={(slot) => update("deliverySlot", slot)}
                dateError={errors.deliveryDate}
                slotError={errors.deliverySlot}
              />
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="field-cardMessage" className="block text-sm font-semibold text-ink">
                Lời nhắn trên thiệp (không bắt buộc)
              </label>
              <textarea
                id="field-cardMessage"
                name="cardMessage"
                rows={3}
                maxLength={200}
                value={v.cardMessage}
                onChange={(e) => update("cardMessage", e.target.value)}
                aria-invalid={!!errors.cardMessage}
                aria-describedby={
                  errors.cardMessage ? "error-cardMessage" : "cardMessage-count"
                }
                className={inputClass(!!errors.cardMessage)}
              />
              <p id="cardMessage-count" className="mt-1 text-right text-xs text-muted">
                {v.cardMessage.length}/200 ký tự
              </p>
              <FieldError id="error-cardMessage" message={errors.cardMessage} />
            </div>
            <div>
              <label htmlFor="field-note" className="block text-sm font-semibold text-ink">
                Ghi chú cho shop (không bắt buộc)
              </label>
              <textarea
                id="field-note"
                name="note"
                rows={2}
                maxLength={300}
                value={v.note}
                onChange={(e) => update("note", e.target.value)}
                aria-invalid={!!errors.note}
                aria-describedby={errors.note ? "error-note" : "note-count"}
                className={inputClass(!!errors.note)}
              />
              <p id="note-count" className="mt-1 text-right text-xs text-muted">
                {v.note.length}/300 ký tự
              </p>
              <FieldError id="error-note" message={errors.note} />
            </div>
          </div>

          <PaymentMethodPicker
            value={v.paymentMethod}
            onChange={(id) => update("paymentMethod", id)}
            bankConfigured={bankConfigured}
            error={errors.paymentMethod}
          />

          {/* Ngày 57 B: mã giảm giá — nhập mã rồi bấm "Áp dụng" để xem
              trước số tiền giảm; mã gửi kèm đơn qua ô ẩn voucherCode
              (placeOrder kiểm lại trong giao dịch). Tắt JS thì nhập
              mã vào ô rồi gửi thẳng đơn, máy chủ vẫn kiểm. */}
          <div>
            <label htmlFor="field-voucherCode" className="block text-sm font-semibold text-ink">
              Mã giảm giá (không bắt buộc)
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="field-voucherCode"
                name="voucherCode"
                value={appliedVoucher ? appliedVoucher.code : voucherInput}
                onChange={(e) => {
                  setVoucherInput(e.target.value.toUpperCase());
                  if (appliedVoucher) setAppliedVoucher(null);
                }}
                placeholder="Ví dụ: SALE10"
                autoComplete="off"
                aria-invalid={!!errors.voucherCode}
                aria-describedby={
                  errors.voucherCode ? "error-voucherCode" : voucherError ? "voucher-error" : undefined
                }
                className={inputClass(!!errors.voucherCode)}
              />
              {appliedVoucher ? (
                <button
                  type="button"
                  onClick={removeVoucher}
                  className="min-h-11 shrink-0 rounded-[3px] border border-line bg-white px-4 font-bold text-ink"
                >
                  Bỏ mã
                </button>
              ) : (
                <button
                  type="button"
                  onClick={applyVoucher}
                  disabled={voucherApplying || voucherInput.trim() === ""}
                  className="min-h-11 shrink-0 rounded-[3px] bg-ink px-4 font-bold text-white disabled:opacity-60"
                >
                  {voucherApplying ? "Đang kiểm…" : "Áp dụng"}
                </button>
              )}
            </div>
            {appliedVoucher && appliedVoucher.discount > 0 ? (
              <p className="mt-1 text-sm font-bold text-green-800">
                Đã áp dụng mã {appliedVoucher.code} — giảm {formatVND(appliedVoucher.discount)}.
              </p>
            ) : null}
            {voucherError ? (
              <p id="voucher-error" role="alert" className="mt-1 text-sm font-bold text-red-700">
                {voucherError}
              </p>
            ) : null}
            <FieldError id="error-voucherCode" message={errors.voucherCode} />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="flex min-h-12 w-full items-center justify-center rounded-[3px] bg-gold-300 px-4 text-base font-bold uppercase tracking-wide text-green-900 transition-opacity duration-150 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isPending ? "Đang đặt hàng..." : "Tiến hành đặt hàng"}
          </button>
          <p className="text-center text-xs text-muted">
            Giỏ hàng của bạn sẽ được giữ nguyên nếu thông tin chưa đúng — hãy kiểm tra lại và gửi
            lại.
          </p>
        </div>

        {/* Ngày 23 C2: tóm tắt đơn thu gọn/mở được ở mobile (details,
            không cần JS; dòng tóm tắt hiện tổng cộng), desktop luôn mở.
            Hai bản render cùng props nên đổi khu vực cập nhật cả hai;
            chỉ một bản hiện ở mỗi cỡ màn hình (lg:hidden / hidden
            lg:block). Bản mobile dùng tiền tố testid "m-". */}
        <details className="lg:hidden" data-testid="checkout-summary-mobile">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-[3px] border border-line bg-cream-50 px-4 text-sm font-bold text-ink [&::-webkit-details-marker]:hidden">
            <span>Tóm tắt đơn hàng</span>
            <span data-testid="m-checkout-total">{formatVND(mobileSummaryTotal)}</span>
          </summary>
          <div className="mt-3">
            <OrderSummary
              cart={cart}
              zones={zones}
              zoneId={v.zoneId}
              methodId={v.deliveryMethod}
              idPrefix="m-"
              discount={
                appliedVoucher
                  ? { code: appliedVoucher.code, amount: appliedVoucher.discount }
                  : undefined
              }
            />
          </div>
        </details>
        <div className="hidden lg:block">
          <OrderSummary
            cart={cart}
            zones={zones}
            zoneId={v.zoneId}
            methodId={v.deliveryMethod}
            discount={
              appliedVoucher
                ? { code: appliedVoucher.code, amount: appliedVoucher.discount }
                : undefined
            }
          />
        </div>
      </div>
      <p className="sr-only">
        Giờ làm việc {deliveryConfig.openTime} – {deliveryConfig.closeTime}. Giao trong ngày trước{" "}
        {deliveryConfig.sameDayDeliverBy}.
      </p>
    </form>
  );
}
