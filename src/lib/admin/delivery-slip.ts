// Logic "Thu hộ" của phiếu giao hàng (Ngày 53 V2) — hàm thuần để
// unit-test được; trang in dùng lại đúng hàm này.
//   COD, chưa hủy, chưa thu tiền → Thu = tổng đơn.
//   Chuyển khoản, đã xác nhận (PAID) → Thu = 0.
//   Chuyển khoản, chưa xác nhận (UNPAID) → cảnh báo "CHƯA XÁC NHẬN
//     THANH TOÁN — chưa giao", KHÔNG in số thu (collect = null).
//   Đã hủy → không in phiếu (cancelled = true), không in số thu.
// COD đã trả → Thu = 0 (như cũ).

export type SlipPayment = {
  /** Số tiền cần thu in trên phiếu; null = không in số thu. */
  collect: number | null;
  /** true = in cảnh báo chuyển khoản chưa xác nhận, không in số thu. */
  warnUnconfirmedBank: boolean;
  /** true = đơn đã hủy, trang in chỉ báo hủy, không in phiếu. */
  cancelled: boolean;
};

// Tham số dùng string thay vì enum vì AdminOrderDetail (trả từ
// getAdminOrder) khai paymentMethod/paymentStatus là string; so sánh
// với literal vẫn đúng vì giá trị lưu trong DB chính là các literal
// của enum.
export function getSlipPayment(order: {
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  total: number;
}): SlipPayment {
  if (order.status === "CANCELLED") {
    return { collect: null, warnUnconfirmedBank: false, cancelled: true };
  }
  if (order.paymentMethod === "BANK_TRANSFER" && order.paymentStatus === "UNPAID") {
    return { collect: null, warnUnconfirmedBank: true, cancelled: false };
  }
  if (order.paymentMethod === "COD" && order.paymentStatus === "UNPAID") {
    return { collect: order.total, warnUnconfirmedBank: false, cancelled: false };
  }
  return { collect: 0, warnUnconfirmedBank: false, cancelled: false };
}
