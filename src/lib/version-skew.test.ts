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
  it("nhận diện UnrecognizedActionError — đường fetch action thật (Ngày 25 delta A6)", () => {
    const e715 = new Error(
      'Server Action "abc123" was not found on the server. \nRead more: https://nextjs.org/docs/messages/failed-to-find-server-action',
    );
    e715.name = "UnrecognizedActionError";
    assert.equal(isVersionSkewError(e715), true);
    // Chỉ message (không có name) cũng nhận diện được.
    assert.equal(
      isVersionSkewError(
        new Error('Server Action "x" was not found on the server.'),
      ),
      true,
    );
    assert.equal(
      isVersionSkewError(
        new Error("xem https://nextjs.org/docs/messages/failed-to-find-server-action"),
      ),
      true,
    );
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
