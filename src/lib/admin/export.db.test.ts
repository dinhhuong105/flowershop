// Test CÓ DB thật (Ngày 24 C) — chạy riêng, KHÔNG nằm trong
// `npm test` (unit test thường vẫn chạy không cần DB).
//   npm run test:db
// Chỉ chạy khi DATABASE_URL trỏ localhost; ngược lại file báo lỗi
// rõ và dừng (không bao giờ chạy lên DB production).
// Các ca kiểm: xuất đơn/SP theo đúng bộ lọc danh sách, giới hạn
// 5.000 hàng (qua tham số maxRows), khoảng ngày tạo, CSV vô hiệu
// công thức độc hại trong tên/ghi chú, nhật ký xuất không ghi PII.
// Dữ liệu tự tạo (mã DBEXP*) rồi tự xóa.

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
  buildExportOrdersCsv,
  buildExportProductsCsv,
  exportOrders,
  exportProducts,
  verifyExportReauth,
  writeExportAudit,
} from "./export";
import { hashAdminPassword } from "./password";
import { generateTotpSecret, totpCodeAt } from "./totp";
import { encryptTotpSecret } from "./totp-crypto";
import { createHash } from "node:crypto";

const SENDER = "Xuất CSV Test";
const SENDER_BOUNDARY = "Xuất CSV Biên VN";
const CODE_A = "DBEXP00001"; // NEW, COD, UNPAID, ghi chú "=cmd" độc hại
const CODE_B = "DBEXP00002"; // CONFIRMED, BANK_TRANSFER, PAID
const CODE_C = "DBEXP00003"; // NEW, COD — tên/SĐT/địa chỉ người nhận độc hại (công thức)
const CODE_D = "DBEXP00004"; // NEW, COD — tạo 23:59 giờ VN 29/11/2026 (16:59 UTC)
const CODE_E = "DBEXP00005"; // NEW, COD — tạo 00:01 giờ VN 30/11/2026 (17:01 UTC 29/11)
const SKU_A = "DBEXP-P01"; // nổi bật, đang bán, 1 ảnh
const SKU_B = "DBEXP-P02"; // chờ duyệt, đã ẩn
const AUDIT_MARKER = "test-db-xuat-csv";

function vnToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function vnTomorrow(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(Date.now() + 24 * 60 * 60 * 1000));
}

