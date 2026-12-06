// Logic mã giảm giá (Ngày 57 B) — hàm thuần, không phụ thuộc DB.
//   PERCENT: giảm value% tiền hàng, làm tròn xuống, không vượt tiền hàng.
//   FIXED: giảm value đồng, không vượt tiền hàng.
// Số tiền giảm chỉ tính trên TIỀN HÀNG (subtotal), không tính trên
// phí ship/phụ phí. Mã phải còn hiệu lực: đang bật, chưa hết hạn,
// chưa hết lượt, đơn đủ tối thiểu.

export type VoucherType = "PERCENT" | "FIXED";

export type VoucherInput = {
  code: string;
  type: VoucherType;
  value: number;
  minOrder: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: Date | null;
  isActive: boolean;
};

export function normalizeVoucherCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function computeVoucherDiscount(
  voucher: Pick<VoucherInput, "type" | "value">,
  subtotal: number,
): number {
  if (subtotal <= 0) return 0;
  if (voucher.type === "PERCENT") {
    return Math.min(Math.floor((subtotal * voucher.value) / 100), subtotal);
  }
  return Math.min(voucher.value, subtotal);
}

export function validateVoucher(
  voucher: VoucherInput | null,
  subtotal: number,
  now: Date = new Date(),
):
  | { ok: true; discount: number }
  | { ok: false; error: string } {
  if (voucher === null) {
    return { ok: false, error: "Mã giảm giá không tồn tại." };
  }
  if (!voucher.isActive) {
    return { ok: false, error: "Mã giảm giá đã tắt." };
  }
  if (voucher.expiresAt !== null && voucher.expiresAt.getTime() <= now.getTime()) {
    return { ok: false, error: "Mã giảm giá đã hết hạn." };
  }
  if (voucher.maxUses !== null && voucher.usedCount >= voucher.maxUses) {
    return { ok: false, error: "Mã giảm giá đã hết lượt sử dụng." };
  }
  if (subtotal < voucher.minOrder) {
    return {
      ok: false,
      error: `Đơn hàng chưa đủ ${voucher.minOrder.toLocaleString("vi-VN")}₫ để dùng mã này.`,
    };
  }
  const discount = computeVoucherDiscount(voucher, subtotal);
  if (discount <= 0) {
    return { ok: false, error: "Mã giảm giá không áp dụng được cho đơn này." };
  }
  return { ok: true, discount };
}

// Ngày 58 P1.2 — lỗi trả cho KHÁCH gộp thành MỘT câu chung cho mã
// không tồn tại / đã tắt / hết hạn: kẻ dò mã không học được mã nào
// có thật (câu phân biệt cũ lộ mã tồn tại). Chưa đủ đơn tối thiểu,
// hết lượt, không áp dụng được giữ câu riêng — không nằm trong ba
// trường hợp phải gộp.
export const VOUCHER_GENERIC_ERROR = "Mã giảm giá không hợp lệ hoặc đã hết hạn.";

export function validateVoucherForCustomer(
  voucher: VoucherInput | null,
  subtotal: number,
  now: Date = new Date(),
):
  | { ok: true; discount: number }
  | { ok: false; error: string } {
  const checked = validateVoucher(voucher, subtotal, now);
  if (checked.ok) return checked;
  if (
    voucher === null ||
    !voucher.isActive ||
    (voucher.expiresAt !== null && voucher.expiresAt.getTime() <= now.getTime())
  ) {
    return { ok: false, error: VOUCHER_GENERIC_ERROR };
  }
  return checked;
}

// Ngày 58 P1.2 — giới hạn xem trước mã giảm giá: 10 lần/phút theo
// IP (đã băm), fail-closed, dùng module rate-limit chung. Cả
// previewVoucherAction và placeOrder (khi có mã) dùng chung khóa
// này để một IP không dò mã qua cả hai đường.
export const VOUCHER_PREVIEW_RATE_LIMIT = 10;
export const VOUCHER_PREVIEW_RATE_WINDOW_MS = 60 * 1000;

export function voucherPreviewRateLimitKey(ipHash: string): string {
  return `voucher-preview:ip:${ipHash}`;
}
