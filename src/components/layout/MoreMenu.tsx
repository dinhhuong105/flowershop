// Dropdown "Xem thêm ▾" (Ngày 25 delta A1): chứa các danh mục cấp 1
// không vừa trên thanh ngang (đo bằng JS, xem src/lib/nav-bar.ts).
// Mở bằng chuột (bấm nút) và bằng bàn phím (Tab tới nút +
// Enter/Space/ArrowDown mở; mũi tên lên/xuống di chuyển giữa các
// liên kết, Home/End nhảy đầu/cuối, Esc đóng + trả focus về nút).
// `aria-expanded` + `aria-controls`, đóng khi bấm ra ngoài, KHÔNG
// bẫy focus (Tab rời menu thì đóng). Mẫu theo MegaMenu (Ngày 21 B2).
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { NavCategory } from "@/lib/queries";

export default function MoreMenu({ items }: { items: NavCategory[] }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  // Đưa focus vào link đầu khi mở bằng bàn phím (như MegaMenu:
  // focus sau commit, khi panel đã hết `invisible`).
  const focusFirstOnOpen = useRef(false);

  const closeMenu = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  };

  const focusLink = (index: number) => {
    const links = linkRefs.current.filter((el): el is HTMLAnchorElement => el !== null);
    if (links.length === 0) return;
    const next = ((index % links.length) + links.length) % links.length;
    links[next]?.focus();
  };
  const focusedLinkIndex = (): number => {
    const active = document.activeElement;
    return linkRefs.current.findIndex((el) => el === active);
  };

  // KHÔNG chặn click theo thời gian focus: Enter/Space đã preventDefault
  // ở onButtonKeyDown nên không sinh click tổng hợp sau đó; còn click
  // chuột thật thì focus rơi vào <500ms trước click — guard theo thời
  // gian sẽ nuốt mất click đầu tiên (lỗi Pi Em tìm ra 29/11: bấm lần 1
  // không mở, bấm lần 2 mới mở). Click chuột cứ toggle thẳng.
  const onButtonClick = () => {
    setOpen((v) => !v);
  };
  const onButtonKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!open) {
        focusFirstOnOpen.current = true;
        setOpen(true);
      } else {
        window.setTimeout(() => focusLink(0), 0);
      }
    }
  };
  useEffect(() => {
    if (open && focusFirstOnOpen.current) {
      focusFirstOnOpen.current = false;
      focusLink(0);
    }
  }, [open ]);
  const onPanelKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusLink(focusedLinkIndex() + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const current = focusedLinkIndex();
      focusLink(current <= 0 ? linkRefs.current.length - 1 : current - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusLink(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusLink(linkRefs.current.length - 1);
    }
  };

  // Esc đóng cả khi focus đang ở body; bấm ra ngoài cũng đóng.
  useEffect(() => {
    if (!open) return;
    const onDocKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMenu(true);
    };
    const onDocMouseDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onDocKeyDown);
    document.addEventListener("mousedown", onDocMouseDown);
    return () => {
      document.removeEventListener("keydown", onDocKeyDown);
      document.removeEventListener("mousedown", onDocMouseDown);
    };
  }, [open ]);

  const onBlur = (event: React.FocusEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setOpen(false);
    }
  };

  return (
    <div
      ref={wrapperRef}
      className="relative shrink-0"
      onBlur={onBlur}
    >
      <button
        ref={buttonRef}
        type="button"
        data-testid="more-menu-button"
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls="more-menu-panel"
        onClick={onButtonClick}
        onKeyDown={onButtonKeyDown}
        className="nav-bar-link nav-underline flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap px-3 text-[15px] font-medium text-ink transition-colors duration-150 hover:text-green-800"
      >
        Xem thêm
        <span
          aria-hidden="true"
          className={`inline-block text-xs transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        >
          ▾
        </span>
      </button>
      <div
        id="more-menu-panel"
        data-testid="more-menu"
        onKeyDown={onPanelKeyDown}
        className={`absolute right-0 top-full z-50 w-80 max-w-[90vw] pt-2 transition-[opacity,transform] duration-200 motion-reduce:transition-none ${
          open
            ? "visible translate-y-0 opacity-100"
            : "invisible translate-y-2 opacity-0 pointer-events-none"
        }`}
      >
        <div className="max-h-[70vh] overflow-y-auto rounded-[3px] border border-line bg-white p-2 shadow-[0_12px_28px_rgba(8,56,42,0.14)]">
          {items.map((c, i) => (
            <Link
              key={c.slug}
              ref={(el) => {
                linkRefs.current[i] = el;
              }}
              href={`/${c.slug}`}
              title={c.name}
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center rounded-[3px] px-3 text-[15px] font-medium text-ink transition-colors duration-150 hover:bg-cream-100 hover:text-green-800"
            >
              <span className="min-w-0 line-clamp-2 break-words">{c.name}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
