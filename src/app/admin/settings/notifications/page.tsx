import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { getSettings } from "@/lib/settings-cache";
import { getEmailEnvStatus } from "@/lib/email";
import { maskEmail } from "@/lib/settings";
import { db } from "@/lib/db";
import NotifySettingsForm from "@/components/admin/NotifySettingsForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Thông báo email",
  robots: { index: false, follow: false },
};

// Trang Thông báo email (Ngày 26 Phần C): công tắc, email chủ shop,
// trạng thái cấu hình môi trường (chỉ "đã đặt/chưa đặt", không bao
// giờ hiện bí mật), nút gửi thử, danh sách 50 email gần nhất (địa
// chỉ đã che) kèm nút gửi lại cho hàng FAILED. Chỉ quản trị.
export default async function AdminSettingsNotificationsPage() {
  await requireAdmin();
  const settings = await getSettings();
  const envStatus = getEmailEnvStatus();
  const rows = await db.emailOutbox.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      kind: true,
      toAddress: true,
      subject: true,
      status: true,
      attempts: true,
      lastError: true,
      createdAt: true,
    },
  });

  return (
    <div>
      <h1 className="text-3xl font-bold text-slate-900">Thông báo email</h1>
      <p className="mt-2 text-sm text-slate-600">
        Gửi email báo đơn mới cho chủ shop và email xác nhận cho khách khi có đơn mới. Bí mật SMTP
        (SMTP_URL, EMAIL_FROM) do Henry đặt trong biến môi trường trên Vercel, không lưu vào cơ sở
        dữ liệu và không hiện ở đây.
      </p>
      <div className="mt-6 max-w-2xl">
        <NotifySettingsForm
          initial={{
            notifyEnabled: settings.notifyEnabled,
            notifyOwnerEmail: settings.notifyOwnerEmail,
            notifySendCustomerConfirmation: settings.notifySendCustomerConfirmation,
          }}
          envStatus={envStatus}
          outbox={rows.map((r) => ({
            id: r.id,
            kind: r.kind,
            toAddressMasked: maskEmail(r.toAddress),
            subject: r.subject,
            status: r.status,
            attempts: r.attempts,
            lastError: r.lastError,
            createdAt: r.createdAt.toISOString(),
          }))}
        />
      </div>
    </div>
  );
}
