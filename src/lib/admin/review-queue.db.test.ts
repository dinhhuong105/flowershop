// Test DB cho hàng đợi duyệt sản phẩm import (Ngày 62 P2, cập nhật
// Ngày 63 P1): lọc theo tag / khoảng giá / cờ tên lệch slug +
// duyệt LẺ qua approveImportedProducts (duyệt hàng loạt và duyệt
// kèm hiện bị hàng rào Ngày 63 chặn khi mục hoãn còn mở): chỉ SP
// được chọn đổi trạng thái, SP không chọn nguyên vẹn, SP có đơn
// tham chiếu không bị ảnh hưởng (đơn và dòng đơn vẫn nguyên).
// Chỉ chạy khi DATABASE_URL trỏ localhost. Dữ liệu tự tạo (tiền tố
// "RV62", sourceName "edengift-hoa-tuoi") rồi tự xóa trong after(),
// kể cả đơn tham chiếu và nhật ký liên quan.
// Chạy: npx tsx --test src/lib/admin/review-queue.db.test.ts
process.loadEnvFile(".env");

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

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
import { ImportGateError } from "./import-gates";
import { approveImportedProducts } from "./import-batches";
import { listAdminProducts, listReviewTags } from "./products";

const CAT_SLUG = "hoa-tuoi";
const ORDER_CODE = "RV62TEST01";

type SeedRow = {
  slug: string;
  name: string;
  sku: string;
  price: number;
  salePrice: number | null;
  tags: string[];
};

const SEEDS: SeedRow[] = [
  {
    slug: "rv62-hoa-hong-sinh-nhat",
    name: "RV62 Hoa Hồng Sinh Nhật",
    sku: "RV62-A",
    price: 1200000,
    salePrice: null,
    tags: ["sinh-nhat"],
  },
  {
    slug: "rv62-gio-hoa-khai-truong",
    name: "RV62 Kệ Hoa Khai Trương",
    sku: "RV62-B",
    price: 2000000,
    salePrice: 1900000,
    tags: ["khai-truong"],
  },
  {
    slug: "rv62-bo-hoa-chuc-mung",
    name: "RV62 Bó Hoa Chúc Mừng",
    sku: "RV62-C",
    price: 800000,
    salePrice: 750000,
    tags: ["chuc-mung"],
  },
  {
    slug: "rv62-hoa-lan-tim",
    name: "RV62 Hoa Lan Tím",
    sku: "RV62-D",
    price: 5000000,
    salePrice: null,
    tags: [],
  },
];

const ids: Record<string, number> = {};

async function readReview(id: number) {
  return db.product.findUnique({
    where: { id },
    select: { needsReview: true, isActive: true },
  });
}

