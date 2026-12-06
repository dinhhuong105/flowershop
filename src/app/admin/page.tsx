import type { Metadata } from "next";
import Link from "next/link";
import type { OrderStatus } from "@prisma/client";
import { requireAdmin } from "@/lib/admin/auth";
import { retryFailedOutbox } from "@/lib/email";
import { after } from "next/server";
import {
  getAdminDashboardStats,
  getOrderStatusCounts,
  getRecentOrders,
} from "@/lib/admin/dashboard";
import { formatVND } from "@/lib/format";
import { formatVnDateTime } from "@/lib/vn-datetime";
import { orderStatusLabel } from "@/lib/order-labels";
import OrderStatusBadge from "@/components/order/OrderStatusBadge";
import { getBackupHold, getLastAutoBackupAt, getLastBackupAttempt, isBackupAttemptInterrupted, isBackupConfigured } from "@/lib/backup/cron";
import { formatDeferredSince, getDeferredItems } from "@/lib/admin/deferred-items";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tổng quan",
  robots: { index: false, follow: false },
};

// Trang tổng quan quản trị (Ngày 9 D9-8): số đơn cần xử lý, đơn giao
// hôm nay, chuyển khoản chưa thu, doanh thu đơn COMPLETED hôm nay và
// 7 ngày. Mọi số lấy trực tiếp từ DB (không cache): trang force-dynamic
// + header no-store cho /admin (next.config.ts).
//
// QUYẾT ĐỊNH (Ngày 9): sau đăng nhập vào ĐÂY (/admin), không vào
// /admin/orders nữa — tổng quan trước, rồi bấm vào từng mục để xem
// danh sách đơn. Ba chỗ chuyển sau đăng nhập (route /api/admin/login,
// /login, LoginForm) đều đổi theo.
//
// D10-2: link thẻ phải ra đúng số trên thẻ — thẻ "Đơn giao hôm nay"
// thêm exclude=CANCELLED (trước đây lẫn 1 đơn hủy, danh sách ra 12
// trong khi thẻ ghi 11); thẻ "Chuyển khoản chưa thu" thêm
// method=BANK_TRANSFER + exclude=CANCELLED (trước đây lẫn cả COD
// chưa thu, danh sách ra 24 trong khi thẻ ghi 7). Hai thẻ doanh thu
// KHÔNG thể khớp số đơn với số tiền (doanh thu tính theo ngày hoàn
// tất, danh sách lọc theo ngày giao) nên đổi nhãn thành "Xem đơn đã
// giao" — không hứa danh sách khớp tổng tiền — và dòng phụ thành
// "Danh sách đơn đã giao".
//
// THIẾT KẾ LẠI LẦN 2, 25/11 (đúng màu/style ảnh mẫu của Henry):
// 5 thẻ số liệu 1 hàng ở màn hình rộng (xl), icon mỗi thẻ một ô
// màu pastel khác nhau như ảnh mẫu (xanh dương, xanh lá, tím, cam,
// hồng), số to đậm màu navy, chữ sans (KHÔNG dùng font serif
// Playfair trong admin), thẻ trắng bo góc lớn rounded-xl, nền
// trang xám nhạt. Số tiền cỡ text-2xl — "4.130.000 ₫" vừa một
// dòng ở 1440 px (nội dung thẻ ~171 px) và 1280 px (~139 px).
// Cột phải "Tiến độ đơn hàng" + "Thống kê theo trạng thái"
// (biểu đồ tròn conic-gradient, không thêm thư viện). Mọi số lấy
// từ DB — không bịa phần trăm tăng trưởng như ảnh mẫu (ảnh mẫu có
// "↑12%" so với tháng trước; shop chưa có số liệu đó nên KHÔNG hiện).
//
// PREPARING KHÔNG render (verdict Ngày 10 + kiểm lại trong code:
// PREPARING: [] trong bảng chuyển trạng thái, không đường nào tạo
// ra đơn ở trạng thái này nên dòng đó mãi bằng 0 — chỉ không hiển
// thị, KHÔNG sửa enum/label/hàm đếm).

