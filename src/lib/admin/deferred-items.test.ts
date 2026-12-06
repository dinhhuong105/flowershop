// Test mục đang hoãn trong admin (Ngày 61 P4, red-first).
// Chạy: npx tsx --test src/lib/admin/deferred-items.test.ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFERRED_ITEMS,
  formatDeferredSince,
  getDeferredItems,
} from "./deferred-items";

describe("mục đang hoãn (P4)", () => {
  it("có ít nhất 1 mục; mục đầu tiên là mục A diễn tập khôi phục, đủ trường", () => {
    const items = getDeferredItems();
    assert.ok(items.length >= 1);
    const a = items.find((x) => x.id === "restore-rehearsal");
    assert.ok(a, "phải có mục A diễn tập khôi phục");
    assert.equal(a.title, "Diễn tập khôi phục sao lưu (mục A)");
    assert.match(a.purpose, /khôi phục/);
    assert.equal(a.priority, "cao");
    assert.equal(a.deferredSince, "2026-12-05");
    assert.match(a.blocks, /go-live/);
    assert.match(a.blocks, /lập chỉ mục/);
    assert.match(a.blocks, /chuyển khoản/);
    assert.match(a.resumeConditions, /migration P4/);
  });

  it("mọi mục: id duy nhất; mục đích/chặn/điều kiện làm lại không rỗng; ưu tiên hợp lệ; ngày hoãn hợp lệ và không ở tương lai", () => {
    const items = getDeferredItems();
    const ids = new Set(items.map((x) => x.id));
    assert.equal(ids.size, items.length, "id mục hoãn phải duy nhất");
    const today = new Date().toISOString().slice(0, 10);
    for (const item of items) {
      assert.ok(item.id.length > 0);
      assert.ok(item.title.length > 0);
      assert.ok(item.purpose.length > 0);
      assert.ok(item.blocks.length > 0);
      assert.ok(item.resumeConditions.length > 0);
      assert.ok(["cao", "trung bình", "thấp"].includes(item.priority));
      assert.match(item.deferredSince, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(item.deferredSince <= today, "ngày hoãn không được ở tương lai");
    }
  });

  it("getDeferredItems trả bản sao (sửa bản trả về không đổi danh sách gốc)", () => {
    const a = getDeferredItems();
    a.pop();
    assert.equal(getDeferredItems().length, DEFERRED_ITEMS.length);
  });

  it("formatDeferredSince: 2026-12-05 → 05/12/2026; ngày sai → ném lỗi", () => {
    assert.equal(formatDeferredSince("2026-12-05"), "05/12/2026");
    assert.equal(formatDeferredSince("2026-01-09"), "09/01/2026");
    assert.throws(() => formatDeferredSince("05/12/2026"), /không hợp lệ/);
    assert.throws(() => formatDeferredSince("2026-02-30"), /không hợp lệ/);
    assert.throws(() => formatDeferredSince(""), /không hợp lệ/);
  });
});
