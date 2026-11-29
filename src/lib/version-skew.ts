// Nhận diện lỗi lệch phiên bản giữa trang đã tải và bản triển khai
// mới (Ngày 24 A4). Skew Protection là tính năng Pro (Hobby không
// bật được) nên xử lý ở phía ứng dụng: khi lỗi khớp mẫu này, trang
// lỗi hiện "Trang đã được cập nhật, vui lòng tải lại" + nút "Tải
// lại" và tự tải lại một lần.
// Mẫu nhận diện (theo thông điệp Next.js thực tế):
// - "Failed to find Server Action ..." (action cũ không còn sau
//   deploy mới — signature của lệch phiên bản, Claude đã chỉ ra
//   ở verdict Ngày 21).
// - ChunkLoadError / "Loading chunk ... failed" (chunk JS cũ đã
//   bị thay bằng build mới).
// - UnrecognizedActionError / "was not found on the server" /
//   "failed-to-find-server-action" (Ngày 25 delta A6 — đường
//   fetch action THẬT: server trả 404 + header
//   x-nextjs-action-not-found, client ném UnrecognizedActionError
//   E715 với message 'Server Action "<id>" was not found on the
//   server. ... failed-to-find-server-action'. Các mẫu cũ KHÔNG
//   khớp lỗi này (chuỗi có gạch nối, không có khoảng trắng; tên
//   khác ChunkLoadError) nên trước delta A6, bấm nút admin sau
//   deploy mới chỉ hiện trang lỗi chung, không tự tải lại — probe
//   CDP fetch404 chứng minh. Chỉ nhận diện theo message/name —
//   không đọc stack (có thể chứa đường dẫn nội bộ).

export function isVersionSkewError(error: unknown): boolean {
  if (error === null || error === undefined) return false;
  const name =
    typeof error === "object" && error !== null && "name" in error
      ? String((error as { name: unknown }).name)
      : "";
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String((error as { message: unknown }).message)
        : typeof error === "string"
          ? error
          : "";
  if (/^ChunkLoadError$/.test(name)) return true;
  if (/^UnrecognizedActionError$/.test(name)) return true;
  if (/Failed to find Server Action/i.test(message)) return true;
  if (/was not found on the server/i.test(message)) return true;
  if (/failed-to-find-server-action/i.test(message)) return true;
  if (/Loading chunk [\w.-]+ failed/i.test(message)) return true;
  if (/ChunkLoadError/i.test(message)) return true;
  return false;
}

// Khóa sessionStorage đánh dấu "đã tự tải lại một lần vì lệch
// phiên bản" — bọc try/catch vì sessionStorage có thể bị chặn
// (chế độ riêng tư). Trả về true nếu ĐÃ tải lại rồi (không tải
// nữa), false nếu chưa (gọi xong thì đánh dấu).
export const VERSION_SKEW_RELOAD_KEY = "hoa-tuoi:skew-reloaded";

export function shouldAutoReloadForSkew(): boolean {
  try {
    if (typeof sessionStorage === "undefined") return false;
    if (sessionStorage.getItem(VERSION_SKEW_RELOAD_KEY) === "1") return true;
    sessionStorage.setItem(VERSION_SKEW_RELOAD_KEY, "1");
    return false;
  } catch {
    // sessionStorage không dùng được (riêng tư/bị chặn): không tự
    // tải lại — người dùng vẫn bấm nút "Tải lại" được.
    return true;
  }
}
