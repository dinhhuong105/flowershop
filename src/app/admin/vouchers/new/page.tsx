import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { createVoucherAction } from "@/app/actions/admin-vouchers";
import VoucherForm from "@/components/admin/VoucherForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Thêm mã giảm giá",
  robots: { index: false, follow: false },
};

export default async function AdminVoucherNewPage() {
  await requireAdmin();
  return (
    <div>
      <h1 className="text-3xl font-bold text-slate-900">Thêm mã giảm giá</h1>
      <VoucherForm
        action={createVoucherAction}
        initial={{
          code: "",
          type: "PERCENT",
          value: "",
          minOrder: "",
          maxUses: "",
          expiresAt: "",
          isActive: true,
        }}
        submitLabel="Tạo mã giảm giá"
      />
    </div>
  );
}
