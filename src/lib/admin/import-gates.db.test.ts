// Test DB cho hàng rào kỹ thuật SP import (Ngày 63 P1).
// Hạt giống: 2 SP import đang chờ duyệt (RV63, source "import") +
// 1 SP seed (source "seed"). Hàng rào chặn ở tầng lib, không chỉ
// ở giao diện: duyệt hàng loạt, duyệt kèm hiện, bật hiện lẻ/hàng
// loạt, lưu form bật hiện cho SP import đều bị từ chối; SP seed
// không bị ảnh hưởng; ẩn SP vẫn làm được khi hàng rào mở.
// Chỉ chạy khi DATABASE_URL trỏ localhost. Dữ liệu tự tạo rồi tự
// xóa trong after().
// Chạy: npx tsx --test src/lib/admin/import-gates.db.test.ts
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
import {
  setProductActive,
  setProductsActiveBulk,
  updateAdminProduct,
} from "./products";

const CAT_SLUG = "hoa-tuoi";
const ids: Record<string, number> = {};

async function readState(id: number) {
  return db.product.findUnique({
    where: { id },
    select: { needsReview: true, isActive: true },
  });
}

async function assertGateError(promise: Promise<unknown>, gate: string) {
  await assert.rejects(promise, (err: unknown) => {
    assert.ok(err instanceof ImportGateError, `phải là ImportGateError, nhận ${err}`);
    assert.equal(err.gate, gate);
    return true;
  });
}

describe("hàng rào import — chặn ở tầng lib (DB, Ngày 63 P1)", () => {
  before(async () => {
    const cat = await db.category.findUnique({ where: { slug: CAT_SLUG } });
    assert.ok(cat, "cần danh mục seed hoa-tuoi");
    for (const [slug, name, sku] of [
      ["rv63-hoa-hong", "RV63 Hoa Hồng", "RV63-A"],
      ["rv63-hoa-lan", "RV63 Hoa Lan", "RV63-B"],
    ] as const) {
      const row = await db.product.create({
        data: {
          categoryId: cat.id,
          name,
          slug,
          sku,
          description: "",
          price: 1000000,
          salePrice: null,
          images: [],
          tags: [],
          isActive: false,
          source: "import",
          sourceName: "edengift-hoa-tuoi",
          sourceExternalId: slug,
          sourceUrl: `https://edengift.com.vn/products/${slug}`,
          needsReview: true,
        },
        select: { id: true },
      });
      ids[slug] = row.id;
    }
    const seed = await db.product.findUnique({
      where: { sku: "TEST-001" },
      select: { id: true },
    });
    assert.ok(seed, "cần SP seed TEST-001");
    ids.seed = seed.id;
  });

  after(async () => {
    await db.product.deleteMany({ where: { sku: { startsWith: "RV63-" } } });
    await db.settingsAudit.deleteMany({
      where: { key: { startsWith: "product:RV63-" } },
    });
    // Trả SP seed về trạng thái ban đầu (đang bán).
    await db.product.update({
      where: { id: ids.seed },
      data: { isActive: true },
    });
  });

  it("duyệt hàng loạt 2 SP import bị chặn; cả hai giữ nguyên chờ duyệt", async () => {
    await assertGateError(
      approveImportedProducts([ids["rv63-hoa-hong"], ids["rv63-hoa-lan"]], false),
      "bulkApprove",
    );
    assert.deepEqual(await readState(ids["rv63-hoa-hong"]), {
      needsReview: true,
      isActive: false,
    });
    assert.deepEqual(await readState(ids["rv63-hoa-lan"]), {
      needsReview: true,
      isActive: false,
    });
  });

  it("duyệt lẻ (alsoShow=false) vẫn được: chỉ đổi trạng thái review, SP vẫn ẩn", async () => {
    const result = await approveImportedProducts([ids["rv63-hoa-hong"]], false);
    assert.equal(result.approved, 1);
    assert.deepEqual(await readState(ids["rv63-hoa-hong"]), {
      needsReview: false,
      isActive: false,
    });
  });

  it("duyệt lẻ kèm hiện (alsoShow=true) cho SP import bị chặn", async () => {
    await assertGateError(
      approveImportedProducts([ids["rv63-hoa-lan"]], true),
      "activation",
    );
    assert.deepEqual(await readState(ids["rv63-hoa-lan"]), {
      needsReview: true,
      isActive: false,
    });
  });

  it("bật hiện lẻ SP import bị chặn; ẩn vẫn làm được", async () => {
    await assertGateError(
      setProductActive(ids["rv63-hoa-lan"], true),
      "activation",
    );
    assert.equal(await setProductActive(ids["rv63-hoa-lan"], false), true);
    assert.deepEqual(await readState(ids["rv63-hoa-lan"]), {
      needsReview: true,
      isActive: false,
    });
  });

  it("bật hiện hàng loạt có lẫn SP import bị chặn, không SP nào đổi", async () => {
    await assertGateError(
      setProductsActiveBulk([ids["rv63-hoa-lan"], ids.seed], true),
      "activation",
    );
    assert.deepEqual(await readState(ids["rv63-hoa-lan"]), {
      needsReview: true,
      isActive: false,
    });
    assert.equal((await readState(ids.seed))?.isActive, true);
  });

  it("lưu form bật hiện SP import bị chặn; SP seed bật/tắt bình thường", async () => {
    const imported = await db.product.findUniqueOrThrow({
      where: { id: ids["rv63-hoa-lan"] },
    });
    await assert.rejects(
      updateAdminProduct(ids["rv63-hoa-lan"], {
        name: imported.name,
        slug: imported.slug,
        sku: imported.sku,
        categoryId: imported.categoryId,
        price: imported.price,
        salePrice: imported.salePrice,
        description: imported.description,
        tags: imported.tags,
        images: imported.images,
        sortOrder: imported.sortOrder,
        isActive: true,
        inStock: imported.inStock,
        isFastDelivery: imported.isFastDelivery,
        isFeatured: imported.isFeatured,
        seoTitle: imported.seoTitle,
        seoDescription: imported.seoDescription,
      }),
      (err: unknown) => err instanceof ImportGateError && err.gate === "activation",
    );
    assert.deepEqual(await readState(ids["rv63-hoa-lan"]), {
      needsReview: true,
      isActive: false,
    });
    // SP seed: ẩn rồi hiện lại bình thường.
    assert.equal(await setProductActive(ids.seed, false), true);
    assert.equal(await setProductActive(ids.seed, true), true);
  });
});
