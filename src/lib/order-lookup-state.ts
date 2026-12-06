// Trạng thái khởi đầu của form tra cứu đơn (dùng chung cho Server
// Action lookupOrderAction và OrderLookupForm). Đặt ở module thường,
// KHÔNG đặt trong file "use server" — Next.js chỉ cho file đó export
// hàm async, các export const khác sẽ thành undefined ở client
// (lỗi 500 trang /tra-cuu-don-hang: đọc `values` của undefined).

import type { PublicOrderLookup } from "./order-lookup";

export type OrderLookupState = {
  ok: boolean;
  error: string | null;
  result: PublicOrderLookup | null;
  values: { code: string; phone: string };
};

export const initialLookupState: OrderLookupState = {
  ok: false,
  error: null,
  result: null,
  values: { code: "", phone: "" },
};
