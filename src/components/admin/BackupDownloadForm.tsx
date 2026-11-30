// Nút "Tải bản sao lưu" (Ngày 27 Phần C): form nhập lại mật khẩu
// quản trị (và mã TOTP khi 2FA đang bật) rồi tải bản sao lưu tươi
// từ POST /api/admin/backup/download. Mật khẩu bị xóa khỏi state
// sau mỗi lần gửi (đúng hay sai). Tệp tải về là bản mã hóa — giữ
// khóa BACKUP_ENCRYPTION_KEY cẩn thận, mất khóa là mất mọi bản
// sao lưu.

"use client";

import { useState } from "react";

export default function BackupDownloadForm({ totpRequired }: { totpRequired: boolean }) {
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
      const res = await fetch("/api/admin/backup/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password,
          totpCode: totpRequired ? totpCode : undefined,
        }),
      });
      if (!res.ok) {
        setError((await res.text()) || "Không tải được bản sao lưu, thử lại sau.");
        setPassword("");
        return;
      }
      const blob = await res.blob();
      const disposition = res.headers.get("content-disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const filename = match ? match[1] : "backup.bin";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setDone(`Đã tải ${filename} — cất tệp này ở nơi an toàn, riêng với khóa mã hóa.`);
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
        <label htmlFor="backup-password" className="block text-sm font-semibold text-slate-900">
          Mật khẩu quản trị
        </label>
        <input
          id="backup-password"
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
          <label htmlFor="backup-totp" className="block text-sm font-semibold text-slate-900">
            Mã xác thực hai bước (6 số)
          </label>
          <input
            id="backup-totp"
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
        {busy ? "Đang tạo bản sao lưu…" : "Tải bản sao lưu"}
      </button>
    </form>
  );
}
