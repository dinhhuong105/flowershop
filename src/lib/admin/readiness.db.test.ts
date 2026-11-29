// Test DB cho getReadinessData (Ngày 24 v2-C): dữ liệu thật trên DB
// local SẠCH (seed mặc định) phải cho đúng trạng thái từng mục.
// Chỉ khẳng định TRẠNG THÁI, không khẳng định số lượng chính xác
// (test khác có thể tạo/xóa dữ liệu tạm trong lúc chạy song song).
// Chỉ chạy khi DATABASE_URL trỏ localhost.
// Chạy: npx tsx --test src/lib/admin/readiness.db.test.ts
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

import { evaluateReadiness, getReadinessData } from "@/lib/admin/readiness";

describe("getReadinessData trên DB local sạch (Ngày 24 v2-C)", () => {
  it("trạng thái từng mục khớp dữ liệu seed mặc định", async () => {
    const report = evaluateReadiness(await getReadinessData());
    const statusOf = (id: string) => report.checks.find((c) => c.id === id)?.status;
    // Seed mặc định: tên "Hoa Tươi Demo", liên hệ trống, chưa logo/
    // favicon, chưa cấu hình ngân hàng, 2FA tắt, lưu đĩa, phí mẫu,
    // SP dùng ảnh mẫu, 0/3 trang chính sách xuất bản, SEO mặc định,
    // localhost, indexing TẮT, không dữ liệu thử.
    assert.equal(statusOf("site-name"), "fail");
    assert.equal(statusOf("contact"), "fail");
    assert.equal(statusOf("logo-favicon"), "fail");
    assert.equal(statusOf("bank"), "fail");
    assert.equal(statusOf("totp"), "fail");
    assert.equal(statusOf("storage"), "warn");
    assert.equal(statusOf("zones"), "warn");
    assert.equal(statusOf("products"), "warn");
    assert.equal(statusOf("policy-pages"), "fail");
    assert.equal(statusOf("seo"), "fail");
    assert.equal(statusOf("domain"), "warn");
    assert.equal(statusOf("indexing"), "info");
    assert.equal(statusOf("test-data"), "pass");
    // Delta A5 mục 14: chưa trang cố định nào có trang thay thế →
    // warn; tổng tăng 12 → 13, số đạt vẫn 1.
    assert.equal(statusOf("fixed-pages"), "warn");
    assert.equal(report.totalCount, 13);
    assert.equal(report.readyCount, 1);
  });

  it("dữ liệu thử MAU- bị phát hiện và dọn sạch được", async () => {
    const { db } = await import("@/lib/db");
    const created = await db.product.create({
      data: {
        categoryId: 1,
        name: "Bó Hoa Mẫu Hồng",
        slug: "bo-hoa-mau-hong-readiness",
        price: 120000,
        sku: "MAU-READINESS-001",
      },
    });
    try {
      const report = evaluateReadiness(await getReadinessData());
      const check = report.checks.find((c) => c.id === "test-data");
      assert.equal(check?.status, "fail");
      assert.ok(check?.detail.includes("Sản phẩm: 1"));
      assert.ok(check?.detail.includes("Bó Hoa Mẫu Hồng"));
    } finally {
      await db.product.delete({ where: { id: created.id } });
    }
    const clean = evaluateReadiness(await getReadinessData());
    assert.equal(clean.checks.find((c) => c.id === "test-data")?.status, "pass");
  });

  it("SP fixture TEST-001 KHÔNG bị tính là dữ liệu thử", async () => {
    const report = evaluateReadiness(await getReadinessData());
    const check = report.checks.find((c) => c.id === "test-data");
    assert.equal(check?.status, "pass");
  });

  it("báo cáo không chứa số tài khoản hay mã ngân hàng", async () => {
    const report = evaluateReadiness(await getReadinessData());
    const text = JSON.stringify(report);
    // DB local không có số tài khoản thật; khẳng định cấu trúc: mục
    // ngân hàng chỉ nói "đã đặt/chưa đặt".
    const bank = report.checks.find((c) => c.id === "bank");
    assert.ok(bank && !/^\d{6,}$/.test(bank.detail));
    assert.ok(!text.includes("BLOB_READ_WRITE_TOKEN"));
  });
});
