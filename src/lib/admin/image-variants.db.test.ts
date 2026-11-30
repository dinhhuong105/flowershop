// Test CÓ DB thật — biến thể ảnh -d/-t + giới hạn tải ảnh
// (Ngày 26 A1/A3/A5).
// Chạy riêng, KHÔNG nằm trong `npm test`:
//   npm run test:db
// Chỉ chạy khi DATABASE_URL trỏ localhost.
//
// LƯU Ý: hệ thống không có hành động xóa sản phẩm (chỉ ẩn/hiện)
// nên ca "xóa SP → xóa cả cặp" làm ở mức hàm lưu trữ (giả lập,
// như đặc tả A5 ghi): tạo SP có ảnh, xóa dòng SP, gọi
// deleteImage cho từng ảnh, kiểm cả hai file đều mất. File tạo
// trong public/uploads được dọn trong finally; SP test được xóa
// trong finally — DB về đường chuẩn sau test.
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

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
import { deleteImage, saveImageVariants } from "../storage";
import { getUploadDir } from "./uploads";
import {
  checkImageUploadRateLimit,
  uploadRateLimitKey,
} from "./image-upload-limit";
import { resetRateLimit } from "../rate-limit";

const TEST_SKU = "TEST-IMG-26";

function fileExists(url: string): boolean {
  const name = url.split("/").pop() ?? "";
  return name !== "" && existsSync(join(getUploadDir(), name));
}

describe("image variants (DB)", () => {
  let categoryId = 0;

  before(async () => {
    const cat = await db.category.findFirst({ select: { id: true } });
    assert.notEqual(cat, null, "phải có ít nhất một danh mục");
    categoryId = cat!.id;
    await db.product.deleteMany({ where: { sku: TEST_SKU } });
  });

  it("tạo SP có ảnh → xóa SP (giả lập) → cả cặp -d/-t bị xóa khỏi lưu trữ", async () => {
    const src = await sharp({
      create: { width: 1200, height: 900, channels: 3, background: { r: 250, g: 180, b: 40 } },
    })
      .jpeg()
      .toBuffer();
    const saved = await saveImageVariants("product", src);
    assert.ok(saved.thumbUrl, "phải có bản thu nhỏ");
    let productId = 0;
    try {
      const created = await db.product.create({
        data: {
          name: "Bó Hoa Ảnh Thử Nghiệm Ngày 26",
          slug: "bo-hoa-anh-thu-nghiem-ngay-26",
          sku: TEST_SKU,
          categoryId,
          price: 100000,
          images: [saved.url],
        },
        select: { id: true },
      });
      productId = created.id;
      assert.equal(fileExists(saved.url), true, "bản hiển thị phải tồn tại");
      assert.equal(fileExists(saved.thumbUrl!), true, "bản thu nhỏ phải tồn tại");
      // Giả lập xóa sản phẩm: xóa dòng SP rồi xóa ảnh của nó.
      await db.product.delete({ where: { id: productId } });
      productId = 0;
      assert.equal(await deleteImage(saved.url), true);
      assert.equal(fileExists(saved.url), false, "bản hiển thị phải mất sau khi xóa");
      assert.equal(fileExists(saved.thumbUrl!), false, "bản thu nhỏ phải mất sau khi xóa");
    } finally {
      if (productId !== 0) {
        await db.product.deleteMany({ where: { id: productId } });
      }
      // Dọn file dù assert giữa chừng có lỗi.
      await deleteImage(saved.url);
      await db.product.deleteMany({ where: { sku: TEST_SKU } });
    }
  });

  it("sản phẩm không có ảnh vẫn tạo/xóa được (bài học ảnh NULL Ngày 22)", async () => {
    const created = await db.product.create({
      data: {
        name: "Bó Hoa Không Ảnh Ngày 26",
        slug: "bo-hoa-khong-anh-ngay-26",
        sku: `${TEST_SKU}-NOIMG`,
        categoryId,
        price: 50000,
        images: [],
      },
      select: { id: true, images: true },
    });
    try {
      assert.deepEqual(created.images, []);
      assert.equal(await deleteImage(""), false, "xóa URL rỗng → false, không ném");
    } finally {
      await db.product.delete({ where: { id: created.id } });
      await db.product.deleteMany({ where: { sku: `${TEST_SKU}-NOIMG` } });
    }
  });

  it("giới hạn 60 ảnh/giờ/phiên: 60 lần được phép, lần 61 bị chặn", async () => {
    // Khóa phiên test riêng (id âm không trùng phiên thật).
    const sessionId = -26001;
    const key = uploadRateLimitKey(sessionId);
    try {
      await resetRateLimit(key);
      for (let i = 0; i < 60; i++) {
        const r = await checkImageUploadRateLimit(sessionId);
        assert.equal(r.allowed, true, `lần ${i + 1} phải được phép`);
      }
      const blocked = await checkImageUploadRateLimit(sessionId);
      assert.equal(blocked.allowed, false, "lần 61 phải bị chặn");
      assert.ok(blocked.retryAfterSeconds > 0, "phải có Retry-After");
    } finally {
      await resetRateLimit(key);
    }
  });
});