describe("hàng đợi duyệt — lọc (DB, Ngày 62 P2)", () => {
  before(async () => {
    const cat = await db.category.findUnique({ where: { slug: CAT_SLUG } });
    assert.ok(cat, "cần danh mục seed hoa-tuoi");
    for (const s of SEEDS) {
      const row = await db.product.create({
        data: {
          categoryId: cat.id,
          name: s.name,
          slug: s.slug,
          sku: s.sku,
          description: "",
          price: s.price,
          salePrice: s.salePrice,
          images: [],
          tags: s.tags,
          isActive: false,
          source: "import",
          sourceName: "edengift-hoa-tuoi",
          sourceExternalId: s.slug,
          sourceUrl: `https://edengift.com.vn/products/${s.slug}`,
          needsReview: true,
        },
        select: { id: true },
      });
      ids[s.slug] = row.id;
    }
    // Đơn tham chiếu tới SP B (Kệ Hoa Khai Trương) — dùng để chứng
    // minh duyệt hàng loạt không đụng tới đơn.
    await db.order.create({
      data: {
        code: ORDER_CODE,
        senderName: "RV62 Test",
        senderPhone: "0900000000",
        receiverName: "RV62 Test",
        receiverPhone: "0900000000",
        address: "RV62 Test",
        area: "Quận 1",
        deliveryDate: new Date("2026-12-07"),
        deliverySlot: "09:00-12:00",
        subtotal: 1900000,
        shippingFee: 0,
        total: 1900000,
        paymentMethod: "COD",
        items: {
          create: {
            productId: ids["rv62-gio-hoa-khai-truong"],
            name: "RV62 Kệ Hoa Khai Trương",
            price: 1900000,
            quantity: 1,
          },
        },
      },
    });
  });

  after(async () => {
    await db.order.deleteMany({ where: { code: ORDER_CODE } });
    await db.product.deleteMany({ where: { slug: { startsWith: "rv62-" } } });
    // Nhật ký duyệt do approveImportedProducts ghi (khóa product:RV62-*)
    // — dọn để DB về sạch như trước khi chạy.
    await db.settingsAudit.deleteMany({
      where: { key: { startsWith: "product:RV62-" } },
    });
  });

  it("lọc tag: chỉ SP có tag sinh-nhat", async () => {
    const list = await listAdminProducts({ needsReview: true, tag: "sinh-nhat" });
    assert.deepEqual(
      list.products.map((p) => p.slug),
      ["rv62-hoa-hong-sinh-nhat"],
    );
  });

  it("lọc khoảng giá (theo giá hiển thị: salePrice nếu có, không thì price): 1.000.000–1.600.000 chỉ SP A", async () => {
    const list = await listAdminProducts({
      needsReview: true,
      minPrice: 1000000,
      maxPrice: 1600000,
    });
    assert.deepEqual(
      list.products.map((p) => p.slug),
      ["rv62-hoa-hong-sinh-nhat"],
    );
  });

  it("lọc tên lệch slug: chỉ SP B (tên 'Kệ...' mà slug 'gio-...')", async () => {
    const list = await listAdminProducts({ needsReview: true, nameSlugMismatch: true });
    assert.deepEqual(
      list.products.map((p) => p.slug),
      ["rv62-gio-hoa-khai-truong"],
    );
  });

  it("hàng chờ duyệt trả đủ trường: tags, sourceUrl, cờ nameSlugMismatched", async () => {
    const list = await listAdminProducts({ needsReview: true, tag: "khai-truong" });
    assert.equal(list.products.length, 1);
    const b = list.products[0];
    assert.deepEqual(b.tags, ["khai-truong"]);
    assert.equal(
      b.sourceUrl,
      "https://edengift.com.vn/products/rv62-gio-hoa-khai-truong",
    );
    assert.equal(b.nameSlugMismatched, true);
    const a = (
      await listAdminProducts({ needsReview: true, tag: "sinh-nhat" })
    ).products[0];
    assert.equal(a.nameSlugMismatched, false);
  });

  it("listReviewTags: đủ 3 tag của hàng chờ duyệt test", async () => {
    const tags = await listReviewTags();
    assert.ok(tags.includes("sinh-nhat"));
    assert.ok(tags.includes("khai-truong"));
    assert.ok(tags.includes("chuc-mung"));
  });

  it("duyệt hàng loạt bị hàng rào chặn (Ngày 63 P1); duyệt lẻ từng SP thì được; đơn tham chiếu không đổi", async () => {
    const beforeOrder = await db.order.findUnique({
      where: { code: ORDER_CODE },
      include: { items: true },
    });
    assert.ok(beforeOrder, "đơn tham chiếu phải tồn tại trước khi duyệt");
    assert.equal(beforeOrder.items.length, 1);
    assert.equal(beforeOrder.items[0].productId, ids["rv62-gio-hoa-khai-truong"]);
    assert.equal(beforeOrder.total, 1900000);

    // Hàng rào Ngày 63 P1: mục giá -5% còn mở → duyệt 2 SP bị chặn,
    // cả hai giữ nguyên chờ duyệt.
    await assert.rejects(
      approveImportedProducts(
        [ids["rv62-hoa-hong-sinh-nhat"], ids["rv62-gio-hoa-khai-truong"]],
        false,
      ),
      (err: unknown) =>
        err instanceof ImportGateError && err.gate === "bulkApprove",
    );
    assert.deepEqual(await readReview(ids["rv62-hoa-hong-sinh-nhat"]), {
      needsReview: true,
      isActive: false,
    });
    assert.deepEqual(await readReview(ids["rv62-gio-hoa-khai-truong"]), {
      needsReview: true,
      isActive: false,
    });

    // Duyệt lẻ từng SP vẫn được (alsoShow=false): chỉ SP được chọn
    // đổi trạng thái, SP không chọn nguyên vẹn.
    const result = await approveImportedProducts(
      [ids["rv62-hoa-hong-sinh-nhat"]],
      false,
    );
    assert.equal(result.approved, 1);
    assert.deepEqual(result.missing, []);
    assert.deepEqual(await readReview(ids["rv62-hoa-hong-sinh-nhat"]), {
      needsReview: false,
      isActive: false,
    });
    const result2 = await approveImportedProducts(
      [ids["rv62-gio-hoa-khai-truong"]],
      false,
    );
    assert.equal(result2.approved, 1);
    assert.deepEqual(await readReview(ids["rv62-gio-hoa-khai-truong"]), {
      needsReview: false,
      isActive: false,
    });
    // Không chọn: nguyên vẹn.
    assert.deepEqual(await readReview(ids["rv62-bo-hoa-chuc-mung"]), {
      needsReview: true,
      isActive: false,
    });
    assert.deepEqual(await readReview(ids["rv62-hoa-lan-tim"]), {
      needsReview: true,
      isActive: false,
    });
    // Đơn tham chiếu không đổi: vẫn 1 dòng, đúng SP, đúng tổng.
    const afterOrder = await db.order.findUnique({
      where: { code: ORDER_CODE },
      include: { items: true },
    });
    assert.ok(afterOrder, "đơn tham chiếu vẫn tồn tại sau khi duyệt");
    assert.equal(afterOrder.items.length, 1);
    assert.equal(afterOrder.items[0].productId, ids["rv62-gio-hoa-khai-truong"]);
    assert.equal(afterOrder.total, 1900000);
    assert.equal(afterOrder.items[0].price, 1900000);
  });

  it("duyệt alsoShow=true bị hàng rào chặn (Ngày 63 P1); SP giữ nguyên", async () => {
    await assert.rejects(
      approveImportedProducts([ids["rv62-bo-hoa-chuc-mung"]], true),
      (err: unknown) =>
        err instanceof ImportGateError && err.gate === "activation",
    );
    assert.deepEqual(await readReview(ids["rv62-bo-hoa-chuc-mung"]), {
      needsReview: true,
      isActive: false,
    });
  });
});
