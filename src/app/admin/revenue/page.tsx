// Trang báo cáo doanh thu theo kỳ trong admin (Ngày 57 C).
// Mặc định 30 ngày gần nhất. Doanh thu tính theo ngày HOÀN TẤT
// (giờ VN), cộng theo ĐƠN (đơn hoàn tất 2 lần chỉ tính 1 lần);
// đơn theo trạng thái tính theo ngày TẠO. Trang chỉ admin xem
// được (requireAdmin ở layout + đầu trang).

import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { getRevenueReport } from "@/lib/admin/revenue-report";
import { orderStatusLabel } from "@/lib/order-labels";
import { formatVND } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Báo cáo doanh thu",
  robots: { index: false, follow: false },
};

export default async function AdminRevenuePage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const result = await getRevenueReport(params.from, params.to);
  return (
    <div>
      <h1 className="text-3xl font-bold text-slate-900">Báo cáo doanh thu</h1>
      <p className="mt-2 text-sm text-slate-600">
        Doanh thu tính theo ngày hoàn tất đơn (giờ VN); đơn theo trạng thái tính theo ngày tạo
        đơn. Tối đa 92 ngày mỗi lần xem.
      </p>

      <form method="get" className="mt-6 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="field-from" className="block text-sm font-semibold text-slate-900">
            Từ ngày
          </label>
          <input
            id="field-from"
            name="from"
            type="date"
            defaultValue={result.ok ? result.report.from : (params.from ?? "")}
            className="mt-1 min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
        </div>
        <div>
          <label htmlFor="field-to" className="block text-sm font-semibold text-slate-900">
            Đến ngày
          </label>
          <input
            id="field-to"
            name="to"
            type="date"
            defaultValue={result.ok ? result.report.to : (params.to ?? "")}
            className="mt-1 min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
        </div>
        <button
          type="submit"
          className="flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-5 text-sm font-bold text-white"
        >
          Xem báo cáo
        </button>
      </form>

      {!result.ok ? (
        <p role="alert" className="mt-6 rounded-xl border border-red-300 bg-white p-4 font-bold text-red-700">
          {result.error}
        </p>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-600">Tổng doanh thu</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {formatVND(result.report.totalRevenue)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-600">Đơn hoàn tất</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {result.report.completedOrderCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-600">Đơn tạo mới</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {result.report.createdOrderCount}
              </p>
            </div>
          </div>

          <h2 className="mt-8 text-xl font-bold text-slate-900">Doanh thu theo ngày</h2>
          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th scope="col" className="px-4 py-3 font-semibold">Ngày</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Đơn hoàn tất</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Doanh thu</th>
                </tr>
              </thead>
              <tbody>
                {result.report.byDay.map((d) => (
                  <tr key={d.day} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">{d.day}</td>
                    <td className="px-4 py-3">{d.orderCount}</td>
                    <td className="px-4 py-3 font-bold">{formatVND(d.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="mt-8 text-xl font-bold text-slate-900">Đơn theo trạng thái</h2>
          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th scope="col" className="px-4 py-3 font-semibold">Trạng thái</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Số đơn</th>
                </tr>
              </thead>
              <tbody>
                {result.report.byStatus.map((s) => (
                  <tr key={s.status} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">{orderStatusLabel(s.status)}</td>
                    <td className="px-4 py-3 font-bold">{s.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="mt-8 text-xl font-bold text-slate-900">Sản phẩm bán chạy</h2>
          <p className="mt-2 text-sm text-slate-600">
            Top sản phẩm tính theo giá dòng, chưa trừ giảm giá, không gồm phí ship.
          </p>
          {result.report.topProducts.length === 0 ? (
            <p className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              Chưa có đơn hoàn tất nào trong khoảng ngày này.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th scope="col" className="px-4 py-3 font-semibold">Sản phẩm</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Số lượng</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Doanh thu</th>
                  </tr>
                </thead>
                <tbody>
                  {result.report.topProducts.map((p) => (
                    <tr key={`${p.productId}-${p.name}`} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-3">{p.name}</td>
                      <td className="px-4 py-3">{p.quantity}</td>
                      <td className="px-4 py-3 font-bold">{formatVND(p.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
