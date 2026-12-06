// Test unit cho hàng rào kỹ thuật SP import (Ngày 63 P1).
// Hàng rào suy ra từ DEFERRED_ITEMS (không ghi sổ hai nơi):
// - edengift-image-rights (blocksImportActivation) → chặn mọi
//   thao tác đặt isActive=true cho SP có nguồn import.
// - edengift-promo-price (blocksBulkApprove) → chặn duyệt hàng loạt.
// Henry gỡ mục khỏi danh sách thì hàng rào tự mở (test ở dưới).
// Chạy: npx tsx --test src/lib/admin/import-gates.test.ts

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFERRED_ITEMS,
  type DeferredItem,
} from "./deferred-items";
import {
  ImportGateError,
  assertBulkApproveAllowed,
  assertImportActivationAllowed,
  getImportGates,
  isImportedSource,
} from "./import-gates";

function without(id: string): DeferredItem[] {
  return DEFERRED_ITEMS.filter((item) => item.id !== id);
}

describe("hàng rào import — suy ra từ DEFERRED_ITEMS (Ngày 63 P1)", () => {
  it("mặc định cả hai hàng rào đều đóng (2 mục còn trong danh sách)", () => {
    const gates = getImportGates();
    assert.equal(gates.activationBlocked, true);
    assert.equal(gates.bulkApproveBlocked, true);
    assert.deepEqual(
      gates.activationBlockers.map((i) => i.id),
      ["edengift-image-rights"],
    );
    assert.deepEqual(
      gates.bulkApproveBlockers.map((i) => i.id),
      ["edengift-promo-price"],
    );
  });

  it("gỡ mục edengift-image-rights khỏi danh sách → hàng rào kích hoạt tự mở", () => {
    const gates = getImportGates(without("edengift-image-rights"));
    assert.equal(gates.activationBlocked, false);
    assert.deepEqual(gates.activationBlockers, []);
    // Hàng rào còn lại không bị ảnh hưởng.
    assert.equal(gates.bulkApproveBlocked, true);
    assertImportActivationAllowed(without("edengift-image-rights"));
  });

  it("gỡ mục edengift-promo-price khỏi danh sách → hàng rào duyệt hàng loạt tự mở", () => {
    const gates = getImportGates(without("edengift-promo-price"));
    assert.equal(gates.bulkApproveBlocked, false);
    assert.deepEqual(gates.bulkApproveBlockers, []);
    assert.equal(gates.activationBlocked, true);
    assertBulkApproveAllowed(50, without("edengift-promo-price"));
  });

  it("gỡ cả hai mục → cả hai hàng rào đều mở", () => {
    const items = without("edengift-image-rights").filter(
      (i) => i.id !== "edengift-promo-price",
    );
    const gates = getImportGates(items);
    assert.equal(gates.activationBlocked, false);
    assert.equal(gates.bulkApproveBlocked, false);
  });

  it("chỉ SP có source = 'import' mới bị hàng rào kích hoạt chặn", () => {
    assert.equal(isImportedSource("import"), true);
    assert.equal(isImportedSource("seed"), false);
    assert.equal(isImportedSource("manual"), false);
    assert.equal(isImportedSource(""), false);
  });

  it("duyệt 1 SP được phép; duyệt hàng loạt (>1) bị chặn khi mục giá còn mở", () => {
    assertBulkApproveAllowed(1);
    assert.throws(
      () => assertBulkApproveAllowed(2),
      (err: unknown) =>
        err instanceof ImportGateError &&
        err.gate === "bulkApprove" &&
        /Xác nhận giá khuyến mãi 5%/.test(err.message),
    );
  });

  it("kích hoạt SP import bị chặn khi mục quyền ảnh còn mở, kèm tên mục trong lỗi", () => {
    assert.throws(
      () => assertImportActivationAllowed(),
      (err: unknown) =>
        err instanceof ImportGateError &&
        err.gate === "activation" &&
        /Quyền dùng ảnh và nội dung EdenGift/.test(err.message),
    );
  });
});
