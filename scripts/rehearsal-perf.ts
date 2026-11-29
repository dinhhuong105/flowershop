// Đo hiệu năng ở quy mô diễn tập (Ngày 24 B2).
//   PRISMA_LOG_QUERIES=1 npx tsx scripts/rehearsal-perf.ts > /tmp/perf.log 2>&1
//   npx tsx scripts/rehearsal-perf.ts --parse /tmp/perf.log
// Chạy khi DB đang ở trạng thái diễn tập (80 SP rehearsal + 20 demo).
// Mỗi mục đo 1 lần sau khi đã làm ấm kết nối (tránh cache React:
// mỗi mục dùng khóa khác nhau; getHomeData/search không cache).
// Log query của Prisma (PRISMA_LOG_QUERIES=1) không kèm thời gian
// từng truy vấn nên: đếm truy vấn từ log + đo wall-time từng hàm +
// EXPLAIN ANALYZE các hình truy vấn chính trong cùng script.

import { readFile } from "node:fs/promises";
import { db } from "../src/lib/db";
import { getHomeData } from "../src/lib/queries";
import { getCategoryPage } from "../src/lib/catalog";
import { parseCatalogParams } from "../src/lib/catalog-params";
import { getProduct, getRelated } from "../src/lib/product";
import { searchProducts, searchNews, searchSuggestions } from "../src/lib/search";
import { listPublishedNews } from "../src/lib/admin/news";
import { getMinActiveShippingFee, getDeliveryPolicyPage } from "../src/lib/delivery-info";

process.loadEnvFile(".env");
process.env.PRISMA_LOG_QUERIES = "1";

type Section = { name: string; run: () => Promise<string> };

async function timed<T>(fn: () => Promise<T>): Promise<{ ms: number; value: T }> {
  const start = performance.now();
  const value = await fn();
  return { ms: performance.now() - start, value };
}

const sections: Section[] = [
  {
    name: "home",
    run: async () => {
      const d = await getHomeData();
      return `danh-muc-noi-bat=${d.featuredCategories.length} sp-noi-bat=${d.featuredProducts.length} km=${d.promotions.length} tin=${d.latestNews.length}`;
    },
  },
  {
    name: "danh-muc-cha-trang-1",
    run: async () => {
      const d = await getCategoryPage("rehearsal-hoa-sinh-nhat", parseCatalogParams({}));
      return `tong=${d?.total ?? "null"} trang=${d?.totalPages ?? "?"} dong=${d?.products.length ?? 0}`;
    },
  },
  {
    name: "danh-muc-cha-trang-cuoi",
    run: async () => {
      // Trang cha có 18 SP hiện (24 trừ 3 ẩn, 3 chờ duyệt) → 2 trang;
      // trang 2 là trang cuối (12/trang).
      const d = await getCategoryPage("rehearsal-hoa-sinh-nhat", parseCatalogParams({ trang: "2" }));
      return `trang-cuoi=${d?.totalPages ?? "?"} dong=${d?.products.length ?? 0}`;
    },
  },
  {
    name: "danh-muc-cha-loc-gia-sx",
    run: async () => {
      const d = await getCategoryPage(
        "rehearsal-hoa-sinh-nhat",
        parseCatalogParams({ gia: "500k-1tr", sx: "gia-tang" }),
      );
      return `tong=${d?.total ?? "null"} dong=${d?.products.length ?? 0}`;
    },
  },
  {
    name: "danh-muc-con-trang-1",
    run: async () => {
      const d = await getCategoryPage("rehearsal-hoa-sinh-nhat-cao-cap", parseCatalogParams({}));
      return `tong=${d?.total ?? "null"} dong=${d?.products.length ?? 0}`;
    },
  },
  {
    name: "pdp-8-anh",
    run: async () => {
      // RH-004: 8 ảnh (i=3 → 8 ảnh), danh mục cha rehearsal-hoa-sinh-nhat.
      const p = await getProduct("rehearsal-hoa-sinh-nhat", "rehearsal-sp-004");
      if (!p) return "khong-thay-sp";
      const [related, minFee, policy] = await Promise.all([
        getRelated(p),
        getMinActiveShippingFee(),
        getDeliveryPolicyPage(),
      ]);
      return `anh=${p.images.length} lien-quan=${related.length} phi-min=${minFee} chinh-sach=${policy?.slug ?? "khong"}`;
    },
  },
  {
    name: "tim-kiem-co-dau",
    run: async () => {
      const r = await searchProducts("hoa hồng", { page: 1 });
      const n = await searchNews("hoa");
      return `sp=${r.total} tin=${n.length}`;
    },
  },
  {
    name: "tim-kiem-khong-dau",
    run: async () => {
      const r = await searchProducts("hoa hong", { page: 1 });
      return `sp=${r.total}`;
    },
  },
  {
    name: "goi-y",
    run: async () => {
      const s = await searchSuggestions("hoa");
      return `goi-y=${s.length}`;
    },
  },
  {
    name: "tin-tuc-trang-1",
    run: async () => {
      const l = await listPublishedNews(1);
      return `dong=${l.rows.length} tong=${l.total}`;
    },
  },
];

