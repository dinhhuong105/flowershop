// Server Action tra cứu đơn hàng (Ngày 57 A). Khách nhập mã đơn +
// SĐT; đúng thì trả thông tin công khai của đơn (xem
// src/lib/order-lookup.ts), sai thì báo chung "không tìm thấy" —
// không phân biệt sai mã hay sai SĐT để kẻ dò không học được gì.
// Giới hạn 30 lần/phút/IP bằng module rate-limit chung (như trang
// /order/[code], Ngày 17 S7); bộ đếm lỗi thì ĐÓNG (fail-closed).

"use server";

import { headers } from "next/headers";
import { hashIp } from "@/lib/admin/rate-limit";
import { clientIpFromHeaders } from "@/lib/admin/ip";
import { checkRateLimitFailClosed } from "@/lib/rate-limit";
import { lookupOrderByCodeAndPhone } from "@/lib/order-lookup";
import {
  initialLookupState,
  type OrderLookupState,
} from "@/lib/order-lookup-state";

export type { OrderLookupState } from "@/lib/order-lookup-state";

export async function lookupOrderAction(
  prevState: OrderLookupState | FormData,
  formData?: FormData,
): Promise<OrderLookupState> {
  const data = formData ?? (prevState as FormData);
  const code = (data.get("code")?.toString() ?? "").trim();
  const phone = (data.get("phone")?.toString() ?? "").trim();
  const values = { code, phone };
  if (code === "" || phone === "") {
    return { ok: false, error: "Nhập mã đơn và số điện thoại để tra cứu.", result: null, values };
  }

  const ip = clientIpFromHeaders(await headers());
  const limited = await checkRateLimitFailClosed({
    key: `lookup:ip:${hashIp(ip)}`,
    limit: 30,
    windowMs: 60 * 1000,
  });
  if (!limited.allowed) {
    return {
      ok: false,
      error: limited.counterUnavailable
        ? "Hệ thống đang bận, vui lòng thử lại sau."
        : "Bạn đã tra cứu quá nhiều lần, vui lòng thử lại sau.",
      result: null,
      values,
    };
  }

  const result = await lookupOrderByCodeAndPhone(code, phone);
  if (!result) {
    return {
      ok: false,
      error: "Không tìm thấy đơn hàng với mã đơn và số điện thoại này.",
      result: null,
      values,
    };
  }
  return { ok: true, error: null, result, values };
}
