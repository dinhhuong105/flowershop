// Test CÓ DB thật — danh mục quản trị (25/11). Chạy riêng, KHÔNG
// nằm trong `npm test`:
//   npm run test:db
// Chỉ chạy khi DATABASE_URL trỏ localhost; ngược lại file báo lỗi
// rõ và dừng (không bao giờ chạy lên DB production).
// Các ca kiểm: tạo danh mục, sửa tên/slug, xóa bị chặn khi còn sản
// phẩm, xóa được khi trống. Dữ liệu tự tạo (slug dbtst-*) rồi tự xóa.

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";

process.loadEnvFile(".env");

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

import { db } from "../db";
import {
  createAdminCategory,
  deleteAdminCategory,
  getAdminCategory,
  listAdminCategoriesWithCounts,
  setCategoryFeatured,
  updateAdminCategory,
} from "./categories";
import { getCategoryPage } from "../catalog";

const TEST_SLUG = "dbtst-danh-muc";
const TEST_SLUG_2 = "dbtst-danh-muc-2";

async function cleanupTestCategories() {
  // Xóa sản phẩm thử nếu còn (không nên có), rồi xóa danh mục thử.
  await db.product.deleteMany({ where: { category: { slug: { startsWith: "dbtst-" } } } });
  await db.category.deleteMany({ where: { slug: { startsWith: "dbtst-" } } });
}

