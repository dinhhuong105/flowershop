// Quản lý mã giảm giá trong admin (Ngày 57 B).
// Validation thuần để unit-test được; CRUD gọi Prisma trực tiếp.
// Xóa mã chỉ khi chưa có lượt dùng nào (đã có redemption thì giữ
// lại để lịch sử đơn không mất dấu — FK Restrict cũng chặn xóa).

import { db } from "@/lib/db";
import { normalizeVoucherCode, type VoucherType } from "@/lib/voucher";
import { parseVnDateTimeLocal } from "@/lib/vn-datetime";

export type VoucherFormInput = {
  code: string;
  type: VoucherType;
  value: string;
  minOrder: string;
  maxUses: string;
  expiresAt: string;
  isActive: boolean;
};

export type VoucherFormValues = {
  code: string;
  type: VoucherType;
  value: number;
  minOrder: number;
  maxUses: number | null;
  expiresAt: Date | null;
  isActive: boolean;
};

export type VoucherFormErrors = Partial<
  Record<"code" | "type" | "value" | "minOrder" | "maxUses" | "expiresAt", string>
>;

const CODE_RE = /^[A-Z0-9]{3,20}$/;

export function validateVoucherForm(input: VoucherFormInput): {
  errors: VoucherFormErrors;
  values: VoucherFormValues | null;
} {
  const errors: VoucherFormErrors = {};
  const code = normalizeVoucherCode(input.code);
  if (!CODE_RE.test(code)) {
    errors.code = "Mã gồm 3–20 ký tự chữ hoa hoặc số (vd SALE10).";
  }
  const type: VoucherType = input.type === "FIXED" ? "FIXED" : "PERCENT";
  const value = Number(input.value);
  if (!Number.isInteger(value) || value <= 0) {
    errors.value = "Giá trị giảm phải là số nguyên lớn hơn 0.";
  } else if (type === "PERCENT" && value > 100) {
    errors.value = "Giảm theo phần trăm tối đa 100%.";
  }
  const minOrder = input.minOrder === "" ? 0 : Number(input.minOrder);
  if (!Number.isInteger(minOrder) || minOrder < 0) {
    errors.minOrder = "Đơn tối thiểu phải là số nguyên ≥ 0.";
  }
  const maxUses = input.maxUses === "" ? null : Number(input.maxUses);
  if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) {
    errors.maxUses = "Giới hạn lượt dùng phải là số nguyên ≥ 1 (để trống = không giới hạn).";
  }
  let expiresAt: Date | null = null;
  if (input.expiresAt !== "") {
    // Ngày 58 P1.3: ô datetime-local admin nhập là GIỜ VN (không
    // kèm múi giờ) — đổi sang UTC bằng parseVnDateTimeLocal (trừ 7h),
    // không dùng `new Date(...)` (múi giờ máy chủ: UTC thì lệch 7h,
    // mã hết hạn lúc 06:59 ngày 01/01 giờ VN thay vì 23:59 31/12).
    const parsed = parseVnDateTimeLocal(input.expiresAt);
    if (parsed === null) {
      errors.expiresAt = "Ngày hết hạn không hợp lệ.";
    } else if (parsed.getTime() <= Date.now()) {
      errors.expiresAt = "Ngày hết hạn phải ở tương lai.";
    } else {
      expiresAt = parsed;
    }
  }
  if (Object.keys(errors).length > 0) return { errors, values: null };
  return {
    errors,
    values: {
      code,
      type,
      value: value as number,
      minOrder: minOrder as number,
      maxUses,
      expiresAt,
      isActive: input.isActive,
    },
  };
}

export async function listAdminVouchers() {
  return db.voucher.findMany({
    orderBy: [{ createdAt: "desc" }],
    include: { _count: { select: { redemptions: true } } },
  });
}

export async function getAdminVoucher(id: number) {
  return db.voucher.findUnique({ where: { id } });
}

export async function createAdminVoucher(values: VoucherFormValues) {
  const clash = await db.voucher.findUnique({ where: { code: values.code } });
  if (clash) return { conflict: "Mã này đã tồn tại." } as const;
  const created = await db.voucher.create({ data: values });
  return { voucher: created } as const;
}

export async function updateAdminVoucher(id: number, values: VoucherFormValues) {
  const existing = await db.voucher.findUnique({ where: { id } });
  if (!existing) return null;
  if (values.code !== existing.code) {
    const clash = await db.voucher.findUnique({ where: { code: values.code } });
    if (clash) return { conflict: "Mã này đã tồn tại." } as const;
  }
  const updated = await db.voucher.update({ where: { id }, data: values });
  return { voucher: updated } as const;
}

export async function toggleVoucherActive(id: number): Promise<boolean> {
  const existing = await db.voucher.findUnique({ where: { id }, select: { isActive: true } });
  if (!existing) return false;
  await db.voucher.update({ where: { id }, data: { isActive: !existing.isActive } });
  return true;
}

export async function deleteAdminVoucher(id: number): Promise<
  { ok: true } | { ok: false; error: string }
> {
  const existing = await db.voucher.findUnique({
    where: { id },
    include: { _count: { select: { redemptions: true } } },
  });
  if (!existing) return { ok: false, error: "Không tìm thấy mã." };
  if (existing._count.redemptions > 0) {
    return { ok: false, error: "Mã đã có lượt dùng, không xóa được — hãy tắt mã thay vì xóa." };
  }
  await db.voucher.delete({ where: { id } });
  return { ok: true };
}
