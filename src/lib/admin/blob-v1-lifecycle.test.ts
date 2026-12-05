// Test vòng đời harness V1 (Ngày 56 P1, mock — không cần token).
//
// RED-FIRST (Ngày 56): test đầu ("guard từ chối → after() không
// gọi del lần nào, file còn nguyên") ĐƯỢC VIẾT TRƯỚC khi thêm cờ
// guardPassed vào after() — trên bản trung gian "after() đã an
// toàn với server nhưng chưa có cờ", after() quét tiền tố và xóa
// file có sẵn nên test ĐỎ (log đỏ:
// ~/workspace/day56-shots/blob-guard-red-01.log); sau khi thêm cờ
// thì XANH (log xanh:
// ~/workspace/day56-shots/blob-guard-green-01.log).
//
// Test này kiểm chính module vòng đời mà harness gọi
// (createBlobV1Lifecycle trong blob-v1-lifecycle.ts), không kiểm
// bản sao logic.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createBlobV1Lifecycle } from "./blob-v1-lifecycle";
import {
  MockBlobStore,
  mockBlobStoreClient,
} from "./blob-mock-store";

function storeWithPreexisting(): { store: MockBlobStore; files: string[] } {
  const store = new MockBlobStore();
  store.put("uploads/cu-co-san-d.webp", Buffer.from("anh-cu"), "image/webp");
  store.put("uploads/cu-co-san-t.webp", Buffer.from("anh-cu-nho"), "image/webp");
  return {
    store,
    files: ["uploads/cu-co-san-d.webp", "uploads/cu-co-san-t.webp"],
  };
}

describe("blob-v1 lifecycle (Ngày 56 P1, mock — không cần token)", () => {
  it("guard từ chối → after() không gọi del lần nào, file còn nguyên", async () => {
    const { store, files } = storeWithPreexisting();
    const lc = createBlobV1Lifecycle(mockBlobStoreClient(store));
    // before() ném ở guard (mô phỏng node:test chạy after() dù before() lỗi).
    await assert.rejects(() => lc.before(), /Từ chối chạy.*2 file/);
    assert.equal(lc.guardPassed, false, "guard chưa qua thì cờ phải false");
    await lc.after([]);
    assert.equal(
      store.delCalls,
      0,
      `after() không được gọi del lần nào khi guard chưa qua, thực tế delCalls=${store.delCalls}`,
    );
    assert.deepEqual(
      store.pathnames(),
      files,
      "file có sẵn phải còn nguyên sau after()",
    );
  });

  it("guard từ chối → after() chịu được khi dọn ngoài Blob ném (server chưa tạo)", async () => {
    const { store, files } = storeWithPreexisting();
    const lc = createBlobV1Lifecycle(mockBlobStoreClient(store), {
      cleanupNonBlob: async () => {
        // Mô phỏng after() cũ chết với TypeError (server undefined).
        throw new TypeError("Cannot read properties of undefined (reading 'closeAllConnections')");
      },
    });
    await assert.rejects(() => lc.before(), /Từ chối chạy/);
    // after() không được ném thêm vì hook dọn ngoài Blob lỗi.
    await lc.after([]);
    assert.equal(store.delCalls, 0, "hook lỗi cũng không được dẫn tới del");
    assert.deepEqual(store.pathnames(), files);
  });

  it("guard qua → after() xóa URL đã theo dõi (cả cặp -d/-t) + quét phần sót", async () => {
    const store = new MockBlobStore();
    const lc = createBlobV1Lifecycle(mockBlobStoreClient(store));
    await lc.before();
    assert.equal(lc.guardPassed, true, "store trống thì guard phải qua");
    const displayUrl = store.put("uploads/abcdef123456-d.webp", Buffer.from("d"), "image/webp");
    store.put("uploads/abcdef123456-t.webp", Buffer.from("t"), "image/webp");
    // File sót do test fail trước khi track (chỉ quét tiền tố mới bắt được).
    store.put("uploads/sot-d.webp", Buffer.from("sot"), "image/webp");
    store.put("e2e-d53/probe.webp", Buffer.from("probe"), "image/webp");
    await lc.after([displayUrl]);
    assert.equal(
      store.pathnames().length,
      0,
      `sau after() phải còn 0 file, thực tế còn: ${store.pathnames().join(", ")}`,
    );
  });

  it("guard qua → after() vẫn dọn Blob dù hook dọn ngoài Blob ném", async () => {
    const store = new MockBlobStore();
    const lc = createBlobV1Lifecycle(mockBlobStoreClient(store), {
      cleanupNonBlob: async () => {
        throw new Error("đóng server lỗi giả");
      },
    });
    await lc.before();
    const url = store.put("uploads/x-d.webp", Buffer.from("x"), "image/webp");
    await lc.after([url]);
    assert.equal(store.pathnames().length, 0, "hook lỗi không được chặn dọn Blob");
  });
});
