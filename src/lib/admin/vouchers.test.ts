// Unit test validation form mã giảm giá admin (Ngày 57 B) — không cần DB.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateVoucherForm, type VoucherFormInput } from "./vouchers";

function input(over: Partial<VoucherFormInput> = {}): VoucherFormInput {
  return {
    code: "SALE10",
    type: "PERCENT",
    value: "10",
    minOrder: "",
    maxUses: "",
    expiresAt: "",
    isActive: true,
    ...over,
  };
}

describe("validateVoucherForm (Ngày 57 B)", () => {
  it("hợp lệ → values đã chuẩn hóa (mã viết hoa, minOrder 0, maxUses null)", () => {
    const { errors, values } = validateVoucherForm(input({ code: "sale10" }));
    assert.deepEqual(errors, {});
    assert.ok(values);
    assert.equal(values.code, "SALE10");
    assert.equal(values.minOrder, 0);
    assert.equal(values.maxUses, null);
    assert.equal(values.expiresAt, null);
  });

  it("mã quá ngắn / có ký tự lạ → lỗi code", () => {
    assert.ok(validateVoucherForm(input({ code: "AB" })).errors.code);
    assert.ok(validateVoucherForm(input({ code: "SALE-10" })).errors.code);
  });

  it("phần trăm > 100 → lỗi value; tiền cố định 50000 hợp lệ", () => {
    assert.ok(validateVoucherForm(input({ value: "101" })).errors.value);
    const { errors, values } = validateVoucherForm(
      input({ type: "FIXED", value: "50000" }),
    );
    assert.deepEqual(errors, {});
    assert.equal(values?.value, 50000);
  });

  it("ngày hết hạn trong quá khứ → lỗi expiresAt", () => {
    const past = new Date(Date.now() - 60 * 1000).toISOString().slice(0, 16);
    assert.ok(validateVoucherForm(input({ expiresAt: past })).errors.expiresAt);
  });

  it("giới hạn lượt = 0 → lỗi maxUses", () => {
    assert.ok(validateVoucherForm(input({ maxUses: "0" })).errors.maxUses);
  });
});
