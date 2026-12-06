// Unit test hàm thuần tra cứu đơn (Ngày 57 A) — không cần DB.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalizeLookupPhone, maskReceiverName } from "./order-lookup";

describe("normalizeLookupPhone (Ngày 57 A)", () => {
  it("giữ nguyên số 0 đầu", () => {
    assert.equal(normalizeLookupPhone("0900000011"), "0900000011");
  });

  it("+84 → 0 đầu", () => {
    assert.equal(normalizeLookupPhone("+84900000011"), "0900000011");
    assert.equal(normalizeLookupPhone("84900000011"), "0900000011");
  });

  it("bỏ khoảng trắng và dấu gạch", () => {
    assert.equal(normalizeLookupPhone("0900 000 011"), "0900000011");
    assert.equal(normalizeLookupPhone("0900-000-011"), "0900000011");
  });
});

describe("maskReceiverName (Ngày 57 A)", () => {
  it("giữ từ đầu, che các từ sau", () => {
    assert.equal(maskReceiverName("Người Nhận DB"), "Người N*** D***");
  });

  it("tên một từ giữ nguyên", () => {
    assert.equal(maskReceiverName("An"), "An");
  });

  it("chuỗi rỗng → rỗng", () => {
    assert.equal(maskReceiverName(""), "");
  });
});
