// Test thuần cho thông báo email (Ngày 26 Phần C): phân tích
// SMTP_URL/TLS, chống chèn tiêu đề, làm sạch lỗi, nội dung email,
// kiểm hợp lệ nhóm notify. Không cần DB, không gửi thư thật.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildCustomerConfirmationEmail,
  buildOwnerNewOrderEmail,
  getEmailConfig,
  parseSmtpUrl,
  sanitizeErrorMessage,
  stripCrLf,
  type OrderEmailData,
} from "./email";
import { maskEmail, validateNotifyValues } from "./settings";

const baseOrder: OrderEmailData = {
  code: "ABC1234567",
  total: 350000,
  itemCount: 3,
  deliveryDate: new Date("2026-12-01T00:00:00Z"),
  deliverySlot: "08-10",
  area: "Quận 1",
  deliveryMethod: "SCHEDULED",
  paymentMethod: "COD",
  senderEmail: "khach@example.com",
};

describe("parseSmtpUrl", () => {
  it("smtps:// hợp lệ: host/port/user/pass, mặc định cổng 465", () => {
    const r = parseSmtpUrl("smtps://shop:mat-khau@smtp.gmail.com:465", {});
    assert.equal(r.ok, true);
    if (r.ok) {
      assert.equal(r.smtp.host, "smtp.gmail.com");
      assert.equal(r.smtp.port, 465);
      assert.equal(r.smtp.secure, true);
      assert.equal(r.smtp.user, "shop");
      assert.equal(r.smtp.pass, "mat-khau");
    }
  });

  it("smtps:// không cổng → 465; mật khẩu mã hóa URL được giải mã", () => {
    const r = parseSmtpUrl("smtps://a:p%40ss%3Aword@mx.example.com", {});
    assert.equal(r.ok, true);
    if (r.ok) {
      assert.equal(r.smtp.port, 465);
      assert.equal(r.smtp.pass, "p@ss:word");
    }
  });

  it("smtp:// trần bị từ chối khi có VERCEL, cho phép ở kiểm thử cục bộ", () => {
    const blocked = parseSmtpUrl("smtp://a:b@127.0.0.1:2525", { VERCEL: "1" });
    assert.equal(blocked.ok, false);
    const local = parseSmtpUrl("smtp://a:b@127.0.0.1:2525", {});
    assert.equal(local.ok, true);
    if (local.ok) assert.equal(local.smtp.secure, false);
  });

  it("thiếu URL, sai giao thức, thiếu mật khẩu, cổng sai → lỗi, không lộ mật khẩu", () => {
    for (const raw of [
      "",
      "http://a:MAT-KHAU-XYZ@mx.example.com",
      "smtps://a@mx.example.com",
      "smtps://a:MAT-KHAU-XYZ@mx.example.com:99999",
      "không-phải-url",
    ]) {
      const r = parseSmtpUrl(raw, {});
      assert.equal(r.ok, false, raw);
      if (!r.ok) assert.ok(!r.error.includes("MAT-KHAU-XYZ"), "lỗi không chứa mật khẩu");
    }
  });
});

describe("getEmailConfig", () => {
  it("thiếu SMTP_URL hoặc EMAIL_FROM sai → configured=false, không throw", () => {
    assert.equal(getEmailConfig({}).configured, false);
    assert.equal(
      getEmailConfig({ SMTP_URL: "smtps://a:b@mx.example.com", EMAIL_FROM: "không-phải-email" })
        .configured,
      false,
    );
    assert.equal(
      getEmailConfig({ SMTP_URL: "smtps://a:b@mx.example.com", EMAIL_FROM: "shop@example.com" })
        .configured,
      true,
    );
  });

  it("cấu hình trả về không bao giờ chứa mật khẩu SMTP", () => {
    const cfg = getEmailConfig({
      SMTP_URL: "smtps://shop:MAT-KHAU-BI-MAT-123@mx.example.com",
      EMAIL_FROM: "shop@example.com",
    });
    assert.equal(cfg.configured, true);
    assert.ok(!JSON.stringify(cfg).includes("MAT-KHAU-BI-MAT-123"));
  });
});

