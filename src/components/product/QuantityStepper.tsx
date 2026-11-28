"use client";

import { useState } from "react";
import { MAX_QTY } from "@/config/cart";

// Bộ chọn số lượng trang chi tiết (mục 5.2 đặc tả Ngày 4 + Ngày 22
// C2): nút −/+ kẹp 1..max, ô nhập số thật (gõ số + phím mũi tên bàn
// phím), kẹp lại khi rời ô. Giá trị mang theo form qua chính ô nhập
// `quantity`; nút −/+ là type="button" nên không submit form. Trang
// chi tiết dùng max=10 (đặc tả C2); nơi khác mặc định MAX_QTY (20).
// Khi tắt JS: số lượng cố định 1, nút "Thêm vào giỏ" vẫn submit được.
export default function QuantityStepper({
  name = "quantity",
  defaultValue = 1,
  disabled = false,
  max = MAX_QTY,
}: {
  name?: string;
  defaultValue?: number;
  disabled?: boolean;
  max?: number;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(1, Math.floor(n)));
  const [qty, setQty] = useState(() => clamp(defaultValue));
  // Chuỗi đang gõ (cho phép xóa tạm ô rồi gõ lại mà không bị nhảy
  // về 1 giữa chừng); kẹp lại khi rời ô (onBlur) hoặc bấm −/+.
  const [text, setText] = useState(() => String(clamp(defaultValue)));

  const commit = (raw: string) => {
    const n = Number.parseInt(raw, 10);
    const next = Number.isNaN(n) ? 1 : clamp(n);
    setQty(next);
    setText(String(next));
  };
  const dec = () => {
    const next = Math.max(1, qty - 1);
    setQty(next);
    setText(String(next));
  };
  const inc = () => {
    const next = Math.min(max, qty + 1);
    setQty(next);
    setText(String(next));
  };
  const buttonClass =
    "flex h-11 w-11 items-center justify-center border border-line bg-white text-lg text-ink transition-all duration-150 hover:border-green-800 hover:text-green-800 active:scale-[0.9] disabled:pointer-events-none disabled:opacity-40";
  return (
    <div className="flex items-stretch">
      <button
        type="button"
        aria-label="Giảm số lượng"
        onClick={dec}
        disabled={disabled || qty <= 1}
        className={`${buttonClass} rounded-l-[3px]`}
      >
        −
      </button>
      <input
        type="number"
        name={name}
        aria-label="Số lượng"
        aria-live="polite"
        min={1}
        max={max}
        inputMode="numeric"
        value={text}
        disabled={disabled}
        onChange={(e) => setText(e.target.value.replace(/[^0-9]/g, ""))}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className="h-11 w-16 border-y border-line bg-white text-center text-base font-semibold text-ink outline-none focus:border-green-800 disabled:opacity-40"
      />
      <button
        type="button"
        aria-label="Tăng số lượng"
        onClick={inc}
        disabled={disabled || qty >= max}
        className={`${buttonClass} rounded-r-[3px]`}
      >
        +
      </button>
    </div>
  );
}
