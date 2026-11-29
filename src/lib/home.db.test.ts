// Test DB cho Ngày 23 B5: getHomeData (trang chủ).
// - Danh mục nổi bật: chỉ cấp 1 đã đánh dấu, tối đa 6; số SP gồm cả
//   danh mục con; ảnh = coverImage rồi ảnh SP đầu rồi mặc định.
// - SP nổi bật: đã đánh dấu thì chỉ lấy SP đó; chưa đánh dấu SP nào
//   thì 8 SP đang bán mới nhất.
// - Khuyến mãi: tối đa 4 SP có salePrice.
// - Tin mới nhất: chỉ bài đã xuất bản và đến giờ (nháp/hẹn giờ loại).
// - Migration: SP tạo không truyền isFeatured → DB lưu false.
// Chỉ chạy khi DATABASE_URL trỏ localhost.
// Chạy: npx tsx --test src/lib/home.db.test.ts
process.loadEnvFile(".env");

import assert from "node:assert/strict";
import { describe, it } from "node:test";

const dbHost = (() => {
  try {
    return new URL((process.env.DATABASE_URL ?? "").trim()).hostname;
  } catch {
    return "";
  }
})();
if (dbHost !== "localhost" && dbHost !== "127.0.0.1" && dbHost !== "::1") {
  throw new Error(
    `[test:db] Từ chối chạy: DATABASE_URL không phải localhost (host: ${dbHost || "(trống)"}).`,
  );
}

import { db } from "@/lib/db";
import { getHomeData } from "@/lib/queries";