describe("stripCrLf / sanitizeErrorMessage", () => {
  it("loại CR/LF khỏi trường vào tiêu đề/địa chỉ", () => {
    assert.equal(stripCrLf("a@b.com\r\nBcc: evil@x.com"), "a@b.com Bcc: evil@x.com");
    assert.equal(stripCrLf("Tiêu đề\nX-Injected: 1"), "Tiêu đề X-Injected: 1");
    assert.ok(!/[\r\n]/.test(stripCrLf("x\ry\nz")));
  });

  it("làm sạch lỗi: ≤200 ký tự, che email, gỡ URL có thông tin đăng nhập", () => {
    const err = new Error(
      "Gửi tới victim@example.com lỗi: smtps://shop:MAT-KHAU-123@mx.example.com " + "x".repeat(300),
    );
    const clean = sanitizeErrorMessage(err);
    assert.ok(clean.length <= 200);
    assert.ok(!clean.includes("MAT-KHAU-123"));
    assert.ok(!clean.includes("victim@example.com"));
    assert.ok(!clean.includes("smtps://"));
    assert.ok(!/[\r\n]/.test(clean));
  });
});

describe("maskEmail", () => {
  it("chỉ giữ ký tự đầu phần local + tên miền", () => {
    assert.equal(maskEmail("nguyen@example.com"), "n***@example.com");
    assert.equal(maskEmail(""), "");
    assert.equal(maskEmail("khong-co-a-cong"), "***");
  });
});

