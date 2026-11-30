// Biểu mẫu Thông báo email (Ngày 26 Phần C): công tắc, email chủ
// shop, xác nhận khách, nút gửi thử (5 lần/giờ), danh sách 50 email
// gần nhất (địa chỉ đã che) kèm nút gửi lại cho hàng FAILED.
// Mẫu theo TelegramSettingsForm (dispatch trực tiếp để React không
// reset checkbox sau mỗi lần useActionState hoàn tất).
"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  resendOutboxEmailAction,
  saveNotifySettingsAction,
  sendNotifyTestAction,
  type NotifyTestState,
  type OutboxResendState,
} from "@/app/admin/settings/actions";
import {
  initialSettingsFormState,
  type SettingsFormState,
} from "@/lib/admin/settings-form-state";
import { formatVnDateTime } from "@/lib/vn-datetime";

const inputClass =
  "mt-1 block w-full min-h-11 rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-900";
const labelClass = "block text-sm font-semibold text-slate-900";

export type OutboxRowView = {
  id: number;
  kind: string;
  toAddressMasked: string;
  subject: string;
  status: string;
  attempts: number;
  lastError: string | null;
  createdAt: string;
};

const KIND_LABEL: Record<string, string> = {
  OWNER_NEW_ORDER: "Báo chủ shop",
  CUSTOMER_CONFIRMATION: "Xác nhận khách",
  TEST: "Email thử",
};

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Đang chờ",
  SENT: "Đã gửi",
  FAILED: "Lỗi",
};

function OutboxResendButton({ outboxId }: { outboxId: number }) {
  const [state, dispatch] = useActionState<OutboxResendState, FormData>(resendOutboxEmailAction, {
    ok: false,
    message: "",
  });
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <form action={dispatch}>
        <input type="hidden" name="outboxId" value={outboxId} />
        <button
          type="submit"
          className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 transition-opacity hover:opacity-80"
        >
          Gửi lại
        </button>
      </form>
      {state.message ? (
        <span role={state.ok ? "status" : "alert"} className="text-xs font-medium text-slate-600">
          {state.message}
        </span>
      ) : null}
    </span>
  );
}

