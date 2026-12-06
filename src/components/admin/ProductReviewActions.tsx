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
  activationBlocked = false,
}: {
  productId: number;
  productName: string;
  /** Hàng rào Ngày 63 P1: true thì khóa ô "Hiện luôn". */
  activationBlocked?: boolean;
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
  // Nút submit ẩn (Ngày 63 P1): hộp xác nhận gọi .click() lên nút
  // này thay vì form.requestSubmit() — bấm nút submit thật thì React
  // cập nhật state bình thường (mẫu hộp xác nhận ở AdminProductsList).
  const approveSubmitRef = useRef<HTMLButtonElement | null>(null);
  const rejectSubmitRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const done = approveState.ok ? approveState : rejectState.ok ? rejectState : null;
    if (!done || done === lastHandled.current) return;
    lastHandled.current = done;
    // Chỉ push (không refresh kèm): push đã tải mới trang đích.
    // Lưu ý: điều hướng chính đi từ máy chủ (redirect trong action)
    // vì duyệt xong trang render lại với needsReview=false, hộp này
    // tự biến mất trước khi effect kịp chạy; effect chỉ là dự phòng.
    router.push("/admin/products?source=review");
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
          <input type="hidden" name="redirectTo" value="/admin/products?source=review" />
          <label className="flex min-h-11 items-center gap-1 text-sm font-medium">
            <input type="checkbox" name="alsoShow" disabled={activationBlocked} className="h-5 w-5 accent-blue-600" />
            Hiện luôn
            {activationBlocked ? " — đang bị chặn bởi mục đang hoãn" : ""}
          </label>
          <button
            type="button"
            onClick={() => approveDialogRef.current?.showModal()}
            className="flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-4 text-sm font-bold text-white transition-opacity hover:opacity-90"
          >
            Duyệt
          </button>
          <button
            type="submit"
            ref={approveSubmitRef}
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
          />
          <ConfirmDialog
            dialogRef={approveDialogRef}
            title="Duyệt 1 sản phẩm này?"
            message="Sản phẩm sẽ hết trạng thái chờ duyệt."
            confirmLabel="Duyệt"
            onConfirm={() => approveSubmitRef.current?.click()}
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
          <button
            type="submit"
            ref={rejectSubmitRef}
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
          />
          <ConfirmDialog
            dialogRef={rejectDialogRef}
            title="Từ chối (xóa) sản phẩm này?"
            message="Sản phẩm sẽ bị xóa khỏi kho và ghi vào nhật ký."
            confirmLabel="Từ chối"
            danger
            onConfirm={() => rejectSubmitRef.current?.click()}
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
