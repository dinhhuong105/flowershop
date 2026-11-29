// Test DB cho Ngày 23 D: listRelatedNews (bài liên quan).
// - Trả tối đa 3 bài mới nhất khác bài đang xem (một truy vấn).
// - Không lộ nháp / bài hẹn giờ tương lai / chính bài đang xem.
// - Không có bài khác → [].
// Chỉ chạy khi DATABASE_URL trỏ localhost.
// Chạy: npx tsx --test src/lib/news-related.db.test.ts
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
import { listRelatedNews } from "@/lib/admin/news";

async function mk(slug: string, o: Partial<{ pub: boolean; at: Date }>) {
  return db.newsArticle.create({
    data: {
      slug,
      title: `D ${slug}`,
      excerpt: "x",
      content: "x",
      isPublished: o.pub ?? true,
      publishedAt: o.at ?? new Date(Date.now() - 3600_000),
    },
  });
}

describe("Ngày 23 D: listRelatedNews", () => {
  it("3 bài mới nhất khác; loại chính bài, nháp, hẹn giờ tương lai", async () => {
    const now = Date.now();
    const current = await mk("d-hien-tai", { at: new Date(now - 1000) });
    const a1 = await mk("d-a1", { at: new Date(now - 2000) });
    const a2 = await mk("d-a2", { at: new Date(now - 3000) });
    const a3 = await mk("d-a3", { at: new Date(now - 4000) });
    const a4 = await mk("d-a4", { at: new Date(now - 5000) });
    const draft = await mk("d-nhap", { pub: false });
    const future = await mk("d-tuong-lai", { at: new Date(now + 3600_000) });
    try {
      const related = await listRelatedNews("d-hien-tai", 3);
      assert.deepEqual(related.map((a) => a.slug), ["d-a1", "d-a2", "d-a3"]);
    } finally {
      await db.newsArticle.deleteMany({
        where: { id: { in: [current.id, a1.id, a2.id, a3.id, a4.id, draft.id, future.id] } },
      });
    }
  });

  it("không có bài khác → []", async () => {
    const only = await mk("d-chi-mot", {});
    try {
      assert.deepEqual(await listRelatedNews("d-chi-mot", 3), []);
    } finally {
      await db.newsArticle.delete({ where: { id: only.id } });
    }
  });
});
