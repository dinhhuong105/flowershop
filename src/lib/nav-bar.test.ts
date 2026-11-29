import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { NavCategory } from "./queries";
import {
  NAV_BAR_BASE_COUNT,
  NAV_BAR_WIDE_COUNT,
  splitNavBarCategories,
} from "./nav-bar";

function fakeCat(id: number, name = `Danh mục ${id}`): NavCategory {
  return { id, name, slug: `cat-${id}`, isFeatured: false, coverImage: null, children: [] };
}

describe("splitNavBarCategories (Ngày 25 A1)", () => {
  it("0 danh mục → trống", () => {
    const r = splitNavBarCategories([]);
    assert.deepEqual(r.shown, []);
    assert.equal(r.wideOnly, null);
    assert.equal(r.restCount, 0);
  });

  it("ít hơn 6 danh mục → hiện hết, không có mục wide-only", () => {
    const cats = [1, 2, 3, 4, 5].map((i) => fakeCat(i));
    const r = splitNavBarCategories(cats);
    assert.equal(r.shown.length, 5);
    assert.equal(r.wideOnly, null);
    assert.equal(r.restCount, 0);
  });

  it("đúng 6 danh mục → hiện hết, không có mục wide-only", () => {
    const cats = [1, 2, 3, 4, 5, 6].map((i) => fakeCat(i));
    const r = splitNavBarCategories(cats);
    assert.equal(r.shown.length, 6);
    assert.equal(r.wideOnly, null);
    assert.equal(r.restCount, 0);
  });

  it("7 danh mục → 6 hiện + mục thứ 7 wide-only", () => {
    const cats = Array.from({ length: 7 }, (_, i) => fakeCat(i + 1));
    const r = splitNavBarCategories(cats);
    assert.deepEqual(r.shown.map((c) => c.id), [1, 2, 3, 4, 5, 6]);
    assert.equal(r.wideOnly?.id, 7);
    assert.equal(r.restCount, 0);
  });

  it("18 danh mục → 6 hiện + mục thứ 7 wide-only + 11 còn lại", () => {
    const cats = Array.from({ length: 18 }, (_, i) => fakeCat(i + 1));
    const r = splitNavBarCategories(cats);
    assert.deepEqual(r.shown.map((c) => c.id), [1, 2, 3, 4, 5, 6]);
    assert.equal(r.wideOnly?.id, 7);
    assert.equal(r.restCount, 11);
  });

  it("giữ đúng thứ tự sortOrder đầu vào (không sắp xếp lại)", () => {
    const cats = [30, 10, 20].map((i) => fakeCat(i));
    const r = splitNavBarCategories(cats);
    assert.deepEqual(r.shown.map((c) => c.id), [30, 10, 20]);
  });

  it("hằng số đúng đặc tả", () => {
    assert.equal(NAV_BAR_BASE_COUNT, 6);
    assert.equal(NAV_BAR_WIDE_COUNT, 7);
  });
});
