// Bộ lọc console cuối suite shop — hàm thuần, không phụ thuộc CDP
// (P2 Ngày 65 đính chính, theo verdict Claude Ngày 65).
//
// Bối cảnh: React flight parser reject "Connection closed." khi một
// navigation hủy RSC stream đang chảy (xem
// ~/workspace/day65-shots/pi-p2-flake65.md). Allowlist Ngày 65 cũ
// quá rộng: bỏ qua "Connection closed" ở BẤT CỨ đâu trong suite, và
// bỏ qua cả "[global-error]" nếu cùng lần drain có "Connection
// closed" — lần 2 trong lịch sử lỗi đã chạm tới error boundary thật
// (người dùng thấy trang lỗi) mà suite vẫn bỏ qua.
//
// Quy tắc mới, hẹp:
// - Chỉ "Connection closed" NẰM TRONG cửa sổ bước sắp xếp (từ ngay
//   trước khi điền select #sx tới ngay sau bước chờ stream RSC
//   settle) mới được bỏ qua — đó là race navigation hủy stream của
//   chính bước sắp xếp, hành vi đúng thiết kế của App Router.
// - Mọi lỗi khác đều giữ lại để FAIL, KỂ CẢ:
//   + "[global-error]" ở bất cứ đâu (kể cả trong cửa sổ — boundary
//     render nghĩa là người dùng thấy trang lỗi, suite PHẢI fail);
//   + "Connection closed" ngoài cửa sổ sắp xếp;
//   + mọi console.error / exception khác.
//
// Cách tính cửa sổ ở suite (e2e/shop.e2e.mjs): ghi marker
// `cdp.events.length` đầu/cuối cửa sổ rồi drain 2 lần bằng
// `drainConsoleErrors(cdp, { since })` — danh sách lỗi trong cửa sổ
// = drain(từ đầu cửa sổ) trừ đi hậu tố drain(từ cuối cửa sổ).
// Hàm này chỉ nhận 2 danh sách chuỗi đã drain, không đọc CDP.

/**
 * Lọc lỗi console cuối suite shop.
 * @param {string[]} allErrors toàn bộ lỗi console/exception đã drain trong suite.
 * @param {string[]} windowErrors lỗi đã drain NẰM TRONG cửa sổ bước sắp xếp.
 * @returns {string[]} lỗi còn lại — phải FAIL nếu khác rỗng.
 */
export function filterShopConsoleErrors(allErrors, windowErrors) {
  // Số lần "Connection closed" được phép bỏ = số lần nó xuất hiện
  // TRONG cửa sổ (đếm theo lần xuất hiện, không theo chuỗi cụ thể —
  // hai lần xuất hiện giống hệt nhau vẫn đếm riêng).
  let allowedFlightAborts = windowErrors.filter((e) => e.includes("Connection closed")).length;
  const remaining = [];
  for (const e of allErrors) {
    if (allowedFlightAborts > 0 && e.includes("Connection closed")) {
      allowedFlightAborts--;
      continue;
    }
    remaining.push(e);
  }
  return remaining;
}
