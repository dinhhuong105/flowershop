// Test hàng đợi duyệt sản phẩm import (Ngày 62 P2, red-first).
// Cờ "tên lệch slug" + đọc param khoảng giá.
// Chạy: npx tsx --test src/lib/admin/review-queue.test.ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  REVIEW_TAG_RE,
  isNameSlugMismatched,
  parseReviewPriceParam,
} from "./review-queue";

describe("cờ tên lệch slug (P2)", () => {
  it("tên và slug khớp nhau (slug sinh từ tên) → không lệch", () => {
    assert.equal(isNameSlugMismatched("Bó Hoa Hồng Đỏ", "bo-hoa-hong-do"), false);
    assert.equal(isNameSlugMismatched("Hoa Hồng Đỏ", "hoa-hong-do"), false);
  });

  it("ví dụ EdenGift: 'Kệ Hoa Hồng Cam Sang Trọng' với slug gio-... → lệch", () => {
    assert.equal(
      isNameSlugMismatched("Kệ Hoa Hồng Cam Sang Trọng", "gio-hoa-hong-cam-sang-trong"),
      true,
    );
  });

  it("slug có hậu tố trùng -1/-2 (bản trùng) thì so phần gốc → không lệch", () => {
    assert.equal(isNameSlugMismatched("Kệ Hoa Hồng", "ke-hoa-hong-1"), false);
    assert.equal(isNameSlugMismatched("Kệ Hoa Hồng", "ke-hoa-hong-2"), false);
  });

  it("slug kết thúc bằng số là một phần của tên → không lệch", () => {
    assert.equal(isNameSlugMismatched("Bó Hoa 99 Đóa", "bo-hoa-99-doa"), false);
    assert.equal(isNameSlugMismatched("Hoa 99", "hoa-99"), false);
  });

  it("tên và slug khác từ hẳn → lệch", () => {
    assert.equal(isNameSlugMismatched("Giỏ Hoa Lan", "ke-hoa-lan"), true);
    assert.equal(isNameSlugMismatched("Lẵng Hoa Hồng", "bo-hoa-hong"), true);
  });

  it("slug rỗng hoặc tên rỗng → lệch (dữ liệu thiếu, cần xem tay)", () => {
    assert.equal(isNameSlugMismatched("Bó Hoa Hồng", ""), true);
    assert.equal(isNameSlugMismatched("", "bo-hoa-hong"), true);
  });
});

describe("đọc param khoảng giá (P2)", () => {
  it("số nguyên không âm hợp lệ → số đó", () => {
    assert.equal(parseReviewPriceParam("1000000"), 1000000);
    assert.equal(parseReviewPriceParam("0"), 0);
    assert.equal(parseReviewPriceParam(" 500000 "), 500000);
  });

  it("rỗng / chữ / số âm / số lẻ → undefined (bỏ lọc)", () => {
    assert.equal(parseReviewPriceParam(""), undefined);
    assert.equal(parseReviewPriceParam(undefined), undefined);
    assert.equal(parseReviewPriceParam("abc"), undefined);
    assert.equal(parseReviewPriceParam("-5"), undefined);
    assert.equal(parseReviewPriceParam("10.5"), undefined);
  });
});

describe("định dạng tag lọc (P2)", () => {
  it("chấp nhận slug tag hợp lệ, từ chối giá trị lạ", () => {
    assert.ok(REVIEW_TAG_RE.test("sinh-nhat"));
    assert.ok(REVIEW_TAG_RE.test("khai-truong"));
    assert.ok(!REVIEW_TAG_RE.test(""));
    assert.ok(!REVIEW_TAG_RE.test("Sinh Nhật"));
    assert.ok(!REVIEW_TAG_RE.test("a b"));
    assert.ok(!REVIEW_TAG_RE.test("a'b"));
  });
});
