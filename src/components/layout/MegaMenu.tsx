// Dropdown "Danh mục sản phẩm" (mục 3.3 + 4.2 phụ lục, Ngày 21 B2):
// mở bằng hover (độ trễ ra 120ms để tránh chớp), bằng chuột (bấm nút)
// và bằng bàn phím (Tab tới nút + Enter/Space/ArrowDown mở; mũi tên
// lên/xuống di chuyển giữa các liên kết, Home/End nhảy đầu/cuối,
// Esc đóng + trả focus về nút). `aria-expanded` + `aria-controls`,
// đóng khi bấm ra ngoài, KHÔNG bẫy focus (Tab rời menu thì đóng).
// Panel hiện cây một cấp: mỗi cột là một danh mục cấp 1 (link đậm)
// + các con của nó; danh mục không có con là link trực tiếp.
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { NavCategory } from "@/lib/queries";

export default function MegaMenu({ categories }: { categories: NavCategory[] }) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  // Chống race focus/click (Ngày 21 C2): bấm chuột vào nút thì focus
  // chạy TRƯỚC click — onFocus mở menu, rồi onClick toggle sẽ đóng
  // ngay lại. Bỏ qua click trong 500ms sau focus (lần bấm thứ hai,
  // nút đã focus sẵn, không có focus mới → toggle đóng bình thường).
  // Phím Enter/Space không bị ảnh hưởng: keydown đã preventDefault
  // nên không sinh click.
  const lastFocusAt = useRef(0);
  // Đưa focus vào link đầu khi mở bằng bàn phím (Ngày 22 D2):
  // setTimeout(0) trong handler chạy TRƯỚC khi React commit nên
  // .focus() vào link trong panel còn `visibility:hidden` lặng lẽ thất
  // bại (chứng minh bằng CDP: Enter mở menu nhưng focus vẫn ở nút,
  // ArrowDown sau đó mới vào được panel). Cơ chế sâu hơn: panel dùng
  // `transition-all` nên `visibility` lật ở GIỮA transition 200ms —
  // ngay cả useEffect sau commit vẫn đo được `visibility: hidden`.
  // Vì vậy panel chỉ transition opacity/transform (xem className bên
  // dưới): `visibility` lật ngay theo class, focus sau commit mới có
  // tác dụng. Đóng menu sẽ mất hiệu ứng mờ dần 200ms (ẩn ngay) —
  // chấp nhận được, Esc vẫn trả focus về nút. Chỉ đặt cờ khi mở bằng
  // phím; mở bằng hover/focus (Tab tới nút) KHÔNG cướp focus.
  const focusFirstOnOpen = useRef(false);

  const openMenu = () => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const scheduleClose = () => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 120);
  };
  const closeMenu = (returnFocus: boolean) => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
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

  const onButtonFocus = () => {
    lastFocusAt.current = Date.now();
    openMenu();
  };
  const onButtonClick = () => {
    if (Date.now() - lastFocusAt.current < 500) return;
    setOpen((v) => !v);
  };
  const onButtonKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!open) {
        // Mở bằng phím: đưa focus vào link đầu SAU commit (xem
        // focusFirstOnOpen) thay vì setTimeout(0) trong handler.
        focusFirstOnOpen.current = true;
        setOpen(true);
      } else {
        // Menu đã mở sẵn: panel đã hiện, focus ngay được.
        window.setTimeout(() => focusLink(0), 0);
      }
    }
  };
  // Focus link đầu sau khi panel mở bằng phím (chạy sau commit nên
  // panel đã hết `invisible`, .focus() mới có tác dụng).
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

  // Esc phải đóng cả khi mở bằng hover (lúc đó focus vẫn ở body,
  // keydown không nổi bọt qua wrapper) nên nghe thêm ở document khi
  // menu đang mở. Bấm ra ngoài cũng đóng.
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

  // Thứ tự link phẳng để điều hướng bằng mũi tên: cha rồi các con,
  // theo đúng thứ tự hiển thị trong panel.
  let linkIndex = -1;
  const nextLinkRef = () => {
    linkIndex += 1;
    const i = linkIndex;
    return (el: HTMLAnchorElement | null) => {
      linkRefs.current[i] = el;
    };
  };

  return (
    <div
      ref={wrapperRef}
      // Ngày 25 A1: nút không co khi thanh ngang chật (tên dài bị ép
      // thành cột hẹp trước đây là do wrapper này co lại).
      className="relative shrink-0"
      onMouseEnter={openMenu}
      onMouseLeave={scheduleClose}
      onBlur={onBlur}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls="mega-menu-panel"
        onClick={onButtonClick}
        onFocus={onButtonFocus}
        onKeyDown={onButtonKeyDown}
        className="flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-[3px] bg-green-800 px-4 text-[13px] font-bold uppercase tracking-wide text-white transition-colors duration-150 hover:bg-green-700 active:scale-[0.97]"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
        Danh mục sản phẩm
        <span
          aria-hidden="true"
          className={`inline-block text-xs transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        >
          ▾
        </span>
      </button>
      <div
        id="mega-menu-panel"
        data-testid="mega-menu"
        onKeyDown={onPanelKeyDown}
        className={`absolute left-0 top-full z-50 w-[520px] max-w-[90vw] pt-2 transition-[opacity,transform] duration-200 motion-reduce:transition-none ${
          open
            ? "visible translate-y-0 opacity-100"
            : "invisible translate-y-2 opacity-0 pointer-events-none"
        }`}
      >
        {/* Ngày 25 A1: cây danh mục dài thì panel cuộn trong (tối đa
            70vh) thay vì tràn khỏi màn hình. */}
        <div className="grid max-h-[70vh] grid-cols-2 gap-x-4 gap-y-1 overflow-y-auto rounded-[3px] border border-line bg-white p-3 shadow-[0_12px_28px_rgba(8,56,42,0.14)]">
          {categories.map((c) => (
            <div key={c.slug} className="min-w-0">
              <Link
                ref={nextLinkRef()}
                href={`/${c.slug}`}
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center rounded-[3px] px-3 font-bold text-ink transition-colors duration-150 hover:bg-cream-100 hover:text-green-800"
              >
                {c.name}
              </Link>
              {c.children.map((child) => (
                <Link
                  key={child.slug}
                  ref={nextLinkRef()}
                  href={`/${child.slug}`}
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center rounded-[3px] px-3 pl-6 text-sm text-ink-soft transition-colors duration-150 hover:bg-cream-100 hover:text-green-800"
                >
                  {child.name}
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
