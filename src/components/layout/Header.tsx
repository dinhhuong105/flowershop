"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { siteConfig } from "@/config/site";
import type { PublicSettings } from "@/lib/settings";
import type { NavCategory } from "@/lib/queries";
import {
  NAV_BAR_FALLBACK_COUNT,
  NAV_BAR_MORE_BUTTON_RESERVE_WIDTH,
  computeVisibleCount,
} from "@/lib/nav-bar";
import MegaMenu from "@/components/layout/MegaMenu";
import MoreMenu from "@/components/layout/MoreMenu";
import MobileMenu from "@/components/layout/MobileMenu";
import TopBar from "@/components/layout/TopBar";
import SearchBox from "@/components/search/SearchBox";
import MobileSearchBar from "@/components/search/MobileSearchBar";

// useLayoutEffect ở client, useEffect ở server (tránh cảnh báo SSR).
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

// Header (mục 4.2 phụ lục): sticky; hàng 1 thu gọn + đổ bóng khi cuộn.
// Hàng 1: logo (icon tia nắng/lá sen vàng tự vẽ + tên Playfair + tagline)
// + khoảng trống chừa cho ô tìm kiếm (Ngày 6) + Giỏ hàng (icon + nhãn,
// chưa có số cho tới Ngày 4 nên KHÔNG hiện badge số 0 giả). Không render
// ô tìm kiếm, "Tài khoản", "Yêu thích". Hàng 2 (≥1024px): nút "Danh mục
// sản phẩm ▾" + "Trang chủ" + từng danh mục từ DB; chưa hiện "Giới thiệu" /
// "Liên hệ" (chưa có trang, Ngày 9 mới hiện), không hiện "Blog - Cẩm Nang".
function LogoMark() {
  return (
    <svg
      width="40"
      height="40"
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-gold-500"
    >
      <circle cx="24" cy="24" r="5" fill="currentColor" />
      <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path d="M24 4v7M24 37v7M4 24h7M37 24h7" />
        <path d="M10 10l5 5M33 33l5 5M38 10l-5 5M15 33l-5 5" />
      </g>
      <path
        d="M14 34c3 3 7 4.5 10 4.5S31 37 34 34c-3 1.5-6.5 2-10 2s-7-.5-10-2Z"
        fill="#0d6532"
      />
    </svg>
  );
}