before(async () => {
  const category = await db.category.findFirst({ select: { id: true } });
  assert.ok(category, "cần ít nhất 1 danh mục (chạy seed gốc trước)");
  const product = await db.product.findFirst({
    where: { id: 1 },
    select: { id: true, name: true, salePrice: true, price: true },
  });
  assert.ok(product, "cần sản phẩm id 1 (chạy seed gốc trước)");
  const unitPrice = product.salePrice ?? product.price;
  await db.order.create({
    data: {
      code: CODE_A,
      senderName: SENDER,
      senderPhone: "0900000091",
      senderEmail: null,
      receiverName: "Người Nhận Xuất CSV",
      receiverPhone: "0900000092",
      address: "1 đường Xuất CSV",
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
      note: "=2+5+cmd",
      items: { create: [{ productId: product.id, name: product.name, price: unitPrice, quantity: 2 }] },
    },
  });
  await db.order.create({
    data: {
      code: CODE_B,
      senderName: SENDER,
      senderPhone: "0900000091",
      senderEmail: null,
      receiverName: "Người Nhận Xuất CSV",
      receiverPhone: "0900000092",
      address: "1 đường Xuất CSV",
      area: "Khu vực trung tâm",
      deliveryDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
      deliverySlot: "10:00 – 12:00",
      deliveryMethod: "SCHEDULED",
      deliverySurcharge: 5000,
      subtotal: unitPrice,
      shippingFee: 25000,
      total: unitPrice + 30000,
      paymentMethod: "BANK_TRANSFER",
      paymentStatus: "PAID",
      status: "CONFIRMED",
      note: null,
      items: { create: [{ productId: product.id, name: product.name, price: unitPrice, quantity: 1 }] },
    },
  });
  await db.order.create({
    data: {
      code: CODE_C,
      senderName: SENDER,
      senderPhone: "0900000091",
      senderEmail: null,
      receiverName: "=Kẻ Tấn Công",
      receiverPhone: "+84900000093",
      address: "@địa chỉ độc",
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
      note: "=2+5+cmd",
      items: { create: [{ productId: product.id, name: product.name, price: unitPrice, quantity: 1 }] },
    },
  });
  await db.order.create({
    data: {
      code: CODE_D,
      senderName: SENDER_BOUNDARY,
      senderPhone: "0900000091",
      senderEmail: null,
      receiverName: "Người Nhận Biên VN",
      receiverPhone: "0900000094",
      address: "1 đường Biên VN",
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
      note: null,
      createdAt: new Date("2026-11-29T16:59:00Z"), // 23:59 giờ VN 29/11
      items: { create: [{ productId: product.id, name: product.name, price: unitPrice, quantity: 1 }] },
    },
  });
  await db.order.create({
    data: {
      code: CODE_E,
      senderName: SENDER_BOUNDARY,
      senderPhone: "0900000091",
      senderEmail: null,
      receiverName: "Người Nhận Biên VN",
      receiverPhone: "0900000095",
      address: "1 đường Biên VN",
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
      note: null,
      createdAt: new Date("2026-11-29T17:01:00Z"), // 00:01 giờ VN 30/11
      items: { create: [{ productId: product.id, name: product.name, price: unitPrice, quantity: 1 }] },
    },
  });
  await db.product.create({
    data: {
      name: "Xuất CSV Hoa Test 1",
      slug: "xuat-csv-hoa-test-1",
      sku: SKU_A,
      price: 300000,
      salePrice: 250000,
      description: "Mô tả giả",
      categoryId: category.id,
      images: ["/uploads/dbexp-a.webp"],
      isActive: true,
      needsReview: false,
      isFeatured: true,
      source: "manual",
    },
  });
  await db.product.create({
    data: {
      name: "Xuất CSV Hoa Test 2",
      slug: "xuat-csv-hoa-test-2",
      sku: SKU_B,
      price: 150000,
      salePrice: null,
      description: "Mô tả giả 2",
      categoryId: category.id,
      images: [],
      isActive: false,
      needsReview: true,
      isFeatured: false,
      source: "manual",
    },
  });
});

after(async () => {
  await db.order.deleteMany({ where: { code: { in: [CODE_A, CODE_B, CODE_C, CODE_D, CODE_E] } } });
  await db.product.deleteMany({ where: { sku: { in: [SKU_A, SKU_B] } } });
  await db.settingsAudit.deleteMany({ where: { newValue: { contains: AUDIT_MARKER } } });
  await db.$disconnect();
});

