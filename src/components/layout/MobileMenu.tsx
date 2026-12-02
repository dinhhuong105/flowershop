"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { telHref, zaloHref } from "@/config/site";
import type { PublicSettings } from "@/lib/settings";
import type { NavCategory } from "@/lib/queries";

// Menu di động (mục 3.3 phụ lục, Ngày 21 B2): ngăn kéo trượt từ trái
// translateX(-100%→0) 300ms, nền mờ fade 200ms, các mục vào so le 40ms.
// Đóng bằng Esc, bấm nền mờ, bấm liên kết. Khóa cuộn nền; trả focus về
// nút mở. Chỉ hiện nút Gọi/Zalo khi có số thật trong Cài đặt shop
// (Ngày 11 B5) qua prop settings. Danh mục cha có con thì thu gọn/mở
// rộng được (nút ▾ riêng, aria-expanded/controls); bấm tên cha vẫn
// vào trang cha.
export default function MobileMenu({
  categories,
  settings,
}: {
  categories: NavCategory[];
  // Ngày 41: chỉ PublicSettings đã lọc (xem Header).
  settings: PublicSettings;
}) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const button = buttonRef.current;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      button?.focus();
    };
  }, [open ]);

  const toggleExpanded = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="menu-di-dong"
        aria-label={open ? "Đóng menu" : "Mở menu"}
        onClick={() => setOpen((value) => !value)}
        className="flex h-11 w-11 items-center justify-center rounded-[3px] text-ink transition-colors duration-150 hover:bg-cream-100 hover:text-green-800"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      <div
        aria-hidden={!open}
        onClick={() => setOpen(false)}
        className={`fixed inset-0 z-50 bg-green-900/50 transition-opacity duration-200 ${
          open ? "visible opacity-100" : "invisible opacity-0"
        }`}
      />
      <div
        id="menu-di-dong"
        role="dialog"
        data-testid="mobile-menu"
        aria-label="Menu di động"
        aria-hidden={!open}
        // inert khi đóng: các link bên trong không focus được khi menu ẩn
        // (axe: aria-hidden-focus) và bàn phím không tab vào menu đã đóng.
        inert={!open}
        className={`fixed inset-y-0 left-0 z-50 flex w-[320px] max-w-[85vw] flex-col bg-white shadow-xl transition-transform duration-300 ease-out ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <span className="font-display text-lg font-semibold text-green-900">
            {settings.siteName}
          </span>
          <button
            type="button"
            aria-label="Đóng menu"
            onClick={() => setOpen(false)}
            className="flex h-11 w-11 items-center justify-center rounded-[3px] text-ink transition-colors duration-150 hover:bg-cream-100"
          >
            ✕
          </button>
        </div>
        <nav aria-label="Menu di động" className="flex-1 overflow-y-auto px-4 py-3">
          <ul>
            <li
              style={{ transitionDelay: open ? "0ms" : "0ms" }}
              className={`transition-all duration-300 ${
                open ? "translate-x-0 opacity-100" : "-translate-x-4 opacity-0"
              }`}
            >
              <Link
                href="/"
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center border-b border-line py-2 font-medium text-ink transition-colors duration-150 hover:text-green-800"
              >
                Trang chủ
              </Link>
            </li>
            {categories.map((c, i) => {
              const hasChildren = c.children.length > 0;
              const isExpanded = expanded.has(c.id);
              return (
                <li
                  key={c.slug}
                  style={{ transitionDelay: open ? `${(i + 1) * 40}ms` : "0ms" }}
                  className={`transition-all duration-300 ${
                    open ? "translate-x-0 opacity-100" : "-translate-x-4 opacity-0"
                  }`}
                >
                  <div className="flex items-center border-b border-line">
                    <Link
                      href={`/${c.slug}`}
                      onClick={() => setOpen(false)}
                      className="flex min-h-11 flex-1 items-center py-2 font-medium text-ink transition-colors duration-150 hover:text-green-800"
                    >
                      {c.name}
                    </Link>
                    {hasChildren ? (
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-controls={`mobile-children-${c.id}`}
                        aria-label={isExpanded ? `Thu gọn ${c.name}` : `Mở rộng ${c.name}`}
                        onClick={() => toggleExpanded(c.id)}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] text-ink transition-colors duration-150 hover:bg-cream-100 hover:text-green-800"
                      >
                        <span
                          aria-hidden="true"
                          className={`inline-block text-xs transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                        >
                          ▾
                        </span>
                      </button>
                    ) : null}
                  </div>
                  {hasChildren && isExpanded ? (
                    <ul id={`mobile-children-${c.id}`}>
                      {c.children.map((child) => (
                        <li key={child.slug}>
                          <Link
                            href={`/${child.slug}`}
                            onClick={() => setOpen(false)}
                            className="flex min-h-11 items-center border-b border-line py-2 pl-5 text-sm text-ink-soft transition-colors duration-150 hover:text-green-800"
                          >
                            {child.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {settings.hotline || settings.zalo ? (
            <div className="flex flex-col gap-2 py-4">
              {settings.hotline ? (
                <a
                  href={telHref(settings.hotline)}
                  className="flex min-h-11 items-center justify-center rounded-[3px] bg-green-800 font-semibold text-white transition-colors duration-150 hover:bg-green-700"
                >
                  Gọi {settings.hotline}
                </a>
              ) : null}
              {settings.zalo ? (
                <a
                  href={zaloHref(settings.zalo)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center justify-center rounded-[3px] border border-green-800 font-semibold text-green-800 transition-colors duration-150 hover:bg-cream-100"
                >
                  Nhắn Zalo
                </a>
              ) : null}
            </div>
          ) : null}
        </nav>
      </div>
    </div>
  );
}
