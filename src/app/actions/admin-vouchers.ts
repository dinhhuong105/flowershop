// Server Action quản lý mã giảm giá (Ngày 57 B). Mọi action đều
// requireAdmin trước khi chạm DB; lỗi validation trả về từng trường
// để form hiện lại (giữ giá trị đã nhập).

"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin/auth";
import {
  createAdminVoucher,
  deleteAdminVoucher,
  getAdminVoucher,
  toggleVoucherActive,
  updateAdminVoucher,
  validateVoucherForm,
  type VoucherFormErrors,
  type VoucherFormInput,
} from "@/lib/admin/vouchers";

export type AdminVoucherState = {
  ok: boolean;
  fieldErrors: VoucherFormErrors;
  formError: string | null;
  values: VoucherFormInput | null;
};

function voucherFail(
  fieldErrors: VoucherFormErrors,
  input: VoucherFormInput,
  formError: string | null = null,
): AdminVoucherState {
  return { ok: false, fieldErrors, formError, values: input };
}

function voucherFormDataToInput(formData: FormData): VoucherFormInput {
  return {
    code: (formData.get("code")?.toString() ?? "").trim(),
    type: formData.get("type")?.toString() === "FIXED" ? "FIXED" : "PERCENT",
    value: (formData.get("value")?.toString() ?? "").trim(),
    minOrder: (formData.get("minOrder")?.toString() ?? "").trim(),
    maxUses: (formData.get("maxUses")?.toString() ?? "").trim(),
    expiresAt: (formData.get("expiresAt")?.toString() ?? "").trim(),
    isActive: formData.get("isActive")?.toString() === "on",
  };
}

export async function createVoucherAction(
  prevState: AdminVoucherState,
  formData: FormData,
): Promise<AdminVoucherState> {
  await requireAdmin();
  const input = voucherFormDataToInput(formData);
  const { errors, values } = validateVoucherForm(input);
  if (!values) return voucherFail(errors, input);
  const result = await createAdminVoucher(values);
  if ("conflict" in result) {
    return voucherFail({ code: result.conflict }, input);
  }
  revalidatePath("/admin/vouchers");
  return { ok: true, fieldErrors: {}, formError: null, values: null };
}

export async function updateVoucherAction(
  id: number,
  prevState: AdminVoucherState,
  formData: FormData,
): Promise<AdminVoucherState> {
  await requireAdmin();
  const input = voucherFormDataToInput(formData);
  const existing = await getAdminVoucher(id);
  if (!existing) {
    return voucherFail({}, input, "Không tìm thấy mã.");
  }
  const { errors, values } = validateVoucherForm(input);
  if (!values) return voucherFail(errors, input);
  const result = await updateAdminVoucher(id, values);
  if (result === null) {
    return voucherFail({}, input, "Không tìm thấy mã.");
  }
  if ("conflict" in result) {
    return voucherFail({ code: result.conflict }, input);
  }
  revalidatePath("/admin/vouchers");
  return { ok: true, fieldErrors: {}, formError: null, values: null };
}

export type ToggleVoucherState = { ok: boolean; error: string | null };

export async function toggleVoucherAction(id: number): Promise<ToggleVoucherState> {
  await requireAdmin();
  const ok = await toggleVoucherActive(id);
  if (!ok) return { ok: false, error: "Không tìm thấy mã." };
  revalidatePath("/admin/vouchers");
  return { ok: true, error: null };
}

// Bọc form (Ngày 57 B): prop `action` của <form> chỉ nhận hàm trả
// void — các action trên trả state nên cần bọc lại cho form dùng.
// Bọc cũng requireAdmin trực tiếp (phòng thủ sâu — hàm trong vẫn
// kiểm lại) để quét tĩnh nhận diện được.
export async function toggleVoucherFormAction(id: number): Promise<void> {
  await requireAdmin();
  await toggleVoucherAction(id);
}

export type DeleteVoucherState = { ok: boolean; error: string | null };

export async function deleteVoucherAction(id: number): Promise<DeleteVoucherState> {
  await requireAdmin();
  const result = await deleteAdminVoucher(id);
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath("/admin/vouchers");
  return { ok: true, error: null };
}

export async function deleteVoucherFormAction(id: number): Promise<void> {
  await requireAdmin();
  await deleteVoucherAction(id);
}
