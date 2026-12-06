// Tra cứu đơn hàng cho khách (Ngày 57 A): nhập mã đơn + SĐT thì
// thấy trạng thái đơn. Chỉ trả về thông tin công khai của đơn:
// KHÔNG trả địa chỉ, SĐT, email, ghi chú (cả nội bộ lẫn của khách).
// SĐT khớp khi là SĐT người đặt HOẶC người nhận, sau khi chuẩn hóa
// (+84 / khoảng trắng / dấu gạch đều quy về dạng 0 đầu).
// Mã sai định dạng hoặc không khớp SĐT → null, không lộ gì thêm
// (kẻ dò không phân biệt được "sai mã" hay "sai SĐT").

import type { OrderStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { ORDER_CODE_RE } from "@/lib/admin/orders";
import { orderStatusLabel } from "@/lib/order-labels";

export type PublicOrderLookup = {
  code: string;
  status: OrderStatus;
  statusLabel: string;
  createdAt: Date;
  deliveryDate: Date;
  deliverySlot: string;
  area: string;
  receiverNameMasked: string;
  paymentMethod: string;
  paymentStatus: string;
  total: number;
  itemsSummary: string;
};

// Chuẩn hóa SĐT về dạng 0 đầu: bỏ mọi ký tự không phải số, +84/84
// đầu → 0. Số đã lưu trong DB ở dạng 0 đầu nên so sánh sau chuẩn
// hóa cả hai phía.
export function normalizeLookupPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("84") && digits.length === 11) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

// Che tên người nhận: giữ nguyên từ đầu tiên, các từ sau chỉ giữ
// ký tự đầu + "***" (vd "Người Nhận DB" → "Người N*** D***").
export function maskReceiverName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  return words
    .map((w, i) => (i === 0 ? w : `${w.charAt(0)}***`))
    .join(" ");
}

export async function lookupOrderByCodeAndPhone(
  code: string,
  phone: string,
): Promise<PublicOrderLookup | null> {
  const cleanCode = code.trim().toUpperCase();
  if (!ORDER_CODE_RE.test(cleanCode)) return null;
  const want = normalizeLookupPhone(phone);
  if (want.length < 9) return null;
  const order = await db.order.findUnique({
    where: { code: cleanCode },
    include: { items: { orderBy: { id: "asc" } } },
  });
  if (!order) return null;
  const sender = normalizeLookupPhone(order.senderPhone);
  const receiver = normalizeLookupPhone(order.receiverPhone);
  if (want !== sender && want !== receiver) return null;
  return {
    code: order.code,
    status: order.status,
    statusLabel: orderStatusLabel(order.status),
    createdAt: order.createdAt,
    deliveryDate: order.deliveryDate,
    deliverySlot: order.deliverySlot,
    area: order.area,
    receiverNameMasked: maskReceiverName(order.receiverName),
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    total: order.total,
    itemsSummary: order.items.map((i) => `${i.name} × ${i.quantity}`).join("; "),
  };
}
