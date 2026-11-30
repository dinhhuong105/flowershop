"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { HeroSlide } from "@/config/home";

// Hero slider 3 slide (mục 3.3 phụ lục): tự chuyển mỗi 6000ms, dừng khi
// hover/focus/chạm và khi tab ẩn; mũi tên, chấm (chấm đang chọn giãn
// thành thanh 24px), phím ←/→, vuốt trên cảm ứng. Reduced motion: không
// tự chạy, chuyển tức thời (CSS). Một <h1> duy nhất, đổi nội dung theo
// slide đang hiện nên không có 3 thẻ h1 trùng nhau trong DOM.
export default function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const [active, setActive] = useState(0);
  // F-5: tách tạm dừng do người dùng bấm nút (dính cho tới khi bấm phát)
  // khỏi tạm dừng thoáng qua do hover/focus/chạm.
  const [userPaused, setUserPaused] = useState(false);
  const [transientPaused, setTransientPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const touchX = useRef<number | null>(null);
  const total = slides.length;
  const paused = userPaused || transientPaused;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const goTo = useCallback(
    (index: number) => setActive(((index % total) + total) % total),
    [total],
  );
  const next = useCallback(() => goTo(active + 1), [active, goTo]);
  const prev = useCallback(() => goTo(active - 1), [active, goTo]);

  // Bộ đếm 6 giây đặt lại mỗi khi slide đổi (kể cả chuyển thủ công):
  // effect phụ thuộc `active` nên interval được tạo lại sau mỗi lần đổi.
  useEffect(() => {
    if (paused || reducedMotion || total <= 1) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setActive((a) => (a + 1) % total);
    }, 6000);
    const onVisibility = () => {
      if (document.hidden) window.clearInterval(id);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [paused, reducedMotion, total, active]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      next();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      prev();
    }
  };

  const onTouchStart = (event: React.TouchEvent) => {
    touchX.current = event.touches[0].clientX;
    setTransientPaused(true);
  };
  const onTouchEnd = (event: React.TouchEvent) => {
    const startX = touchX.current;
    touchX.current = null;
    setTransientPaused(false);
    if (startX === null) return;
    const delta = event.changedTouches[0].clientX - startX;
    if (delta < -50) next();
    else if (delta > 50) prev();
  };

  const slide = slides[active];
  const arrowClass =
    "flex h-11 w-11 items-center justify-center rounded-full border border-white/40 bg-green-900/40 text-white transition-all duration-150 hover:scale-[1.08] hover:bg-green-900/70 active:scale-[0.97]";

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Hoa nổi bật"
      onKeyDown={onKeyDown}
      onMouseEnter={() => setTransientPaused(true)}
      onMouseLeave={() => setTransientPaused(false)}
      onFocus={() => setTransientPaused(true)}
      onBlur={() => setTransientPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className="relative overflow-hidden bg-green-900 text-white"
    >
      {/* Hình hoa SVG cách điệu bên phải, crossfade + thu scale theo slide. */}
      {slides.map((s, i) => (
        <div
          key={s.primaryHref + s.title}
          role="group"
          aria-roledescription="slide"
          aria-label={`${i + 1} / ${total}`}
          aria-hidden={i !== active}
          className={`hero-slide pointer-events-none absolute inset-0 ${i === active ? "is-active" : ""}`}
        >
          <Image
            src="/images/hero-flower.svg"
            alt=""
            width={520}
            height={520}
            priority={i === 0}
            unoptimized
            className="hero-slide-art absolute -right-10 top-1/2 hidden h-[130%] w-auto -translate-y-1/2 opacity-90 md:block"
          />
        </div>
      ))}

      <div className="shell relative flex min-h-[440px] items-center py-12 md:min-h-[520px]">
        {/* Fixup Ngày 25 (verdict Claude): nút ‹ rộng 44px ở left-3
            (tới 56px) đè lên chữ khi lề .shell < 56px, tức mọi cỡ màn
            hình dưới ~1380px (ở 1280px lề chỉ ~38px). Thêm lề trái
            64px cho khối chữ từ sm (nút chỉ hiện từ sm) tới 2xl; từ
            2xl trở lên .shell đã căn giữa đủ xa nên bỏ lề thêm. */}
        <div key={active} className="hero-anim max-w-2xl sm:pl-16 2xl:pl-0">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-300">
            {slide.eyebrow}
          </p>
          <h1 className="mt-3 text-white">
            {slide.title}{" "}
            <em className="text-gold-300">{slide.titleAccent}</em>
          </h1>
          <p className="mt-4 max-w-xl text-lg text-white/85">{slide.description}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href={slide.primaryHref}
              className="inline-flex min-h-11 items-center justify-center rounded-[3px] bg-gold-300 px-6 text-sm font-bold uppercase tracking-wide text-green-900 transition-all duration-150 hover:-translate-y-px hover:shadow-lg active:scale-[0.97]"
            >
              {slide.primaryLabel}
            </Link>
            <Link
              href={slide.secondaryHref}
              className="inline-flex min-h-11 items-center justify-center rounded-[3px] border border-white/70 px-6 text-sm font-bold uppercase tracking-wide text-white transition-colors duration-150 hover:border-white hover:bg-white/10 active:scale-[0.97]"
            >
              {slide.secondaryLabel} →
            </Link>
          </div>
        </div>
      </div>

      <button
        type="button"
        aria-label="Slide trước"
        onClick={prev}
        className={`${arrowClass} absolute left-3 top-1/2 hidden -translate-y-1/2 sm:flex`}
      >
        ‹
      </button>
      <button
        type="button"
        aria-label="Slide sau"
        onClick={next}
        className={`${arrowClass} absolute right-3 top-1/2 hidden -translate-y-1/2 sm:flex`}
      >
        ›
      </button>

      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2">
        {slides.map((s, i) => (
          <button
            key={s.title}
            type="button"
            aria-label={`Tới slide ${i + 1}`}
            aria-current={i === active ? "true" : undefined}
            onClick={() => goTo(i)}
            // Vùng chạm 44×44 (UI-19); chấm tròn trực quan vẫn 8px / 24px.
            className="group flex h-11 w-11 items-center justify-center"
          >
            <span
              aria-hidden="true"
              className={`h-2 rounded-full transition-all duration-200 ${
                i === active ? "w-6 bg-gold-300" : "w-2 bg-white/50 group-hover:bg-white/80"
              }`}
            />
          </button>
        ))}
      </div>

      {/* F-5: nút Tạm dừng/Phát (WCAG 2.2.2) — bấm tạm dừng thì slider
          không tự chạy lại cho tới khi người dùng bấm phát. */}
      <button
        type="button"
        data-testid="hero-pause-toggle"
        aria-label={userPaused ? "Phát trình chiếu" : "Tạm dừng trình chiếu"}
        aria-pressed={userPaused}
        onClick={() => setUserPaused((p) => !p)}
        className={`${arrowClass} absolute bottom-4 right-3 flex`}
      >
        {userPaused ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M7 4.5v15l13-7.5-13-7.5Z" />
          </svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <rect x="6" y="4" width="4" height="16" rx="1" />
            <rect x="14" y="4" width="4" height="16" rx="1" />
          </svg>
        )}
      </button>
    </section>
  );
}
