import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CATEGORY_IMAGE,
  pickFeaturedProducts,
  pickPromotions,
  resolveCategoryImage,
} from "./home";

const d = (s: string) => new Date(s);
const mk = (id: number, o: Partial<{ featured: boolean; sale: number | null; at: string }>) => ({
  id,
  isFeatured: o.featured ?? false,
  salePrice: o.sale ?? null,
  createdAt: d(o.at ?? "2026-11-01T00:00:00Z"),
});

test("resolveCategoryImage: ưu tiên coverImage, rồi ảnh SP đầu, rồi mặc định", () => {
  assert.equal(resolveCategoryImage("/uploads/a.jpg", "/images/p.svg"), "/uploads/a.jpg");
  assert.equal(resolveCategoryImage(null, "/images/p.svg"), "/images/p.svg");
  assert.equal(resolveCategoryImage("", null), DEFAULT_CATEGORY_IMAGE);
  assert.equal(resolveCategoryImage(undefined, undefined), DEFAULT_CATEGORY_IMAGE);
});

test("pickFeaturedProducts: đã đánh dấu thì chỉ lấy SP nổi bật, tối đa 8, mới nhất trước", () => {
  const ps = [
    mk(1, { featured: true, at: "2026-11-01T00:00:00Z" }),
    mk(2, { featured: true, at: "2026-11-20T00:00:00Z" }),
    mk(3, { at: "2026-11-25T00:00:00Z" }),
  ];
  assert.deepEqual(pickFeaturedProducts(ps, 8).map((p) => p.id), [2, 1]);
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
