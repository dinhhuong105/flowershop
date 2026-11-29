// Test CÓ DB thật cho trang sản phẩm (Ngày 22 C3/C5) — chạy riêng,
// KHÔNG nằm trong `npm test`:
//   npm run test:db
// Chỉ chạy khi DATABASE_URL trỏ localhost; ngược lại báo lỗi rõ và
// dừng (không bao giờ chạy lên DB production).
// Dữ liệu tự tạo (slug c22-test-*) rồi tự xóa trong after().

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

import { db } from "./db";
import { getProduct, getRelated } from "./product";
import { getDeliveryPolicyPage, getMinActiveShippingFee } from "./delivery-info";

const PREFIX = "c22-test";
const createdProductIds: number[] = [];
const createdCategoryIds: number[] = [];
let tempZoneId: number | null = null;

let skuCounter = 0;

async function makeProduct(data: {
  slug: string;
  name: string;
  categoryId: number;
  sortOrder: number;
  isActive?: boolean;
  needsReview?: boolean;
  inStock?: boolean;
}) {
  // SKU duy nhất cho mỗi SP thử (đếm tăng — không suy ra từ slug vì
  // cắt 20 ký tự sẽ đụng nhau giữa các slug dài cùng tiền tố).
  skuCounter += 1;
  const p = await db.product.create({
    data: {
      name: data.name,
      slug: data.slug,
      sku: `C22-${String(skuCounter).padStart(4, "0")}`,
      description: "Mô tả kiểm thử Ngày 22.",
      price: 100000,
      salePrice: null,
      images: ["/images/placeholder.svg"],
      tags: [],
      isFastDelivery: false,
      isActive: data.isActive ?? true,
      needsReview: data.needsReview ?? false,
      inStock: data.inStock ?? true,
      sortOrder: data.sortOrder,
      categoryId: data.categoryId,
      seoTitle: "",
      seoDescription: "",
    },
  });
  createdProductIds.push(p.id);
  return p;
}

describe("Trang sản phẩm — getProduct ẩn/chờ duyệt → 404 (Ngày 22 C5)", () => {
  let hiddenId = 0;
  let reviewId = 0;

  before(async () => {
    await db.product.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    const hidden = await makeProduct({
      slug: `${PREFIX}-an`,
      name: "SP ẩn C22",
      categoryId: 1,
      sortOrder: 900,
      isActive: false,
    });
    hiddenId = hidden.id;
    const review = await makeProduct({
      slug: `${PREFIX}-cho-duyet`,
      name: "SP chờ duyệt C22",
      categoryId: 1,
      sortOrder: 901,
      needsReview: true,
    });
    reviewId = review.id;
  });

  after(async () => {
    await db.product.deleteMany({ where: { id: { in: createdProductIds } } });
  });

  it("sản phẩm ẩn (isActive=false) → null", async () => {
    assert.equal(await getProduct("hoa-tuoi", `${PREFIX}-an`), null);
  });

  it("sản phẩm chờ duyệt (needsReview=true) → null", async () => {
    assert.equal(await getProduct("hoa-tuoi", `${PREFIX}-cho-duyet`), null);
  });

  it("sai danh mục → null (không lộ qua slug khác)", async () => {
    assert.equal(await getProduct("gio-trai-cay", `${PREFIX}-an`), null);
  });

  it("slug chứa payload SQLi → null, không lỗi 500, không đổi dữ liệu", async () => {
    const before = await db.product.count();
    assert.equal(await getProduct("hoa-tuoi", "' OR 1=1--"), null);
    assert.equal(await getProduct("hoa-tuoi", "'; DROP TABLE products;--"), null);
    assert.equal(await db.product.count(), before);
  });

  it("bật lại sản phẩm ẩn → đọc được (không phải lỗi cache)", async () => {
    await db.product.update({ where: { id: hiddenId }, data: { isActive: true } });
    const p = await getProduct("hoa-tuoi", `${PREFIX}-an`);
    assert.ok(p);
    assert.equal(p.id, hiddenId);
    await db.product.update({ where: { id: hiddenId }, data: { isActive: false } });
    assert.equal(await getProduct("hoa-tuoi", `${PREFIX}-an`), null);
    void reviewId;
  });
});

