// Helper thuần cho hiệu ứng Reveal (Ngày 23 A1).
//
// Nguyên tắc: mặc định nội dung HIỂN THỊ. Chỉ khi phần tử chắc chắn
// nằm ngoài khung nhìn (hoàn toàn ở dưới, hoặc hoàn toàn ở trên) thì
// JS mới được gắn lớp ẩn rồi quan sát để hiện khi cuộn tới.
export function isBelowViewport(
  rect: { top: number; bottom: number },
  viewportHeight: number,
): boolean {
  // Trong khung nhìn (kể cả chỉ chạm một phần) → không ẩn.
  if (rect.top < viewportHeight && rect.bottom > 0) return false;
  // Hoàn toàn ở dưới hoặc hoàn toàn ở trên khung nhìn → ngoài.
  return true;
}