describe("exportOrders", () => {
  it("lọc theo q + tab trạng thái, đúng 3 đơn test", async () => {
    const { rows, total, truncated } = await exportOrders({ q: SENDER, tab: "all" });
    assert.equal(truncated, false);
    assert.equal(total, 3);
    assert.deepEqual(rows.map((r) => r.code).sort(), [CODE_A, CODE_B, CODE_C]);
    const a = rows.find((r) => r.code === CODE_A);
    assert.ok(a);
    // Ngày 25 C2: hàng xuất chỉ còn cột cần thiết — không còn
    // items/ghi chú/người đặt trong kết quả.
    assert.equal(a.receiverName, "Người Nhận Xuất CSV");
    assert.ok(a.total > 0, "thiếu tổng tiền");
    assert.ok(!("items" in a), "hàng xuất không được chứa items");
    assert.ok(!("note" in a), "hàng xuất không được chứa ghi chú");
    assert.ok(!("senderPhone" in a), "hàng xuất không được chứa SĐT người đặt");
    // Ngày 53 V2: hàng xuất có tiền hàng, phí ship, tóm tắt sản phẩm.
    assert.equal(a.subtotal, a.total - a.shippingFee, "tiền hàng + phí ship phải bằng tổng");
    assert.equal(a.shippingFee, 25000, "thiếu phí ship");
    assert.ok(a.itemsSummary.includes("× 2"), "thiếu tóm tắt sản phẩm (× 2)");
  });

  it("tab NEW chỉ lấy đơn NEW, tab CONFIRMED chỉ lấy đơn CONFIRMED", async () => {
    const news = await exportOrders({ q: SENDER, tab: "NEW" });
    assert.deepEqual(news.rows.map((r) => r.code).sort(), [CODE_A, CODE_C]);
    const confirmed = await exportOrders({ q: SENDER, tab: "CONFIRMED" });
    assert.deepEqual(confirmed.rows.map((r) => r.code), [CODE_B]);
  });

  it("lọc theo phương thức + thanh toán", async () => {
    const cod = await exportOrders({ q: SENDER, tab: "all", method: "COD" });
    assert.deepEqual(cod.rows.map((r) => r.code).sort(), [CODE_A, CODE_C]);
    const paid = await exportOrders({ q: SENDER, tab: "all", payment: "PAID" });
    assert.deepEqual(paid.rows.map((r) => r.code), [CODE_B]);
  });

  it("khoảng ngày tạo (from/to theo ngày VN)", async () => {
    const today = await exportOrders({ q: SENDER, tab: "all", from: vnToday() });
    assert.equal(today.total, 3);
    const tomorrow = await exportOrders({ q: SENDER, tab: "all", from: vnTomorrow() });
    assert.equal(tomorrow.total, 0);
    const untilToday = await exportOrders({ q: SENDER, tab: "all", to: vnToday() });
    assert.equal(untilToday.total, 3);
  });

  // Ngày 53 V2 — test 3: đơn lúc 23:59 và 00:01 giờ VN rơi đúng ngày.
  it("biên ngày VN: 23:59 thuộc ngày cũ, 00:01 thuộc ngày mới", async () => {
    const day29 = await exportOrders({ q: SENDER_BOUNDARY, tab: "all", from: "2026-11-29", to: "2026-11-29" });
    assert.deepEqual(day29.rows.map((r) => r.code), [CODE_D]);
    const day30 = await exportOrders({ q: SENDER_BOUNDARY, tab: "all", from: "2026-11-30", to: "2026-11-30" });
    assert.deepEqual(day30.rows.map((r) => r.code), [CODE_E]);
  });

  it("giới hạn hàng: maxRows=1 → truncated, chỉ 1 hàng", async () => {
    const r = await exportOrders({ q: SENDER, tab: "all" }, 1);
    assert.equal(r.truncated, true);
    assert.equal(r.total, 1);
    assert.equal(r.rows.length, 1);
  });

  it("CSV đơn (Ngày 53 V2): BOM + 11 cột cố định, SĐT/địa chỉ luôn gồm", async () => {
    const { rows } = await exportOrders({ q: SENDER, tab: "all" });
    const csv = buildExportOrdersCsv(rows);
    assert.ok(csv.startsWith("\uFEFF"), "thiếu BOM");
    assert.ok(
      csv.includes("Mã đơn,Thời điểm đặt,Trạng thái,Thanh toán,Người nhận,Điện thoại,Địa chỉ,Tóm tắt sản phẩm,Tiền hàng,Phí ship,Tổng tiền"),
      "thiếu tiêu đề 11 cột",
    );
    assert.ok(csv.includes(CODE_A), "thiếu đơn A");
    // Ghi chú "=2+5+cmd" không còn cột nào chứa → không xuất hiện.
    assert.ok(!csv.includes("=2+5+cmd"), "ghi chú độc hại không được xuất");
    // SĐT người đặt không phải cột xuất → không xuất hiện.
    assert.ok(!csv.includes("0900000091"), "rò SĐT người đặt");
    // SĐT người nhận + địa chỉ LUÔN gồm (Ngày 53 V2); SĐT 090... và
    // +84... đều có "'" ở đầu để Excel giữ số 0 đầu / không chạy công thức.
    assert.ok(csv.includes("'0900000092"), "thiếu SĐT người nhận 090... (hoặc chưa có ')");
    assert.ok(csv.includes("'+84900000093"), "SĐT bắt đầu + chưa bị vô hiệu");
    assert.ok(csv.includes("1 đường Xuất CSV"), "thiếu địa chỉ");
    assert.ok(csv.includes("'@địa chỉ độc"), "địa chỉ @ chưa bị vô hiệu");
    // Tóm tắt sản phẩm + tiền hàng + phí ship của đơn A (1 SP × 2).
    assert.ok(csv.includes("× 2"), "thiếu tóm tắt sản phẩm");
    // Tên người nhận độc hại "=Kẻ Tấn Công" vẫn xuất (cột cần thiết)
    // nhưng đã vô hiệu công thức.
    assert.ok(csv.includes("'=Kẻ Tấn Công"), "tên độc hại chưa bị vô hiệu");
    assert.ok(!csv.includes(",=Kẻ Tấn Công"), "công thức độc hại còn nguyên");
  });

  // Ngày 54 P1.2 — đơn có phụ phí giao > 0: cột "Phí ship" phải bằng
  // phí ship + phụ phí, để tiền hàng + phí ship = tổng tiền, vẫn 11 cột.
  // Đơn B: deliverySurcharge 5000, shippingFee 25000, total = tiền hàng + 30000.
  it("CSV đơn có phụ phí > 0: tiền hàng + phí ship = tổng tiền, đúng 11 cột", async () => {
    const { rows } = await exportOrders({ q: SENDER, tab: "all" });
    const b = rows.find((r) => r.code === CODE_B);
    assert.ok(b, "thiếu đơn B (có phụ phí)");
    assert.equal(b.subtotal + b.shippingFee, b.total, "tiền hàng + phí ship phải bằng tổng (phụ phí đã gộp vào phí ship)");
    assert.equal(b.shippingFee, 30000, "cột phí ship phải = phí ship 25000 + phụ phí 5000");
    const csv = buildExportOrdersCsv(rows);
    const line = csv.split(/\r?\n/).find((l) => l.startsWith(`${CODE_B},`));
    assert.ok(line, "thiếu dòng CSV của đơn B");
    // Tách cột có tôn trọng dấu ngoặc kép (địa chỉ/tóm tắt có thể chứa dấu phẩy).
    const cols: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (const ch of line) {
      if (ch === '"') inQuotes = !inQuotes;
      else if (ch === "," && !inQuotes) { cols.push(cur); cur = ""; }
      else cur += ch;
    }
    cols.push(cur);
    assert.equal(cols.length, 11, "dòng CSV phải đúng 11 cột");
    const csvSubtotal = Number(cols[8]);
    const csvShipping = Number(cols[9]);
    const csvTotal = Number(cols[10]);
    assert.equal(csvSubtotal + csvShipping, csvTotal, "CSV: tiền hàng + phí ship phải bằng tổng tiền");
    assert.equal(csvShipping, 30000, "CSV: cột phí ship phải = 25000 + 5000 phụ phí");
  });
});

