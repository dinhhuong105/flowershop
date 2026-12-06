// Test CÓ DB thật (Ngày 57 A) — tra cứu đơn hàng cho khách:
//   npm run test:db
// Chỉ chạy khi DATABASE_URL trỏ localhost; ngược lại file báo lỗi
// rõ và dừng (không bao giờ chạy lên DB production).
// Các ca kiểm: đúng mã + đúng SĐT người đặt → thấy trạng thái;
// đúng mã + SĐT người nhận → thấy; sai SĐT → null (không lộ gì);
// mã không tồn tại → null; SĐT dạng +84 / có khoảng trắng vẫn khớp;
// kết quả KHÔNG chứa địa chỉ, SĐT, email, ghi chú nội bộ; tên người
// nhận đã che. Dữ liệu tự tạo (mã DBTST00011) rồi tự xóa.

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
import { lookupOrderByCodeAndPhone } from "./order-lookup";

const CODE = "DBTST00011";

before(async () => {
  const product = await db.product.findFirst({
    where: { id: 1 },
    select: { id: true, name: true, salePrice: true, price: true },
  });
  assert.ok(product, "cần sản phẩm id 1 (chạy seed gốc trước)");
  const unitPrice = product.salePrice ?? product.price;
  await db.order.create({
    data: {
      code: CODE,
      senderName: "Người Đặt DB",
      senderPhone: "0900000011",
      senderEmail: "dat@example.com",
      receiverName: "Người Nhận DB",
      receiverPhone: "0900000012",
      address: "1 đường DB Test, Quận 1",
      area: "Khu vực trung tâm",
      deliveryDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
      deliverySlot: "08:00 – 10:00",
      deliveryMethod: "SCHEDULED",
      deliverySurcharge: 0,
      subtotal: unitPrice,
      shippingFee: 25000,
      total: unitPrice + 25000,
      paymentMethod: "COD",
      paymentStatus: "UNPAID",
      status: "NEW",
      internalNote: "GHI CHÚ NỘI BỘ — KHÔNG ĐƯỢC LỘ",
      note: "Ghi chú của khách — không hiện ở tra cứu",
      items: {
        create: [
          {
            productId: product.id,
            name: product.name,
            price: unitPrice,
            quantity: 1,
            image: null,
          },
        ],
      },
    },
  });
});

after(async () => {
  await db.order.deleteMany({ where: { code: CODE } });
});

describe("lookupOrderByCodeAndPhone (Ngày 57 A)", () => {
  it("đúng mã + đúng SĐT người đặt → thấy trạng thái, không lộ dữ liệu nhạy cảm", async () => {
    const found = await lookupOrderByCodeAndPhone(CODE, "0900000011");
    assert.ok(found, "phải tìm thấy đơn");
    assert.equal(found.code, CODE);
    assert.equal(found.status, "NEW");
    assert.equal(found.area, "Khu vực trung tâm");
    assert.ok(found.itemsSummary.length > 0, "phải có tóm tắt sản phẩm");
    assert.ok(found.total > 0, "phải có tổng tiền");
    // Không lộ: địa chỉ, SĐT, email, ghi chú (cả nội bộ lẫn của khách).
    const keys = Object.keys(found);
    for (const banned of ["address", "senderPhone", "receiverPhone", "senderEmail", "note", "internalNote", "cardMessage"]) {
      assert.ok(!keys.includes(banned), `kết quả không được chứa ${banned}`);
    }
    assert.ok(!JSON.stringify(found).includes("1 đường DB Test"), "không lộ địa chỉ");
    assert.ok(!JSON.stringify(found).includes("GHI CHÚ NỘI BỘ"), "không lộ ghi chú nội bộ");
    assert.ok(!JSON.stringify(found).includes("0900000011"), "không lộ SĐT");
    // Tên người nhận đã che, không hiện nguyên tên.
    assert.ok(!JSON.stringify(found).includes("Người Nhận DB"), "tên người nhận phải che");
    assert.ok(found.receiverNameMasked.length > 0, "phải có tên người nhận đã che");
  });

  it("đúng mã + đúng SĐT người nhận → thấy đơn", async () => {
    const found = await lookupOrderByCodeAndPhone(CODE, "0900000012");
    assert.ok(found, "người nhận cũng tra cứu được bằng SĐT của mình");
    assert.equal(found.code, CODE);
  });

  it("đúng mã + sai SĐT → null, không lộ gì", async () => {
    assert.equal(await lookupOrderByCodeAndPhone(CODE, "0900000099"), null);
  });

  it("mã không tồn tại → null", async () => {
    assert.equal(await lookupOrderByCodeAndPhone("DBTST00999", "0900000011"), null);
  });

  it("SĐT dạng +84 / có khoảng trắng vẫn khớp", async () => {
    const found = await lookupOrderByCodeAndPhone(CODE, "+84 900 000 011");
    assert.ok(found, "SĐT +84 phải khớp với số 0 đầu đã lưu");
    assert.equal(found.code, CODE);
  });
});
