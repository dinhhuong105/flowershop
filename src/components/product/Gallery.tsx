"use client";

import { useState } from "react";
import Image from "next/image";
import { siteConfig } from "@/config/site";
import { thumbUrl } from "@/lib/image-urls";

// Thư viện ảnh trang chi tiết (mục 5.2 đặc tả Ngày 4 + Ngày 22 C1):
// ảnh chính tỉ lệ cố định 4/5 (chống CLS), ảnh đầu `priority`, dải
// ảnh nhỏ tối đa 8 — bấm/Enter đổi ảnh, `aria-current` cho ảnh đang
// chọn, phím mũi tên trái/phải chuyển ảnh, mobile cuộn ngang có
// scroll-snap (không thêm thư viện). Tên truy cập của ảnh = tên sản
// phẩm (+ số thứ tự). Không có ảnh thì dùng ảnh mẫu hiện có. Hover
// desktop phóng 1.8x theo vị trí con trỏ (giữ từ Ngày 4).
export default function Gallery({
  images,
  name,
  isFastDelivery,
  discountPercent,
}: {
  images: string[];
  name: string;
  isFastDelivery: boolean;
  discountPercent: number | null;
}) {
  // Tối đa 8 ảnh nhỏ (Ngày 22 C1) — sản phẩm có hơn 8 ảnh chỉ hiện 8 đầu.
  const shown = images.slice(0, 8);
  const [active, setActive] = useState(0);
  const [origin, setOrigin] = useState("50% 50%");
  const main = shown[active] ?? "/images/placeholder.svg";
  const total = shown.length > 0 ? shown.length : 1;

  const onMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    setOrigin(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  };

  const onStripKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (shown.length < 2) return;
    event.preventDefault();
    const next =
      event.key === "ArrowRight"
        ? (active + 1) % shown.length
        : (active - 1 + shown.length) % shown.length;
    setActive(next);
    // Đưa tiêu điểm theo ảnh mới để lần bấm mũi tên sau vẫn đúng.
    const btn = event.currentTarget.querySelectorAll("button")[next];
    (btn as HTMLElement | undefined)?.focus();
  };

  return (
    // min-w-0: dải thumbnail (8 ảnh shrink-0) không được đẩy cột
    // grid rộng hơn màn hình mobile (lỗi min-content của grid).
    <div className="min-w-0">
      <div
        className="group relative aspect-[4/5] w-full overflow-hidden rounded-[3px] border border-line bg-cream-100"
        onMouseMove={onMouseMove}
        onMouseLeave={() => setOrigin("50% 50%")}
      >
        <Image
          key={active}
          src={main}
          alt={total > 1 ? `${name} — ảnh ${active + 1} trên ${total}` : name}
          width={800}
          height={1000}
          sizes="(max-width: 768px) 100vw, 800px"
          decoding="async"
          priority
          unoptimized
          style={{ transformOrigin: origin }}
          className="h-full w-full animate-[fade-in_250ms_ease-out_both] object-cover transition-transform duration-300 ease-out group-hover:scale-[1.8]"
        />
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1">
          {isFastDelivery ? (
            <span className="rounded-[2px] bg-green-900 px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
              {siteConfig.fastDeliveryLabel}
            </span>
          ) : null}
          {discountPercent !== null ? (
            <span className="rounded-[2px] bg-danger px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
              -{discountPercent}%
            </span>
          ) : null}
        </div>
      </div>
      {shown.length >= 2 ? (
        <div
          className="mt-3 flex gap-2 overflow-x-auto pb-1 snap-x snap-mandatory"
          role="group"
          aria-label="Ảnh sản phẩm"
          onKeyDown={onStripKeyDown}
        >
          {shown.map((src, i) => (
            <button
              key={`${src}-${i}`}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`${name} — ảnh ${i + 1} trên ${total}`}
              aria-current={i === active ? "true" : undefined}
              className={`h-20 w-16 shrink-0 snap-start overflow-hidden rounded-[3px] border transition-all duration-150 ${
                i === active
                  ? "border-green-800 ring-2 ring-green-800/30"
                  : "border-line opacity-70 hover:opacity-100"
              }`}
            >
              <Image
                src={thumbUrl(src)}
                alt=""
                width={96}
                height={120}
                sizes="96px"
                decoding="async"
                loading="lazy"
                unoptimized
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