describe("buildOwnerNewOrderEmail", () => {
  it("tiêu đề đúng dạng 'Đơn mới <mã> — <tổng>'; có đủ trường, không có PII khách", () => {
    const mail = buildOwnerNewOrderEmail(baseOrder, "http://localhost:3000/admin/orders/ABC1234567");
    assert.equal(mail.subject, "Đơn mới ABC1234567 — 350.000 ₫");
    for (const needle of ["ABC1234567", "3", "350.000", "01/12/2026", "08:00 – 10:00", "Quận 1", "Thanh toán khi nhận hàng (COD)", "/admin/orders/ABC1234567"]) {
      assert.ok(mail.text.includes(needle), `thiếu: ${needle}`);
    }
    // Không có tên/SĐT/địa chỉ khách trong email chủ shop (dữ liệu
    // này không nằm trong OrderEmailData nên không thể lọt vào).
    assert.ok(!mail.text.includes("090"));
    assert.ok(!mail.html.includes("090"));
  });

  it("HTML escape: giá trị chứa thẻ script được thoát", () => {
    const mail = buildOwnerNewOrderEmail(
      { ...baseOrder, area: "Quận <script>alert(1)</script>" },
      "http://localhost:3000/admin/orders/ABC1234567",
    );
    assert.ok(!mail.html.includes("<script>alert(1)</script>"));
    assert.ok(mail.html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
    assert.ok(!mail.text.includes("\r") && !mail.text.includes("\nBcc:"));
  });

  it("payload chèn tiêu đề trong mã không tạo được dòng header mới (chỉ còn chữ trong 1 dòng)", () => {
    const mail = buildOwnerNewOrderEmail(
      { ...baseOrder, code: "ABC\r\nBcc: evil@x.com" },
      "http://localhost:3000/admin/orders/ABC",
    );
    // Không còn CR/LF → không thể chèn dòng header mới; chữ "Bcc:"
    // còn lại chỉ là văn bản trong một dòng tiêu đề, vô hại.
    assert.ok(!/[\r\n]/.test(mail.subject));
    assert.ok(!mail.subject.includes("\r\nBcc:"));
  });
});

describe("buildCustomerConfirmationEmail", () => {
  it("có mã, tổng, ngày giao, link tra cứu, hotline, câu bỏ qua; không địa chỉ/SĐT", () => {
    const mail = buildCustomerConfirmationEmail(
      baseOrder,
      "http://localhost:3000/order/ABC1234567",
      "0901234567",
    );
    assert.equal(mail.subject, "Xác nhận đơn hàng ABC1234567");
    for (const needle of ["ABC1234567", "350.000", "01/12/2026", "/order/ABC1234567", "0901234567", "Nếu bạn không đặt đơn này, hãy bỏ qua email này"]) {
      assert.ok(mail.text.includes(needle), `thiếu: ${needle}`);
    }
    assert.ok(!mail.text.includes("123 Đường Hoa"));
    assert.ok(!mail.html.includes("<script>"));
  });
});

// Ngày 58 P1.1 (RED-FIRST): email có chỗ hiện tiền đơn thì phải có
// dòng giảm giá khi đơn dùng mã; đơn không mã thì không có dòng.
describe("email đơn có mã giảm giá (Ngày 58 P1.1)", () => {
  it("email chủ shop: có dòng 'Giảm giá (mã X): −N' (text + html)", () => {
    const mail = buildOwnerNewOrderEmail(
      { ...baseOrder, total: 300000, discountAmount: 50000, voucherCode: "SALE10" },
      "http://localhost:3000/admin/orders/ABC1234567",
    );
    assert.ok(mail.text.includes("Giảm giá (mã SALE10): −50.000 ₫"), mail.text);
    // HTML tách nhãn/giá trị thành hai ô nên kiểm từng phần.
    assert.ok(mail.html.includes("Giảm giá (mã SALE10)"), mail.html);
    assert.ok(mail.html.includes("−50.000 ₫"), mail.html);
    assert.ok(mail.text.includes("Tổng tiền: 300.000 ₫"), mail.text);
  });

  it("email khách: có dòng giảm giá; đơn không mã thì không có dòng", () => {
    const withCode = buildCustomerConfirmationEmail(
      { ...baseOrder, total: 300000, discountAmount: 50000, voucherCode: "SALE10" },
      "http://localhost:3000/order/ABC1234567",
      "0901234567",
    );
    assert.ok(withCode.text.includes("Giảm giá (mã SALE10): −50.000 ₫"), withCode.text);
    assert.ok(withCode.html.includes("Giảm giá (mã SALE10)"), withCode.html);
    assert.ok(withCode.html.includes("−50.000 ₫"), withCode.html);
    const noCode = buildCustomerConfirmationEmail(
      baseOrder,
      "http://localhost:3000/order/ABC1234567",
      "0901234567",
    );
    assert.ok(!noCode.text.includes("Giảm giá"));
    assert.ok(!noCode.html.includes("Giảm giá"));
  });
});

describe("validateNotifyValues", () => {
  it("bật mà chưa nhập email chủ shop → lỗi; email sai → lỗi; hợp lệ → không lỗi", () => {
    const missing = validateNotifyValues({ notifyEnabled: true, notifyOwnerEmail: "" });
    assert.ok(missing.errors.notifyOwnerEmail);
    const bad = validateNotifyValues({ notifyEnabled: true, notifyOwnerEmail: "không-phải-email" });
    assert.ok(bad.errors.notifyOwnerEmail);
    const ok = validateNotifyValues({
      notifyEnabled: true,
      notifyOwnerEmail: "shop@example.com",
      notifySendCustomerConfirmation: true,
    });
    assert.deepEqual(ok.errors, {});
    assert.equal(ok.values.notifyOwnerEmail, "shop@example.com");
  });

  it("tắt thì được để trống email chủ shop", () => {
    const r = validateNotifyValues({ notifyEnabled: false, notifyOwnerEmail: "" });
    assert.deepEqual(r.errors, {});
  });
});
