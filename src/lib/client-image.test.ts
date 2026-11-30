// Test thuần — thu nhỏ phía trình duyệt (Ngày 26 A2).
// Chỉ test phần thuần (định dạng, kích thước, ngưỡng); phần
// canvas (createImageBitmap) chỉ chạy được trong trình duyệt và
// được kiểm bằng CDP.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  NO_JS_TOO_LARGE_MESSAGE,
  downscaledDimensions,
  formatBytesVi,
  needsDownscale,
} from "./client-image";

describe("formatBytesVi", () => {
  it("2,4 MB / 310 KB đúng kiểu Việt", () => {
    assert.equal(formatBytesVi(2_400_000), "2,3 MB");
    assert.equal(formatBytesVi(2_516_582), "2,4 MB");
    assert.equal(formatBytesVi(310 * 1024), "310 KB");
    assert.equal(formatBytesVi(512), "512 B");
    assert.equal(formatBytesVi(0), "0 B");
  });
});

describe("downscaledDimensions", () => {
  it("cạnh dài về 2000, giữ tỉ lệ, không phóng to", () => {
    assert.deepEqual(downscaledDimensions(4032, 3024), { width: 2000, height: 1500 });
    assert.deepEqual(downscaledDimensions(3024, 4032), { width: 1500, height: 2000 });
    assert.deepEqual(downscaledDimensions(2000, 1500), { width: 2000, height: 1500 });
    assert.deepEqual(downscaledDimensions(800, 600), { width: 800, height: 600 });
  });
});

describe("needsDownscale", () => {
  it("> 1,5 MB hoặc cạnh dài > 2200 px thì thu nhỏ", () => {
    assert.equal(needsDownscale(2 * 1024 * 1024, 1000, 800), true);
    assert.equal(needsDownscale(500 * 1024, 3000, 2000), true);
    assert.equal(needsDownscale(500 * 1024, 2000, 1500), false);
    assert.equal(needsDownscale(1.5 * 1024 * 1024, 2200, 1600), false);
    assert.equal(needsDownscale(1.5 * 1024 * 1024 + 1, 2200, 1600), true);
  });
  it("câu lỗi khi không có JS đúng đặc tả", () => {
    assert.equal(
      NO_JS_TOO_LARGE_MESSAGE,
      "Ảnh quá lớn; hãy bật JavaScript hoặc chọn ảnh nhỏ hơn 4 MB",
    );
  });
});
