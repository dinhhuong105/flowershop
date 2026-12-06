import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminOrder } from "@/lib/admin/orders";
import { getSlipPayment } from "@/lib/admin/delivery-slip";
import { getSettings } from "@/lib/settings-cache";
import { formatVND } from "@/lib/format";
import PrintButton from "@/components/admin/PrintButton";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Phiếu giao hàng",
  robots: { index: false, follow: false },
};

// Phiếu giao hàng (Ngày 8 §2.2, sửa Ngày 53 V2, Ngày 54 P1.4):
// HTML + CSS @media print, khổ A6 dọc (mặc định Ngày 53 — Henry
// chưa chọn khổ khác), mỗi đơn một trang, không JS thư viện. Nội
// dung phiếu render phía server nên xem được khi tắt JS; nút "In"
// gọi window.print(), tắt JS thì dùng lệnh in của trình duyệt
// (Ctrl+P).
// Ngày 54 P1.4: (1) tiêu đề phiếu (tên shop + "Phiếu giao hàng" +
// mã đơn + ngày đặt) nằm trong <thead> của bảng phiếu nên Chrome
// lặp lại ở MỌI trang in — đơn dài sang trang vẫn có mã đơn;
// (2) thu gọn khoảng cách/cỡ chữ CHỈ khi in (print:) để đơn ≤3 SP,
// địa chỉ + ghi chú ngắn vừa đúng 1 trang A6 (khổ @page giữ nguyên
// `105mm 148mm` tường minh, không dùng tên A6); màn hình không đổi.
// "Thu hộ" theo getSlipPayment: COD chưa thanh toán = tổng tiền; đã
// thanh toán = 0 ₫; chuyển khoản đã xác nhận = 0 ₫; chuyển khoản
// CHƯA xác nhận → cảnh báo, KHÔNG in số thu; đơn đã hủy → không in
// phiếu, chỉ báo đơn đã hủy. Nav quản trị và nút "In" ẩn khi in.

