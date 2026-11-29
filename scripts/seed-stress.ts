// Bộ dữ liệu tải cho Ngày 25 E1 (chuẩn hóa diễn tập Ngày 24).
//   npx tsx scripts/seed-stress.ts          # tạo dữ liệu tải
//   npx tsx scripts/seed-stress.ts --clean  # dọn SẠCH dữ liệu tải
// Chỉ chạy khi DATABASE_URL trỏ localhost và NODE_ENV khác production.
// Mọi dữ liệu đều GIẢ, tự sinh, gắn tiền tố nhận diện để --clean
// tìm đúng (không đụng dữ liệu thật/demo):
//   - Danh mục: slug stress-* (14 cấp 1, 3 có con = 6 con; tên dài
//     tới 60 ký tự, có hậu tố "(Kiểm thử tải)" để trang Sẵn sàng
//     nhận diện là dữ liệu thử).
//   - Sản phẩm: SKU ST-001..ST-150, tên có hậu tố "(Kiểm thử tải)".
//   - Tin/trang: slug stress-*.
//   - Đơn: người đặt "[STRESS] Kiểm thử tải", SĐT riêng từng đơn.
//   - Lô nhập CSV 500 hàng (E2): SKU ST-CSV-*, sourceName "Stress CSV 500 hàng".
// Ảnh: sinh bằng sharp (4 biến thể), đưa qua đường tải lên thật
// (disk adapter — cùng saveUpload mà admin dùng). File ảnh dùng chung
// theo băm nội dung nên --clean chỉ xóa dòng DB, KHÔNG xóa file ảnh
// (4 file nhỏ, để lại vô hại như orphan Blob Ngày 17).

import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { db } from "../src/lib/db";
import { createDiskAdapter } from "../src/lib/storage";
import { createOrder } from "../src/lib/order";
import { transitionOrder } from "../src/lib/admin/orders";
import { deliveryConfig } from "../src/config/delivery";

process.loadEnvFile(".env");

const SHOTS_DIR = path.join(process.env.HOME ?? "", "workspace/day25-shots");
const CSV_PATH = path.join(SHOTS_DIR, "stress-import-500.csv");
const ORDERS_PATH = path.join(SHOTS_DIR, "stress-orders.json");

