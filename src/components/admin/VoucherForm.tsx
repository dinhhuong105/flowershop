// Form tạo/sửa mã giảm giá (Ngày 57 B). Dùng useActionState với
// Server Action create/update — lỗi thì giữ lại giá trị đã nhập.
// Sau khi lưu thành công thì về danh sách (link "Về danh sách").

"use client";

import { useActionState } from "react";
import Link from "next/link";
import type { AdminVoucherState } from "@/app/actions/admin-vouchers";
import type { VoucherFormInput } from "@/lib/admin/vouchers";
import { FieldError, inputClass } from "@/components/checkout/PersonFields";

export default function VoucherForm({
  action,
  initial,
  submitLabel,
}: {
  action: (prevState: AdminVoucherState, formData: FormData) => Promise<AdminVoucherState>;
  initial: VoucherFormInput;
  submitLabel: string;
}) {
  const [state, formAction, isPending] = useActionState<AdminVoucherState, FormData>(action, {
    ok: false,
    fieldErrors: {},
    formError: null,
    values: null,
  });
  const v = state.values ?? initial;
  const errors = state.fieldErrors;
  return (
    <form action={formAction} className="mt-6 max-w-xl space-y-5">
      {state.formError ? (
        <p role="alert" className="rounded-[3px] border border-danger bg-white p-4 font-bold text-danger">
          {state.formError}
        </p>
      ) : null}
      <div>
        <label htmlFor="field-code" className="block text-sm font-semibold text-slate-900">
          Mã giảm giá
        </label>
        <input
          id="field-code"
          name="code"
          defaultValue={v.code}
          placeholder="Ví dụ: SALE10"
          autoComplete="off"
          aria-invalid={!!errors.code}
          className={inputClass(!!errors.code)}
        />
        <FieldError id="error-code" message={errors.code} />
      </div>
      <div>
        <label htmlFor="field-type" className="block text-sm font-semibold text-slate-900">
          Loại giảm
        </label>
        <select id="field-type" name="type" defaultValue={v.type} className={inputClass(false)}>
          <option value="PERCENT">Theo phần trăm (%)</option>
          <option value="FIXED">Số tiền cố định (₫)</option>
        </select>
      </div>
      <div>
        <label htmlFor="field-value" className="block text-sm font-semibold text-slate-900">
          Giá trị giảm
        </label>
        <input
          id="field-value"
          name="value"
          type="number"
          min={1}
          step={1}
          defaultValue={v.value}
          aria-invalid={!!errors.value}
          className={inputClass(!!errors.value)}
        />
        <FieldError id="error-value" message={errors.value} />
      </div>
      <div>
        <label htmlFor="field-minOrder" className="block text-sm font-semibold text-slate-900">
          Đơn tối thiểu (₫, để trống = 0)
        </label>
        <input
          id="field-minOrder"
          name="minOrder"
          type="number"
          min={0}
          step={1000}
          defaultValue={v.minOrder}
          aria-invalid={!!errors.minOrder}
          className={inputClass(!!errors.minOrder)}
        />
        <FieldError id="error-minOrder" message={errors.minOrder} />
      </div>
      <div>
        <label htmlFor="field-maxUses" className="block text-sm font-semibold text-slate-900">
          Giới hạn lượt dùng (để trống = không giới hạn)
        </label>
        <input
          id="field-maxUses"
          name="maxUses"
          type="number"
          min={1}
          step={1}
          defaultValue={v.maxUses}
          aria-invalid={!!errors.maxUses}
          className={inputClass(!!errors.maxUses)}
        />
        <FieldError id="error-maxUses" message={errors.maxUses} />
      </div>
      <div>
        <label htmlFor="field-expiresAt" className="block text-sm font-semibold text-slate-900">
          Ngày hết hạn (giờ Việt Nam, để trống = không hết hạn)
        </label>
        <input
          id="field-expiresAt"
          name="expiresAt"
          type="datetime-local"
          defaultValue={state.values ? state.values.expiresAt : initial.expiresAt}
          aria-invalid={!!errors.expiresAt}
          className={inputClass(!!errors.expiresAt)}
        />
        <FieldError id="error-expiresAt" message={errors.expiresAt} />
      </div>
      <div className="flex items-center gap-2">
        <input
          id="field-isActive"
          name="isActive"
          type="checkbox"
          defaultChecked={v.isActive}
          className="h-5 w-5"
        />
        <label htmlFor="field-isActive" className="text-sm font-semibold text-slate-900">
          Đang bật (khách dùng được ngay)
        </label>
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-5 text-sm font-bold text-white disabled:opacity-60"
        >
          {isPending ? "Đang lưu…" : submitLabel}
        </button>
        <Link
          href="/admin/vouchers"
          className="flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-bold text-slate-900"
        >
          Về danh sách
        </Link>
      </div>
      {state.ok ? (
        <p role="status" className="font-bold text-green-800">
          Đã lưu mã giảm giá.{" "}
          <Link href="/admin/vouchers" className="underline">
            Về danh sách →
          </Link>
        </p>
      ) : null}
    </form>
  );
}