// Màu từng trạng thái cho thanh tiến độ + biểu đồ tròn (bảng màu
// ảnh mẫu: xanh dương, tím, cam, xanh lá, xám).
const STATUS_COLORS: Record<OrderStatus, string> = {
  NEW: "#3b82f6",
  CONFIRMED: "#8b5cf6",
  PREPARING: "#94a3b8",
  DELIVERING: "#f59e0b",
  COMPLETED: "#22c55e",
  CANCELLED: "#94a3b8",
};

const ICON_CLIPBOARD = (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="8" y="2" width="8" height="4" rx="1" />
    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
    <path d="M9 12h6" />
    <path d="M9 16h6" />
  </svg>
);
const ICON_TRUCK = (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
    <path d="M15 18h-5" />
    <path d="M14 9h4l4 4v4a1 1 0 0 1-1 1h-2" />
    <circle cx="7" cy="18" r="2" />
    <circle cx="17" cy="18" r="2" />
  </svg>
);
const ICON_BANKNOTE = (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="6" width="20" height="12" rx="2" />
    <circle cx="12" cy="12" r="2" />
    <path d="M6 12h.01M18 12h.01" />
  </svg>
);
const ICON_CHART = (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 3v16a2 2 0 0 0 2 2h16" />
    <path d="M7 14v3" />
    <path d="M12 10v7" />
    <path d="M17 6v11" />
  </svg>
);

