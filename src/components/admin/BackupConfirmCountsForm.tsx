// Nút "Xác nhận số liệu giảm là đúng" (Ngày 29 A): mở khóa trạng
// thái "đang tạm giữ bản cũ" sau khi nhập lại mật khẩu quản trị (và
// mã TOTP khi 2FA đang bật) — mẫu như BackupDownloadForm. Mật khẩu
// bị xóa khỏi state sau mỗi lần gửi (đúng hay sai). Thành công thì
// tải lại trang để mục cảnh báo biến mất.

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function BackupConfirmCountsForm({
  totpRequired,
  holdAt,
}: {
  totpRequired: boolean;
  /** Ngày 30 A: hold.at lúc trang tải — gửi kèm để server kiểm trạng thái giữ có đổi không. */
  holdAt: string;
}) {
  const router = useRouter();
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
      const res = await fetch("/api/admin/backup/confirm-counts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password,
          totpCode: totpRequired ? totpCode : undefined,
          holdAt,
        }),
      });
      if (!res.ok) {
        setError((await res.text()) || "Không xác nhận được, thử lại sau.");
        setPassword("");
        return;
      }
      setDone("Đã xác nhận số liệu giảm là đúng — lần sao lưu sau sẽ dọn các bản cũ lại bình thường.");
      router.refresh();
    } catch {
      setError("Không kết nối được máy chủ, thử lại sau.");
    } finally {
      setPassword("");
      setTotpCode("");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4">
      <div>
        <label htmlFor="backup-confirm-password" className="block text-sm font-semibold text-slate-900">
          Mật khẩu quản trị
        </label>
        <input
          id="backup-confirm-password"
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
          <label htmlFor="backup-confirm-totp" className="block text-sm font-semibold text-slate-900">
            Mã xác thực hai bước (6 số)
          </label>
          <input
            id="backup-confirm-totp"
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
      {done !== "" ? (
        <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
          {done}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy}
        className="flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-6 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
      >
        {busy ? "Đang xác nhận…" : "Xác nhận số liệu giảm là đúng"}
      </button>
    </form>
  );
}
