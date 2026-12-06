// Form tra cứu đơn hàng (Ngày 57 A) — dùng useActionState với
// Server Action lookupOrderAction; tắt JS vẫn tra cứu được vì form
// thường cũng gửi về cùng action. Kết quả chỉ hiện thông tin công
// khai của đơn (trạng thái, ngày giao, khu vực, tổng tiền, sản phẩm);
// không bao giờ hiện địa chỉ, SĐT, email hay ghi chú.

"use client";

import { useActionState } from "react";
import { formatVND } from "@/lib/format";
import {
  lookupOrderAction,
} from "@/app/actions/order-lookup";
import { initialLookupState } from "@/lib/order-lookup-state";

function formatVnDate(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export default function OrderLookupForm() {
  const [state, formAction, isPending] = useActionState(
    lookupOrderAction,
    initialLookupState,
  );
  const r = state.result;
  return (
    <div>
      <form action={formAction} className="mt-6 space-y-4">
        <div>
          <label htmlFor="field-code" className="block text-sm font-bold text-ink">
            Mã đơn hàng
          </label>
          <input
            id="field-code"
            name="code"
            defaultValue={state.values.code}
            placeholder="Ví dụ: A1B2C3D4E5"
            autoComplete="off"
            className="mt-1 w-full rounded-[3px] border border-line bg-white px-3 py-2 text-ink"
          />
        </div>
        <div>
          <label htmlFor="field-phone" className="block text-sm font-bold text-ink">
            Số điện thoại đặt hàng (người đặt hoặc người nhận)
          </label>
          <input
            id="field-phone"
            name="phone"
            type="tel"
            defaultValue={state.values.phone}
            placeholder="Ví dụ: 0901234567"
            autoComplete="tel"
            className="mt-1 w-full rounded-[3px] border border-line bg-white px-3 py-2 text-ink"
          />
        </div>
        {state.error ? (
          <p role="alert" className="text-sm font-bold text-red-700">
            {state.error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={isPending}
          className="min-h-11 rounded-[3px] bg-ink px-6 py-2 font-bold text-white disabled:opacity-60"
        >
          {isPending ? "Đang tra cứu…" : "Tra cứu đơn hàng"}
        </button>
      </form>

      {r ? (
        <section
          aria-label="Kết quả tra cứu"
          data-testid="lookup-result"
          className="mt-8 rounded-[3px] border border-line bg-cream-50 p-5"
        >
          <h2 className="text-xl text-ink">Đơn hàng {r.code}</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-ink-soft">Trạng thái</dt>
              <dd data-testid="lookup-status" className="font-bold text-ink">
                {r.statusLabel}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-soft">Ngày đặt</dt>
              <dd className="font-bold text-ink">{formatVnDate(r.createdAt)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-soft">Ngày giao</dt>
              <dd className="font-bold text-ink">
                {formatVnDate(r.deliveryDate)} ({r.deliverySlot})
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-soft">Khu vực giao</dt>
              <dd className="font-bold text-ink">{r.area}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-soft">Người nhận</dt>
              <dd className="font-bold text-ink">{r.receiverNameMasked}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-soft">Sản phẩm</dt>
              <dd className="text-right font-bold text-ink">{r.itemsSummary}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-line pt-3 text-base">
              <dt className="font-bold text-ink">Tổng tiền</dt>
              <dd data-testid="lookup-total" className="font-bold text-ink">
                {formatVND(r.total)}
              </dd>
            </div>
          </dl>
          {r.paymentMethod === "BANK_TRANSFER" && r.paymentStatus === "UNPAID" ? (
            <p className="mt-4 text-sm text-ink-soft">
              Đơn chuyển khoản chưa được xác nhận thanh toán — shop sẽ liên hệ để xác nhận.
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
