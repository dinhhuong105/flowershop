// Hộp xác nhận của ứng dụng (Ngày 22 A1) — thay hộp thoại gốc của
// trình duyệt ở mọi chỗ (hoàn tác lô, duyệt/từ chối sản phẩm). Cùng kiểu hộp xóa
// danh mục (DeleteCategoryButton): <dialog> căn giữa nhờ m-auto,
// showModal khóa cuộn nền + Esc đóng + trả tiêu điểm về nút đã mở
// (hành vi mặc định của <dialog>), nhãn truy cập qua aria-label.
// Không giữ state mở riêng trong React nên Esc đóng không lệch
// state — dialog tự quản lý trạng thái mở/đóng của nó.

"use client";

import type { RefObject } from "react";

export default function ConfirmDialog({
  dialogRef,
  title,
  message,
  confirmLabel,
  cancelLabel = "Hủy",
  danger = false,
  busy = false,
  onConfirm,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
}) {
  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      className="m-auto w-[calc(100vw-2rem)] max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-[0_24px_64px_rgba(15,30,51,0.35)] backdrop:bg-black/40"
    >
      <p className="text-base font-bold text-slate-900">{title}</p>
      <p className="mt-2 text-sm text-slate-600">{message}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            dialogRef.current?.close();
            onConfirm();
          }}
          className={
            danger
              ? "flex min-h-11 items-center justify-center rounded-lg bg-danger px-6 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
              : "flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-6 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
          }
        >
          {confirmLabel}
        </button>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          className="flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-5 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-100"
        >
          {cancelLabel}
        </button>
      </div>
    </dialog>
  );
}
