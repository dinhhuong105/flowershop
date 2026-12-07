// Chẩn đoán sticky bar mobile — bộ ghi log dùng chung (Ngày 70 P1).
// Tái dùng NGUYÊN VĂN wrapper IntersectionObserver + snapshot của probe
// Ngày 69 (~/workspace/day69-shots/pi-p1-sticky-probe.mjs).
// Chỉ dùng cho chẩn đoán: không sửa code sản phẩm, không sửa logic test.
// Bật bằng cờ môi trường SHOP_STICKY_DIAG=1 (tắt mặc định).
import { evaljs } from "./cdp.mjs";

// Wrapper quanh IntersectionObserver: ghi mọi lần observe() (target +
// opts) và mọi lần callback chạy (target, isIntersecting, top/bottom),
// cùng log sự kiện cuộn (giữ tối đa 20 mục gần nhất).
export const STICKY_DIAG_WRAPPER = `(() => {
  window.__ioLog = [];
  window.__ioObserved = [];
  window.__scrollLog = [];
  window.__ioT0 = Date.now();
  const OrigIO = window.IntersectionObserver;
  window.IntersectionObserver = function (cb, opts) {
    const wrappedCb = (entries, obs) => {
      for (const e of entries) {
        window.__ioLog.push({ dt: Date.now() - window.__ioT0, target: e.target.id || (e.target.className && String(e.target.className).slice(0, 40)) || e.target.tagName, isIntersecting: e.isIntersecting, top: Math.round(e.boundingClientRect.top), bottom: Math.round(e.boundingClientRect.bottom) });
      }
      cb(entries, obs);
    };
    const io = new OrigIO(wrappedCb, opts);
    const origObserve = io.observe.bind(io);
    io.observe = (el) => { window.__ioObserved.push({ dt: Date.now() - window.__ioT0, target: el.id || el.tagName, opts: JSON.stringify(opts || {}) }); return origObserve(el); };
    return io;
  };
  window.addEventListener('scroll', () => { const l = window.__scrollLog; l.push({ dt: Date.now() - window.__ioT0, y: Math.round(window.scrollY) }); if (l.length > 20) l.shift(); }, { passive: true });
})()`;

// Snapshot đầy đủ tại một thời điểm: scrollY, scrollHeight, kích thước
// viewport, class/rect/computed style của bar, rect của #pdp-buy-box,
// trạng thái observer, ảnh đã tải, fonts.
export const STICKY_DIAG_SNAPSHOT = `(() => {
  const bar = document.querySelector('[data-testid="sticky-buy-bar"]');
  const bb = document.getElementById('pdp-buy-box');
  const cs = bar ? getComputedStyle(bar) : null;
  const br = bar ? bar.getBoundingClientRect() : null;
  const bbr = bb ? bb.getBoundingClientRect() : null;
  const imgs = [...document.images];
  return {
    t: new Date().toISOString(),
    readyState: document.readyState,
    scrollY: Math.round(window.scrollY),
    scrollHeightBody: document.body.scrollHeight,
    scrollHeightDoc: document.documentElement.scrollHeight,
    innerHeight, innerWidth,
    matchMobile: matchMedia('(max-width: 767px)').matches,
    fontsStatus: document.fonts ? document.fonts.status : 'n/a',
    imgsTotal: imgs.length, imgsComplete: imgs.filter(i => i.complete).length,
    bar: bar ? { cls: bar.className, ariaHidden: bar.getAttribute('aria-hidden'), rect: { top: Math.round(br.top), bottom: Math.round(br.bottom), height: Math.round(br.height) }, transform: cs.transform, visibility: cs.visibility } : null,
    buyBox: bb ? { rect: { top: Math.round(bbr.top), bottom: Math.round(bbr.bottom), height: Math.round(bbr.height) } } : null,
    ioObserved: window.__ioObserved || [],
    ioLogLen: (window.__ioLog || []).length,
    ioLogTail: (window.__ioLog || []).slice(-6),
    scrollLogTail: (window.__scrollLog || []).slice(-5),
  };
})()`;

// Verdict "visible"/"hidden"/"missing" — đúng công thức check trong suite.
export const STICKY_DIAG_VERDICT = `(() => {
  const bar = document.querySelector('[data-testid="sticky-buy-bar"]');
  if (!bar) return 'missing';
  const r = bar.getBoundingClientRect();
  return r.bottom <= innerHeight + 1 && r.top >= 0 ? 'visible' : 'hidden';
})()`;

// Đăng ký wrapper cho mọi document mới của target (áp dụng từ lần nav
// tiếp theo). Gọi TRƯỚC khi nav tới trang cần chẩn đoán.
export async function armStickyDiag(cdp, sessionId) {
  await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: STICKY_DIAG_WRAPPER }, sessionId);
}

export async function snapshotStickyDiag(cdp, sessionId) {
  return evaljs(cdp, sessionId, STICKY_DIAG_SNAPSHOT);
}

export async function stickyBarVerdict(cdp, sessionId) {
  return evaljs(cdp, sessionId, STICKY_DIAG_VERDICT);
}
