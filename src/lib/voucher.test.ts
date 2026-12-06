// Unit test logic voucher thuần (Ngày 57 B) — không cần DB.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeVoucherCode,
  computeVoucherDiscount,
  validateVoucher,
  validateVoucherForCustomer,
  VOUCHER_GENERIC_ERROR,
  VOUCHER_PREVIEW_RATE_LIMIT,
  VOUCHER_PREVIEW_RATE_WINDOW_MS,
  voucherPreviewRateLimitKey,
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

// Ngày 58 P1.2 (RED-FIRST): lỗi trả cho khách gộp thành MỘT câu
// chung cho mã không tồn tại / đã tắt / hết hạn — kẻ dò mã không
// học được mã nào có thật. Ngày 59 P2 mở rộng gộp thêm "hết lượt"
// và "không áp dụng được" (giảm bằng 0) vào cùng câu chung; chỉ
// "chưa đủ đơn tối thiểu" giữ câu riêng vì khách cần biết số tiền
// thiếu — rủi ro còn lại được chấp nhận, và chỉ xảy ra sau bước
// rate-limit 10 lần/phút/IP (xem checkVoucherPreviewLimit).
describe("validateVoucherForCustomer (Ngày 58 P1.2, Ngày 59 P2)", () => {
  it("không tồn tại / đã tắt / hết hạn / hết lượt → cùng MỘT câu chung", () => {
    const cases: Array<VoucherInput | null> = [
      null,
      voucher({ isActive: false }),
      voucher({ expiresAt: new Date(Date.now() - 1000) }),
      voucher({ maxUses: 2, usedCount: 2 }),
      voucher({ maxUses: 1, usedCount: 1 }),
    ];
    for (const v of cases) {
      const r = validateVoucherForCustomer(v, 200000);
      assert.equal(r.ok, false);
      if (!r.ok) assert.equal(r.error, VOUCHER_GENERIC_ERROR);
    }
  });

  it("mã hợp lệ → ok + đúng số tiền giảm", () => {
    const r = validateVoucherForCustomer(voucher(), 200000);
    assert.equal(r.ok, true);
    if (r.ok) assert.equal(r.discount, 20000);
  });

  it("chưa đủ đơn tối thiểu → giữ câu riêng (rủi ro còn lại được chấp nhận)", () => {
    const min = validateVoucherForCustomer(voucher({ minOrder: 500000 }), 200000);
    assert.equal(min.ok, false);
    if (!min.ok) assert.match(min.error, /chưa đủ/);
  });

  it("giảm bằng 0 (PERCENT 1% trên đơn nhỏ) → cùng MỘT câu chung", () => {
    const r = validateVoucherForCustomer(
      voucher({ type: "PERCENT", value: 1 }),
      50,
    );
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.error, VOUCHER_GENERIC_ERROR);
  });

  it("mọi lỗi trả cho khách chỉ là câu chung hoặc câu đơn tối thiểu", () => {
    const cases: Array<VoucherInput | null> = [
      null,
      voucher({ isActive: false }),
      voucher({ expiresAt: new Date(Date.now() - 1000) }),
      voucher({ maxUses: 2, usedCount: 2 }),
      voucher({ type: "PERCENT", value: 1 }),
      voucher({ minOrder: 500000 }),
    ];
    const seen = new Set<string>();
    for (const v of cases) {
      const subtotal = v !== null && v.minOrder === 500000 ? 200000 : v !== null && v.value === 1 ? 50 : 200000;
      const r = validateVoucherForCustomer(v, subtotal);
      assert.equal(r.ok, false);
      if (!r.ok) {
        seen.add(r.error);
        assert.ok(
          r.error === VOUCHER_GENERIC_ERROR || /chưa đủ/.test(r.error),
          `lỗi rò ngoài hai câu cho phép: ${r.error}`,
        );
      }
    }
    assert.equal(seen.size, 2, "chỉ đúng 2 chuỗi khác nhau được trả cho khách");
  });

  it("giới hạn xem trước: 10 lần/phút theo IP (hằng dùng chung cho action)", () => {
    assert.equal(VOUCHER_PREVIEW_RATE_LIMIT, 10);
    assert.equal(VOUCHER_PREVIEW_RATE_WINDOW_MS, 60_000);
    assert.equal(
      voucherPreviewRateLimitKey("abc123"),
      "voucher-preview:ip:abc123",
    );
  });
});
