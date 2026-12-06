// Unit test logic voucher thuần (Ngày 57 B) — không cần DB.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeVoucherCode,
  computeVoucherDiscount,
  validateVoucher,
  type VoucherInput,
} from "./voucher";

function voucher(over: Partial<VoucherInput> = {}): VoucherInput {
  return {
    code: "SALE10",
    type: "PERCENT",
    value: 10,
    minOrder: 0,
    maxUses: null,
    usedCount: 0,
    expiresAt: null,
    isActive: true,
    ...over,
  };
}

describe("normalizeVoucherCode (Ngày 57 B)", () => {
  it("cắt khoảng trắng, viết hoa", () => {
    assert.equal(normalizeVoucherCode("  sale10 "), "SALE10");
  });
});

describe("computeVoucherDiscount (Ngày 57 B)", () => {
  it("phần trăm làm tròn xuống, không vượt tiền hàng", () => {
    assert.equal(computeVoucherDiscount(voucher({ value: 10 }), 199999), 19999);
    assert.equal(computeVoucherDiscount(voucher({ value: 100 }), 50000), 50000);
  });

  it("tiền cố định không vượt tiền hàng", () => {
    assert.equal(
      computeVoucherDiscount(voucher({ type: "FIXED", value: 50000 }), 30000),
      30000,
    );
    assert.equal(
      computeVoucherDiscount(voucher({ type: "FIXED", value: 50000 }), 80000),
      50000,
    );
  });
});

describe("validateVoucher (Ngày 57 B)", () => {
  it("mã hợp lệ → ok + đúng số tiền giảm", () => {
    const r = validateVoucher(voucher(), 200000);
    assert.equal(r.ok, true);
    if (r.ok) assert.equal(r.discount, 20000);
  });

  it("không tìm thấy mã → lỗi rõ", () => {
    const r = validateVoucher(null, 200000);
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /không tồn tại/);
  });

  it("mã đã tắt → lỗi", () => {
    const r = validateVoucher(voucher({ isActive: false }), 200000);
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /đã tắt/);
  });

  it("mã hết hạn → lỗi", () => {
    const r = validateVoucher(
      voucher({ expiresAt: new Date(Date.now() - 1000) }),
      200000,
    );
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /hết hạn/);
  });

  it("mã hết lượt → lỗi", () => {
    const r = validateVoucher(voucher({ maxUses: 2, usedCount: 2 }), 200000);
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /hết lượt/);
  });

  it("chưa đủ đơn tối thiểu → lỗi", () => {
    const r = validateVoucher(voucher({ minOrder: 500000 }), 200000);
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /chưa đủ/);
  });
});
