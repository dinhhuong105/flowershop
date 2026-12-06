// Diễn tập chiều DƯƠNG của runbook nhập SP lên live (Ngày 65 P4).
//
// Runbook §1 (banner biến mất, nút mở được) + §5 (hiện bán SP import)
// chỉ làm được thật sau khi Henry quyết mở hàng rào — diễn tập Ngày 64
// P4 chỉ kiểm được chiều CHẶN. File này diễn tập chiều dương TRÊN DB
// LOCAL bằng cách giả lập cổng MỞ chỉ trong tiến trình test này:
//
// - `getImportGates()` nhận danh sách mục tiêm vào, nhưng các hàm lib
//   (setProductActive / setProductsActiveBulk / approveImportedProducts)
//   gọi assert với danh sách mặc định nên không có điểm tiêm ở tầng
//   luồng. Vì vậy fixture này tạm GỠ 2 mục chặn khỏi mảng
//   DEFERRED_ITEMS đã import (splice trong tiến trình test này, KHÔNG
//   sửa file deferred-items.ts) rồi KHÔI PHỤC đúng vị trí trong
//   after() — và khẳng định hàng rào đóng lại sau khi khôi phục.
// - node:test chạy mỗi file trong tiến trình riêng nên việc gỡ này
//   không ảnh hưởng file test khác; test P2 Ngày 64 vẫn ghim 2 mục
//   trong code.
// - Chiều dương ở tầng GIAO DIỆN (§1: banner biến mất) KHÔNG diễn
//   tập được bằng cách này: server standalone chạy tiến trình riêng,
//   không thấy mảng đã gỡ trong tiến trình test. Phần đó vẫn phải
//   đợi Henry quyết thật (xem đề xuất ở cuối file + báo cáo Ngày 65).
//
// Hạt giống: 3 SP import đang chờ duyệt (RV65, source "import").
// Chỉ chạy khi DATABASE_URL trỏ localhost. Dữ liệu tự tạo rồi tự
// xóa trong after().
// Chạy: npx tsx --test src/lib/admin/import-gates-positive.db.test.ts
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
import { DEFERRED_ITEMS, type DeferredItem } from "./deferred-items";
import { getImportGates, ImportGateError } from "./import-gates";
import { approveImportedProducts } from "./import-batches";
import { setProductActive, setProductsActiveBulk } from "./products";

const CAT_SLUG = "hoa-tuoi";
const BLOCKER_IDS = ["edengift-image-rights", "edengift-promo-price"];
const ids: Record<string, number> = {};
// Vị trí gốc của 2 mục đã gỡ, để khôi phục đúng chỗ trong after().
const removed: Array<{ index: number; item: DeferredItem }> = [];

async function readState(id: number) {
  return db.product.findUnique({
    where: { id },
    select: { needsReview: true, isActive: true },
  });
}