describe("exportProducts", () => {
  it("lọc theo q, đúng 2 SP test, đủ cột", async () => {
    const { rows, total, truncated } = await exportProducts({ q: "Xuất CSV Hoa Test" });
    assert.equal(truncated, false);
    assert.equal(total, 2);
    const a = rows.find((r) => r.sku === SKU_A);
    assert.ok(a);
    assert.equal(a.isFeatured, true);
    assert.equal(a.needsReview, false);
    const b = rows.find((r) => r.sku === SKU_B);
    assert.ok(b);
    assert.equal(b.needsReview, true);
  });

  it("lọc nổi bật chỉ lấy SP gắn cờ", async () => {
    const { rows } = await exportProducts({ q: "Xuất CSV Hoa Test", featured: true });
    assert.deepEqual(rows.map((r) => r.sku), [SKU_A]);
  });

  it("giới hạn hàng: maxRows=1 → truncated", async () => {
    const r = await exportProducts({ q: "Xuất CSV Hoa Test" }, 1);
    assert.equal(r.truncated, true);
    assert.equal(r.rows.length, 1);
  });

  it("CSV SP: ảnh thành URL tuyệt đối phân tách |, trạng thái/nổi bật đúng", async () => {
    const { rows } = await exportProducts({ q: "Xuất CSV Hoa Test" });
    const csv = buildExportProductsCsv(rows, "http://localhost:3000");
    assert.ok(csv.startsWith("\uFEFF"), "thiếu BOM");
    assert.ok(csv.includes("Tên,SKU,Giá,Giá KM,Mô tả,Danh mục,Ảnh,Trạng thái,Nổi bật,Nguồn"));
    assert.ok(csv.includes("http://localhost:3000/uploads/dbexp-a.webp"), "ảnh chưa thành URL tuyệt đối");
    assert.ok(csv.includes("Đang bán"), "thiếu nhãn Đang bán");
    assert.ok(csv.includes("Chờ duyệt"), "thiếu nhãn Chờ duyệt");
  });
});