async function explain(label: string, sql: string): Promise<void> {
  const rows = (await db.$queryRawUnsafe(`EXPLAIN ANALYZE ${sql}`)) as Array<{ [k: string]: string }>;
  const lines = rows.map((r) => Object.values(r)[0]);
  const exec = lines.find((l) => l.includes("Execution Time"));
  const plan = lines.filter((l) => l.includes("Seq Scan") || l.includes("Index Scan") || l.includes("Bitmap"));
  console.log(`### EXPLAIN ${label}: ${exec?.trim() ?? "(không rõ)"} | ${plan.map((p) => p.trim()).join(" ; ") || "(không có scan đáng chú ý)"}`);
}

async function measure(): Promise<void> {
  // Làm ấm kết nối (không tính vào mục nào).
  await db.$queryRaw`SELECT 1`;
  for (const s of sections) {
    console.log(`### BEGIN ${s.name}`);
    const { ms, value } = await timed(s.run);
    // Log query của Prisma phát ra chậm hơn await một nhịp — chờ
    // 100ms để dòng log kịp ghi trước marker END (nếu không, truy
    // vấn cuối của mục sẽ bị gán nhầm sang mục sau).
    await new Promise((r) => setTimeout(r, 100));
    console.log(`### END ${s.name} wall=${ms.toFixed(1)}ms ${value}`);
  }

  console.log("### BEGIN explain");
  await explain(
    "home-sp-dang-ban",
    `SELECT p."id" FROM "products" p JOIN "categories" c ON c."id" = p."categoryId" WHERE p."isActive" = true AND p."needsReview" = false ORDER BY c."sortOrder" ASC, p."sortOrder" ASC`,
  );
  await explain(
    "danh-muc-q2",
    `SELECT p."id", COUNT(*) OVER() FROM "products" p JOIN "categories" c ON c."id" = p."categoryId" WHERE p."isActive" = true AND p."needsReview" = false AND c."slug" = 'rehearsal-hoa-sinh-nhat' ORDER BY p."sortOrder" ASC, p."id" ASC LIMIT 12 OFFSET 0`,
  );
  await explain(
    "pdp-findFirst",
    `SELECT p."id" FROM "products" p JOIN "categories" c ON c."id" = p."categoryId" WHERE p."slug" = 'rehearsal-sp-004' AND p."isActive" = true AND p."needsReview" = false AND c."slug" = 'rehearsal-hoa-sinh-nhat' LIMIT 1`,
  );
  await explain(
    "tim-kiem-q1",
    `SELECT p."id" FROM "products" p JOIN "categories" c ON c."id" = p."categoryId" WHERE p."isActive" = true AND p."needsReview" = false AND strpos(vi_unaccent(p."name" || ' ' || coalesce(p."sku", '')), vi_unaccent('hoa')) > 0 LIMIT 12 OFFSET 0`,
  );
  const indexes = (await db.$queryRawUnsafe(
    `SELECT tablename, indexname FROM pg_indexes WHERE schemaname = 'public' AND tablename IN ('products','categories','news') ORDER BY tablename, indexname`,
  )) as Array<{ tablename: string; indexname: string }>;
  console.log(`### INDEXES ${JSON.stringify(indexes.map((i) => `${i.tablename}.${i.indexname}`))}`);
  console.log("### END explain");
  await db.$disconnect();
}

async function parseLog(file: string): Promise<void> {
  const text = await readFile(file, "utf8");
  const lines = text.split("\n");
  const parsed: Array<{ name: string; queries: string[]; wall: string }> = [];
  let current: { name: string; queries: string[]; wall: string } | null = null;
  for (const line of lines) {
    const begin = /^### BEGIN (\S+)/.exec(line);
    if (begin) {
      current = { name: begin[1], queries: [], wall: "" };
      parsed.push(current);
      continue;
    }
    const end = /^### END (\S+) wall=([\d.]+)ms/.exec(line);
    if (end && current) {
      current.wall = end[2];
      current = null;
      continue;
    }
    if (line.startsWith("prisma:query")) {
      // $queryRaw in nhiều dòng: các dòng tiếp theo (không phải
      // marker) thuộc về cùng một truy vấn — gộp lại trước khi đếm.
      if (current) current.queries.push(line.slice("prisma:query ".length));
      continue;
    }
    if (current && current.queries.length > 0 && line.trim() !== "" && !line.startsWith("###")) {
      current.queries[current.queries.length - 1] += `\n${line}`;
    }
  }
  console.log("mục | truy vấn | wall ms | truy vấn lặp (N+1?)");
  for (const s of parsed) {
    const norm = (q: string) =>
      q.replace(/\$\d+/g, "$?").replace(/\s+/g, " ");
    const counts = new Map<string, number>();
    for (const q of s.queries) counts.set(norm(q), (counts.get(norm(q)) ?? 0) + 1);
    const dups = [...counts.entries()]
      .filter(([, n]) => n > 1)
      .map(([q, n]) => `${n}x ${q.slice(0, 200)}`);
    console.log(`${s.name} | ${s.queries.length} | ${s.wall} | ${dups.length > 0 ? dups.join(" || ") : "không"}`);
  }
  const explains = lines.filter((l) => l.startsWith("### EXPLAIN"));
  for (const e of explains) console.log(e);
  const idx = lines.find((l) => l.startsWith("### INDEXES"));
  if (idx) console.log(idx);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args[0] === "--parse") {
    await parseLog(args[1] ?? "/tmp/perf.log");
    return;
  }
  await measure();
}

main().catch((error) => {
  console.error("[rehearsal-perf] LỖI:", error);
  process.exitCode = 1;
});