export default function Header({
  categories,
  cartCount,
  settings,
}: {
  categories: NavCategory[];
  cartCount: number;
  // Ngày 41: chỉ PublicSettings đã lọc — không nhận object
  // ShopSettings nguyên vẹn (tránh lộ trường nội bộ vào RSC payload).
  settings: PublicSettings;
}) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  // Hiệu ứng bump (mục 4.4): khi cartCount TĂNG, biểu tượng giỏ scale
  // 1 → 1.25 → 1 trong 400ms (lớp animate-pop có sẵn) và huy hiệu pop.
  const prevCount = useRef(cartCount);
  const [bump, setBump] = useState(false);

  useEffect(() => {
    if (cartCount > prevCount.current) {
      setBump(true);
      const id = window.setTimeout(() => setBump(false), 400);
      prevCount.current = cartCount;
      return () => window.clearTimeout(id);
    }
    prevCount.current = cartCount;
  }, [cartCount]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Ngày 25 delta A1 — đo thanh menu bằng JS (thay giới hạn 6 mục
  // phía máy chủ của v1). SSR / tắt JS: mọi mục đều hiện trong HTML
  // (menu được phép xuống hai hàng). Có JS: đo sau khi tải bằng
  // useLayoutEffect (trước lần vẽ đầu tiên) rồi đo lại khi khung đổi
  // cỡ và khi phông tải xong, để không nhảy bố cục (CLS < 0,1).
  // Độ rộng mục lấy từ thước đo ẩn (bản sao các mục, visibility
  // hidden — vẫn có layout để đo, không vào thứ tự Tab, không hiện
  // với trình đọc màn hình): đo lại được cả khi mục đã ẩn và khi
  // breakpoint đổi max-width (1024/1280/1440).
  const navRef = useRef<HTMLElement>(null);
  const megaWrapRef = useRef<HTMLDivElement>(null);
  const homeWrapRef = useRef<HTMLSpanElement>(null);
  const moreWrapRef = useRef<HTMLDivElement>(null);
  const measureRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const moreWidthRef = useRef(NAV_BAR_MORE_BUTTON_RESERVE_WIDTH);
  const [measured, setMeasured] = useState(false);
  const [visibleCount, setVisibleCount] = useState(
    Math.min(NAV_BAR_FALLBACK_COUNT, categories.length),
  );

  const measureNav = useCallback(() => {
    const nav = navRef.current;
    if (!nav) return;
    const widths = measureRefs.current.map((el) => el?.offsetWidth ?? 0);
    if (widths.length !== categories.length || widths.some((w) => w <= 0)) return;
    const megaW = megaWrapRef.current?.offsetWidth ?? 0;
    const homeW = homeWrapRef.current?.offsetWidth ?? 0;
    // Trừ nút mega + "Trang chủ" + 2 khoảng gap-1 giữa chúng.
    // clientWidth GỒM padding của .shell (padding-inline clamp
    // 16–45px) nhưng mục menu chỉ xếp trong CONTENT box — dùng
    // clientWidth sẽ tính thừa ~61px ở 1024 và nút "Xem thêm"
    // rớt xuống hàng 2 (probe D-A1 20 danh mục @1024: h=104).
    const style = getComputedStyle(nav);
    const padX =
      parseFloat(style.paddingLeft || "0") +
      parseFloat(style.paddingRight || "0");
    const contentWidth = nav.clientWidth - padX;
    const available = contentWidth - megaW - homeW - 8;
    const count = computeVisibleCount(widths, available, moreWidthRef.current);
    setVisibleCount(count);
    setMeasured(true);
    // Nút "Xem thêm" đang hiện thì đo độ rộng thật của nó; khác
    // dự trữ thì tính lại (chỉ setState khi số mục đổi — tránh lặp).
    const moreW = moreWrapRef.current?.offsetWidth;
    if (moreW && Math.abs(moreW - moreWidthRef.current) > 1) {
      moreWidthRef.current = moreW;
      const recount = computeVisibleCount(widths, available, moreW);
      if (recount !== count) setVisibleCount(recount);
    }
  }, [categories]);

  useIsomorphicLayoutEffect(() => {
    measureNav();
  }, [measureNav]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measureNav);
    });
    ro.observe(nav);
    document.fonts?.ready.then(() => measureNav()).catch(() => {});
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [measureNav]);

  const overflowCategories = measured
    ? categories.slice(visibleCount)
    : [];

  // Ngày 25 delta A1: mỗi mục một dòng, không co, tên dài cắt '…'
  // + `title` đầy đủ. Độ rộng tối đa theo cỡ màn hình xem
  // `.nav-bar-link` trong globals.css (120 px @1024 / 140 px @1280 /
  // 130 px @1440). Mục tràn (khi đã đo) ẩn bằng style inline
  // (thắng class `flex` chắc chắn) nhưng vẫn còn trong DOM/HTML.
  const navLink = (
    href: string,
    label: string,
    extraClass = "",
    style?: React.CSSProperties,
  ) => {
    const isActive = pathname === href;
    return (
      <Link
        key={href}
        href={href}
        title={label}
        aria-current={isActive ? "page" : undefined}
        style={style}
        className={`nav-bar-link nav-underline flex min-h-11 shrink-0 items-center px-3 text-[15px] font-medium transition-colors duration-150 hover:text-green-800 ${
          isActive ? "is-active font-semibold text-green-800" : "text-ink"
        } ${extraClass}`}
      >
        <span className="min-w-0 truncate">{label}</span>
      </Link>
    );
  };

  // Banner landmark (Ngày 21 C2 — axe `region`): <header> bao cả thanh
  // trên + 2 hàng; thanh trên cuộn đi như trước, chỉ khối 2 hàng mới
  // sticky (sticky nằm trên div con — <header> cha không phải là
  // scroll container nên div sticky vẫn dính top-0 như cũ).
  return (
    <header>
      <TopBar
        hotline={settings.hotline}
        openHours={settings.openHours}
        topBarNote={settings.topBarNote}
      />
      <div
        className={`sticky top-0 z-40 border-b border-line bg-white transition-shadow duration-200 ${
          scrolled ? "shadow-[0_4px_16px_rgba(8,56,42,0.10)]" : ""
        }`}
      >
      {/* Hàng 1: logo + (chỗ chừa cho tìm kiếm) + giỏ hàng. */}
      <div
        className={`shell flex items-center gap-1 transition-all duration-200 sm:gap-3 ${
          scrolled ? "py-1.5" : "py-3"
        }`}
      >
        {/* Không aria-label: tên truy cập = đúng chữ hiển thị
            (tên shop + tagline), tránh axe label-content-name-mismatch.
            Logo lấy từ Cài đặt shop (Ngày 11 B5); chưa có logo thì
            dùng biểu tượng hoa mặc định. */}
        <Link href="/" className="flex min-h-11 shrink-0 items-center gap-2.5">
          {settings.logo ? (
            <img
              src={settings.logo}
              alt=""
              className="h-10 w-10 shrink-0 object-contain"
            />
          ) : (
            <LogoMark />
          )}
          <span className="leading-none">
            <span className="block font-display text-[22px] font-semibold tracking-tight text-green-900 sm:text-2xl">
              {settings.siteName}
            </span>
            <span className="mt-1 hidden text-[10px] font-bold uppercase tracking-[0.18em] text-gold-text sm:block">
              {siteConfig.tagline}
            </span>
          </span>
        </Link>
        {/* Ô tìm kiếm giữa hàng đầu (Ngày 6, ≥ 1024 px): rộng tối đa
            ~520 px; dưới 1024 px dùng MobileSearchBar (nút kính lúp). */}
        <div className="hidden min-w-0 flex-1 justify-center lg:flex">
          <SearchBox id="search-desktop" className="w-full max-w-[520px]" />
        </div>
        <div className="ml-auto flex items-center gap-1 sm:gap-2 lg:ml-0">
          <MobileSearchBar />
          {/* G-2: huy hiệu số nằm NGOÀI liên kết (div relative bọc cả hai)
              để axe label-content-name-mismatch không tính số vào chuỗi
              nhìn thấy của liên kết: trong liên kết, chuỗi nhìn thấy là
              "N" + "Giỏ hàng" dính nhau (token "Ngiỏ") ở desktop và chỉ
              "N" ở mobile (chữ bị ẩn) — không có tên truy cập nào chứa
              cả hai dãy token cùng lúc; ngoài liên kết, chuỗi nhìn thấy
              là "Giỏ hàng" nên "Giỏ hàng, N sản phẩm" khớp. Vị trí giữ
              nguyên như cũ: icon cách trái liên kết 8 px (px-2), rộng
              24 px, cách trên (44−24)/2 = 10 px → huy hiệu left 20 px,
              top 2 px (bằng −right-2/−top-2 cũ). */}
          <div className="relative">
            <Link
              href="/cart"
              aria-label={cartCount > 0 ? `Giỏ hàng, ${cartCount} sản phẩm` : "Giỏ hàng"}
              className="flex min-h-11 items-center gap-2 rounded-[3px] px-2 text-ink transition-colors duration-150 hover:bg-cream-100 hover:text-green-800"
            >
              <span className="inline-flex">
                <span className={bump ? "animate-pop inline-flex" : "inline-flex"}>
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M6 7h12l1.2 13.2a1 1 0 0 1-1 1.1H5.8a1 1 0 0 1-1-1.1L6 7Z" />
                    <path d="M9 10V6a3 3 0 0 1 6 0v4" />
                  </svg>
                </span>
              </span>
              <span className="hidden text-sm font-semibold sm:inline">Giỏ hàng</span>
            </Link>
            {cartCount > 0 ? (
              <span
                data-testid="cart-count"
                aria-hidden="true"
                className={`absolute left-5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold text-white ${
                  bump ? "animate-pop" : ""
                }`}
              >
                {cartCount > 9 ? "9+" : cartCount}
              </span>
            ) : null}
          </div>
          <MobileMenu categories={categories} settings={settings} />
        </div>
      </div>
      {/* Hàng 2: menu chính (desktop ≥1024px). Ngày 25 delta A1:
          đo bằng JS, mục tràn vào "Xem thêm ▾"; tắt JS thì hiện
          hết (xuống hai hàng). */}
      <div className="hidden border-t border-line lg:block">
        <nav aria-label="Danh mục chính" ref={navRef} className="shell relative flex items-center gap-1 py-1.5">
          <div ref={megaWrapRef} className="shrink-0">
            <MegaMenu categories={categories} />
          </div>
          <span ref={homeWrapRef} className="flex shrink-0">
            {navLink("/", "Trang chủ")}
          </span>
          {categories.map((c, i) =>
            navLink(
              `/${c.slug}`,
              c.name,
              "",
              measured && i >= visibleCount ? { display: "none" } : undefined,
            ),
          )}
          {overflowCategories.length > 0 ? (
            <div ref={moreWrapRef} className="shrink-0">
              <MoreMenu items={overflowCategories} />
            </div>
          ) : null}
          {/* Thước đo ẩn (delta A1): bản sao các mục, visibility
              hidden — vẫn có layout để đo độ rộng thật, không vào
              thứ tự Tab, không hiện với trình đọc màn hình.
              left-0 + max-w-full + overflow-hidden: thước đo rộng
              bằng tổng các mục (20 mục dài ≈ 2.500 px) KHÔNG được
              làm tràn ngang trang — trước đây thiếu khóa này nên
              document.scrollWidth ≈ 2.648 px ở 1440 (probe D-A1). */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 flex max-w-full gap-1 overflow-hidden invisible"
          >
            {categories.map((c, i) => (
              <span
                key={c.slug}
                ref={(el) => {
                  measureRefs.current[i] = el;
                }}
                className="nav-bar-link flex min-h-11 shrink-0 items-center px-3 text-[15px] font-medium"
              >
                <span className="min-w-0 truncate">{c.name}</span>
              </span>
            ))}
          </div>
        </nav>
      </div>
      </div>
    </header>
  );
}