describe("writeExportAudit", () => {
  it("ghi nhật ký có số hàng + bộ lọc, không ghi PII", async () => {
    await writeExportAudit("orders", `q=có, ${AUDIT_MARKER}`, 2);
    const found = await db.settingsAudit.findMany({
      where: { key: "export:orders", newValue: { contains: AUDIT_MARKER } },
      orderBy: { id: "desc" },
      take: 1,
    });
    assert.equal(found.length, 1);
    assert.ok(found[0].newValue?.includes("2 hàng"), "thiếu số hàng");
    assert.ok(!found[0].newValue?.includes("0900000091"), "nhật ký rò SĐT");
    assert.ok(!found[0].newValue?.includes(SENDER), "nhật ký ghi tên khách");
  });

  it("ghi khoảng ngày + có/không cột liên hệ (Ngày 25 C3)", async () => {
    await writeExportAudit(
      "orders",
      `q=có, ${AUDIT_MARKER}`,
      3,
      "khoảng ngày: 2026-11-01 → 2026-11-30; gồm thông tin liên hệ: không",
    );
    const found = await db.settingsAudit.findMany({
      where: { key: "export:orders", newValue: { contains: AUDIT_MARKER } },
      orderBy: { id: "desc" },
      take: 1,
    });
    assert.equal(found.length, 1);
    assert.ok(found[0].newValue?.includes("khoảng ngày: 2026-11-01 → 2026-11-30"), "thiếu khoảng ngày");
    assert.ok(found[0].newValue?.includes("gồm thông tin liên hệ: không"), "thiếu cờ liên hệ");
  });
});

