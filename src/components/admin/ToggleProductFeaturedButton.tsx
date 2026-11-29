// Công tắc nhanh "Nổi bật" của sản phẩm (Ngày 24 A2) — mẫu
// ToggleFeaturedButton của danh mục: bấm một cái là đổi luôn, không
// hộp xác nhận; xong hiện toast "Đã đặt nổi bật · Hoàn tác" (5 giây)
// — bấm Hoàn tác gọi lại action với giá trị cũ. Toast dùng cơ chế có
// sẵn (sự kiện `admin:toast`, xem Toast.tsx). Nút mang aria-pressed
// để trình đọc màn hình biết trạng thái.

"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import AdminIconButton, { StarFilledIcon, StarIcon } from "@/components/admin/AdminIconButton";
import {
  toggleProductFeaturedAction,
  type ToggleProductFeaturedState,
} from "@/app/actions/admin";
import type { AdminToastDetail } from "@/lib/admin/toggle-toast";

function featuredToastMessage(wasFeatured: boolean): string {
  return wasFeatured ? "Đã bỏ nổi bật sản phẩm" : "Đã đặt nổi bật sản phẩm";
}

export default function ToggleProductFeaturedButton({
  productId,
  productName,
  isFeatured,
}: {
  productId: number;
  productName: string;
  isFeatured: boolean;
}) {
  const router = useRouter();
  const [state, dispatch] = useActionState<ToggleProductFeaturedState, FormData>(
    toggleProductFeaturedAction,
    { ok: false, error: null },
  );
  const submittedWasFeatured = useRef<boolean | null>(null);
  const lastToasted = useRef<ToggleProductFeaturedState | null>(null);

  useEffect(() => {
    if (!state.ok || state === lastToasted.current) return;
    lastToasted.current = state;
    router.refresh();
    const wasFeatured = submittedWasFeatured.current ?? isFeatured;
    submittedWasFeatured.current = null;
    const undo = async () => {
      const formData = new FormData();
      formData.set("productId", String(productId));
      formData.set("isFeatured", String(wasFeatured));
      const result = await toggleProductFeaturedAction(
        { ok: false, error: null },
        formData,
      );
      if (result.ok) {
        router.refresh();
        window.dispatchEvent(
          new CustomEvent<AdminToastDetail>("admin:toast", {
            detail: {
              message: featuredToastMessage(!wasFeatured),
              durationMs: 5000,
            },
          }),
        );
      } else {
        window.dispatchEvent(
          new CustomEvent<AdminToastDetail>("admin:toast", {
            detail: {
              message: result.error ?? "Không hoàn tác được.",
              tone: "error",
              durationMs: 5000,
            },
          }),
        );
      }
    };
    window.dispatchEvent(
      new CustomEvent<AdminToastDetail>("admin:toast", {
        detail: {
          message: featuredToastMessage(wasFeatured),
          actionLabel: "Hoàn tác",
          durationMs: 5000,
          onAction: undo,
        },
      }),
    );
  }, [state, isFeatured, productId, router]);

  // Delta A2: nhãn kèm tên sản phẩm; sao tô đặc khi bật, chỉ viền
  // khi tắt; màu vàng đậm khi bật để tương phản AA (4,85:1).
  const label = isFeatured
    ? `Bỏ nổi bật ${productName}`
    : `Đánh dấu nổi bật ${productName}`;
  return (
    <div>
      <form
        action={dispatch}
        onSubmit={() => {
          submittedWasFeatured.current = isFeatured;
        }}
      >
        <input type="hidden" name="productId" value={productId} />
        <input type="hidden" name="isFeatured" value={String(!isFeatured)} />
        <AdminIconButton
          type="submit"
          label={label}
          icon={isFeatured ? StarFilledIcon : StarIcon}
          ariaPressed={isFeatured}
          className={
            isFeatured
              ? "border border-gold-500 bg-gold-500/10 text-gold-text hover:bg-gold-500/20"
              : "border border-slate-200 bg-white text-slate-900 hover:border-blue-600 hover:text-blue-600"
          }
        />
      </form>
      {state.error ? (
        <p role="alert" className="mt-1 text-xs font-medium text-danger">
          {state.error}
        </p>
      ) : null}
    </div>
  );
}