function dbHostIsLocalhost(): boolean {
  try {
    const host = new URL((process.env.DATABASE_URL ?? "").trim()).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function makeImage(width: number, height: number, ext: "png" | "webp", seed: number): Promise<Buffer> {
  const rand = mulberry32(seed);
  const raw = Buffer.alloc(width * height * 3);
  const c1 = [Math.floor(rand() * 180) + 40, Math.floor(rand() * 180) + 40, Math.floor(rand() * 180) + 40];
  const c2 = [Math.floor(rand() * 180) + 40, Math.floor(rand() * 180) + 40, Math.floor(rand() * 180) + 40];
  for (let y = 0; y < height; y++) {
    const t = y / Math.max(1, height - 1);
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      for (let ch = 0; ch < 3; ch++) {
        const base = c1[ch] + (c2[ch] - c1[ch]) * t;
        raw[i + ch] = Math.max(0, Math.min(255, Math.round(base + (rand() - 0.5) * 24)));
      }
    }
  }
  const img = sharp(raw, { raw: { width, height, channels: 3 } });
  return ext === "png" ? img.png().toBuffer() : img.webp({ quality: 82 }).toBuffer();
}

// 14 danh mục cấp 1 (tên dài tới 60 ký tự) — 3 danh mục có con.
// sortOrder bắt đầu ở 100 để đứng sau 4 danh mục thật (0..3): thanh
// menu hiện 4 danh mục thật + 2 danh mục tải đầu tiên.
const CATEGORIES: Array<{ name: string; slug: string; parentSlug: string | null }> = [
  { name: "Hoa Sinh Nhật Cao Cấp Giao Nhanh Trong Ngày (Kiểm thử tải)", slug: "stress-hoa-sinh-nhat", parentSlug: null },
  { name: "Hoa Sinh Nhật Cao Cấp Kèm Thiệp Viết Tay (Kiểm thử tải)", slug: "stress-hoa-sinh-nhat-cao-cap", parentSlug: "stress-hoa-sinh-nhat" },
  { name: "Hoa Sinh Nhật Mini Giá Tốt Cho Học Sinh (Kiểm thử tải)", slug: "stress-hoa-sinh-nhat-mini", parentSlug: "stress-hoa-sinh-nhat" },
  { name: "Hoa Khai Trương Kệ Đứng Sang Trọng Mừng Khai Trương (Kiểm thử tải)", slug: "stress-hoa-khai-truong", parentSlug: null },
  { name: "Kệ Hoa Khai Trương Hai Tầng Hoa Tươi Nhập Khẩu (Kiểm thử tải)", slug: "stress-ke-hoa-khai-truong", parentSlug: "stress-hoa-khai-truong" },
  { name: "Hoa Cưới Cầm Tay Cô Dâu Phong Cách Hàn Quốc (Kiểm thử tải)", slug: "stress-hoa-cuoi", parentSlug: null },
  { name: "Hoa Chia Buồn Vòng Hoa Tang Lễ Trang Nghiêm (Kiểm thử tải)", slug: "stress-hoa-chia-buon", parentSlug: null },
  { name: "Giỏ Quà Trái Cây Nhập Khẩu Biếu Tặng Đối Tác (Kiểm thử tải)", slug: "stress-gio-qua-trai-cay", parentSlug: null },
  { name: "Hoa Lan Hồ Điệp Chậu Sứ Cao Cấp Chưng Tết (Kiểm thử tải)", slug: "stress-hoa-lan-ho-diep", parentSlug: null },
  { name: "Hoa Chúc Mừng Tốt Nghiệp Thăng Chức Tân Gia (Kiểm thử tải)", slug: "stress-hoa-chuc-mung", parentSlug: null },
  { name: "Hoa Hồng Đỏ Tình Yêu Ngày Lễ Valentine 14/2 (Kiểm thử tải)", slug: "stress-hoa-hong-do", parentSlug: null },
  { name: "Hoa Hướng Dương Rực Rỡ Tặng Thầy Cô Ngày 20/11 (Kiểm thử tải)", slug: "stress-hoa-huong-duong", parentSlug: null },
  { name: "Hoa Tulip Hà Lan Nhập Khẩu Theo Mùa Xuân (Kiểm thử tải)", slug: "stress-hoa-tulip", parentSlug: null },
  { name: "Hộp Quà Trái Cây Theo Mùa Giao Tận Nơi Nội Thành (Kiểm thử tải)", slug: "stress-hop-trai-cay", parentSlug: null },
  { name: "Hoa Cẩm Chướng Tươi Lâu Màu Pastel Nhẹ Nhàng (Kiểm thử tải)", slug: "stress-hoa-cam-chuong", parentSlug: null },
  { name: "Hoa Mẫu Đơn Quý Phái Nhập Khẩu Hoa Tươi Mỗi Ngày (Kiểm thử tải)", slug: "stress-hoa-mau-don", parentSlug: null },
  { name: "Hoa Ly Trắng Tinh Khôi Thơm Nhẹ Dịu Dàng (Kiểm thử tải)", slug: "stress-hoa-ly", parentSlug: null },
  { name: "Giỏ Hoa Quả Sạch Tặng Người Ốm Thăm Bệnh Viện (Kiểm thử tải)", slug: "stress-gio-hoa-qua", parentSlug: null },
  { name: "Lan Hồ Điệp Vàng Tài Lộc Khai Trương Cửa Hàng (Kiểm thử tải)", slug: "stress-lan-vang", parentSlug: null },
  { name: "Hoa Sen Trắng Thanh Tịnh Cúng Lễ Chùa Tháng Bảy (Kiểm thử tải)", slug: "stress-hoa-sen", parentSlug: null },
];

const KINDS = ["Bó", "Giỏ", "Lẵng", "Hộp"];
const FLOWERS = ["Hoa Hồng", "Hoa Lan", "Hoa Tulip", "Hoa Cúc", "Hoa Hướng Dương", "Hoa Sen", "Hoa Ly", "Hoa Đồng Tiền", "Hoa Cẩm Chướng", "Hoa Mẫu Đơn"];
const COLORS = ["Đỏ", "Vàng", "Hồng", "Trắng", "Tím", "Cam", "Pastel", "Xanh"];
const STYLES = ["Cổ Điển", "Hiện Đại", "Sang Trọng", "Mini", "Cao Cấp", "Nhẹ Nhàng"];

function productNames(): string[] {
  const names = new Set<string>();
  for (const kind of KINDS) {
    for (const flower of FLOWERS) {
      for (const color of COLORS) {
        for (const style of STYLES) {
          if (names.size >= 150) return [...names];
          names.add(`${kind} ${flower} ${color} ${style} (Kiểm thử tải)`);
        }
      }
    }
  }
  return [...names];
}

const SENDER_NAME = "[STRESS] Kiểm thử tải";
const ORDER_COUNT = 60;

function vnTomorrow(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: deliveryConfig.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(tomorrow);
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

async function seed(): Promise<void> {
  const existing = await db.product.findFirst({ where: { sku: { startsWith: "ST-" } } });
  if (existing) {
    console.error("[seed-stress] Đã có dữ liệu tải (SKU ST-*) — chạy --clean trước rồi seed lại.");
    process.exitCode = 1;
    return;
  }

  // 1. Ảnh: 4 biến thể qua đường tải lên thật (disk adapter).
  const adapter = createDiskAdapter();
  const variants: Array<{ width: number; height: number; ext: "png" | "webp"; seed: number }> = [
    { width: 800, height: 800, ext: "png", seed: 5101 },
    { width: 600, height: 600, ext: "webp", seed: 5102 },
    { width: 600, height: 900, ext: "png", seed: 5103 },
    { width: 900, height: 600, ext: "webp", seed: 5104 },
  ];
  const pool: string[] = [];
  for (const v of variants) {
    const buf = await makeImage(v.width, v.height, v.ext, v.seed);
    pool.push(await adapter.save(buf, v.ext));
  }
  console.log(`[seed-stress] Ảnh: ${pool.length} biến thể qua đường tải lên thật.`);

  // 2. Danh mục: 14 cấp 1 (3 có con) = 20 danh mục, sortOrder 100+.
  const catIds = new Map<string, number>();
  for (let i = 0; i < CATEGORIES.length; i++) {
    const c = CATEGORIES[i];
    const created = await db.category.create({
      data: {
        name: c.name,
        slug: c.slug,
        parentId: c.parentSlug ? catIds.get(c.parentSlug) ?? null : null,
        sortOrder: 100 + i,
        isFeatured: false,
      },
    });
    catIds.set(c.slug, created.id);
  }
  const l1Ids = CATEGORIES.filter((c) => c.parentSlug === null).map((c) => catIds.get(c.slug)!);
  console.log(`[seed-stress] Danh mục: ${CATEGORIES.length} (14 cấp 1, 6 con).`);

  // 3. Sản phẩm: 150 — ảnh 0/1/2/1, hết hàng/sale/ẩn/chờ duyệt/nổi bật theo chỉ số.
  const names = productNames();
  const counts = { noImage: 0, oneImage: 0, twoImages: 0, outOfStock: 0, sale: 0, hidden: 0, pending: 0, featured: 0 };
  for (let i = 0; i < 150; i++) {
    const imageCount = [0, 1, 2, 1][i % 4];
    const images: string[] = [];
    for (let k = 0; k < imageCount; k++) images.push(pool[(i + k) % pool.length]);
    const price = Math.floor((120000 + ((i * 97000) % 1800000)) / 1000) * 1000;
    const isSale = i % 4 === 1;
    const salePrice = isSale ? Math.round((price * 0.85) / 1000) * 1000 : null;
    const data = {
      name: names[i],
      slug: `stress-sp-${String(i + 1).padStart(3, "0")}`,
      sku: `ST-${String(i + 1).padStart(3, "0")}`,
      categoryId: l1Ids[i % l1Ids.length],
      price,
      salePrice,
      description: `Mô tả tải ${i + 1}: bó hoa tươi được bó tay trong ngày, giao nhanh trong 2 giờ nội thành.`,
      images,
      isActive: i % 10 !== 1,
      inStock: i % 10 !== 0,
      needsReview: i % 10 === 2,
      isFeatured: i % 7 === 0,
      sortOrder: i,
      source: "manual",
    };
    if (imageCount === 0) counts.noImage += 1;
    if (imageCount === 1) counts.oneImage += 1;
    if (imageCount === 2) counts.twoImages += 1;
    if (!data.inStock) counts.outOfStock += 1;
    if (isSale) counts.sale += 1;
    if (!data.isActive) counts.hidden += 1;
    if (data.needsReview) counts.pending += 1;
    if (data.isFeatured) counts.featured += 1;
    await db.product.create({ data });
  }
  console.log(`[seed-stress] Sản phẩm: 150 (0 ảnh ${counts.noImage}, 1 ảnh ${counts.oneImage}, 2 ảnh ${counts.twoImages}; hết hàng ${counts.outOfStock}, sale ${counts.sale}, ẩn ${counts.hidden}, chờ duyệt ${counts.pending}, nổi bật ${counts.featured}).`);

  // 4. Tin tức: 30 (20 xuất bản, 5 nháp, 5 hẹn giờ). Trang tĩnh: 5.
  for (let i = 0; i < 30; i++) {
    const status = i < 20 ? "published" : i < 25 ? "draft" : "scheduled";
    const daysOffset = status === "scheduled" ? 7 : -(30 - i);
    const publishedAt = new Date(Date.now() + daysOffset * 24 * 60 * 60 * 1000);
    await db.newsArticle.create({
      data: {
        slug: `stress-tin-${String(i + 1).padStart(2, "0")}`,
        title: `Cách chọn hoa phù hợp ${i + 1} (Kiểm thử tải)`,
        excerpt: `Bài tin tải ${i + 1}: hướng dẫn chọn hoa tươi theo dịp.`,
        content: `# Bài tin tải ${i + 1}\n\nNội dung giả cho kiểm thử tải — chọn hoa tươi theo dịp, bảo quản hoa được lâu.`,
        isPublished: status === "published",
        publishedAt,
      },
    });
  }
  const pages = ["chinh-sach-giao-hang", "chinh-sach-doi-tra", "gioi-thieu", "huong-dan-chon-hoa", "cau-hoi-thuong-gap"];
  for (const slug of pages) {
    await db.page.create({
      data: {
        slug: `stress-${slug}`,
        title: `Trang tải ${slug} (Kiểm thử tải)`,
        content: `# Trang tải ${slug}\n\nNội dung giả cho kiểm thử tải.`,
        isPublished: true,
      },
    });
  }
  console.log("[seed-stress] Tin: 30 (20 xuất bản, 5 nháp, 5 hẹn giờ). Trang tĩnh: 5.");

  // 5. Đơn: 60 qua đúng hàm createOrder (giỏ thật), toàn COD.
  const products = await db.product.findMany({
    where: { isActive: true, needsReview: false, inStock: true, sku: { startsWith: "ST-" } },
    select: { id: true },
    orderBy: { id: "asc" },
    take: 12,
  });
  const zones = await db.shippingZone.findMany({
    where: { isActive: true },
    select: { id: true },
    orderBy: { id: "asc" },
  });
  const deliveryDate = vnTomorrow();
  const slots = deliveryConfig.slots.map((s) => s.label);
  const codes: string[] = [];
  const start = performance.now();
  for (let i = 0; i < ORDER_COUNT; i++) {
    const product = products[i % products.length];
    const zone = zones[i % zones.length];
    const cart = await db.cart.create({
      data: {
        token: randomBytes(16).toString("hex"),
        status: "ACTIVE",
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        items: { create: [{ productId: product.id, quantity: 1 + (i % 2) }] },
      },
    });
    const order = await createOrder({
      cartId: cart.id,
      senderName: SENDER_NAME,
      senderPhone: `0901${String(200000 + i)}`,
      senderEmail: null,
      receiverName: SENDER_NAME,
      receiverPhone: `0902${String(200000 + i)}`,
      address: "123 Đường Kiểm Thử Tải, Phường Kiểm Thử",
      zoneId: zone.id,
      deliveryMethod: "SCHEDULED",
      deliveryDate,
      deliverySlot: slots[i % slots.length],
      cardMessage: null,
      note: null,
      paymentMethod: "COD",
    });
    codes.push(order.code);
  }
  console.log(`[seed-stress] Đơn: ${codes.length} NEW trong ${((performance.now() - start) / 1000).toFixed(1)} s.`);
  let confirmed = 0;
  let delivering = 0;
  for (let i = 0; i < 15; i++) {
    const r1 = await transitionOrder(codes[i], "CONFIRMED", "NEW");
    if (!r1.ok) continue;
    confirmed += 1;
    if (i >= 10) {
      const r2 = await transitionOrder(codes[i], "DELIVERING", "CONFIRMED");
      if (r2.ok) delivering += 1;
    }
  }
  console.log(`[seed-stress] Trạng thái đơn: NEW ${ORDER_COUNT - confirmed}, CONFIRMED ${confirmed - delivering}, DELIVERING ${delivering}.`);
  await writeFile(ORDERS_PATH, JSON.stringify({ senderName: SENDER_NAME, codes }, null, 2), "utf8");

  // 6. CSV 500 hàng cho E2 (nhập qua bộ nhập thật; ảnh để trống).
  const catSlugs = CATEGORIES.filter((c) => c.parentSlug === null).map((c) => c.slug);
  const lines = ["name,sku,price,category,images"];
  for (let i = 0; i < 500; i++) {
    const name = `Bó Hoa Tải CSV ${i + 1} (Kiểm thử tải)`;
    const sku = `ST-CSV-${String(i + 1).padStart(3, "0")}`;
    const price = 150000 + ((i * 13000) % 1500000);
    lines.push([csvEscape(name), sku, String(price), catSlugs[i % catSlugs.length], ""].join(","));
  }
  await writeFile(CSV_PATH, lines.join("\n") + "\n", "utf8");
  console.log(`[seed-stress] CSV: ${CSV_PATH} (500 hàng, SKU ST-CSV-*).`);
  console.log("[seed-stress] XONG.");
}

async function clean(): Promise<void> {
  // Đơn tải (+ event, item, giỏ) — xóa theo tên người đặt.
  const orders = await db.order.findMany({
    where: { senderName: { startsWith: "[STRESS]" } },
    select: { id: true },
  });
  const orderIds = orders.map((o) => o.id);
  if (orderIds.length > 0) {
    await db.orderEvent.deleteMany({ where: { orderId: { in: orderIds } } });
    await db.orderItem.deleteMany({ where: { orderId: { in: orderIds } } });
    const carts = await db.cart.findMany({ where: { items: { some: { product: { sku: { startsWith: "ST-" } } } } }, select: { id: true } });
    // Chỉ xóa giỏ của đơn tải: giỏ đã CONVERTED khi tạo đơn — tìm qua order không còn cartId; giỏ ACTIVE còn sót (nếu tạo đơn lỗi giữa chừng) thì xóa theo SP tải.
    await db.cartItem.deleteMany({ where: { cartId: { in: carts.map((c) => c.id) } } });
    await db.cart.deleteMany({ where: { id: { in: carts.map((c) => c.id) } } });
    await db.order.deleteMany({ where: { id: { in: orderIds } } });
    console.log(`[seed-stress] Đã xóa ${orderIds.length} đơn tải.`);
  }
  // Lô nhập tải (E2): sản phẩm ST-CSV-* + batch.
  const csvProducts = await db.product.findMany({
    where: { sku: { startsWith: "ST-CSV-" } },
    select: { id: true },
  });
  if (csvProducts.length > 0) {
    await db.product.deleteMany({ where: { id: { in: csvProducts.map((p) => p.id) } } });
    console.log(`[seed-stress] Đã xóa ${csvProducts.length} sản phẩm nhập CSV.`);
  }
  const batches = await db.importBatch.findMany({
    where: { sourceName: { startsWith: "Stress" } },
    select: { id: true },
  });
  if (batches.length > 0) {
    await db.importRow.deleteMany({ where: { batchId: { in: batches.map((b) => b.id) } } });
    await db.importBatch.deleteMany({ where: { id: { in: batches.map((b) => b.id) } } });
    console.log(`[seed-stress] Đã xóa ${batches.length} lô nhập tải.`);
  }
  // Sản phẩm tải.
  const products = await db.product.findMany({ where: { sku: { startsWith: "ST-" } }, select: { id: true } });
  if (products.length > 0) {
    await db.product.deleteMany({ where: { id: { in: products.map((p) => p.id) } } });
    console.log(`[seed-stress] Đã xóa ${products.length} sản phẩm tải.`);
  }
  const audit = await db.settingsAudit.deleteMany({ where: { key: { startsWith: "product:ST-" } } });
  if (audit.count > 0) console.log(`[seed-stress] Đã xóa ${audit.count} dòng nhật ký SP tải.`);
  // Danh mục tải (con trước, cha sau).
  const cats = await db.category.findMany({ where: { slug: { startsWith: "stress-" } }, select: { id: true, parentId: true } });
  const children = cats.filter((c) => c.parentId !== null);
  const parents = cats.filter((c) => c.parentId === null);
  if (children.length > 0) await db.category.deleteMany({ where: { id: { in: children.map((c) => c.id) } } });
  if (parents.length > 0) await db.category.deleteMany({ where: { id: { in: parents.map((c) => c.id) } } });
  if (cats.length > 0) console.log(`[seed-stress] Đã xóa ${cats.length} danh mục tải.`);
  const news = await db.newsArticle.deleteMany({ where: { slug: { startsWith: "stress-" } } });
  if (news.count > 0) console.log(`[seed-stress] Đã xóa ${news.count} bài tin tải.`);
  const pages = await db.page.deleteMany({ where: { slug: { startsWith: "stress-" } } });
  if (pages.count > 0) console.log(`[seed-stress] Đã xóa ${pages.count} trang tĩnh tải.`);
  console.log("[seed-stress] Dọn xong.");
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    console.error("[seed-stress] Từ chối chạy khi NODE_ENV=production.");
    process.exitCode = 1;
    return;
  }
  if (!dbHostIsLocalhost()) {
    console.error("[seed-stress] Từ chối chạy: DATABASE_URL không phải localhost.");
    process.exitCode = 1;
    return;
  }
  if (process.argv.includes("--clean")) await clean();
  else await seed();
}

main()
  .catch((error) => {
    console.error("[seed-stress] LỖI:", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
