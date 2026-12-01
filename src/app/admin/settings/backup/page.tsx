import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { isTotpLoginRequired } from "@/lib/admin/totp-store";
import { getBackupHold, getLastAutoBackupAt, getLastBackupAttempt, getLastBackupInterrupted, isBackupAttemptInterrupted } from "@/lib/backup/cron";
import { formatVnDateTime } from "@/lib/admin/export";
import BackupDownloadForm from "@/components/admin/BackupDownloadForm";
import BackupConfirmCountsForm from "@/components/admin/BackupConfirmCountsForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sao lưu",
  robots: { index: false, follow: false },
};

// Trang Sao lưu (Ngày 27 Phần C): sao lưu tự động hằng ngày chạy
// lúc ~02:00 giờ VN (cron Vercel `0 19 * * *`, gói Hobby chạy
// trong khoảng 19:00–19:59 UTC) + nút tải bản sao lưu tươi bằng
// tay. Chỉ quản trị. Không bao giờ hiện URL Blob hay bí mật.
export default async function AdminSettingsBackupPage() {
  await requireAdmin();
  const [totpRequired, lastAuto, lastAttempt, hold, lastInterrupted] = await Promise.all([
    isTotpLoginRequired(),
    getLastAutoBackupAt(),
    getLastBackupAttempt(),
    getBackupHold(),
    getLastBackupInterrupted(),
  ]);
  const interrupted = isBackupAttemptInterrupted(lastAttempt);
  const lastInterruptedDate = lastInterrupted ? new Date(lastInterrupted.at) : null;
  const lastInterruptedValid =
    lastInterruptedDate !== null && !Number.isNaN(lastInterruptedDate.getTime());
  const lastAutoDate = lastAuto ? new Date(lastAuto) : null;
  const lastAutoValid = lastAutoDate !== null && !Number.isNaN(lastAutoDate.getTime());
  const attemptDate = lastAttempt ? new Date(lastAttempt.at) : null;
  const attemptValid = attemptDate !== null && !Number.isNaN(attemptDate.getTime());
  const attemptLabel =
    lastAttempt?.status === "ok"
      ? "thành công"
      : lastAttempt?.status === "skipped"
        ? "bỏ qua"
        : lastAttempt?.status === "running"
          ? "đang chạy"
          : "lỗi";
  const attemptDuration =
    lastAttempt?.durationMs !== undefined
      ? ` — chạy hết ${(lastAttempt.durationMs / 1000).toFixed(1)} giây`
      : "";

  return (
    <div>
      <h1 className="text-3xl font-bold text-slate-900">Sao lưu</h1>
      <p className="mt-2 text-sm text-slate-600">
        Sao lưu tự động chạy hằng ngày lúc khoảng 02:00 giờ VN và giữ 14 bản mới nhất cộng thêm
        bản mới nhất mỗi tuần trong 8 tuần (tối đa 22 bản) trên Vercel Blob. Tệp sao lưu đã mã
        hóa — cần khóa BACKUP_ENCRYPTION_KEY mới khôi phục được, mất khóa là mất mọi bản sao
        lưu. Ảnh sản phẩm không nằm trong tệp sao lưu này.
      </p>
      <div className="mt-6 max-w-2xl space-y-6">
        {/* Ngày 29 A: đang tạm giữ bản cũ (số mới giảm mạnh so với
            mốc) — hiện số mốc + số mới và nút mở khóa. */}
        {hold ? (
          <section
            data-testid="backup-hold-warning"
            className="rounded-xl border border-amber-300 bg-amber-50 p-5"
          >
            <h2 className="text-base font-bold text-amber-900">Đang tạm giữ bản cũ</h2>
            <p className="mt-1 text-sm text-amber-900">
              Bản sao lưu mới có {hold.newOrders} đơn / {hold.newProducts} sản phẩm — dưới 50%
              mốc ({hold.baselineOrders} đơn / {hold.baselineProducts} sản phẩm) nên hệ thống
              chưa xóa bản cũ nào. Nếu số liệu giảm là đúng (ví dụ: vừa dọn dữ liệu mẫu trước khi
              mở bán), xác nhận ở dưới để lần sao lưu sau dọn lại bình thường.
            </p>
            <BackupConfirmCountsForm totpRequired={totpRequired} holdAt={hold.at} />
          </section>
        ) : null}
        {/* Ngày 29 C: lần thử bị ngắt giữa chừng — running quá 10 phút. */}
        {interrupted ? (
          <section
            data-testid="backup-interrupted-warning"
            className="rounded-xl border border-red-300 bg-red-50 p-5"
          >
            <h2 className="text-base font-bold text-red-900">Sao lưu bị ngắt giữa chừng</h2>
            <p className="mt-1 text-sm text-red-800">
              Lần sao lưu tự động gần nhất bắt đầu chạy mà quá 10 phút vẫn chưa xong — có thể
              hàm đã bị ngắt trước khi ghi kết quả. Kiểm tra log trên Vercel và lần sao lưu sau
              đó có chạy bình thường không.
            </p>
          </section>
        ) : null}
        {/* Ngày 30 C: lần bị ngắt gần nhất ĐÃ ĐƯỢC LƯU LẠI — hiện
            cả khi lần chạy sau đã xong (lastAttempt đã bị ghi đè),
            để dấu vết không mất. */}
        {lastInterruptedValid && lastInterrupted ? (
          <section
            data-testid="backup-last-interrupted"
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-base font-bold text-slate-900">Lần sao lưu bị ngắt gần nhất</h2>
            <p className="mt-1 text-sm text-slate-600">
              {formatVnDateTime(lastInterruptedDate)} (giờ VN) — lần sao lưu bắt đầu lúc đó mà
              quá 10 phút vẫn chưa xong nên được ghi lại ở đây, dù lần chạy sau đã ghi đè trạng
              thái lần thử gần nhất.
            </p>
          </section>
        ) : null}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">Sao lưu tự động</h2>
          <p className="mt-1 text-sm text-slate-600">
            {lastAutoValid
              ? `Lần sao lưu tự động thành công gần nhất: ${formatVnDateTime(lastAutoDate)} (giờ VN).`
              : "Chưa có lần sao lưu tự động nào thành công — cần đặt CRON_SECRET và BACKUP_ENCRYPTION_KEY trên Vercel thì cron mới chạy."}
          </p>
          {/* Ngày 28 B2: hiện cả lần thử gần nhất (kể cả bỏ qua/lỗi),
              không chỉ lần thành công — lỗi mới thấy được. */}
          <p className="mt-1 text-sm text-slate-600">
            {attemptValid && lastAttempt
              ? `Lần thử gần nhất: ${formatVnDateTime(attemptDate)} (giờ VN) — ${attemptLabel} (${lastAttempt.reason})${attemptDuration}.`
              : "Chưa có lần thử sao lưu tự động nào được ghi."}
          </p>
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">Tải bản sao lưu</h2>
          <p className="mt-1 text-sm text-slate-600">
            Tạo một bản sao lưu tươi ngay lúc bấm và tải về máy — để Henry giữ một bản ngoài
            Vercel. Mỗi lần tải cần nhập lại mật khẩu quản trị
            {totpRequired ? " và mã xác thực hai bước" : ""}.
          </p>
          <BackupDownloadForm totpRequired={totpRequired} />
        </section>
      </div>
    </div>
  );
}
