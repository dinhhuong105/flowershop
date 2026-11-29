import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CATEGORY_IMAGE,
  pickFeaturedProducts,
  pickPromotions,
  resolveCategoryImage,
} from "./home";

const d = (s: string) => new Date(s);
const mk = (id: number, o: Partial<{ featured: boolean; sale: number | null; at: string; order: number }>) => ({
  id,
  isFeatured: o.featured ?? false,
  salePrice: o.sale ?? null,
  createdAt: d(o.at ?? "2026-11-01T00:00:00Z"),
  sortOrder: o.order ?? 0,
});

test("resolveCategoryImage: ưu tiên coverImage, rồi ảnh SP đầu, rồi mặc định", () => {
  assert.equal(resolveCategoryImage("/uploads/a.jpg", "/images/p.svg"), "/uploads/a.jpg");
  assert.equal(resolveCategoryImage(null, "/images/p.svg"), "/images/p.svg");
  assert.equal(resolveCategoryImage("", null), DEFAULT_CATEGORY_IMAGE);
  assert.equal(resolveCategoryImage(undefined, undefined), DEFAULT_CATEGORY_IMAGE);
});

test("pickFeaturedProducts: đã đánh dấu thì chỉ lấy SP nổi bật, tối đa 8, theo sortOrder rồi id (Ngày 24 v2-B)", () => {
  const ps = [
    mk(1, { featured: true, at: "2026-11-01T00:00:00Z", order: 20 }),
    mk(2, { featured: true, at: "2026-11-20T00:00:00Z", order: 10 }),
    mk(3, { at: "2026-11-25T00:00:00Z" }),
  ];
  assert.deepEqual(pickFeaturedProducts(ps, 8).map((p) => p.id), [2, 1]);
});

test("pickFeaturedProducts: hơn 8 SP nổi bật → lấy 8 theo sortOrder rồi id, bằng sortOrder thì id nhỏ trước", () => {
  const ps = Array.from({ length: 10 }, (_, i) =>
    mk(i + 1, { featured: true, at: `2026-11-${String(i + 1).padStart(2, "0")}T00:00:00Z`, order: (i * 3) % 10 }),
  );
  // sortOrder: i=0→0, 1→3, 2→6, 3→9, 4→2, 5→5, 6→8, 7→1, 8→4, 9→7
  // → 8 đầu theo sortOrder: id 1, 8, 5, 2, 9, 6, 3, 10 (bất chấp ngày tạo mới nhất là id 10).
  assert.deepEqual(
    pickFeaturedProducts(ps, 8).map((p) => p.id),
    [1, 8, 5, 2, 9, 6, 3, 10],
  );
  const tie = [mk(5, { featured: true, order: 7 }), mk(3, { featured: true, order: 7 })];
  assert.deepEqual(pickFeaturedProducts(tie, 8).map((p) => p.id), [3, 5]);
});

test("pickFeaturedProducts: chưa đánh dấu SP nào thì lấy 8 SP mới nhất", () => {
  const ps = Array.from({ length: 10 }, (_, i) =>
    mk(i + 1, { at: `2026-11-${String(i + 1).padStart(2, "0")}T00:00:00Z` }),
  );
  assert.deepEqual(pickFeaturedProducts(ps, 8).map((p) => p.id), [10, 9, 8, 7, 6, 5, 4, 3]);
});

test("pickPromotions: chỉ SP có salePrice, tối đa 4, mới nhất trước", () => {
  const ps = [
    mk(1, { sale: 100, at: "2026-11-01T00:00:00Z" }),
    mk(2, { at: "2026-11-20T00:00:00Z" }),
    mk(3, { sale: 200, at: "2026-11-25T00:00:00Z" }),
    mk(4, { sale: 300, at: "2026-11-10T00:00:00Z" }),
  ];
  assert.deepEqual(pickPromotions(ps, 4).map((p) => p.id), [3, 4, 1]);
  assert.deepEqual(pickPromotions(ps, 2).map((p) => p.id), [3, 4]);
  assert.deepEqual(pickPromotions([mk(9, {})], 4), []);
});