export default function NotifySettingsForm({
  initial,
  envStatus,
  outbox,
}: {
  initial: {
    notifyEnabled: boolean;
    notifyOwnerEmail: string;
    notifySendCustomerConfirmation: boolean;
  };
  envStatus: { smtpUrlSet: boolean; emailFromSet: boolean; configured: boolean };
  outbox: OutboxRowView[];
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, dispatch] = useActionState<SettingsFormState, FormData>(
    saveNotifySettingsAction,
    initialSettingsFormState,
  );
  const [testState, testDispatch] = useActionState<NotifyTestState, FormData>(
    sendNotifyTestAction,
    { ok: false, message: "" },
  );
  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state.ok, router]);

  const err = (field: keyof SettingsFormState["errors"]) => state.errors[field] ?? null;

  function fieldError(field: keyof SettingsFormState["errors"]) {
    const message = err(field);
    if (!message) return null;
    return (
      <p id={`${field}-error`} role="alert" className="mt-1 text-sm font-medium text-danger">
        {message}
      </p>
    );
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = formRef.current;
    if (!form) return;
    if (!form.reportValidity()) return;
    dispatch(new FormData(form));
  }

  return (
    <div className="space-y-5">
      <form ref={formRef} onSubmit={handleSubmit} className="space-y-5">
        {state.message ? (
          <p
            role={state.ok ? "status" : "alert"}
            className={
              state.ok
                ? "rounded-lg border border-green-800/40 bg-green-800/5 px-4 py-3 text-sm font-medium text-green-800"
                : "rounded-lg border border-danger/40 bg-danger/5 px-4 py-3 text-sm font-medium text-danger"
            }
          >
            {state.message}
          </p>
        ) : null}

        <section
          aria-label="Cài đặt thông báo email"
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
        >
          <p className="text-sm text-slate-900">
            Trạng thái cấu hình môi trường:{" "}
            <strong>
              {envStatus.configured
                ? "Đã cấu hình"
                : "Chưa cấu hình"}
            </strong>
            {!envStatus.configured ? (
              <span className="text-slate-500">
                {" "}
                — SMTP_URL: {envStatus.smtpUrlSet ? "đã đặt" : "chưa đặt"}; EMAIL_FROM:{" "}
                {envStatus.emailFromSet ? "đã đặt" : "chưa đặt"}. Đặt hai biến này trong biến môi
                trường trên Vercel (SMTP_URL dạng smtps://người-dùng:mật-khẩu@máy-chủ:465, dùng
                mật khẩu ứng dụng Gmail).
              </span>
            ) : null}
          </p>
          {!envStatus.configured && initial.notifyEnabled ? (
            <p role="alert" className="text-sm font-medium text-danger">
              Thông báo đang bật nhưng chưa cấu hình SMTP nên chưa gửi được email nào.
            </p>
          ) : null}

          <div className="flex items-center gap-3">
            <input
              id="nt-notifyEnabled"
              name="notifyEnabled"
              type="checkbox"
              defaultChecked={initial.notifyEnabled}
              className="h-5 w-5 shrink-0 accent-blue-600"
            />
            <label htmlFor="nt-notifyEnabled" className="text-sm font-semibold text-slate-900">
              Bật thông báo email cho đơn mới
            </label>
          </div>
          <p className="-mt-2 text-sm text-slate-600">
            Tắt (mặc định) thì đơn mới không gửi email nào, hành vi đặt hàng không đổi.
          </p>

          <div>
            <label htmlFor="nt-notifyOwnerEmail" className={labelClass}>
              Email chủ shop nhận báo đơn mới
            </label>
            <input
              id="nt-notifyOwnerEmail"
              name="notifyOwnerEmail"
              type="email"
              autoComplete="off"
              defaultValue={initial.notifyOwnerEmail}
              aria-invalid={err("notifyOwnerEmail") ? true : undefined}
              aria-describedby={err("notifyOwnerEmail") ? "notifyOwnerEmail-error" : undefined}
              placeholder="Ví dụ: shop@example.com"
              className={inputClass}
            />
            {fieldError("notifyOwnerEmail")}
            <p className="mt-1 text-sm text-slate-500">
              Email báo đơn chỉ có mã đơn, số sản phẩm, tổng tiền, ngày giờ giao, khu vực và
              phương thức thanh toán — không có tên, số điện thoại hay địa chỉ của khách.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <input
              id="nt-notifySendCustomerConfirmation"
              name="notifySendCustomerConfirmation"
              type="checkbox"
              defaultChecked={initial.notifySendCustomerConfirmation}
              className="h-5 w-5 shrink-0 accent-blue-600"
            />
            <label
              htmlFor="nt-notifySendCustomerConfirmation"
              className="text-sm font-semibold text-slate-900"
            >
              Gửi email xác nhận cho khách (khi khách có nhập email)
            </label>
          </div>
          <p className="-mt-2 text-sm text-slate-600">
            Mỗi đơn chỉ gửi một lần. Email khách chỉ có mã đơn, tổng tiền, ngày giao, liên kết tra
            cứu và hotline — không có địa chỉ giao hay số điện thoại đầy đủ.
          </p>
        </section>

        <button
          type="submit"
          className="flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-5 text-sm font-bold text-white transition-opacity hover:opacity-90"
        >
          Lưu cài đặt thông báo email
        </button>
      </form>

      <form action={testDispatch} className="space-y-3">
        {testState.message ? (
          <p
            role={testState.ok ? "status" : "alert"}
            className={
              testState.ok
                ? "rounded-lg border border-green-800/40 bg-green-800/5 px-4 py-3 text-sm font-medium text-green-800"
                : "rounded-lg border border-danger/40 bg-danger/5 px-4 py-3 text-sm font-medium text-danger"
            }
          >
            {testState.message}
          </p>
        ) : null}
        <button
          type="submit"
          className="flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-900 transition-opacity hover:opacity-80"
        >
          Gửi email thử
        </button>
        <p className="text-sm text-slate-600">
          Gửi 1 email thử tới email chủ shop đã lưu (tối đa 5 lần/giờ). Nếu chưa cấu hình SMTP
          hoặc chưa nhập email chủ shop, nút sẽ báo rõ lý do thay vì gửi.
        </p>
      </form>

      <section
        aria-label="Email gần đây"
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
      >
        <h2 className="text-lg font-bold text-slate-900">Email gần đây (tối đa 50)</h2>
        {outbox.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có email nào trong hàng đợi.</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {outbox.map((row) => (
              <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {KIND_LABEL[row.kind] ?? row.kind} — {STATUS_LABEL[row.status] ?? row.status}
                  </p>
                  <p className="mt-0.5 break-words text-sm text-slate-600">
                    Tới: {row.toAddressMasked} · {row.subject}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatVnDateTime(new Date(row.createdAt))}
                    {row.attempts > 0 ? ` · đã thử ${row.attempts} lần` : ""}
                    {row.lastError ? ` · ${row.lastError}` : ""}
                  </p>
                </div>
                {row.status === "FAILED" ? <OutboxResendButton outboxId={row.id} /> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