describe("Sản phẩm liên quan — truy vấn giới hạn 4/nhóm, cùng danh mục rồi cùng cha (Ngày 22 C3, Ngày 24 B2)", () => {
  it("seed hoa-tuoi: SP 1 liên quan đúng 2,3,4,5 (sortOrder rồi id)", async () => {
    const p = await getProduct("hoa-tuoi", "bo-hong-do-tinh-yeu");
    assert.ok(p);
    const related = await getRelated(p);
    assert.deepEqual(
      related.map((r) => r.id),
      [2, 3, 4, 5],
    );
    // Không chứa chính nó, không chứa SP danh mục khác.
    assert.ok(related.every((r) => r.categorySlug === "hoa-tuoi"));
  });

  it("cùng danh mục thiếu → lấy bù từ danh mục anh em (cùng cha)", async () => {
    // Dọn tàn dư lần chạy trước (nếu test chết giữa chừng lần trước):
    // xóa SP thử trước, rồi danh mục con trước (FK parentId RESTRICT),
    // rồi mới tới danh mục cha.
    await db.product.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await db.category.deleteMany({
      where: { slug: { startsWith: PREFIX }, parentId: { not: null } },
    });
    await db.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    const parent = await db.category.create({
      data: { name: "C22 Cha", slug: `${PREFIX}-cha`, sortOrder: 900 },
    });
    createdCategoryIds.push(parent.id);
    const childA = await db.category.create({
      data: { name: "C22 Con A", slug: `${PREFIX}-con-a`, sortOrder: 1, parentId: parent.id },
    });
    const childB = await db.category.create({
      data: { name: "C22 Con B", slug: `${PREFIX}-con-b`, sortOrder: 2, parentId: parent.id },
    });
    createdCategoryIds.push(childA.id, childB.id);
    try {
      const current = await makeProduct({
        slug: `${PREFIX}-chinh`,
        name: "SP chính C22",
        categoryId: childA.id,
        sortOrder: 1,
      });
      const sameA = await makeProduct({
        slug: `${PREFIX}-cung-dm`,
        name: "SP cùng DM C22",
        categoryId: childA.id,
        sortOrder: 2,
      });
      const sib1 = await makeProduct({
        slug: `${PREFIX}-anh-em-1`,
        name: "SP anh em 1 C22",
        categoryId: childB.id,
        sortOrder: 1,
      });
      const sib2 = await makeProduct({
        slug: `${PREFIX}-anh-em-2`,
        name: "SP anh em 2 C22",
        categoryId: childB.id,
        sortOrder: 2,
      });
      const sib3 = await makeProduct({
        slug: `${PREFIX}-anh-em-3`,
        name: "SP anh em 3 C22",
        categoryId: childB.id,
        sortOrder: 3,
      });
      const p = await getProduct(`${PREFIX}-con-a`, `${PREFIX}-chinh`);
      assert.ok(p);
      assert.equal(p.parentCategory?.slug, `${PREFIX}-cha`);
      const related = await getRelated(p);
      assert.deepEqual(
        related.map((r) => r.id),
        [sameA.id, sib1.id, sib2.id, sib3.id],
      );
      void current;
    } finally {
      // Dọn ngay trong test để các test sau không bị ảnh hưởng,
      // kể cả khi assert giữa chừng rớt.
      await db.product.deleteMany({ where: { id: { in: createdProductIds } } });
      createdProductIds.length = 0;
      await db.category.deleteMany({ where: { id: { in: [childA.id, childB.id] } } });
      await db.category.deleteMany({ where: { id: parent.id } });
      createdCategoryIds.length = 0;
    }
  });

  it("liên quan loại SP ẩn/chờ duyệt", async () => {
    const p = await getProduct("hoa-tuoi", "bo-hong-do-tinh-yeu");
    assert.ok(p);
    const related = await getRelated(p);
    // SP ẩn/chờ duyệt tạo ở describe trên nằm trong hoa-tuoi nhưng
    // đã bị loại khỏi kết quả (chỉ còn 2,3,4,5).
    assert.ok(!related.some((r) => r.slug.startsWith(PREFIX)));
  });
});

describe("Khối Giao hàng — phí thấp nhất + trang chính sách (Ngày 22 C2)", () => {
  after(async () => {
    if (tempZoneId !== null) {
      await db.shippingZone.deleteMany({ where: { id: tempZoneId } });
      tempZoneId = null;
    }
    await db.page.deleteMany({ where: { slug: `${PREFIX}-giao-hang` } });
  });

  it("phí thấp nhất trong các khu vực đang bật (seed: 25.000 ₫)", async () => {
    assert.equal(await getMinActiveShippingFee(), 25000);
  });

  it("thêm khu vực phí thấp hơn → phí tối thiểu đổi theo", async () => {
    const zone = await db.shippingZone.create({
      data: { name: `${PREFIX} khu vực rẻ`, fee: 1000, sortOrder: 99 },
    });
    tempZoneId = zone.id;
    assert.equal(await getMinActiveShippingFee(), 1000);
    await db.shippingZone.delete({ where: { id: zone.id } });
    tempZoneId = null;
    assert.equal(await getMinActiveShippingFee(), 25000);
  });

  it("không có khu vực nào bật → null (ẩn dòng phí)", async () => {
    const zones = await db.shippingZone.findMany({ select: { id: true, isActive: true } });
    try {
      await db.shippingZone.updateMany({ data: { isActive: false } });
      assert.equal(await getMinActiveShippingFee(), null);
    } finally {
      for (const z of zones) {
        await db.shippingZone.update({ where: { id: z.id }, data: { isActive: z.isActive } });
      }
    }
    assert.equal(await getMinActiveShippingFee(), 25000);
  });

  it("chưa có trang chính sách giao hàng đã xuất bản → null", async () => {
    assert.equal(await getDeliveryPolicyPage(), null);
  });

  it("xuất bản trang chính sách giao hàng → tìm thấy để link", async () => {
    await db.page.create({
      data: {
        slug: `${PREFIX}-giao-hang`,
        title: "Chính sách giao hàng test",
        content: "Nội dung kiểm thử.",
        sortOrder: 99,
        isPublished: true,
        showInFooter: false,
      },
    });
    const page = await getDeliveryPolicyPage();
    assert.ok(page);
    assert.equal(page.slug, `${PREFIX}-giao-hang`);
  });
});
