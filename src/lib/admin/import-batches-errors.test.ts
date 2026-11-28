// Test tổng lỗi lô (Ngày 21 A3a): lỗi đọc ban đầu + lỗi khi chạy.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { importBatchErrorTotal } from "./import-batches";

describe("importBatchErrorTotal (Ngày 21 A3a)", () => {
  it("0 lỗi đọc + 0 lỗi chạy → 0", () => {
    assert.equal(importBatchErrorTotal({ failed: 0, payload: { errors: [] } }), 0);
  });
  it("5 lỗi đọc + 0 lỗi chạy → 5 (không bao giờ thấy 'Lỗi 0' khi xem trước báo 5)", () => {
    const errors = Array.from({ length: 5 }, (_, i) => ({ line: i + 2, reason: "lỗi mẫu" }));
    assert.equal(importBatchErrorTotal({ failed: 0, payload: { errors } }), 5);
  });
  it("2 lỗi đọc + 3 lỗi chạy → 5", () => {
    const errors = [
      { line: 2, reason: "giá không phải số" },
      { line: 3, reason: "thiếu externalId/SKU" },
    ];
    assert.equal(importBatchErrorTotal({ failed: 3, payload: { errors } }), 5);
  });
  it("Ngày 22 A4: 1 lỗi dữ liệu lúc chạy + 1 lỗi chạy → tổng 2, không trùng đếm", () => {
    const errors = [{ line: 2, reason: "giá không phải số" }];
    const dataErrors = [{ line: 7, reason: "Giá phải từ 1.000 ₫ đến 1.000.000.000 ₫" }];
    assert.equal(
      importBatchErrorTotal({ failed: 1, payload: { errors, dataErrors } }),
      3,
    );
    // Lỗi dữ liệu không có trong failed thì tổng vẫn đúng.
    assert.equal(
      importBatchErrorTotal({ failed: 0, payload: { errors, dataErrors } }),
      2,
    );
  });
});
