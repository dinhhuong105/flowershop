// Test thuần cho quy tắc liên quan Ngày 22 C3 (selectRelated).
// Bộ dữ liệu mẫu theo seed Ngày 1: categoryId 1 = hoa-tuoi (12 SP),
// 2 = gio-trai-cay (3 SP), 3 = hop-trai-cay (2 SP), 4 = lan-ho-diep
// (3 SP). Danh mục anh em: giả sử danh mục 2 và 3 cùng cha với nhau
// (siblingCategoryIds truyền vào khi kiểm).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { selectRelated, type RelatedCandidate, type RelatedInput } from "./related";

const all: RelatedCandidate[] = [
  { id: 1, categoryId: 1, sortOrder: 1, isActive: true },
  { id: 2, categoryId: 1, sortOrder: 2, isActive: true },
  { id: 3, categoryId: 1, sortOrder: 3, isActive: true },
  { id: 4, categoryId: 1, sortOrder: 4, isActive: true },
  { id: 5, categoryId: 1, sortOrder: 5, isActive: true },
  { id: 6, categoryId: 1, sortOrder: 6, isActive: true },
  { id: 7, categoryId: 1, sortOrder: 7, isActive: true },
  { id: 8, categoryId: 1, sortOrder: 8, isActive: true },
  { id: 9, categoryId: 1, sortOrder: 9, isActive: true },
  { id: 10, categoryId: 1, sortOrder: 10, isActive: true },
  { id: 11, categoryId: 1, sortOrder: 11, isActive: true },
  { id: 12, categoryId: 1, sortOrder: 12, isActive: true },
  { id: 13, categoryId: 2, sortOrder: 1, isActive: true },
  { id: 14, categoryId: 2, sortOrder: 2, isActive: true },
  { id: 15, categoryId: 2, sortOrder: 3, isActive: true },
  { id: 16, categoryId: 3, sortOrder: 1, isActive: true },
  { id: 17, categoryId: 3, sortOrder: 2, isActive: true },
  { id: 18, categoryId: 4, sortOrder: 1, isActive: true },
  { id: 19, categoryId: 4, sortOrder: 2, isActive: true },
  { id: 20, categoryId: 4, sortOrder: 3, isActive: true },
];

function asCurrent(id: number): RelatedInput {
  const c = all.find((p) => p.id === id);
  if (!c) throw new Error(`không có sản phẩm ${id}`);
  return { id: c.id, categoryId: c.categoryId, sortOrder: c.sortOrder };
}

describe("selectRelated (Ngày 22 C3)", () => {
  it("cùng danh mục đủ 4: lấy 4 SP cùng danh mục theo sortOrder rồi id", () => {
    const got = selectRelated(asCurrent(1), all).map((p) => p.id);
    assert.deepEqual(got, [2, 3, 4, 5]);
  });

  it("cùng danh mục thiếu: lấy bù từ danh mục anh em (cùng cha)", () => {
    // SP 13 ở danh mục 2 (2 SP cùng danh mục còn lại: 14, 15);
    // danh mục 3 là anh em (cùng cha) → bù 16, 17.
    const got = selectRelated(asCurrent(13), all, [3]).map((p) => p.id);
    assert.deepEqual(got, [14, 15, 16, 17]);
  });

  it("không có anh em: chỉ lấy cùng danh mục, ít hơn 4 vẫn trả đúng số", () => {
    const got = selectRelated(asCurrent(19), all).map((p) => p.id);
    assert.deepEqual(got, [18, 20]);
  });

  it("chỉ lấy bù từ đúng danh sách anh em được truyền vào", () => {
    const got = selectRelated(asCurrent(19), all, [1]).map((p) => p.id);
    // Cùng danh mục chỉ có 18, 20; anh em [1] có 11 SP → lấy bù 1, 2
    // theo sortOrder. Danh mục 2/3 không nằm trong danh sách anh em
    // nên không được lấy.
    assert.deepEqual(got, [18, 20, 1, 2]);
  });

  it("loại chính nó và sản phẩm không isActive, tối đa 4", () => {
    const pool = all.map((p) => (p.id === 2 ? { ...p, isActive: false } : p));
    const got = selectRelated(asCurrent(1), pool).map((p) => p.id);
    assert.deepEqual(got, [3, 4, 5, 6]);
  });

  it("sortOrder bằng nhau thì id tăng dần (thứ tự ổn định)", () => {
    const pool: RelatedCandidate[] = [
      { id: 30, categoryId: 1, sortOrder: 1, isActive: true },
      { id: 10, categoryId: 1, sortOrder: 1, isActive: true },
      { id: 20, categoryId: 1, sortOrder: 1, isActive: true },
    ];
    const got = selectRelated(
      { id: 1, categoryId: 1, sortOrder: 1 },
      pool,
    ).map((p) => p.id);
    assert.deepEqual(got, [10, 20, 30]);
  });

  it("không có ứng viên: trả mảng rỗng (khối liên quan ẩn)", () => {
    const got = selectRelated(asCurrent(1), []);
    assert.deepEqual(got, []);
  });
});
