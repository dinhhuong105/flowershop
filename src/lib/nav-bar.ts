// Đo thanh menu ngang (Ngày 25 delta A1 — thay giới hạn 6 mục phía
// máy chủ của v1 bằng đo chiều rộng thật bằng JS).
// Quy tắc: thanh ngang chỉ một hàng; mục không vừa gom vào "Xem thêm ▾".
// - SSR / tắt JS: mọi mục đều có trong HTML (menu được phép xuống
//   hai hàng khi không có JS).
// - Có JS: đo sau khi tải (useLayoutEffect, trước lần vẽ đầu tiên),
//   đo lại khi khung đổi cỡ (ResizeObserver) và khi phông tải xong
//   (document.fonts.ready) để không nhảy bố cục (CLS < 0,1).
// - Trước khi đo: giá trị dự phòng NAV_BAR_FALLBACK_COUNT.

/** Số mục hiện trước khi đo xong (dự phòng để không nhảy bố cục). */
export const NAV_BAR_FALLBACK_COUNT = 6;
/** Độ rộng dự trữ cho nút "Xem thêm ▾" khi chưa đo được nút thật. */
export const NAV_BAR_MORE_BUTTON_RESERVE_WIDTH = 120;

/**
 * Tính số mục vừa trong chiều rộng khả dụng.
 * `widths`: độ rộng từng mục (đã gồm padding, chưa gồm khoảng cách
 * giữa các mục). `availableWidth`: chiều rộng còn lại của thanh sau
 * khi trừ nút mega menu + "Trang chủ". `moreButtonWidth`: độ rộng
 * nút "Xem thêm ▾" (chỉ trừ khi thật sự có mục tràn). `gap`: khoảng
 * cách giữa hai mục kề nhau (mặc định 4 px = gap-1 của Tailwind).
 * Trả về số mục hiện trên thanh; phần còn lại vào "Xem thêm ▾".
 * - Vừa hết → hiện tất cả, không cần nút "Xem thêm".
 * - Không vừa → trừ chỗ cho nút "Xem thêm" rồi tính lại; có thể 0.
 */
export function computeVisibleCount(
  widths: number[],
  availableWidth: number,
  moreButtonWidth: number,
  gap = 4,
): number {
  const n = widths.length;
  if (n === 0) return 0;
  const totalWithGaps = widths.reduce((a, w) => a + w, 0) + gap * (n - 1);
  if (totalWithGaps <= availableWidth) return n;
  // Có mục tràn: chừa chỗ cho nút "Xem thêm ▾" (+ 1 khoảng cách).
  const budget = availableWidth - moreButtonWidth - gap;
  let used = 0;
  let count = 0;
  for (const w of widths) {
    const next = used + w + (count > 0 ? gap : 0);
    if (next > budget) break;
    used = next;
    count += 1;
  }
  return count;
}
