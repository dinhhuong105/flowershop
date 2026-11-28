// Test CÓ DB thật — SP không có ảnh (cột images NULL) không được làm
// trang danh mục 500. Nguyên nhân: cột "images" TEXT[] nullable, không
// có @default — tạo SP mà không truyền images thì DB lưu NULL;
// Prisma findMany che thành [], nhưng $queryRaw trả đúng null;
// ProductCard đọc images[0] trên null → TypeError → trang 500.
// Chỉ chạy khi DATABASE_URL trỏ localhost. Dữ liệu tự tạo (tiền tố
// "img0-") rồi tự xóa.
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
import { getCategoryPage } from "./catalog";
import { parseCatalogParams } from "./catalog-params";
import { listAdminProducts } from "./admin/products";

const SLUG = "img0-khong-anh";

describe("SP không ảnh (cột images NULL) qua $queryRaw", () => {
  let categoryId = 0;

  before(async () => {
    const cat = await db.category.create({
      data: { name: "Img0 Không Ảnh", slug: SLUG, sortOrder: 999 },
    });
    categoryId = cat.id;
    await db.product.create({
      data: {
        name: "Bó Hoa Img0 Không Ảnh",
        slug: "img0-sp-khong-anh",
        sku: "IMG0-001",
        price: 250000,
        salePrice: null,
        // CỐ Ý không truyền images → DB lưu NULL (cột nullable,
        // không @default) — đúng đường gây crash trước khi sửa.
        isActive: true,
        inStock: true,
        categoryId,
      },
    });
  });

  after(async () => {
    await db.product.deleteMany({ where: { slug: "img0-sp-khong-anh" } });
    await db.category.deleteMany({ where: { slug: SLUG } });
  });

  it("trang danh mục trả images [] (không null) cho SP không ảnh", async () => {
    const page = await getCategoryPage(SLUG, parseCatalogParams({}));
    assert.ok(page, "trang danh mục phải tồn tại");
    assert.equal(page.products.length, 1);
    assert.deepEqual(page.products[0].images, []);
  });

  it("danh sách admin không throw, image của SP không ảnh là null", async () => {
    const list = await listAdminProducts({ q: "IMG0-001" });
    assert.equal(list.products.length, 1);
    assert.equal(list.products[0].image, null);
  });
});