describe("diễn tập chiều dương runbook nhập SP — cổng mở giả lập (DB, Ngày 65 P4)", () => {
  before(async () => {
    const cat = await db.category.findUnique({ where: { slug: CAT_SLUG } });
    assert.ok(cat, "cần danh mục seed hoa-tuoi");
    for (const [slug, name, sku] of [
      ["rv65-hoa-hong", "RV65 Hoa Hồng", "RV65-A"],
      ["rv65-hoa-lan", "RV65 Hoa Lan", "RV65-B"],
      ["rv65-hoa-cuc", "RV65 Hoa Cúc", "RV65-C"],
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
  });

  after(async () => {
    await db.product.deleteMany({ where: { sku: { startsWith: "RV65-" } } });
    await db.settingsAudit.deleteMany({
      where: { key: { startsWith: "product:RV65-" } },
    });
    // Khôi phục 2 mục đã gỡ đúng vị trí gốc, rồi khẳng định hàng rào
    // đóng lại — fixture không được để lại cổng mở.
    for (const { index, item } of [...removed].sort((a, b) => a.index - b.index)) {
      DEFERRED_ITEMS.splice(index, 0, item);
    }
    removed.length = 0;
    const gates = getImportGates();
    assert.equal(gates.activationBlocked, true, "sau khôi phục, hàng rào kích hoạt phải đóng lại");
    assert.equal(gates.bulkApproveBlocked, true, "sau khôi phục, hàng rào duyệt hàng loạt phải đóng lại");
  });

  it("chiều chặn còn đúng trước khi mở cổng (drill không rỗng)", async () => {
    const gates = getImportGates();
    assert.equal(gates.activationBlocked, true);
    assert.equal(gates.bulkApproveBlocked, true);
    await assert.rejects(
      approveImportedProducts([ids["rv65-hoa-hong"], ids["rv65-hoa-lan"]], true),
      (err: unknown) => err instanceof ImportGateError && err.gate === "bulkApprove",
    );
    await assert.rejects(
      setProductActive(ids["rv65-hoa-hong"], true),
      (err: unknown) => err instanceof ImportGateError && err.gate === "activation",
    );
    assert.deepEqual(await readState(ids["rv65-hoa-hong"]), {
      needsReview: true,
      isActive: false,
    });
  });

  it("mở cổng giả lập: gỡ 2 mục khỏi DEFERRED_ITEMS (chỉ trong tiến trình test)", async () => {
    for (let i = DEFERRED_ITEMS.length - 1; i >= 0; i--) {
      if (BLOCKER_IDS.includes(DEFERRED_ITEMS[i].id)) {
        removed.push({ index: i, item: DEFERRED_ITEMS[i] });
        DEFERRED_ITEMS.splice(i, 1);
      }
    }
    assert.equal(removed.length, 2, "phải gỡ đúng 2 mục chặn");
    const gates = getImportGates();
    assert.equal(gates.activationBlocked, false);
    assert.equal(gates.bulkApproveBlocked, false);
    assert.deepEqual(gates.activationBlockers, []);
    assert.deepEqual(gates.bulkApproveBlockers, []);
  });

  it("§1 (tầng lib): hàng rào mở — không còn mục chặn nào", async () => {
    const gates = getImportGates();
    assert.equal(gates.activationBlocked, false);
    assert.equal(gates.bulkApproveBlocked, false);
  });

  it("§5a: duyệt hàng loạt kèm hiện 2 SP import qua lib thật", async () => {
    const result = await approveImportedProducts(
      [ids["rv65-hoa-hong"], ids["rv65-hoa-lan"]],
      true,
    );
    assert.equal(result.approved, 2);
    assert.deepEqual(await readState(ids["rv65-hoa-hong"]), {
      needsReview: false,
      isActive: true,
    });
    assert.deepEqual(await readState(ids["rv65-hoa-lan"]), {
      needsReview: false,
      isActive: true,
    });
  });

  it("§5b: bật hiện lẻ + bật hiện hàng loạt SP import qua lib thật", async () => {
    assert.equal(await setProductActive(ids["rv65-hoa-cuc"], true), true);
    assert.deepEqual(await readState(ids["rv65-hoa-cuc"]), {
      needsReview: true,
      isActive: true,
    });
    // Ẩn lại bằng cờ trực tiếp ở DB rồi bật hiện hàng loạt.
    await db.product.update({
      where: { id: ids["rv65-hoa-cuc"] },
      data: { isActive: false },
    });
    const bulk = await setProductsActiveBulk([ids["rv65-hoa-cuc"]], true);
    assert.equal(bulk.updated, 1);
    assert.deepEqual(bulk.missing, []);
    assert.deepEqual(await readState(ids["rv65-hoa-cuc"]), {
      needsReview: true,
      isActive: true,
    });
  });
});

// ĐỀ XUẤT (Ngày 65 P4 — không làm trong ngày này, không đổi code production):
// Chiều dương ở tầng GIAO DIỆN (§1 runbook: banner biến mất, nút duyệt
// hàng loạt + ô "Đồng thời Hiện" mở được) vẫn chưa diễn tập được: các
// server component gọi getImportGates() không tham số nên luôn đọc
// DEFERRED_ITEMS thật trong tiến trình server riêng. Muốn diễn tập
// được phần này trước khi Henry quyết thật, cần luồn tham số `items?`
// từ các hàm lib (setProductActive / setProductsActiveBulk /
// approveImportedProducts) và từ page admin xuống getImportGates —
// thay đổi nhỏ, chỉ thêm tham số tùy chọn (mặc định DEFERRED_ITEMS),
// nhưng đặc tả Ngày 65 cấm thêm vào code production khi chưa có tham
// số này. Khi Henry quyết mở hàng rào thật, diễn tập đầy đủ §1/§5 làm
// được ngay bằng cách gỡ mục khỏi code + chạy lại drill này (khi đó
// test "chiều chặn" ở trên sẽ rớt đúng như thiết kế — phải cập nhật
// test theo quyết định của Henry).
