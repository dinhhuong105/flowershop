import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import {
  evaluateReadiness,
  getReadinessData,
  type ReadinessStatus,
} from "@/lib/admin/readiness";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sẵn sàng chạy thật",
  robots: { index: false, follow: false },
};

// Trang "Sẵn sàng chạy thật" (Ngày 24 v2-C): chỉ đọc — Henry tự xem
// còn thiếu gì để mở bán, không cần chờ báo cáo. Trang có
// Cache-Control: no-store (next.config.ts — toàn bộ /admin/*).
// KHÔNG hiển thị bất kỳ giá trị bí mật nào (chỉ "đã đặt/chưa đặt",
// số lượng, host tên miền).

const STATUS_UI: Record<ReadinessStatus, { label: string; mark: string; badge: string }> = {
  pass: { label: "Đạt", mark: "✓", badge: "bg-green-100 text-green-800" },
  fail: { label: "Chưa", mark: "✗", badge: "bg-red-100 text-red-800" },
  warn: { label: "Cần xem", mark: "⚠", badge: "bg-amber-100 text-amber-800" },
  info: { label: "Thông tin", mark: "ⓘ", badge: "bg-slate-100 text-slate-700" },
};

export default async function AdminReadinessPage() {
  await requireAdmin();
  const report = evaluateReadiness(await getReadinessData());
  return (
    <div>
      <h1 className="text-3xl font-bold text-slate-900">Sẵn sàng chạy thật</h1>
      <p className="mt-2 text-sm text-slate-600">
        Kiểm tra chỉ đọc — xem shop còn thiếu gì trước khi mở bán. Trang này không hiện bất kỳ
        giá trị bí mật nào (số tài khoản, token, khóa mã hóa chỉ hiện “đã đặt/chưa đặt”).
      </p>

      <p role="status" className="mt-4 text-lg font-semibold text-slate-900">
        {report.readyCount}/{report.totalCount} mục đã sẵn sàng
      </p>

      {report.priorities.length > 0 && (
        <section aria-label="Việc nên làm tiếp" className="mt-4 rounded border border-amber-200 bg-amber-50 p-4">
          <h2 className="text-sm font-bold text-amber-900">Việc nên làm tiếp</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-amber-900">
            {report.priorities.map((label) => (
              <li key={label}>{label}</li>
            ))}
          </ol>
        </section>
      )}

      {/* Bảng ≥ 768 px; dưới 768 px dùng thẻ xếp dọc (mẫu các bảng
          admin khác, ngày 25 B1): mỗi mục một thẻ gồm nhãn trạng thái,
          tên mục, chi tiết đầy đủ xuống dòng, liên kết "Sửa ở đâu"
          ở cuối. Bảng cũ min-w-[640px] trong overflow-x-auto bị cắt
          cột "Chi tiết"/"Sửa ở đâu" ở 390 px. */}
      <div className="mt-6 hidden overflow-x-auto rounded border border-slate-200 bg-white md:block">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <th scope="col" className="px-4 py-3 font-semibold">Trạng thái</th>
              <th scope="col" className="px-4 py-3 font-semibold">Mục kiểm tra</th>
              <th scope="col" className="px-4 py-3 font-semibold">Chi tiết</th>
              <th scope="col" className="px-4 py-3 font-semibold">Sửa ở đâu</th>
            </tr>
          </thead>
          <tbody>
            {report.checks.map((check) => {
              const ui = STATUS_UI[check.status];
              return (
                <tr key={check.id} className="border-b border-slate-100 last:border-b-0">
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${ui.badge}`}
                    >
                      <span aria-hidden="true">{ui.mark}</span> {ui.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{check.title}</td>
                  <td className="px-4 py-3 text-slate-600">{check.detail}</td>
                  <td className="px-4 py-3">
                    {check.fixHref !== "" ? (
                      <Link href={check.fixHref} className="font-semibold text-green-800 underline">
                        {check.fixLabel}
                      </Link>
                    ) : (
                      <span className="text-slate-600">{check.fixLabel}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Thẻ dưới 768 px (ngày 25 B1). */}
      <ul className="mt-6 space-y-4 md:hidden">
        {report.checks.map((check) => {
          const ui = STATUS_UI[check.status];
          return (
            <li
              key={check.id}
              data-testid="readiness-card"
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${ui.badge}`}
                >
                  <span aria-hidden="true">{ui.mark}</span> {ui.label}
                </span>
                <span className="font-semibold text-slate-900">{check.title}</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{check.detail}</p>
              <p className="mt-3 text-sm">
                {check.fixHref !== "" ? (
                  <Link
                    href={check.fixHref}
                    className="inline-flex min-h-11 items-center font-semibold text-green-800 underline"
                  >
                    {check.fixLabel} →
                  </Link>
                ) : (
                  <span className="text-slate-600">{check.fixLabel}</span>
                )}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