describe("Ngày 23 B5: getHomeData", () => {
  it("SP tạo không truyền isFeatured → DB lưu false", async () => {
    const created = await db.product.create({
      data: { categoryId: 1, name: "SP B5 Test", slug: "sp-b5-test", price: 100000, sku: "B5-TEST" },
    });
    try {
      const row = await db.$queryRawUnsafe(
        `SELECT "isFeatured" FROM products WHERE id = ${created.id}`,
      ) as Array<{ isFeatured: boolean }>;
      assert.equal(row[0].isFeatured, false);
    } finally {
      await db.product.delete({ where: { id: created.id } });
    }
  });

  it("danh mục nổi bật: chỉ cấp 1 đã đánh dấu; số SP gồm con; ảnh ưu tiên coverImage", async () => {
    const child = await db.category.create({
      data: { name: "B5 Con Test", slug: "b5-con-test", parentId: 1, sortOrder: 99 },
    });
    const prod = await db.product.create({
      data: { categoryId: child.id, name: "SP B5 Con", slug: "sp-b5-con", price: 50000, sku: "B5-CON" },
    });
    await db.category.update({ where: { id: 1 }, data: { isFeatured: true, coverImage: "/images/hero-flower.svg" } });
    try {
      const home = await getHomeData();
      const cat1 = home.featuredCategories.find((c) => c.id === 1);
      assert.ok(cat1, "danh mục 1 đã đánh dấu phải hiện");
      // 13 SP của danh mục 1 + 1 SP của danh mục con.
      assert.equal(cat1.productCount, 14);
      assert.equal(cat1.image, "/images/hero-flower.svg");
      assert.ok(!home.featuredCategories.some((c) => c.id === 2), "danh mục 2 chưa đánh dấu không hiện");
      assert.ok(home.featuredCategories.length <= 6);
    } finally {
      await db.product.delete({ where: { id: prod.id } });
      await db.category.delete({ where: { id: child.id } });
      await db.category.update({ where: { id: 1 }, data: { isFeatured: false, coverImage: null } });
    }
  });

  it("SP nổi bật: chưa đánh dấu SP nào → 8 SP mới nhất; đánh dấu 1 SP → chỉ SP đó", async () => {
    const before = await getHomeData();
    assert.equal(before.featuredProducts.length, 8);
    assert.ok(before.featuredProducts.every((p) => p.salePrice === null || p.salePrice !== null));
    const sorted = [...before.featuredProducts].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id,
    );
    assert.deepEqual(
      before.featuredProducts.map((p) => p.id),
      sorted.map((p) => p.id),
      "fallback xếp mới nhất trước",
    );
    const target = before.featuredProducts[0];
    await db.product.update({ where: { id: target.id }, data: { isFeatured: true } });
    try {
      const after = await getHomeData();
      assert.deepEqual(after.featuredProducts.map((p) => p.id), [target.id]);
    } finally {
      await db.product.update({ where: { id: target.id }, data: { isFeatured: false } });
    }
  });

  it("khuyến mãi: tối đa 4 SP có salePrice, mới nhất trước", async () => {
    const home = await getHomeData();
    assert.equal(home.promotions.length, 4);
    assert.ok(home.promotions.every((p) => p.salePrice !== null));
    const sorted = [...home.promotions].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id,
    );
    assert.deepEqual(home.promotions.map((p) => p.id), sorted.map((p) => p.id));
  });

  it("tin mới nhất: chỉ bài đã xuất bản và đến giờ; nháp/hẹn giờ loại; tối đa 3", async () => {
    const past = await db.newsArticle.create({
      data: {
        slug: "b5-tin-qua", title: "B5 Tin đã qua", excerpt: "x", content: "x",
        isPublished: true, publishedAt: new Date(Date.now() - 3600_000),
      },
    });
    const future = await db.newsArticle.create({
      data: {
        slug: "b5-tin-tuong-lai", title: "B5 Tin tương lai", excerpt: "x", content: "x",
        isPublished: true, publishedAt: new Date(Date.now() + 3600_000),
      },
    });
    const draft = await db.newsArticle.create({
      data: { slug: "b5-tin-nhap", title: "B5 Tin nháp", excerpt: "x", content: "x", isPublished: false },
    });
    try {
      const home = await getHomeData();
      assert.deepEqual(home.latestNews.map((a) => a.slug), ["b5-tin-qua"]);
    } finally {
      await db.newsArticle.deleteMany({ where: { id: { in: [past.id, future.id, draft.id] } } });
    }
  });

  it("SP nổi bật: SP ẩn hoặc chờ duyệt có cờ cũng KHÔNG lọt khối nổi bật (Ngày 24 A2)", async () => {
    const hidden = await db.product.create({
      data: { categoryId: 1, name: "B5 Ẩn Nổi Bật", slug: "b5-an-noi-bat", price: 100000, sku: "B5-HIDDEN", isFeatured: true, isActive: false },
    });
    const pending = await db.product.create({
      data: { categoryId: 1, name: "B5 Chờ Duyệt Nổi Bật", slug: "b5-cho-duyet-noi-bat", price: 100000, sku: "B5-PENDING", isFeatured: true, needsReview: true },
    });
    const visible = await db.product.create({
      data: { categoryId: 1, name: "B5 Hiện Nổi Bật", slug: "b5-hien-noi-bat", price: 100000, sku: "B5-VISIBLE", isFeatured: true },
    });
    try {
      const home = await getHomeData();
      const ids = home.featuredProducts.map((p) => p.id);
      assert.ok(!ids.includes(hidden.id), "SP ẩn có cờ không được lọt");
      assert.ok(!ids.includes(pending.id), "SP chờ duyệt có cờ không được lọt");
      assert.ok(ids.includes(visible.id), "SP đang bán có cờ phải hiện");
      assert.equal(home.featuredProducts.length, 1, "chỉ SP hiện có cờ được lấy khi đã có cờ");
    } finally {
      await db.product.deleteMany({ where: { id: { in: [hidden.id, pending.id, visible.id] } } });
    }
  });

  it("SP nổi bật: gắn cờ 10 SP → khối chỉ lấy 8 theo sortOrder rồi id (Ngày 24 v2-B)", async () => {
    const created: number[] = [];
    for (let i = 0; i < 10; i++) {
      const p = await db.product.create({
        data: {
          categoryId: 1,
          name: `B5 Nhiều Cờ ${i}`,
          slug: `b5-nhieu-co-${i}`,
          price: 100000,
          sku: `B5-FLAG-${i}`,
          isFeatured: true,
          sortOrder: (i * 3) % 10,
          createdAt: new Date(Date.now() + i * 1000),
        },
      });
      created.push(p.id);
    }
    try {
      const home = await getHomeData();
      assert.equal(home.featuredProducts.length, 8, "tối đa 8 dù gắn cờ 10");
      // sortOrder: i=0→0, 1→3, 2→6, 3→9, 4→2, 5→5, 6→8, 7→1, 8→4, 9→7
      // → 8 đầu theo sortOrder: created[0, 7, 4, 1, 8, 5, 2, 9] (mới
      // nhất là created[9] nhưng sortOrder 7 nên đứng cuối trong 8).
      const expected = [0, 7, 4, 1, 8, 5, 2, 9].map((i) => created[i]);
      assert.deepEqual(
        home.featuredProducts.map((p) => p.id),
        expected,
        "8 theo sortOrder rồi id, không phải mới nhất trước",
      );
    } finally {
      await db.product.deleteMany({ where: { id: { in: created } } });
    }
  });
});
