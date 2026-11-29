// Reveal khi cuộn: IntersectionObserver, chạy một lần, so le 60ms theo
// thứ tự thẻ trong lưới (tối đa 6 bước).
//
// Nguyên tắc (Ngày 23 A1): MẶC ĐỊNH mọi nội dung phải hiển thị. Lớp ẩn
// chỉ được JS gắn SAU KHI chắc chắn phần tử nằm ngoài khung nhìn
// (xem `isBelowViewport`); phần tử đã trong khung nhìn thì hiện ngay,
// không bao giờ bị ẩn. Tắt JS → không có class `js` → hiện (CSS).
// `prefers-reduced-motion` → hiện ngay, không hiệu ứng.
//
// Lưới an toàn (chẩn đoán Ngày 23): IntersectionObserver có thể BỎ
// LỠ một phần tử khi cuộn nhanh — thông báo giao nhau được gộp theo
// khung hình, nếu phần tử nhảy từ dưới khung nhìn lên trên khung nhìn
// giữa hai lần giao thì không bao giờ có lần giao nhau nào được báo,
// phần tử kẹt ẩn vĩnh viễn. Vì vậy ngoài observer còn có listener
// cuộn/resize kiểm vị trí thật bằng getBoundingClientRect và hiện
// phần tử ngay khi nó vào khung nhìn.
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { isBelowViewport } from "@/lib/reveal";

export default function Reveal({
  children,
  index = 0,
  className = "",
}: {
  children: ReactNode;
  index?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Giảm chuyển động: hiện ngay, không quan sát.
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setVisible(true);
      return;
    }
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    let io: IntersectionObserver | null = null;
    const cleanup = () => {
      io?.disconnect();
      io = null;
      // removeEventListener chỉ khớp theo capture (passive không ảnh
      // hưởng việc gỡ) nên không truyền options ở đây.
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
    const revealIfInView = () => {
      if (!isBelowViewport(el.getBoundingClientRect(), window.innerHeight)) {
        setVisible(true);
        setHidden(false);
        cleanup();
        return true;
      }
      return false;
    };
    const onScroll = () => {
      revealIfInView();
    };
    // Đã trong khung nhìn thì hiện ngay — không gắn lớp ẩn.
    if (revealIfInView()) return;
    // Ngoài khung nhìn: gắn lớp ẩn rồi quan sát; khi cuộn tới thì
    // hiện. Listener cuộn là lưới an toàn khi observer bỏ lỡ
    // (cuộn nhanh nhảy qua khung nhìn giữa hai khung hình).
    setHidden(true);
    io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisible(true);
          setHidden(false);
          cleanup();
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -40px 0px" },
    );
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return cleanup;
  }, []);

  const delay = Math.min(index, 5) * 60;
  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`reveal ${hidden ? "reveal-hidden" : ""} ${visible ? "is-visible" : ""} ${className}`}
    >
      {children}
    </div>
  );
}
