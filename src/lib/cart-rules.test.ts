import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clampQuantity, getPriceChangeNotice, isValidQuantity } from "./cart-rules";

describe("clampQuantity", () => {
  it("giữ nguyên số nguyên trong [1, 20]", () => {
    assert.equal(clampQuantity(1), 1);
    assert.equal(clampQuantity(5), 5);
    assert.equal(clampQuantity(20), 20);
  });

  it("kẹp hai đầu", () => {
    assert.equal(clampQuantity(0), 1);
    assert.equal(clampQuantity(-3), 1);
    assert.equal(clampQuantity(21), 20);
    assert.equal(clampQuantity(25), 20);
    assert.equal(clampQuantity(1000), 20);
  });

  it("làm tròn xuống số thập phân", () => {
    assert.equal(clampQuantity(1.5), 1);
    assert.equal(clampQuantity(19.9), 19);
  });

  it("không phải số hữu hạn thành 1", () => {
    assert.equal(clampQuantity(NaN), 1);
    assert.equal(clampQuantity(Infinity), 1);
    assert.equal(clampQuantity("5"), 1);
    assert.equal(clampQuantity(null), 1);
    assert.equal(clampQuantity(undefined), 1);
  });
});

describe("isValidQuantity", () => {
  it("chấp nhận số nguyên 1..20", () => {
    for (const n of [1, 2, 10, 20]) assert.equal(isValidQuantity(n), true, `${n}`);
  });

  it("từ chối giá trị ngoài khoảng hoặc không nguyên", () => {
    for (const bad of [0, -1, 21, 25, 1.5, NaN, Infinity]) {
      assert.equal(isValidQuantity(bad), false, `${bad}`);
    }
  });

  it("từ chối kiểu không phải number", () => {
    for (const bad of ["1", "abc", "", null, undefined, {}, []]) {
      assert.equal(isValidQuantity(bad), false, `${String(bad)}`);
    }
  });

  it("Ngày 22 C2/C5: từ chối giá trị lạ từ trình duyệt (số rất lớn, chuỗi có khoảng trắng, boolean)", () => {
    for (const bad of [1e9, Number.MAX_SAFE_INTEGER, 10.5, -0.5, " 5 ", "5.0", true, false]) {
      assert.equal(isValidQuantity(bad), false, `${String(bad)}`);
    }
    // clampQuantity cũng kẹp số rất lớn về 20, không bao giờ nổ giỏ.
    assert.equal(clampQuantity(1e9), 20);
    assert.equal(clampQuantity(Number.MAX_SAFE_INTEGER), 20);
    assert.equal(clampQuantity(-0.5), 1);
  });
});

describe("getPriceChangeNotice (Ngày 23 C1)", () => {
  it("giá đổi → trả { previous, current }", () => {
    assert.deepEqual(getPriceChangeNotice(890000, 801000), { previous: 890000, current: 801000 });
    assert.deepEqual(getPriceChangeNotice(100000, 120000), { previous: 100000, current: 120000 });
  });

  it("giá không đổi → null", () => {
    assert.equal(getPriceChangeNotice(500000, 500000), null);
  });

  it("chưa biết giá lúc thêm (null) → null, không cảnh báo", () => {
    assert.equal(getPriceChangeNotice(null, 500000), null);
  });
});
