// Công tắc nhanh "Nổi bật" của danh mục (Ngày 21 B1) — mẫu
// ToggleActiveButton: bấm một cái là đổi luôn, không hộp xác nhận;
// xong hiện toast "Đã đặt nổi bật · Hoàn tác" (5 giây) — bấm Hoàn
// tác gọi lại action với giá trị cũ. Toast dùng cơ chế có sẵn
// (sự kiện `admin:toast`, xem Toast.tsx).

"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import AdminIconButton, { StarFilledIcon, StarIcon } from "@/components/admin/AdminIconButton";
import {
  toggleCategoryFeaturedAction,
  type ToggleCategoryFeaturedState,
} from "@/app/actions/admin";
import type { AdminToastDetail } from "@/lib/admin/toggle-toast";

function featuredToastMessage(wasFeatured: boolean): string {
  return wasFeatured ? "Đã bỏ nổi bật danh mục" : "Đã đặt nổi bật danh mục";
}

export default function ToggleFeaturedButton({
  categoryId,
  categoryName,
  isFeatured,
}: {
  categoryId: number;
  categoryName: string;
  isFeatured: boolean;
}) {
  const router = useRouter();
  const [state, dispatch] = useActionState<ToggleCategoryFeaturedState, FormData>(
    toggleCategoryFeaturedAction,
    { ok: false, error: null },
  );
  const submittedWasFeatured = useRef<boolean | null>(null);
  const lastToasted = useRef<ToggleCategoryFeaturedState | null>(null);

  useEffect(() => {
    if (!state.ok || state === lastToasted.current) return;
    lastToasted.current = state;
    router.refresh();
    const wasFeatured = submittedWasFeatured.current ?? isFeatured;
    submittedWasFeatured.current = null;
    const undo = async () => {
      const formData = new FormData();
      formData.set("categoryId", String(categoryId));
      formData.set("isFeatured", String(wasFeatured));
      const result = await toggleCategoryFeaturedAction(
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
  }, [state, isFeatured, categoryId, router]);

  // Delta A2: nhãn kèm tên danh mục; sao tô đặc khi bật, chỉ viền
  // khi tắt; aria-pressed; màu vàng đậm khi bật để tương phản AA.
  const label = isFeatured
    ? `Bỏ nổi bật ${categoryName}`
    : `Đánh dấu nổi bật ${categoryName}`;
  return (
    <div>
      <form
        action={dispatch}
        onSubmit={() => {
          submittedWasFeatured.current = isFeatured;
        }}
      >
        <input type="hidden" name="categoryId" value={categoryId} />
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