describe("admin categories (DB)", () => {
  before(async () => {
    await cleanupTestCategories();
  });

  after(async () => {
    await cleanupTestCategories();
  });

  it("tạo danh mục mới rồi đọc lại được trong danh sách", async () => {
    const created = await createAdminCategory({
      name: "DB Test Danh Mục",
      slug: TEST_SLUG,
      sortOrder: 99,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: null,
      coverImage: null,
      isFeatured: false,
    });
    assert.ok(!("conflict" in created), "không được trùng slug");
    const rows = await listAdminCategoriesWithCounts();
    const found = rows.find((r) => r.slug === TEST_SLUG);
    assert.ok(found, "danh mục mới phải có trong danh sách");
    assert.equal(found.name, "DB Test Danh Mục");
    assert.equal(found.productCount, 0);
    assert.equal(found.sortOrder, 99);
  });

  it("tạo trùng slug → conflict, không tạo thêm", async () => {
    const result = await createAdminCategory({
      name: "DB Test Trùng",
      slug: TEST_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: null,
      coverImage: null,
      isFeatured: false,
    });
    assert.ok("conflict" in result, "phải trả conflict");
    assert.equal(result.conflict.field, "slug");
    const count = await db.category.count({ where: { slug: TEST_SLUG } });
    assert.equal(count, 1);
  });

  it("sửa tên + slug của danh mục", async () => {
    const row = await db.category.findFirst({
      where: { slug: TEST_SLUG },
      select: { id: true },
    });
    assert.ok(row, "cần danh mục thử đã tạo ở ca trước");
    const updated = await updateAdminCategory(row.id, {
      name: "DB Test Đã Sửa",
      slug: TEST_SLUG_2,
      sortOrder: 5,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: null,
      coverImage: null,
      isFeatured: false,
    });
    assert.ok(updated !== null && !("conflict" in updated), "sửa phải thành công");
    const after = await getAdminCategory(row.id);
    assert.equal(after?.name, "DB Test Đã Sửa");
    assert.equal(after?.slug, TEST_SLUG_2);
    assert.equal(after?.sortOrder, 5);
  });

  it("xóa bị chặn khi danh mục còn sản phẩm", async () => {
    const row = await db.category.findFirst({
      where: { slug: TEST_SLUG_2 },
      select: { id: true },
    });
    assert.ok(row, "cần danh mục thử");
    await db.product.create({
      data: {
        name: "DB Test Sản Phẩm",
        slug: "dbtst-san-pham",
        categoryId: row.id,
        price: 100000,
        salePrice: null,
        description: "",
        tags: [],
        images: [],
        sortOrder: 0,
        isActive: true,
        inStock: true,
        isFastDelivery: false,
      },
    });
    const result = await deleteAdminCategory(row.id);
    assert.equal(result.ok, false);
    assert.equal(
      (result as { reason: string }).reason,
      "has-products",
    );
    assert.equal((result as { productCount: number }).productCount, 1);
    const stillThere = await getAdminCategory(row.id);
    assert.ok(stillThere, "danh mục còn sản phẩm không được xóa");
    await db.product.deleteMany({ where: { categoryId: row.id } });
  });

  it("xóa được khi danh mục trống", async () => {
    const row = await db.category.findFirst({
      where: { slug: TEST_SLUG_2 },
      select: { id: true },
    });
    assert.ok(row, "cần danh mục thử");
    const result = await deleteAdminCategory(row.id);
    assert.deepEqual(result, { ok: true });
    const gone = await getAdminCategory(row.id);
    assert.equal(gone, null);
  });

  it("xóa danh mục không tồn tại → not-found", async () => {
    const result = await deleteAdminCategory(999999);
    assert.deepEqual(result, { ok: false, reason: "not-found" });
  });

  // --- Cây cha–con một cấp (Ngày 21 B1) ---
  const CHA_SLUG = "dbtst-cha";
  const CON_SLUG = "dbtst-con";
  const CON2_SLUG = "dbtst-con-2";

  async function cleanupTree() {
    await db.product.deleteMany({ where: { category: { slug: { startsWith: "dbtst-" } } } });
    const testCats = await db.category.findMany({
      where: { slug: { in: [CHA_SLUG, CON_SLUG, CON2_SLUG] } },
      select: { id: true },
    });
    for (const c of testCats) {
      await db.settingsAudit.deleteMany({ where: { key: { startsWith: `category:${c.id}` } } });
    }
    await db.category.deleteMany({ where: { slug: { in: [CHA_SLUG, CON_SLUG, CON2_SLUG] } } });
  }

  it("B1: tạo con dưới cha — danh sách cây thụt lề, số SP cha gồm con", async () => {
    await cleanupTree();
    const cha = await createAdminCategory({
      name: "DB Test Cha",
      slug: CHA_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: null,
      coverImage: "/uploads/cha.jpg",
      isFeatured: true,
    });
    assert.ok(!("conflict" in cha), "tạo cha phải thành công");
    const chaId = (cha as { id: number }).id;
    const con = await createAdminCategory({
      name: "DB Test Con",
      slug: CON_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: chaId,
      coverImage: null,
      isFeatured: false,
    });
    assert.ok(!("conflict" in con), "tạo con dưới cha phải thành công");
    const conId = (con as { id: number }).id;
    const detail = await getAdminCategory(conId);
    assert.equal(detail?.parentId, chaId);
    assert.equal((await getAdminCategory(chaId))?.coverImage, "/uploads/cha.jpg");
    assert.equal((await getAdminCategory(chaId))?.isFeatured, true);
    await db.product.create({
      data: {
        name: "DB Test SP Con",
        slug: "dbtst-sp-con",
        categoryId: conId,
        price: 100000,
        salePrice: null,
        description: "",
        tags: [],
        images: [],
        sortOrder: 0,
        isActive: true,
        inStock: true,
        isFastDelivery: false,
      },
    });
    const rows = await listAdminCategoriesWithCounts();
    const chaRow = rows.find((r) => r.slug === CHA_SLUG);
    const conRow = rows.find((r) => r.slug === CON_SLUG);
    assert.ok(chaRow && conRow, "cả cha và con phải có trong danh sách");
    assert.equal(chaRow.depth, 0);
    assert.equal(conRow.depth, 1);
    assert.ok(rows.indexOf(conRow) === rows.indexOf(chaRow) + 1, "con nằm ngay sau cha");
    assert.equal(chaRow.productCount, 1, "số SP cha gồm SP của con");
    assert.equal(conRow.productCount, 1);
    assert.equal(chaRow.childCount, 1);
    await cleanupTree();
  });

  it("B1: tạo con dưới con → conflict; tự làm cha → conflict; cha có con không nhận cha mới → conflict", async () => {
    await cleanupTree();
    const cha = await createAdminCategory({
      name: "DB Test Cha",
      slug: CHA_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: null,
      coverImage: null,
      isFeatured: false,
    });
    const chaId = (cha as { id: number }).id;
    const con = await createAdminCategory({
      name: "DB Test Con",
      slug: CON_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: chaId,
      coverImage: null,
      isFeatured: false,
    });
    const conId = (con as { id: number }).id;
    const grandchild = await createAdminCategory({
      name: "DB Test Cháu",
      slug: CON2_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: conId,
      coverImage: null,
      isFeatured: false,
    });
    assert.ok("conflict" in grandchild, "con của con phải bị chặn");
    assert.equal(grandchild.conflict.field, "parentId");
    const selfParent = await updateAdminCategory(chaId, {
      name: "DB Test Cha",
      slug: CHA_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: chaId,
      coverImage: null,
      isFeatured: false,
    });
    assert.ok(selfParent !== null && "conflict" in selfParent, "tự làm cha phải bị chặn");
    assert.equal(selfParent.conflict.field, "parentId");
    const other = await createAdminCategory({
      name: "DB Test Khác",
      slug: CON2_SLUG,
      sortOrder: 2,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: null,
      coverImage: null,
      isFeatured: false,
    });
    const otherId = (other as { id: number }).id;
    const demote = await updateAdminCategory(chaId, {
      name: "DB Test Cha",
      slug: CHA_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: otherId,
      coverImage: null,
      isFeatured: false,
    });
    assert.ok(demote !== null && "conflict" in demote, "cha đã có con không được nhận cha mới");
    assert.equal(demote.conflict.field, "parentId");
    await cleanupTree();
  });

  it("B1: xóa cha có con → has-children; xóa con rồi xóa cha → ok", async () => {
    await cleanupTree();
    const cha = await createAdminCategory({
      name: "DB Test Cha",
      slug: CHA_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: null,
      coverImage: null,
      isFeatured: false,
    });
    const chaId = (cha as { id: number }).id;
    const con = await createAdminCategory({
      name: "DB Test Con",
      slug: CON_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: chaId,
      coverImage: null,
      isFeatured: false,
    });
    const conId = (con as { id: number }).id;
    const blocked = await deleteAdminCategory(chaId);
    assert.equal(blocked.ok, false);
    assert.equal((blocked as { reason: string }).reason, "has-children");
    assert.equal((blocked as { childCount: number }).childCount, 1);
    assert.ok(await getAdminCategory(chaId), "cha có con không được xóa");
    assert.deepEqual(await deleteAdminCategory(conId), { ok: true });
    assert.deepEqual(await deleteAdminCategory(chaId), { ok: true });
    await cleanupTree();
  });

  it("B1 (sửa Ngày 21): FK parentId là ON DELETE RESTRICT — xóa cha bằng SQL thô cũng bị chặn", async () => {
    await cleanupTree();
    const cha = await createAdminCategory({
      name: "DB Test Cha",
      slug: CHA_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: null,
      coverImage: null,
      isFeatured: false,
    });
    const chaId = (cha as { id: number }).id;
    const con = await createAdminCategory({
      name: "DB Test Con",
      slug: CON_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: chaId,
      coverImage: null,
      isFeatured: false,
    });
    const conId = (con as { id: number }).id;
    await assert.rejects(
      db.$executeRaw`DELETE FROM "categories" WHERE "id" = ${chaId}`,
      (e: unknown) => {
        const err = e as { code?: string; message?: string };
        return err.code === "P2010" && (err.message ?? "").includes("categories_parentId_fkey");
      },
      "xóa cha bằng SQL thô phải bị FK chặn (P2010/23503), không được lặng lẽ đẩy con lên cấp 1",
    );
    assert.equal(
      (await getAdminCategory(conId))?.parentId,
      chaId,
      "con vẫn giữ parentId sau khi xóa thô bị chặn",
    );
    await cleanupTree();
  });

  it("A6 (Ngày 22): tạo/sửa mô tả danh mục + ghi nhật ký, trang danh mục đọc được mô tả", async () => {
    await cleanupTestCategories();
    const created = await createAdminCategory({
      name: "DB Test Mô Tả",
      slug: TEST_SLUG,
      sortOrder: 1,
      description: "Mô tả thử cho danh mục.",
      seoTitle: "",
      seoDescription: "",
      parentId: null,
      coverImage: null,
      isFeatured: false,
    });
    assert.ok(!("conflict" in created), "không được trùng slug");
    const catId = (created as { id: number }).id;
    assert.equal((await getAdminCategory(catId))?.description, "Mô tả thử cho danh mục.");
    // Trang danh mục dùng description làm dòng phụ.
    const pageData = await getCategoryPage(TEST_SLUG, {
      dip: null,
      gia: null,
      sx: null,
      trang: 1,
    });
    assert.ok(pageData, "trang danh mục thử phải đọc được");
    assert.equal(pageData.category.description, "Mô tả thử cho danh mục.");
    // Sửa mô tả → ghi nhật ký category:<id>.description.
    const updated = await updateAdminCategory(catId, {
      name: "DB Test Mô Tả",
      slug: TEST_SLUG,
      sortOrder: 1,
      description: "Mô tả đã sửa.",
      seoTitle: "",
      seoDescription: "",
      parentId: null,
      coverImage: null,
      isFeatured: false,
    });
    assert.ok(updated !== null && !("conflict" in updated), "sửa phải thành công");
    assert.equal((await getAdminCategory(catId))?.description, "Mô tả đã sửa.");
    const audit = await db.settingsAudit.findFirst({
      where: { key: `category:${catId}.description` },
      select: { oldValue: true, newValue: true },
    });
    assert.ok(audit, "phải ghi nhật ký description");
    assert.equal(audit.oldValue, "Mô tả thử cho danh mục.");
    assert.equal(audit.newValue, "Mô tả đã sửa.");
    // Xóa mô tả → null, trang không còn dòng phụ.
    await updateAdminCategory(catId, {
      name: "DB Test Mô Tả",
      slug: TEST_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: null,
      coverImage: null,
      isFeatured: false,
    });
    assert.equal((await getAdminCategory(catId))?.description, null);
    const pageData2 = await getCategoryPage(TEST_SLUG, {
      dip: null,
      gia: null,
      sx: null,
      trang: 1,
    });
    assert.equal(pageData2?.category.description, null);
    await cleanupTestCategories();
  });

  it("B1: công tắc Nổi bật — đổi isFeatured + ghi nhật ký, Hoàn tác về giá trị cũ", async () => {
    await cleanupTree();
    const cha = await createAdminCategory({
      name: "DB Test Cha",
      slug: CHA_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: null,
      coverImage: null,
      isFeatured: false,
    });
    const chaId = (cha as { id: number }).id;
    const on = await setCategoryFeatured(chaId, true);
    assert.deepEqual(on, { ok: true, previous: false });
    assert.equal((await getAdminCategory(chaId))?.isFeatured, true);
    const audit = await db.settingsAudit.findFirst({
      where: { key: `category:${chaId}.isFeatured` },
      select: { oldValue: true, newValue: true },
    });
    assert.ok(audit, "phải ghi nhật ký isFeatured");
    assert.equal(audit.oldValue, "false");
    assert.equal(audit.newValue, "true");
    const undo = await setCategoryFeatured(chaId, false);
    assert.deepEqual(undo, { ok: true, previous: true });
    assert.equal((await getAdminCategory(chaId))?.isFeatured, false);
    await cleanupTree();
  });

  it("B1: trang cha liệt kê SP của con; trang con chỉ liệt kê SP của nó", async () => {
    await cleanupTree();
    const cha = await createAdminCategory({
      name: "DB Test Cha",
      slug: CHA_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: null,
      coverImage: null,
      isFeatured: false,
    });
    const chaId = (cha as { id: number }).id;
    const con = await createAdminCategory({
      name: "DB Test Con",
      slug: CON_SLUG,
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: chaId,
      coverImage: null,
      isFeatured: false,
    });
    const conId = (con as { id: number }).id;
    const mkProduct = (slug: string, categoryId: number) =>
      db.product.create({
        data: {
          name: `DB Test ${slug}`,
          slug,
          categoryId,
          price: 100000,
          salePrice: null,
          description: "",
          tags: [],
          images: [],
          sortOrder: 0,
          isActive: true,
          inStock: true,
          isFastDelivery: false,
        },
      });
    await mkProduct("dbtst-sp-cha", chaId);
    await mkProduct("dbtst-sp-con", conId);
    const parentPage = await getCategoryPage(CHA_SLUG, { dip: null, gia: null, sx: null, trang: 1 });
    assert.ok(parentPage, "trang cha phải tồn tại");
    assert.equal(parentPage.total, 2, "trang cha liệt kê SP của nó + con");
    assert.equal(parentPage.category.children.length, 1);
    assert.equal(parentPage.category.children[0].slug, CON_SLUG);
    const childPage = await getCategoryPage(CON_SLUG, { dip: null, gia: null, sx: null, trang: 1 });
    assert.ok(childPage, "trang con phải tồn tại");
    assert.equal(childPage.total, 1, "trang con chỉ liệt kê SP của nó");
    assert.equal(childPage.products[0].slug, "dbtst-sp-con");
    await cleanupTree();
  });

  it("B4: sắp xếp Mới nhất + khoảng giá mới (duoi-500k / 500k-1tr / 1-2tr); slug giá cũ không lọc", async () => {
    await cleanupTree();
    const cha = await createAdminCategory({
      name: "DB Test B4",
      slug: "dbtst-b4-cha",
      sortOrder: 1,
      description: null,
      seoTitle: "",
      seoDescription: "",
      parentId: null,
      coverImage: null,
      isFeatured: false,
    });
    const chaId = (cha as { id: number }).id;
    const mk = (slug: string, price: number, createdAt: Date) =>
      db.product.create({
        data: {
          name: `DB Test ${slug}`,
          slug,
          categoryId: chaId,
          price,
          salePrice: null,
          description: "",
          tags: [],
          images: [],
          sortOrder: 0,
          isActive: true,
          inStock: true,
          isFastDelivery: false,
          createdAt,
        },
      });
    await mk("dbtst-b4-cu", 400_000, new Date("2026-01-01T00:00:00Z"));
    await mk("dbtst-b4-giua", 800_000, new Date("2026-06-01T00:00:00Z"));
    await mk("dbtst-b4-moi", 1_500_000, new Date("2026-11-01T00:00:00Z"));
    const base = { dip: null, gia: null, sx: null, trang: 1 };
    const newest = await getCategoryPage("dbtst-b4-cha", { ...base, sx: "moi-nhat" });
    assert.ok(newest);
    assert.deepEqual(
      newest.products.map((p) => p.slug),
      ["dbtst-b4-moi", "dbtst-b4-giua", "dbtst-b4-cu"],
      "Mới nhất: createdAt giảm dần",
    );
    const cheap = await getCategoryPage("dbtst-b4-cha", { ...base, gia: "duoi-500k" });
    assert.ok(cheap);
    assert.deepEqual(cheap.products.map((p) => p.slug), ["dbtst-b4-cu"]);
    const mid = await getCategoryPage("dbtst-b4-cha", { ...base, gia: "500k-1tr" });
    assert.ok(mid);
    assert.deepEqual(mid.products.map((p) => p.slug), ["dbtst-b4-giua"]);
    const high = await getCategoryPage("dbtst-b4-cha", { ...base, gia: "1-2tr" });
    assert.ok(high);
    assert.deepEqual(high.products.map((p) => p.slug), ["dbtst-b4-moi"]);
    // Slug khoảng giá cũ (duoi-1tr, Ngày 21 B4 bỏ) → không khớp
    // allowlist → không lọc, trả đủ 3 SP (không 500).
    const stale = await getCategoryPage("dbtst-b4-cha", { ...base, gia: "duoi-1tr" });
    assert.ok(stale);
    assert.equal(stale.total, 3);
    // Breadcrumb: trang cha parent null; trang con parent = cha.
    assert.equal(newest.category.parent, null);
    // Dọn (đúng thứ tự FK): audit → SP → danh mục.
    await db.settingsAudit.deleteMany({ where: { key: { startsWith: `category:${chaId}` } } });
    await db.product.deleteMany({ where: { categoryId: chaId } });
    await db.category.deleteMany({ where: { id: chaId } });
    await cleanupTree();
  });
});