// Ngày 25 C1 — xác thực lại khi xuất đơn: mật khẩu đúng/sai + giới
// hạn thử sai (5 lần/15 phút, cùng bộ đếm đăng nhập) + mã TOTP khi
// 2FA bật. Mật khẩu test chỉ sống trong tiến trình test này
// (ADMIN_PASSWORD_HASH đặt trước khi gọi — getAdminConfig đọc env
// mỗi lần gọi); dọn bộ đếm + hàng 2FA sau mỗi ca.
describe("verifyExportReauth (Ngày 25 C1)", () => {
  const TEST_PASSWORD = "mat-khau-xuat-csv-test-25";
  const TEST_IP_HASH = createHash("sha256").update("test-export-reauth-ip").digest("hex");
  let savedHash: string | undefined;

  before(async () => {
    savedHash = process.env.ADMIN_PASSWORD_HASH;
    process.env.ADMIN_PASSWORD_HASH = await hashAdminPassword(TEST_PASSWORD);
  });
  after(async () => {
    if (savedHash === undefined) delete process.env.ADMIN_PASSWORD_HASH;
    else process.env.ADMIN_PASSWORD_HASH = savedHash;
    await db.adminLoginAttempt.deleteMany({ where: { ipHash: TEST_IP_HASH } });
    await db.rateLimitEvent.deleteMany({ where: { key: { startsWith: "totp:export:" } } });
    await db.adminTwoFactor.deleteMany({ where: { id: 1 } });
    await db.settingsAudit.deleteMany({ where: { key: { startsWith: "totp." } } });
  });

  it("mật khẩu đúng → ok (2FA đang tắt)", async () => {
    const r = await verifyExportReauth({ password: TEST_PASSWORD, ipHash: TEST_IP_HASH });
    assert.deepEqual(r, { ok: true });
  });

  it("mật khẩu sai → 401 + ghi lần sai; 5 lần sai → lần 6 trả 429", async () => {
    await db.adminLoginAttempt.deleteMany({ where: { ipHash: TEST_IP_HASH } });
    for (let i = 0; i < 5; i++) {
      const r = await verifyExportReauth({ password: `sai-${i}`, ipHash: TEST_IP_HASH });
      assert.equal(r.ok, false);
      if (!r.ok) assert.equal(r.status, 401);
    }
    const limited = await verifyExportReauth({ password: "sai-5", ipHash: TEST_IP_HASH });
    assert.equal(limited.ok, false);
    if (!limited.ok) assert.equal(limited.status, 429);
    // Dọn để ca sau không bị khóa theo.
    await db.adminLoginAttempt.deleteMany({ where: { ipHash: TEST_IP_HASH } });
    const r = await verifyExportReauth({ password: TEST_PASSWORD, ipHash: TEST_IP_HASH });
    assert.deepEqual(r, { ok: true });
  });

  it("2FA đang bật: mật khẩu đúng nhưng thiếu/sai mã → 401; mã đúng → ok", async () => {
    const secret = generateTotpSecret();
    await db.adminTwoFactor.upsert({
      where: { id: 1 },
      create: {
        id: 1,
        encryptedSecret: encryptTotpSecret(secret),
        enabledAt: new Date(),
        lastUsedStep: null,
        recoveryCodeHashes: [],
      },
      update: {
        encryptedSecret: encryptTotpSecret(secret),
        enabledAt: new Date(),
        lastUsedStep: null,
        recoveryCodeHashes: [],
      },
    });
    try {
      const noCode = await verifyExportReauth({ password: TEST_PASSWORD, ipHash: TEST_IP_HASH });
      assert.equal(noCode.ok, false);
      if (!noCode.ok) assert.equal(noCode.status, 401);
      const wrongCode = await verifyExportReauth({
        password: TEST_PASSWORD,
        totpCode: "000000",
        ipHash: TEST_IP_HASH,
      });
      assert.equal(wrongCode.ok, false);
      if (!wrongCode.ok) assert.equal(wrongCode.status, 401);
      const code = totpCodeAt(secret);
      assert.ok(code, "không sinh được mã TOTP");
      const ok = await verifyExportReauth({
        password: TEST_PASSWORD,
        totpCode: code!,
        ipHash: TEST_IP_HASH,
      });
      assert.deepEqual(ok, { ok: true });
    } finally {
      await db.adminTwoFactor.deleteMany({ where: { id: 1 } });
      await db.rateLimitEvent.deleteMany({ where: { key: { startsWith: "totp:export:" } } });
    }
  });
});
