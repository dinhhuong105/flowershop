// Hộp thoại xuất CSV đơn hàng (Ngày 25 C): mỗi lần xuất phải nhập
// lại mật khẩu admin (và mã TOTP khi 2FA đang bật). Tệp mặc định chỉ
// 8 cột cần thiết; tick "Gồm thông tin liên hệ" mới thêm SĐT + địa
// chỉ người nhận. Khoảng ngày tạo bắt buộc, tối đa 90 ngày, tối đa
// 5.000 dòng (delta B1 + fixup Ngày 25: dòng giới hạn 5.000 thêm sau
// verdict Claude 30/11).
// Dùng <dialog> gốc (mẫu ConfirmDialog Ngày 22 A1): showModal khóa
// cuộn nền + Esc đóng; mật khẩu bị xóa khỏi state sau mỗi lần gửi
// (đúng hay sai).

"use client";

import { useRef, useState } from "react";

export type ExportOrdersFilters = {
  tab: string;
  q: string;
  payment: string;
  method: string;
  exclude: string;
  date: string;
  overdue: boolean;
};

export default function ExportOrdersDialog({
  filters,
  totpRequired,
  defaultFrom,
  defaultTo,
}: {
  filters: ExportOrdersFilters;
  totpRequired: boolean;
  defaultFrom: string;
  defaultTo: string;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [includeContact, setIncludeContact] = useState(false);
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setDone("");
    try {
      const res = await fetch("/api/admin/orders/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password,
          totpCode: totpRequired ? totpCode : undefined,
          includeContact,
          from,
          to,
          tab: filters.tab,
          q: filters.q,
          payment: filters.payment,
          method: filters.method,
          exclude: filters.exclude,
          date: filters.date,
          overdue: filters.overdue,
        }),
      });
      if (!res.ok) {
        setError((await res.text()) || "Không xuất được tệp, thử lại sau.");
        setPassword("");
        return;
      }
      const blob = await res.blob();
      const disposition = res.headers.get("content-disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const filename = match ? match[1] : "don-hang.csv";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setDone(`Đã tải ${filename}.`);
      dialogRef.current?.close();
    } catch {
      setError("Không kết nối được máy chủ, thử lại sau.");
    } finally {
      setPassword("");
      setTotpCode("");
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        data-testid="export-orders-csv"
        onClick={() => {
          setError("");
          setDone("");
          dialogRef.current?.showModal();
        }}
        className="inline-flex min-h-11 items-center justify-center rounded-lg border border-blue-600 bg-white px-5 text-sm font-bold text-blue-600 transition-colors hover:bg-blue-600/5"
      >
        Xuất CSV
      </button>
      {done !== "" ? (
        <span role="status" className="text-xs font-semibold text-green-800">
          {done}
        </span>
      ) : null}
      <dialog
        ref={dialogRef}
        aria-label="Xuất CSV đơn hàng"
        className="m-auto w-[calc(100vw-2rem)] max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-[0_24px_64px_rgba(15,30,51,0.35)] backdrop:bg-black/40"
      >
        <p className="text-base font-bold text-slate-900">Xuất CSV đơn hàng</p>
        <p className="mt-1 text-sm text-slate-600">
          Mỗi lần xuất cần nhập lại mật khẩu quản trị
          {totpRequired ? " và mã xác thực hai bước" : ""}. Tệp mặc định không gồm SĐT và địa
          chỉ khách hàng.
        </p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="export-from" className="block text-sm font-semibold text-slate-900">
                Từ ngày
              </label>
              <input
                id="export-from"
                type="date"
                required
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="export-to" className="block text-sm font-semibold text-slate-900">
                Đến ngày
              </label>
              <input
                id="export-to"
                type="date"
                required
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>
          <p className="text-xs text-slate-500">Khoảng ngày tạo, tối đa 90 ngày; tối đa 5.000 dòng.</p>
          <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-900">
            <input
              type="checkbox"
              checked={includeContact}
              onChange={(e) => setIncludeContact(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-blue-600"
            />
            <span>
              Gồm thông tin liên hệ (SĐT + địa chỉ người nhận)
              <span className="block text-xs text-slate-500">
                Không tick thì tệp chỉ có mã đơn, ngày, trạng thái, phương thức, tổng tiền, tên
                người nhận và khu vực.
              </span>
            </span>
          </label>
          <div>
            <label htmlFor="export-password" className="block text-sm font-semibold text-slate-900">
              Mật khẩu quản trị
            </label>
            <input
              id="export-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          {totpRequired ? (
            <div>
              <label htmlFor="export-totp" className="block text-sm font-semibold text-slate-900">
                Mã xác thực hai bước (6 số)
              </label>
              <input
                id="export-totp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                maxLength={6}
                placeholder="123456"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          ) : null}
          {error !== "" ? (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={busy}
              className="flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-6 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {busy ? "Đang xuất…" : "Xuất CSV"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => dialogRef.current?.close()}
              className="flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-5 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-100"
            >
              Hủy
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
