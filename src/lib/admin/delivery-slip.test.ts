// Test thuần cho logic "Thu hộ" của phiếu giao hàng (Ngày 53 V2) —
// không cần DB:
//   npm test
// Bảng theo đặc tả V2:
//   COD, chưa hủy, chưa thu tiền → Thu = tổng đơn
//   Chuyển khoản, đã xác nhận → Thu = 0
//   Chuyển khoản, chưa xác nhận → cảnh báo "CHƯA XÁC NHẬN THANH TOÁN
//     — chưa giao", KHÔNG in số thu (collect = null)
//   Đã hủy → không in phiếu (cancelled = true), không in số thu

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getSlipPayment } from "./delivery-slip";

describe("getSlipPayment (Ngày 53 V2)", () => {
  it("COD chưa trả, chưa hủy → Thu = tổng đơn", () => {
    assert.deepEqual(
      getSlipPayment({ status: "NEW", paymentMethod: "COD", paymentStatus: "UNPAID", total: 250000 }),
      { collect: 250000, warnUnconfirmedBank: false, cancelled: false },
    );
    assert.deepEqual(
      getSlipPayment({ status: "DELIVERING", paymentMethod: "COD", paymentStatus: "UNPAID", total: 100000 }),
      { collect: 100000, warnUnconfirmedBank: false, cancelled: false },
    );
  });

  it("COD đã trả → Thu = 0", () => {
    assert.deepEqual(
      getSlipPayment({ status: "COMPLETED", paymentMethod: "COD", paymentStatus: "PAID", total: 250000 }),
      { collect: 0, warnUnconfirmedBank: false, cancelled: false },
    );
  });

  it("Chuyển khoản đã xác nhận (PAID) → Thu = 0", () => {
    assert.deepEqual(
      getSlipPayment({ status: "CONFIRMED", paymentMethod: "BANK_TRANSFER", paymentStatus: "PAID", total: 300000 }),
      { collect: 0, warnUnconfirmedBank: false, cancelled: false },
    );
  });

  it("Chuyển khoản chưa xác nhận (UNPAID) → cảnh báo, KHÔNG in số thu", () => {
    const r = getSlipPayment({ status: "NEW", paymentMethod: "BANK_TRANSFER", paymentStatus: "UNPAID", total: 300000 });
    assert.equal(r.collect, null);
    assert.equal(r.warnUnconfirmedBank, true);
    assert.equal(r.cancelled, false);
  });

  it("Đã hủy → không in phiếu, không in số thu (bất kể phương thức)", () => {
    assert.deepEqual(
      getSlipPayment({ status: "CANCELLED", paymentMethod: "COD", paymentStatus: "UNPAID", total: 250000 }),
      { collect: null, warnUnconfirmedBank: false, cancelled: true },
    );
    assert.deepEqual(
      getSlipPayment({ status: "CANCELLED", paymentMethod: "BANK_TRANSFER", paymentStatus: "UNPAID", total: 300000 }),
      { collect: null, warnUnconfirmedBank: false, cancelled: true },
    );
  });
});
