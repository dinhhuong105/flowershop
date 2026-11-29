// Test thuần cho helper Reveal (Ngày 23 A1): mặc định nội dung HIỂN
// THỊ — chỉ phần tử hoàn toàn ngoài khung nhìn mới được ẩn.
// Chạy: npx tsx --test src/lib/reveal.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isBelowViewport } from "./reveal";

describe("isBelowViewport", () => {
  it("trong khung nhìn → không ẩn", () => {
    assert.equal(isBelowViewport({ top: 0, bottom: 100 }, 800), false);
    assert.equal(isBelowViewport({ top: 700, bottom: 900 }, 800), false);
  });

  it("chỉ chạm một phần khung nhìn → không ẩn", () => {
    assert.equal(isBelowViewport({ top: -50, bottom: 50 }, 800), false);
    assert.equal(isBelowViewport({ top: 750, bottom: 1200 }, 800), false);
  });

  it("hoàn toàn ở dưới khung nhìn → ngoài", () => {
    assert.equal(isBelowViewport({ top: 800, bottom: 1000 }, 800), true);
    assert.equal(isBelowViewport({ top: 1200, bottom: 1400 }, 800), true);
  });

  it("hoàn toàn ở trên khung nhìn → ngoài", () => {
    assert.equal(isBelowViewport({ top: -200, bottom: -10 }, 800), true);
    assert.equal(isBelowViewport({ top: -200, bottom: 0 }, 800), true);
  });
});
