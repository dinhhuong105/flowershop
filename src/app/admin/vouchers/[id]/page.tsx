import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminVoucher } from "@/lib/admin/vouchers";
import { updateVoucherAction } from "@/app/actions/admin-vouchers";
import { formatVnDateTimeLocal } from "@/lib/vn-datetime";
import VoucherForm from "@/components/admin/VoucherForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sửa mã giảm giá",
  robots: { index: false, follow: false },
};

// Ngày 58 P1.3: đổ ngược ngày hết hạn vào ô datetime-local theo
// GIỜ VN (trước đây dùng getter giờ máy chủ nên trên server UTC
// hiện sai 7 giờ so với giờ admin đã nhập).
function toInputDate(d: Date | null): string {
  return formatVnDateTimeLocal(d);
}

export default async function AdminVoucherEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const voucher = await getAdminVoucher(Number(id));
  if (!voucher || !Number.isInteger(Number(id))) notFound();
  return (
    <div>
      <h1 className="text-3xl font-bold text-slate-900">Sửa mã {voucher.code}</h1>
      <VoucherForm
        action={updateVoucherAction.bind(null, voucher.id)}
        initial={{
          code: voucher.code,
          type: voucher.type,
          value: String(voucher.value),
          minOrder: voucher.minOrder > 0 ? String(voucher.minOrder) : "",
          maxUses: voucher.maxUses !== null ? String(voucher.maxUses) : "",
          expiresAt: toInputDate(voucher.expiresAt),
          isActive: voucher.isActive,
        }}
        submitLabel="Lưu thay đổi"
      />
    </div>
  );
}
