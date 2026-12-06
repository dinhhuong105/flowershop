// Trang tra cứu đơn hàng cho khách (Ngày 57 A).
// Trang KHÔNG cho lập chỉ mục; header Cache-Control: no-store đặt
// trong next.config.ts cho mọi trang đơn hàng (thông tin cá nhân).

import type { Metadata } from "next";
import OrderLookupForm from "@/components/order/OrderLookupForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tra cứu đơn hàng",
  description:
    "Nhập mã đơn hàng và số điện thoại để xem trạng thái đơn hàng của bạn.",
  robots: { index: false },
};

export default function OrderLookupPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold text-ink">Tra cứu đơn hàng</h1>
      <p className="mt-2 text-sm text-ink-soft">
        Nhập mã đơn hàng (10 ký tự trong tin nhắn/email xác nhận) và số điện thoại
        người đặt hoặc người nhận để xem trạng thái đơn hàng.
      </p>
      <OrderLookupForm />
    </main>
  );
}
