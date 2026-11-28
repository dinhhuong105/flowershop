// Nút Duyệt/Từ chối cho sản phẩm đang chờ duyệt, đặt trên trang
// sửa sản phẩm (Ngày 21 A5). Duyệt lẻ MẶC ĐỊNH KHÔNG hiện (phải
// tick "Hiện luôn" mới bán ngay); cả duyệt và từ chối đều có xác
// nhận kèm số lượng (Ngày 22 A1: hộp của ứng dụng, thay hộp thoại
// gốc của trình duyệt). Từ chối = xóa (ghi nhật ký). Sau khi xong,
// quay về danh sách sản phẩm.

"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import {
  approveImportedAction,
  rejectImportedAction,
  type ImportActionState,
} from "@/app/admin/products/import/actions";

export default function ProductReviewActions({
  productId,
  productName,
}: {
  productId: number;
  productName: string;
}) {
  const router = useRouter();
  const [approveState, approveDispatch] = useActionState<ImportActionState, FormData>(
    approveImportedAction,
    { ok: false, error: null, message: null },
  );
  const [rejectState, rejectDispatch] = useActionState<ImportActionState, FormData>(
    rejectImportedAction,
    { ok: false, error: null, message: null },
  );
  const lastHandled = useRef<ImportActionState | null>(null);
  const approveDialogRef = useRef<HTMLDialogElement | null>(null);
  const rejectDialogRef = useRef<HTMLDialogElement | null>(null);
  const approveFormRef = useRef<HTMLFormElement | null>(null);
  const rejectFormRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    const done = approveState.ok ? approveState : rejectState.ok ? rejectState : null;
    if (!done || done === lastHandled.current) return;
    lastHandled.current = done;
    router.push("/admin/products?source=review");
    router.refresh();
  }, [approveState, rejectState, router]);

  const error = approveState.error ?? rejectState.error;
  return (
    <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm font-bold text-amber-800">
        Sản phẩm đang chờ duyệt
      </p>
      <p className="mt-1 text-sm text-slate-600">
        Duyệt hoặc từ chối “{productName}” ngay tại đây, không cần quay
        lại danh sách.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <form
          ref={approveFormRef}
          action={approveDispatch}
          className="flex flex-wrap items-center gap-2"
        >
          <input type="hidden" name="ids" value={productId} />
          <label className="flex min-h-11 items-center gap-1 text-sm font-medium">
            <input type="checkbox" name="alsoShow" className="h-5 w-5 accent-blue-600" />
            Hiện luôn
          </label>
          <button
            type="button"
            onClick={() => approveDialogRef.current?.showModal()}
            className="flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-4 text-sm font-bold text-white transition-opacity hover:opacity-90"
          >
            Duyệt
          </button>
          <ConfirmDialog
            dialogRef={approveDialogRef}
            title="Duyệt 1 sản phẩm này?"
            message="Sản phẩm sẽ hết trạng thái chờ duyệt."
            confirmLabel="Duyệt"
            onConfirm={() => approveFormRef.current?.requestSubmit()}
          />
        </form>
        <form
          ref={rejectFormRef}
          action={rejectDispatch}
        >
          <input type="hidden" name="id" value={productId} />
          <button
            type="button"
            onClick={() => rejectDialogRef.current?.showModal()}
            className="flex min-h-11 items-center justify-center rounded-lg border border-danger bg-white px-4 text-sm font-bold text-danger transition-colors hover:bg-danger/5"
          >
            Từ chối
          </button>
          <ConfirmDialog
            dialogRef={rejectDialogRef}
            title="Từ chối (xóa) sản phẩm này?"
            message="Sản phẩm sẽ bị xóa khỏi kho và ghi vào nhật ký."
            confirmLabel="Từ chối"
            danger
            onConfirm={() => rejectFormRef.current?.requestSubmit()}
          />
        </form>
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
