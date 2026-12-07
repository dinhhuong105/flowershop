import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clientIpFromHeaders, trustedProxyHops } from "./ip";

function headers(entries: Record<string, string>): Headers {
  return new Headers(entries);
}

describe("trustedProxyHops", () => {
  it("mặc định 1 khi không đặt env", () => {
    delete process.env.TRUSTED_PROXY_HOPS;
    assert.equal(trustedProxyHops(), 1);
  });
  it("đọc số nguyên hợp lệ từ env", () => {
    process.env.TRUSTED_PROXY_HOPS = "2";
    assert.equal(trustedProxyHops(), 2);
    delete process.env.TRUSTED_PROXY_HOPS;
  });
  it("0, âm, không phải số → về 1", () => {
    for (const v of ["0", "-1", "abc", "1.5", ""]) {
      process.env.TRUSTED_PROXY_HOPS = v;
      assert.equal(trustedProxyHops(), 1, v);
    }
    delete process.env.TRUSTED_PROXY_HOPS;
  });
});

describe("clientIpFromHeaders (K-1)", () => {
  it('"9.9.9.9, 2.2.2.2" với hops=1 → 2.2.2.2 (phần tử cuối)', () => {
    delete process.env.TRUSTED_PROXY_HOPS;
    assert.equal(
      clientIpFromHeaders(headers({ "x-forwarded-for": "9.9.9.9, 2.2.2.2" })),
      "2.2.2.2",
    );
  });
  it("phần tử đầu do client đặt KHÔNG được tin (kẻ tấn công đổi header mỗi lần)", () => {
    delete process.env.TRUSTED_PROXY_HOPS;
    // Client tự đặt "1.2.3.4" ở đầu, proxy đáng tin thêm "5.6.7.8" ở cuối.
    assert.equal(
      clientIpFromHeaders(headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" })),
      "5.6.7.8",
    );
  });
  it("hops=2 lấy phần tử thứ hai từ cuối", () => {
    process.env.TRUSTED_PROXY_HOPS = "2";
    assert.equal(
      clientIpFromHeaders(
        headers({ "x-forwarded-for": "9.9.9.9, 2.2.2.2, 3.3.3.3" }),
      ),
      "2.2.2.2",
    );
    delete process.env.TRUSTED_PROXY_HOPS;
  });
  it("một IP duy nhất → chính nó", () => {
    assert.equal(
      clientIpFromHeaders(headers({ "x-forwarded-for": "203.0.113.7" })),
      "203.0.113.7",
    );
  });
  it("thiếu X-Forwarded-For → X-Real-IP", () => {
    assert.equal(
      clientIpFromHeaders(headers({ "x-real-ip": "198.51.100.9" })),
      "198.51.100.9",
    );
  });
  it("thiếu cả hai header → unknown", () => {
    assert.equal(clientIpFromHeaders(headers({})), "unknown");
  });
  it("hops lớn hơn số phần tử → rơi về X-Real-IP", () => {
    process.env.TRUSTED_PROXY_HOPS = "5";
    assert.equal(
      clientIpFromHeaders(
        headers({ "x-forwarded-for": "9.9.9.9, 2.2.2.2", "x-real-ip": "198.51.100.9" }),
      ),
      "198.51.100.9",
    );
    delete process.env.TRUSTED_PROXY_HOPS;
  });
});

// Mô phỏng chuỗi proxy — gắn với tài liệu chính thức của Vercel
// (Ngày 65 đính chính; truy cập 07/12/2026):
// https://vercel.com/docs/headers/request-headers
// (trang "Request headers", last_updated 2025-12-13)
// - `x-forwarded-for`: "The public IP address of the client that
//   made the request."
// - "If you are trying to use Vercel behind a proxy, we currently
//   overwrite the X-Forwarded-For header and do not forward external
//   IPs. This restriction is in place to prevent IP spoofing."
// - `x-vercel-forwarded-for`: "identical to the x-forwarded-for
//   header. However, x-forwarded-for could be overwritten if you're
//   using a proxy on top of Vercel."
// - `x-real-ip`: "identical to the x-forwarded-for header."
// - Custom X-Forwarded-For chỉ có ở Enterprise (Trusted Proxy).
//
// Hệ quả cho TRUSTED_PROXY_HOPS=1: trên Vercel thuần (không proxy
// phía trước), Vercel GHI ĐÈ XFF thành đúng 1 giá trị = IP thật của
// client, nên tiền tố do client tự đặt không bao giờ tới được app —
// hops=1 lấy phần tử cuối (= phần tử duy nhất) là đúng. Các test
// dưới mô phỏng chuỗi APPEND (mỗi proxy nối thêm IP nó thấy vào
// cuối, kiểu nginx $proxy_add_x_forwarded_for) để kiểm quy tắc
// "chỉ tin N phần tử cuối" mà ip.ts thực thi; chuỗi append là mô
// hình tổng quát mà code phải đúng, còn hành vi ghi đè của Vercel
// là thuộc tính của nền tảng, không kiểm được bằng hàm thuần này
// (và KHÔNG được gửi XFF giả lên live để kiểm).
describe("clientIpFromHeaders — mô phỏng chuỗi proxy (Vercel docs)", () => {
  it("1 hop (Vercel): '1.2.3.4, 203.0.113.7' hops=1 → 203.0.113.7 (IP thật do proxy thêm ở cuối)", () => {
    delete process.env.TRUSTED_PROXY_HOPS;
    // Kẻ tấn công tự đặt "1.2.3.4" ở đầu; proxy đáng tin thêm IP thật
    // 203.0.113.7 vào cuối chuỗi. Chỉ tin phần tử cuối.
    assert.equal(
      clientIpFromHeaders(
        headers({ "x-forwarded-for": "1.2.3.4, 203.0.113.7" }),
      ),
      "203.0.113.7",
    );
  });
  it("2 hop (Vercel + 1 proxy đáng tin phía trước): '1.2.3.4, 203.0.113.7, 198.51.100.9' hops=2 → 203.0.113.7", () => {
    process.env.TRUSTED_PROXY_HOPS = "2";
    // Proxy phía trước thêm 203.0.113.7 (IP thật của client như nó
    // thấy), Vercel thêm 198.51.100.9 (IP của proxy phía trước như
    // Vercel thấy). Tin 2 phần tử cuối → bỏ qua 198.51.100.9 (proxy)
    // và 1.2.3.4 (do client đặt), lấy 203.0.113.7.
    assert.equal(
      clientIpFromHeaders(
        headers({
          "x-forwarded-for": "1.2.3.4, 203.0.113.7, 198.51.100.9",
        }),
      ),
      "203.0.113.7",
    );
    delete process.env.TRUSTED_PROXY_HOPS;
  });
  it("CẤU HÌNH SAI: hops=2 nhưng thực tế chỉ 1 proxy → trả về IP do client đặt (1.2.3.4) — nguy hiểm", () => {
    process.env.TRUSTED_PROXY_HOPS = "2";
    // Chỉ có 1 proxy thật nên chuỗi chỉ có 2 phần tử; hops=2 lấy
    // parts[0] = "1.2.3.4" do kẻ tấn công tự đặt → rate-limit tính
    // theo IP giả, đổi header mỗi lần là né giới hạn. Đây là lý do
    // hops PHẢI bằng đúng số proxy đáng tin thật sự, không được đặt
    // thừa. (Khác test hops=5 ở trên: hops=5 > số phần tử nên rơi về
    // X-Real-IP; ở đây hops=2 == số phần tử nên KHÔNG có fallback.)
    assert.equal(
      clientIpFromHeaders(
        headers({ "x-forwarded-for": "1.2.3.4, 203.0.113.7" }),
      ),
      "1.2.3.4",
    );
    delete process.env.TRUSTED_PROXY_HOPS;
  });
});
