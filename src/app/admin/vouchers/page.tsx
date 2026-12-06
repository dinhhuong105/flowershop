// Danh sách mã giảm giá quản trị (Ngày 57 B): mã, loại, giá trị,
// đơn tối thiểu, lượt đã dùng/giới hạn, hạn, trạng thái; bật/tắt
// và xóa ngay tại dòng (xóa chỉ khi chưa có lượt dùng nào).

import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { listAdminVouchers } from "@/lib/admin/vouchers";
import { formatVND } from "@/lib/format";
import { deleteVoucherFormAction, toggleVoucherFormAction } from "@/app/actions/admin-vouchers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mã giảm giá",
  robots: { index: false, follow: false },
};

function formatDate(d: Date | null): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export default async function AdminVouchersPage() {
  await requireAdmin();
  const vouchers = await listAdminVouchers();
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold text-slate-900">Mã giảm giá</h1>
        <Link
          href="/admin/vouchers/new"
          className="ml-auto flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-5 text-sm font-bold text-white transition-opacity hover:opacity-90"
        >
          + Thêm mã giảm giá
        </Link>
      </div>
      <p role="status" className="mt-2 text-sm text-slate-600">
        Tìm thấy {vouchers.length} mã
      </p>

      {vouchers.length === 0 ? (
        <p className="mt-6 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Chưa có mã giảm giá nào.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th scope="col" className="px-4 py-3 font-semibold">Mã</th>
                <th scope="col" className="px-4 py-3 font-semibold">Loại</th>
                <th scope="col" className="px-4 py-3 font-semibold">Giá trị</th>
                <th scope="col" className="px-4 py-3 font-semibold">Đơn tối thiểu</th>
                <th scope="col" className="px-4 py-3 font-semibold">Đã dùng</th>
                <th scope="col" className="px-4 py-3 font-semibold">Hết hạn</th>
                <th scope="col" className="px-4 py-3 font-semibold">Trạng thái</th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  <span className="sr-only">Thao tác</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {vouchers.map((v) => (
                <tr key={v.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-bold text-slate-900">
                    <Link href={`/admin/vouchers/${v.id}`} className="hover:underline">
                      {v.code}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{v.type === "PERCENT" ? "Phần trăm" : "Tiền cố định"}</td>
                  <td className="px-4 py-3">
                    {v.type === "PERCENT" ? `${v.value}%` : formatVND(v.value)}
                  </td>
                  <td className="px-4 py-3">{v.minOrder > 0 ? formatVND(v.minOrder) : "—"}</td>
                  <td className="px-4 py-3">
                    {v.usedCount}
                    {v.maxUses !== null ? ` / ${v.maxUses}` : ""}
                  </td>
                  <td className="px-4 py-3">{formatDate(v.expiresAt)}</td>
                  <td className="px-4 py-3">{v.isActive ? "Đang bật" : "Đã tắt"}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <form action={toggleVoucherFormAction.bind(null, v.id)}>
                        <button
                          type="submit"
                          className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900"
                        >
                          {v.isActive ? "Tắt" : "Bật"}
                        </button>
                      </form>
                      {v._count.redemptions === 0 ? (
                        <form action={deleteVoucherFormAction.bind(null, v.id)}>
                          <button
                            type="submit"
                            className="min-h-9 rounded-lg border border-red-300 bg-white px-3 text-xs font-bold text-red-700"
                          >
                            Xóa
                          </button>
                        </form>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
