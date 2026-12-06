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