export default async function AdminDashboardPage() {
  await requireAdmin();
  // Quét lười email (Ngày 26 Phần C): thử lại hàng FAILED còn dưới
  // 3 lần trong 24 giờ — chạy nền sau khi trả trang, không chặn
  // tổng quan; tắt/chưa cấu hình thì không làm gì.
  after(() => retryFailedOutbox());
  const [stats, statusCounts, recentOrders, lastAutoBackup, backupHold, lastBackupAttempt] = await Promise.all([
    getAdminDashboardStats(),
    getOrderStatusCounts(),
    getRecentOrders(5),
    getLastAutoBackupAt(),
    getBackupHold(),
    getLastBackupAttempt(),
  ]);
  // Ngày 29 C: lần thử "running" quá 10 phút = bị ngắt giữa chừng.
  const backupInterrupted = isBackupAttemptInterrupted(lastBackupAttempt);
  // Ngày 28 B4: cảnh báo sao lưu trên Tổng quan — lần thành công
  // gần nhất quá 36 giờ, hoặc đã cấu hình đủ biến mà chưa từng
  // thành công lần nào. Chưa cấu hình thì không cảnh báo (cron
  // chưa chạy được là chuyện đã biết, xem trang Sao lưu).
  const lastAutoBackupMs = lastAutoBackup ? Date.parse(lastAutoBackup) : NaN;
  const backupNeverSucceeded = Number.isNaN(lastAutoBackupMs);
  const backupStale =
    !backupNeverSucceeded && Date.now() - lastAutoBackupMs > 36 * 60 * 60 * 1000;
  const backupConfiguredNeverSucceeded =
    backupNeverSucceeded && isBackupConfigured(process.env);
  const showBackupWarning = backupStale || backupConfiguredNeverSucceeded;
  // PREPARING không render (xem ghi chú trên): hàm đếm vẫn trả đủ
  // 6 trạng thái (test:db kiểm), chỉ lọc ra khỏi hiển thị ở đây.
  const visibleCounts = statusCounts.filter((row) => row.status !== "PREPARING");
  const totalOrders = visibleCounts.reduce((sum, row) => sum + row.count, 0);

  // Biểu đồ tròn: conic-gradient từ số đếm theo trạng thái. Tổng 0
  // đơn thì vẽ vòng xám trơn (không chia phần trăm cho số 0).
  let acc = 0;
  const donutBackground =
    totalOrders > 0
      ? `conic-gradient(${visibleCounts
          .filter((row) => row.count > 0)
          .map((row) => {
            const from = ((acc / totalOrders) * 100).toFixed(2);
            acc += row.count;
            const to = ((acc / totalOrders) * 100).toFixed(2);
            return `${STATUS_COLORS[row.status]} ${from}% ${to}%`;
          })
          .join(", ")})`
      : "#e2e8f0";

  const cards: Array<{
    label: string;
    value: string;
    hint: string;
    href: string;
    linkLabel: string;
    icon: React.ReactNode;
    iconClass: string;
    // Ngày 17 N3: dòng phụ dưới thẻ (vd "N đơn đã quá hạn giao")
    // kèm link lọc đúng số trên dòng (số thẻ = số danh sách đích).
    subText?: string;
    subHref?: string;
  }> = [
    {
      label: "Đơn cần xử lý",
      value: String(stats.pendingCount),
      hint: "Mới nhận, đã xác nhận, đang giao",
      href: "/admin/orders?tab=pending",
      linkLabel: "Xem danh sách →",
      icon: ICON_CLIPBOARD,
      iconClass: "bg-blue-100 text-blue-600",
      // Ngày 19 A3: dòng phụ "N đơn đã quá hạn giao" CHỈ hiện khi
      // N > 0 — khi N = 0 thì không hiện dòng đỏ "0 đơn..." nữa.
      ...(stats.overduePendingCount > 0
        ? {
            subText: `${stats.overduePendingCount} đơn đã quá hạn giao`,
            subHref: "/admin/orders?tab=pending&overdue=1",
          }
        : {}),
    },
    {
      label: "Đơn giao hôm nay",
      value: String(stats.todayDeliveryCount),
      hint: "Không tính đơn đã hủy",
      href: `/admin/orders?tab=all&date=${stats.todayVn}&exclude=CANCELLED`,
      linkLabel: "Xem danh sách →",
      icon: ICON_TRUCK,
      iconClass: "bg-green-100 text-green-600",
    },
    {
      label: "Chuyển khoản chưa thu",
      value: String(stats.unpaidBankTransferCount),
      hint: "Đơn chuyển khoản, chưa thanh toán",
      href: "/admin/orders?tab=all&payment=UNPAID&method=BANK_TRANSFER&exclude=CANCELLED",
      linkLabel: "Xem danh sách →",
      icon: ICON_BANKNOTE,
      iconClass: "bg-violet-100 text-violet-600",
    },
    {
      label: "Doanh thu hôm nay",
      value: formatVND(stats.revenueToday),
      hint: "Danh sách đơn đã giao",
      href: "/admin/orders?tab=COMPLETED",
      linkLabel: "Xem đơn đã giao →",
      icon: ICON_CHART,
      iconClass: "bg-orange-100 text-orange-600",
    },
    {
      label: "Doanh thu 7 ngày",
      value: formatVND(stats.revenue7Days),
      hint: "Danh sách đơn đã giao",
      href: "/admin/orders?tab=COMPLETED",
      linkLabel: "Xem đơn đã giao →",
      icon: ICON_CHART,
      iconClass: "bg-pink-100 text-pink-600",
    },
  ];

  return (
    <div>
      <h1 className="text-3xl font-bold text-slate-900">Tổng quan</h1>
      <p className="mt-2 text-sm text-slate-600">
        Cập nhật lúc {formatVnDateTime(new Date())}.
      </p>

      {/* Ngày 29 A: đang tạm giữ bản cũ (số mới giảm mạnh so với
          mốc) — cảnh báo kèm số mốc + số mới, dẫn sang trang Sao
          lưu để xác nhận. */}
      {backupHold ? (
        <div
          data-testid="dashboard-backup-hold"
          className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <strong>Đang tạm giữ bản cũ: </strong>
          bản sao lưu mới có {backupHold.newOrders} đơn / {backupHold.newProducts} sản phẩm — dưới
          50% mốc ({backupHold.baselineOrders} đơn / {backupHold.baselineProducts} sản phẩm) nên
          chưa xóa bản cũ nào.{" "}
          <Link href="/admin/settings/backup" className="font-semibold underline">
            Xem trang Sao lưu →
          </Link>
        </div>
      ) : null}

      {/* Ngày 29 C: lần sao lưu gần nhất bị ngắt giữa chừng. */}
      {backupInterrupted ? (
        <div
          data-testid="dashboard-backup-interrupted"
          className="mt-4 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900"
        >
          <strong>Sao lưu bị ngắt giữa chừng: </strong>
          lần sao lưu tự động gần nhất bắt đầu chạy mà quá 10 phút vẫn chưa xong — kiểm tra log
          trên Vercel.{" "}
          <Link href="/admin/settings/backup" className="font-semibold underline">
            Xem trang Sao lưu →
          </Link>
        </div>
      ) : null}

      {showBackupWarning ? (
        <div
          data-testid="dashboard-backup-warning"
          className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <strong>Cảnh báo sao lưu: </strong>
          {backupStale
            ? "lần sao lưu tự động thành công gần nhất đã quá 36 giờ — kiểm tra cron và khóa sao lưu trên Vercel."
            : "đã cấu hình đủ biến sao lưu mà chưa có lần sao lưu tự động nào thành công — kiểm tra cron trên Vercel."}{" "}
          <Link href="/admin/settings/backup" className="font-semibold underline">
            Xem trang Sao lưu →
          </Link>
        </div>
      ) : null}

      {/* Ngày 61 P4: mục đang hoãn — Henry nhìn thấy ngay khi vào
          admin (/admin là trang đầu sau đăng nhập). Danh sách tĩnh
          trong src/lib/admin/deferred-items.ts; thêm mục mới chỉ
          cần thêm phần tử, không cần migration hay DB. */}
      <div
        data-testid="dashboard-deferred-items"
        className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
      >
        <h2 className="text-base font-bold">Mục đang hoãn</h2>
        <p className="mt-1 text-slate-700">
          Các việc đã quyết định hoãn — chưa làm, chưa quên. Mỗi mục ghi rõ mục đích, độ ưu
          tiên, hoãn từ khi nào và điều kiện làm lại.
        </p>
        <ul className="mt-3 space-y-3">
          {getDeferredItems().map((item) => (
            <li
              key={item.id}
              data-testid={`deferred-item-${item.id}`}
              className="rounded-lg border border-amber-200 bg-white p-3 text-slate-800"
            >
              <p>
                <strong>{item.title}</strong>{" "}
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                  Ưu tiên: {item.priority}
                </span>
              </p>
              <p className="mt-1">Mục đích: {item.purpose}</p>
              <p>Hoãn từ: {formatDeferredSince(item.deferredSince)}</p>
              <p>Chặn: {item.blocks}</p>
              <p>Làm lại khi: {item.resumeConditions}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {cards.map((c) => (
          <section
            key={c.label}
            aria-label={c.label}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${c.iconClass}`}
              >
                {c.icon}
              </span>
              <h2 className="min-w-0 text-sm font-semibold text-slate-500">{c.label}</h2>
            </div>
            {/* Số nằm ở hàng riêng, cỡ text-2xl: số tiền VND dài
                ("4.130.000 ₫") vừa một dòng khi 5 thẻ xếp 1 hàng ở
                1440 px và 1280 px (nội dung thẻ ~171 px / ~139 px);
                ở text-3xl sẽ tràn như lần thiết kế đầu đã thấy. */}
            <p data-testid="dashboard-stat" className="mt-3 whitespace-nowrap text-2xl font-bold text-slate-900">
              {c.value}
            </p>
            <p className="mt-1 text-sm text-slate-500">{c.hint}</p>
            {c.subText && c.subHref ? (
              <p className="mt-1">
                <Link
                  href={c.subHref}
                  data-testid="dashboard-overdue"
                  className="inline-flex min-h-11 items-center text-sm font-bold text-red-600 hover:underline"
                >
                  {c.subText}
                  {/* Mũi tên dính với từ cuối bằng khoảng trắng không
                      ngắt (thẻ hẹp ở 1440 px: "→" rớt xuống dòng riêng
                      nếu để khoảng trắng thường). */}
                  {" →"}
                </Link>
              </p>
            ) : null}
            <p className="mt-3">
              <Link
                href={c.href}
                className="inline-flex min-h-11 items-center text-sm font-bold text-blue-600 hover:underline"
              >
                {c.linkLabel}
              </Link>
            </p>
          </section>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section
          aria-label="Đơn mới nhất"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-slate-900">Đơn mới nhất</h2>
            <Link
              href="/admin/orders"
              className="inline-flex min-h-11 items-center text-sm font-bold text-blue-600 hover:underline"
            >
              Xem tất cả đơn →
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">Chưa có đơn hàng nào.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-200">
              {recentOrders.map((o) => (
                <li key={o.code} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0">
                  <Link
                    href={`/admin/orders/${o.code}`}
                    className="inline-flex min-h-11 items-center font-bold text-slate-900 hover:text-blue-600 hover:underline"
                  >
                    {o.code}
                  </Link>
                  <span className="text-sm text-slate-500">
                    {o.senderName} → {o.receiverName}
                  </span>
                  <span className="ml-auto text-sm font-bold text-slate-900">{formatVND(o.total)}</span>
                  <OrderStatusBadge status={o.status} variant="admin" />
                  <span className="w-full text-xs text-slate-600">
                    {formatVnDateTime(o.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section
            aria-label="Tiến độ đơn hàng"
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h2 className="text-xl font-bold text-slate-900">Tiến độ đơn hàng</h2>
            {totalOrders === 0 ? (
              <p className="mt-4 text-sm text-slate-500">Chưa có đơn hàng nào.</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {visibleCounts.map((row) => {
                  const pct = Math.round((row.count / totalOrders) * 100);
                  return (
                    <li key={row.status}>
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="font-semibold text-slate-900">
                          {orderStatusLabel(row.status)}
                        </span>
                        <span className="font-bold text-slate-900">
                          {row.count} đơn · {pct}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: STATUS_COLORS[row.status],
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section
            aria-label="Thống kê theo trạng thái"
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h2 className="text-xl font-bold text-slate-900">
              Thống kê theo trạng thái
            </h2>
            <div className="mt-4 flex items-center justify-center">
              <div
                role="img"
                aria-label={`Tổng ${totalOrders} đơn: ${visibleCounts
                  .map((row) => `${orderStatusLabel(row.status)} ${row.count}`)
                  .join(", ")}`}
                className="relative h-44 w-44 shrink-0 rounded-full"
                style={{ background: donutBackground }}
              >
                <div className="absolute inset-[22%] flex flex-col items-center justify-center rounded-full bg-white">
                  <span className="text-3xl font-bold text-slate-900">{totalOrders}</span>
                  <span className="text-xs text-slate-600">Tổng đơn</span>
                </div>
              </div>
            </div>
            <ul className="mt-4 space-y-2">
              {visibleCounts.map((row) => {
                const pct =
                  totalOrders > 0 ? Math.round((row.count / totalOrders) * 100) : 0;
                return (
                  <li key={row.status} className="flex items-center gap-2 text-sm">
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: STATUS_COLORS[row.status] }}
                    />
                    <span className="text-slate-500">{orderStatusLabel(row.status)}</span>
                    <span className="ml-auto font-bold text-slate-900">
                      {pct}% ({row.count})
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
