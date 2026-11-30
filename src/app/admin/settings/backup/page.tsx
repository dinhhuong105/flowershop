import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { isTotpLoginRequired } from "@/lib/admin/totp-store";
import { getLastAutoBackupAt, getLastBackupAttempt } from "@/lib/backup/cron";
import { formatVnDateTime } from "@/lib/admin/export";
import BackupDownloadForm from "@/components/admin/BackupDownloadForm";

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
  const [totpRequired, lastAuto, lastAttempt] = await Promise.all([
    isTotpLoginRequired(),
    getLastAutoBackupAt(),
    getLastBackupAttempt(),
  ]);
  const lastAutoDate = lastAuto ? new Date(lastAuto) : null;
  const lastAutoValid = lastAutoDate !== null && !Number.isNaN(lastAutoDate.getTime());
  const attemptDate = lastAttempt ? new Date(lastAttempt.at) : null;
  const attemptValid = attemptDate !== null && !Number.isNaN(attemptDate.getTime());
  const attemptLabel =
    lastAttempt?.status === "ok"
      ? "thành công"
      : lastAttempt?.status === "skipped"
        ? "bỏ qua"
        : "lỗi";

  return (
    <div>
      <h1 className="text-3xl font-bold text-slate-900">Sao lưu</h1>
      <p className="mt-2 text-sm text-slate-600">
        Sao lưu tự động chạy hằng ngày lúc khoảng 02:00 giờ VN và giữ 14 bản mới nhất trên Vercel
        Blob. Tệp sao lưu đã mã hóa — cần khóa BACKUP_ENCRYPTION_KEY mới khôi phục được, mất khóa
        là mất mọi bản sao lưu. Ảnh sản phẩm không nằm trong tệp sao lưu này.
      </p>
      <div className="mt-6 max-w-2xl space-y-6">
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
              ? `Lần thử gần nhất: ${formatVnDateTime(attemptDate)} (giờ VN) — ${attemptLabel} (${lastAttempt.reason}).`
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
