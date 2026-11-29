// Test thuần — nhận diện lỗi lệch phiên bản (Ngày 24 A4).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isVersionSkewError } from "./version-skew";

describe("isVersionSkewError (Ngày 24 A4)", () => {
  it("nhận diện 'Failed to find Server Action'", () => {
    assert.equal(
      isVersionSkewError(new Error("Failed to find Server Action abc123")),
      true,
    );
    assert.equal(
      isVersionSkewError(
        new Error("failed to find server action 'placeOrder'"),
      ),
      true,
    );
  });
  it("nhận diện lỗi tải chunk", () => {
    const chunkError = new Error("Loading chunk 123 failed");
    chunkError.name = "ChunkLoadError";
    assert.equal(isVersionSkewError(chunkError), true);
    assert.equal(
      isVersionSkewError(new Error("Loading chunk 42 failed (error: https://x/y.js)")),
      true,
    );
    assert.equal(isVersionSkewError(new Error("ChunkLoadError: Loading chunk 7 failed")), true);
  });
  it("không nhận diện lỗi thường", () => {
    assert.equal(isVersionSkewError(new Error("Network Error")), false);
    assert.equal(isVersionSkewError(new Error("Không tìm thấy sản phẩm.")), false);
    assert.equal(isVersionSkewError(new Error("Failed to fetch")), false);
    assert.equal(isVersionSkewError(new Error("Loading chunky monkey")), false);
    assert.equal(isVersionSkewError(null), false);
    assert.equal(isVersionSkewError(undefined), false);
    assert.equal(isVersionSkewError("Loading chunk 1 failed"), true);
  });
});
