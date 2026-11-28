// Top bar (mục 4.1 phụ lục): nền green-900, chữ trắng 13px, cao 36px.
// Nội dung CHỈ từ Cài đặt shop (Ngày 21 B2): hotline, giờ mở cửa,
// ghi chú thanh trên — mục nào trống thì ẩn mục đó; cả ba trống thì
// ẩn luôn thanh (không hiện chữ giữ chỗ). Desktop: các mục căn giữa,
// ngăn cách bằng đường kẻ đứng mảnh. Mobile: một dòng duy nhất đổi
// luân phiên (fade, 4s mỗi mục, dừng khi reduced-motion). Mục hotline
// gắn tel: khi có số thật.
"use client";

import { useEffect, useState } from "react";
import { telHref } from "@/config/site";

export default function TopBar({
  hotline,
  openHours,
  topBarNote,
}: {
  hotline: string;
  openHours: string;
  topBarNote: string;
}) {
  const items: Array<{ key: string; text: string; href?: string }> = [];
  if (hotline) {
    items.push({ key: "hotline", text: `Hỗ trợ tư vấn: ${hotline}`, href: telHref(hotline) });
  }
  if (openHours) {
    items.push({ key: "hours", text: `Giờ mở cửa: ${openHours}` });
  }
  if (topBarNote) {
    items.push({ key: "note", text: topBarNote });
  }
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length <= 1) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % items.length);
    }, 4000);
    return () => window.clearInterval(id);
  }, [items.length]);

  if (items.length === 0) return null;

  const renderItem = (item: { key: string; text: string; href?: string }) => {
    if (item.href) {
      return (
        <a key={item.key} href={item.href} className="hover:underline">
          {item.text}
        </a>
      );
    }
    return <span key={item.key}>{item.text}</span>;
  };

  return (
    <div className="bg-green-900 text-[13px] text-white" data-testid="topbar">
      <div className="shell flex h-9 items-center justify-center">
        {/* Mobile: một mục đổi luân phiên. */}
        <div className="sm:hidden" aria-live="polite">
          <span key={index} className="animate-topbar-fade">
            {renderItem(items[index % items.length])}
          </span>
        </div>
        {/* Desktop: các mục căn giữa, ngăn cách bằng kẻ đứng. */}
        <div className="hidden items-center justify-center sm:flex">
          {items.map((item, i) => (
            <span key={item.key} className="flex items-center">
              {i > 0 ? (
                <span aria-hidden="true" className="mx-4 h-4 w-px bg-white/30" />
              ) : null}
              {renderItem(item)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
