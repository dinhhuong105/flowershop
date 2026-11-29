// Trang lỗi cho nhóm route admin (Ngày 22 A1): thay trang trắng
// "Application error" bằng thông báo thân thiện + nút "Thử lại" +
// mã digest. Ghi log đã làm sạch: chỉ mã digest, KHÔNG ghi
// message/stack (có thể chứa PII hoặc đường dẫn nội bộ).

"use client";

import { useEffect } from "react";
import { isVersionSkewError, shouldAutoReloadForSkew } from "@/lib/version-skew";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // Lệch phiên bản (Ngày 24 A4): trang đã tải cũ, deploy mới đã thay
  // Server Action/chunk — tự tải lại MỘT lần (đánh dấu
  // sessionStorage), không lặp vô hạn.
  const isSkew = isVersionSkewError(error);
  useEffect(() => {
    console.error("[admin-error]", error.digest ?? "khong-co-ma");
  }, [error.digest]);
  useEffect(() => {
    if (isSkew && !shouldAutoReloadForSkew()) {
      window.location.reload();
    }
  }, [isSkew]);

  if (isSkew) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Trang đã được cập nhật</h1>
        <p className="mt-2 text-sm text-slate-600">
          Trang đã được cập nhật, vui lòng tải lại để dùng phiên bản mới nhất.
        </p>
        {error.digest ? (
          <p className="mt-4 text-sm text-slate-500">
            Mã lỗi: <code className="rounded bg-slate-100 px-2 py-1">{error.digest}</code>
          </p>
        ) : null}
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-6 text-sm font-bold text-white transition-opacity hover:opacity-90"
        >
          Tải lại
        </button>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-3 block w-full text-center text-sm font-semibold text-blue-600 hover:underline"
        >
          Thử lại không tải lại trang
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-slate-900">
        Có lỗi xảy ra trong trang quản trị
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Trang này tạm thời không tải được. Vui lòng thử lại, nếu vẫn
        lỗi thì báo cho quản trị viên kèm mã bên dưới.
      </p>
      {error.digest ? (
        <p className="mt-4 text-sm text-slate-500">
          Mã lỗi: <code className="rounded bg-slate-100 px-2 py-1">{error.digest}</code>
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => reset()}
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-6 text-sm font-bold text-white transition-opacity hover:opacity-90"
      >
        Thử lại
      </button>
    </div>
  );
}