function formatVnDate(date: Date): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function formatVnDateTime(date: Date): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export default async function AdminOrderPrintPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  await requireAdmin();
  const { code } = await params;
  const order = await getAdminOrder(code);
  if (!order) notFound();
  const slip = getSlipPayment(order);
  const settings = await getSettings();

  // Đơn đã hủy: KHÔNG in phiếu, chỉ báo đơn đã hủy (Ngày 53 V2).
  if (slip.cancelled) {
    return (
      <div>
        <div className="mb-4 flex flex-wrap items-center gap-3 print:hidden">
          <PrintButton />
          <noscript>
            <p className="text-sm text-ink-soft">
              Trình duyệt đã tắt JavaScript — bấm Ctrl+P để in.
            </p>
          </noscript>
        </div>
        <section
          aria-label="Đơn đã hủy"
          className="mx-auto w-full max-w-[85mm] rounded-[3px] border border-line bg-white p-6 text-ink print:rounded-none print:border-0 print:p-0"
        >
          <p
            role="alert"
            data-testid="print-cancelled-banner"
            className="mb-4 rounded-[3px] border border-danger bg-danger px-4 py-3 text-center text-base font-bold text-white print:[print-color-adjust:exact]"
          >
            ĐƠN ĐÃ HỦY — KHÔNG GIAO
          </p>
          <p className="mt-1 text-sm">
            Mã đơn: <strong data-testid="print-order-code">{order.code}</strong>
          </p>
          <p className="mt-5 text-sm text-ink-soft">Đơn đã hủy — không thu tiền, không giao hàng.</p>
        </section>
      </div>
    );
  }

  return (
    <div>
      <style>{`
        @page { size: 105mm 148mm; margin: 10mm; }
        @media print {
          header, .no-print { display: none !important; }
          body { background: #fff !important; }
          /* Nền kem của khung quản trị (div bọc ngoài trong layout
             admin, con của <main id="noi-dung-chinh"> ở layout gốc)
             cũng phải trắng khi in (Ngày 10 D10-4): không có dòng
             này thì dưới phiếu còn một dải nền kem — PDF phải "chỉ
             có phiếu" trên nền trắng. Chỉ tác động div bọc ngoài đó,
             không đụng tới nền đỏ của dải hủy bên trong. */
          main#noi-dung-chinh > div { background: #fff !important; }
          main { padding: 0 !important; }
        }
      `}</style>
      {/* Khối nút + hướng dẫn ẩn hẳn khi in (Ngày 10 D10-4):
          nút "In" và dòng hướng dẫn đã có class no-print (ẩn bằng
          CSS @media print bên dưới) — thêm print:hidden ở div bọc để
          chắc chắn cả khối biến mất, không còn hàng trống trên giấy. */}
      <div className="mb-4 flex flex-wrap items-center gap-3 print:hidden">
        <PrintButton />
        <p className="no-print text-sm text-ink-soft">
          Phiếu in khổ A6 dọc — bấm “In” rồi chọn máy in hoặc lưu thành PDF.
        </p>
        <noscript>
          <p className="text-sm text-ink-soft">
            Trình duyệt đã tắt JavaScript — bấm Ctrl+P để in.
          </p>
        </noscript>
      </div>

      {/* Khung phiếu (Ngày 10 D10-4): trên màn hình vẫn bo góc +
          viền + đệm; khi in thì bỏ hết (print:rounded-none,
          print:border-0, print:p-0) để phiếu in ra sạch như giấy
          trắng, không còn khung thừa. */}
      <section
        aria-label="Phiếu giao hàng"
        className="mx-auto w-full max-w-[85mm] rounded-[3px] border border-line bg-white p-6 text-ink print:rounded-none print:border-0 print:p-0"
      >
        {/* Cảnh báo chuyển khoản chưa xác nhận (Ngày 53 V2): in được
            nhờ print-color-adjust: exact như dải hủy bên dưới. */}
        {slip.warnUnconfirmedBank ? (
          <p
            role="alert"
            data-testid="print-payment-warning"
            className="mb-4 rounded-[3px] border border-danger bg-danger px-4 py-3 text-center text-base font-bold text-white print:[print-color-adjust:exact]"
          >
            CHƯA XÁC NHẬN THANH TOÁN — CHƯA GIAO
          </p>
        ) : null}
        <table className="w-full border-collapse">
          <thead className="print:table-header-group">
            <tr>
              <td className="p-0 text-left align-top">
                <p className="text-base font-bold print:text-sm">{settings.siteName}</p>
                <h1 className="mt-1 font-display text-2xl font-semibold print:text-xl">Phiếu giao hàng</h1>
                <p className="mt-1 text-sm print:text-xs">
                  Mã đơn: <strong data-testid="print-order-code">{order.code}</strong>
                </p>
                <p className="mt-1 text-sm print:text-xs">
                  Ngày đặt: <strong>{formatVnDateTime(order.createdAt)}</strong>
                </p>
              </td>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="p-0 text-left align-top">
        <dl className="mt-4 space-y-2 text-sm print:mt-2 print:space-y-1 print:text-xs">
          <div className="flex justify-between gap-3">
            <dt className="text-ink-soft">Người nhận</dt>
            <dd className="text-right font-bold">{order.receiverName}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-soft">Số điện thoại</dt>
            <dd className="text-right font-bold">{order.receiverPhone}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-soft">Địa chỉ</dt>
            <dd className="text-right font-bold">{order.address}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-soft">Khu vực</dt>
            <dd className="text-right font-bold">{order.area}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-soft">Thời gian giao</dt>
            <dd className="text-right font-bold">
              {formatVnDate(order.deliveryDate)} — {order.deliverySlot}
            </dd>
          </div>
          {order.note ? (
            <div className="flex justify-between gap-3">
              <dt className="text-ink-soft">Ghi chú</dt>
              <dd className="text-right font-bold">{order.note}</dd>
            </div>
          ) : null}
          {order.cardMessage ? (
            <div className="flex justify-between gap-3">
              <dt className="text-ink-soft">Lời nhắn trên thiệp</dt>
              <dd className="text-right font-bold">{order.cardMessage}</dd>
            </div>
          ) : null}
        </dl>

        <h2 className="mt-5 text-base font-bold print:mt-2 print:text-sm">Sản phẩm</h2>
        <ul className="mt-2 space-y-1 text-sm print:mt-1 print:text-xs">
          {order.items.map((item, i) => (
            <li key={i} className="flex justify-between gap-3 break-inside-avoid">
              <span>
                {item.name} × {item.quantity}
              </span>
              <span className="font-bold">{formatVND(item.price * item.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-line pt-3 text-sm break-inside-avoid print:mt-2 print:space-y-1 print:pt-2 print:text-xs">
          <div className="flex justify-between gap-3">
            <dt className="text-ink-soft">Tạm tính</dt>
            <dd className="font-bold">{formatVND(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-soft">Phí giao hàng</dt>
            <dd className="font-bold">{formatVND(order.shippingFee)}</dd>
          </div>
          {order.deliverySurcharge > 0 ? (
            <div className="flex justify-between gap-3">
              <dt className="text-ink-soft">Phụ phí giao hàng</dt>
              <dd className="font-bold">{formatVND(order.deliverySurcharge)}</dd>
            </div>
          ) : null}
          {/* Ngày 57 B: đơn dùng mã thì hiện dòng giảm giá (tổng cộng
              và thu hộ đã trừ mức giảm — xem getSlipPayment). */}
          {order.discountAmount > 0 && order.voucherCode ? (
            <div className="flex justify-between gap-3">
              <dt className="text-ink-soft">Giảm giá ({order.voucherCode})</dt>
              <dd className="font-bold">−{formatVND(order.discountAmount)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-3 border-t border-line pt-3 text-base print:pt-2 print:text-sm">
            <dt className="font-bold">Tổng cộng</dt>
            <dd className="font-bold">{formatVND(order.total)}</dd>
          </div>
          {/* Số thu chỉ in khi getSlipPayment trả số (collect !==
              null): chuyển khoản chưa xác nhận không in hàng này. */}
          {slip.collect !== null ? (
            <div className="flex justify-between gap-3 border-t border-line pt-3 text-base print:pt-2 print:text-sm">
              <dt className="font-bold">Thu hộ</dt>
              <dd data-testid="print-cod" className="font-bold">
                {formatVND(slip.collect)}
              </dd>
            </div>
          ) : null}
        </dl>
        <p className="mt-5 text-sm text-ink-soft print:mt-2 print:text-xs">
          {order.paymentMethod === "COD"
            ? "Thanh toán khi nhận hàng (COD)."
            : "Chuyển khoản ngân hàng."}
        </p>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  );
}
