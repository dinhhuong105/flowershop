// Test thuần cho câu chữ thanh toán theo cài đặt (Ngày 25 D1):
// chuyển khoản chỉ được nhắc khi ngân hàng đã cấu hình và bật.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  faqPaymentAnswer,
  orderStepPaymentText,
  policyPaymentText,
} from "./payment-copy";

describe("câu thanh toán theo cài đặt ngân hàng (Ngày 25 D1)", () => {
  it("bật chuyển khoản: nhắc COD + chuyển khoản (+ QR ở FAQ/chính sách)", () => {
    assert.ok(orderStepPaymentText(true).includes("hoặc chuyển khoản"));
    assert.ok(faqPaymentAnswer(true).includes("hoặc chuyển khoản ngân hàng"));
    assert.ok(faqPaymentAnswer(true).includes("mã QR"));
    assert.ok(policyPaymentText(true).includes("và chuyển khoản ngân hàng"));
    assert.ok(policyPaymentText(true).includes("mã QR"));
  });
  it("tắt chuyển khoản: chỉ COD, không nhắc chuyển khoản/QR/ngân hàng", () => {
    for (const text of [
      orderStepPaymentText(false),
      faqPaymentAnswer(false),
      policyPaymentText(false),
    ]) {
      assert.ok(text.includes("COD"), `thiếu COD: ${text}`);
      assert.ok(!/chuyển khoản/i.test(text), `còn nhắc chuyển khoản: ${text}`);
      assert.ok(!/mã QR/i.test(text), `còn nhắc mã QR: ${text}`);
      assert.ok(!/ngân hàng/i.test(text), `còn nhắc ngân hàng: ${text}`);
    }
    assert.equal(orderStepPaymentText(false), "Thanh toán khi nhận hàng (COD), không cần đăng nhập hay tạo tài khoản.");
    assert.equal(faqPaymentAnswer(false), "Thanh toán khi nhận hàng (COD).");
    assert.equal(policyPaymentText(false), "Shop nhận thanh toán khi nhận hàng (COD).");
  });
});
