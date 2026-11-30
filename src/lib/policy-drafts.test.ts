// Test thuần cho bản nháp chính sách (Ngày 26 Phần D): số chỗ trống
// từng trang, định dạng chỗ trống, và không có cam kết kinh doanh tự
// đặt (không số ngày/giờ hoàn tiền hay thời hạn đổi trả nào ngoài chỗ
// trống — ngoại lệ duy nhất là "30 ngày" của giỏ hàng, có nguồn trong
// mã: CART_TTL_DAYS = 30, src/config/cart.ts).

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  POLICY_DRAFTS,
  POLICY_DRAFT_SLUGS,
  POLICY_PLACEHOLDER_MARKER,
  countPlaceholders,
  hasUnfilledPlaceholders,
} from "./policy-drafts";

describe("countPlaceholders / hasUnfilledPlaceholders", () => {
  it("đếm đúng số lần xuất hiện, kể cả 0", () => {
    assert.equal(countPlaceholders("không có gì"), 0);
    assert.equal(countPlaceholders("[CẦN ĐIỀN: a] và [CẦN ĐIỀN: b]"), 2);
    assert.equal(hasUnfilledPlaceholders("xong hết"), false);
    assert.equal(hasUnfilledPlaceholders("[CẦN ĐIỀN: x]"), true);
  });
});

describe("POLICY_DRAFTS (Ngày 26 Phần D)", () => {
  it("đủ 3 trang: giao hàng & thanh toán, đổi trả, bảo mật", () => {
    assert.deepEqual([...POLICY_DRAFT_SLUGS], [
      "chinh-sach-giao-hang-thanh-toan",
      "chinh-sach-doi-tra",
      "chinh-sach-bao-mat",
    ]);
    for (const slug of POLICY_DRAFT_SLUGS) {
      assert.ok(POLICY_DRAFTS[slug], `thiếu nháp cho ${slug}`);
      assert.equal(POLICY_DRAFTS[slug]?.slug, slug);
    }
  });

  it("số chỗ trống từng trang: giao hàng 4, đổi trả 6, bảo mật 3 (tổng 13)", () => {
    assert.equal(
      countPlaceholders(POLICY_DRAFTS["chinh-sach-giao-hang-thanh-toan"]!.content),
      4,
    );
    assert.equal(
      countPlaceholders(POLICY_DRAFTS["chinh-sach-doi-tra"]!.content),
      6,
    );
    assert.equal(
      countPlaceholders(POLICY_DRAFTS["chinh-sach-bao-mat"]!.content),
      3,
    );
    const total = POLICY_DRAFT_SLUGS.reduce(
      (n, s) => n + countPlaceholders(POLICY_DRAFTS[s]!.content),
      0,
    );
    assert.equal(total, 13);
  });

  it("mọi chỗ trống đều đúng dạng [CẦN ĐIỀN: ...] và đóng ngoặc trên cùng dòng", () => {
    for (const slug of POLICY_DRAFT_SLUGS) {
      const content = POLICY_DRAFTS[slug]!.content;
      for (const line of content.split("\n")) {
        if (!line.includes(POLICY_PLACEHOLDER_MARKER)) continue;
        assert.match(line, /\[CẦN ĐIỀN: [^\]]+\]/);
      }
      // Không còn chữ khung cũ "Chủ shop cần điền" / "Đang cập nhật".
      assert.ok(!content.includes("Chủ shop cần điền"));
      assert.ok(!content.includes("Đang cập nhật"));
      // Nội dung trong giới hạn trang tĩnh (20.000 ký tự).
      assert.ok(content.length > 0 && content.length <= 20000);
    }
  });

  it("không có cam kết kinh doanh tự đặt: không số thời hạn đổi trả / hoàn tiền / lưu dữ liệu ngoài chỗ trống", () => {
    // Quét phần KHÔNG phải chỗ trống: mọi cam kết thời hạn đều phải
    // nằm trong [CẦN ĐIỀN: ...]. "30 ngày" của giỏ hàng là ngoại lệ
    // có nguồn (CART_TTL_DAYS = 30) và nằm ngoài chỗ trống.
    const forbidden =
      /(đổi trả trong|hoàn tiền trong|hoàn tiền sau|lưu (dữ liệu|thông tin).*ngày|trong vòng \d+ ngày|trong \d+ giờ|trong \d+ ngày)/i;
    for (const slug of POLICY_DRAFT_SLUGS) {
      const outside = POLICY_DRAFTS[slug]!.content.replace(
        /\[CẦN ĐIỀN: [^\]]+\]/g,
        "",
      );
      assert.ok(
        !forbidden.test(outside),
        `${slug} có cam kết thời hạn ngoài chỗ trống: ${outside.match(forbidden)?.[0]}`,
      );
    }
  });

  it("không tự đặt số tiền / phí / tỉ lệ nào ngoài chỗ trống", () => {
    // Số duy nhất được phép ngoài chỗ trống: "10 ký tự" (mã đơn,
    // ORDER_CODE_RE / generateOrderCode) và "30 ngày" (giỏ hàng).
    for (const slug of POLICY_DRAFT_SLUGS) {
      const outside = POLICY_DRAFTS[slug]!.content.replace(
        /\[CẦN ĐIỀN: [^\]]+\]/g,
        "",
      );
      const numbers = [...outside.matchAll(/\d[\d.,]*/g)].map((m) => m[0]);
      for (const n of numbers) {
        assert.ok(
          n === "10" || n === "30",
          `${slug}: số "${n}" ngoài chỗ trống, chưa rõ nguồn`,
        );
      }
      assert.ok(!outside.includes("₫"));
      assert.ok(!outside.includes("%"));
    }
  });
});
