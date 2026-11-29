import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  NAV_BAR_FALLBACK_COUNT,
  NAV_BAR_MORE_BUTTON_RESERVE_WIDTH,
  computeVisibleCount,
} from "./nav-bar";

describe("computeVisibleCount (Ngày 25 delta A1)", () => {
  it("0 mục → 0", () => {
    assert.equal(computeVisibleCount([], 500, 120), 0);
  });

  it("vừa hết → hiện tất cả, không cần nút Xem thêm", () => {
    // 4 mục × 100 + 3 khoảng 4 = 412 ≤ 500.
    assert.equal(computeVisibleCount([100, 100, 100, 100], 500, 120), 4);
  });

  it("vừa khít ranh giới → hiện tất cả", () => {
    assert.equal(computeVisibleCount([100, 100], 204, 120), 2);
  });

  it("không vừa → trừ chỗ cho nút Xem thêm rồi tính lại", () => {
    // 5 mục × 100, tổng 516 > 500. Trừ nút (120 + 4): ngân sách 376
    // → vừa 3 mục (300 + 2×4 = 308), mục thứ 4 (412) không vừa.
    assert.equal(computeVisibleCount([100, 100, 100, 100, 100], 500, 120), 3);
  });

  it("chỉ vừa 1 mục sau khi trừ nút", () => {
    assert.equal(computeVisibleCount([100, 100, 100], 250, 120), 1);
  });

  it("không vừa nổi 1 mục → 0 (tất cả vào Xem thêm)", () => {
    assert.equal(computeVisibleCount([200, 200], 200, 120), 0);
  });

  it("tên dài bị cắt bởi max-width nên độ rộng nhỏ → vừa nhiều hơn", () => {
    // 6 mục × 120 (đã cắt) + 5×4 = 740 ≤ 800.
    assert.equal(
      computeVisibleCount([120, 120, 120, 120, 120, 120], 800, 120),
      6,
    );
  });

  it("khoảng cách gap được tính (gap = 0 thì vừa thêm)", () => {
    // Tổng không gap: 300 ≤ 305 → vừa hết 3. Có gap 4: tổng 308 > 305
    // → trừ nút (120 + 4): ngân sách 181 → chỉ vừa 1 mục (100).
    assert.equal(computeVisibleCount([100, 100, 100], 305, 120, 0), 3);
    assert.equal(computeVisibleCount([100, 100, 100], 305, 120, 4), 1);
  });

  it("hằng số đúng đặc tả", () => {
    assert.equal(NAV_BAR_FALLBACK_COUNT, 6);
    assert.equal(NAV_BAR_MORE_BUTTON_RESERVE_WIDTH, 120);
  });
});
