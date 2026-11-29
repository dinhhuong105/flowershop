// Bộ dữ liệu giả quy mô thật cho diễn tập Ngày 24 B1.
//   npx tsx scripts/rehearsal-seed.ts            # tạo dữ liệu diễn tập
//   npx tsx scripts/rehearsal-seed.ts --delete   # dọn SẠCH dữ liệu diễn tập
// Chỉ chạy khi DATABASE_URL trỏ localhost và NODE_ENV khác production.
// Mọi dữ liệu đều GIẢ, tự sinh, gắn tiền tố nhận diện để --delete
// tìm đúng (không đụng dữ liệu thật/demo):
//   - Sản phẩm: SKU RH-001..RH-080 (nhập trực tiếp) + RH-CSV-* (nhập CSV ở B4)
//   - Danh mục/tin/trang: slug rehearsal-*
//   - Khu vực: tên "Khu vực diễn tập N"
//   - Đơn diễn tập (B4): người đặt tên "Nguyễn Diễn Tập"
//   - Lô nhập diễn tập (B4): sourceName "Diễn tập CSV 80 hàng"
// Ảnh sản phẩm sinh bằng sharp (tự sinh, không bên thứ ba) và đưa
// qua đường tải lên thật (disk adapter — cùng saveUpload mà admin
// dùng). Bộ CSV 80 hàng + ảnh cho máy chủ ảnh giả được sinh ra
// ~/workspace/day24-shots/rehearsal/ để B4 diễn tập đường nhập.
//
// LƯU Ý: form admin giới hạn tối đa 6 ảnh/sản phẩm (Ngày 17 S5),
// nhưng đặc tả B1 yêu cầu thử 8 ảnh — seed ghi thẳng DB để thử
// gallery với 8 ảnh theo đặc tả (xem báo cáo Ngày 24 B5).

import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { db } from "../src/lib/db";
import { createDiskAdapter } from "../src/lib/storage";

process.loadEnvFile(".env");

const SHOTS_DIR = path.join(process.env.HOME ?? "", "workspace/day24-shots/rehearsal");
const CSV_IMAGE_DIR = path.join(SHOTS_DIR, "csv-images");
const CSV_PATH = path.join(SHOTS_DIR, "import-80.csv");
const MANIFEST_PATH = path.join(SHOTS_DIR, "rehearsal-manifest.json");
const ORDERS_PATH = path.join(SHOTS_DIR, "orders.json");
const IMAGE_SERVER_PORT = 18777;

function dbHostIsLocalhost(): boolean {
  try {
    const host = new URL((process.env.DATABASE_URL ?? "").trim()).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

// PRNG có seed — ảnh sinh lại giống hệt nhau (adapter dedup theo
// hash nội dung nên chạy lại seed không tạo file rác mới).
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

type ImageVariant = {
  key: string;
  width: number;
  height: number;
  ext: "png" | "webp";
  noisy: boolean;
};

// 16 biến thể: vuông/dọc/ngang, PNG/WebP, nhỏ/vừa/rất lớn (≤ 2 MB).
const IMAGE_VARIANTS: ImageVariant[] = [
  { key: "vuong-800", width: 800, height: 800, ext: "png", noisy: false },
  { key: "vuong-600", width: 600, height: 600, ext: "webp", noisy: false },
  { key: "vuong-500", width: 500, height: 500, ext: "png", noisy: false },
  { key: "vuong-400", width: 400, height: 400, ext: "webp", noisy: false },
  { key: "doc-600x900", width: 600, height: 900, ext: "png", noisy: false },
  { key: "doc-500x750", width: 500, height: 750, ext: "webp", noisy: false },
  { key: "doc-700x1000", width: 700, height: 1000, ext: "png", noisy: false },
  { key: "doc-450x675", width: 450, height: 675, ext: "webp", noisy: false },
  { key: "ngang-900x600", width: 900, height: 600, ext: "png", noisy: false },
  { key: "ngang-1000x700", width: 1000, height: 700, ext: "webp", noisy: false },
  { key: "ngang-800x500", width: 800, height: 500, ext: "png", noisy: false },
  { key: "ngang-750x500", width: 750, height: 500, ext: "webp", noisy: false },
  // Rất lớn: nhiễu ngẫu nhiên nên file to (PNG ~1,6 MB, vẫn ≤ 2 MB).
  { key: "lon-doc-600x900", width: 600, height: 900, ext: "png", noisy: true },
  { key: "lon-vuong-800", width: 800, height: 800, ext: "webp", noisy: true },
  { key: "nho-200", width: 200, height: 200, ext: "png", noisy: false },
  { key: "nho-150", width: 150, height: 150, ext: "webp", noisy: false },
];

async function makeImage(v: ImageVariant, seed: number): Promise<Buffer> {
  const rand = mulberry32(seed);
  const { width, height } = v;
  const raw = Buffer.alloc(width * height * 3);
  const c1 = [Math.floor(rand() * 180) + 40, Math.floor(rand() * 180) + 40, Math.floor(rand() * 180) + 40];
  const c2 = [Math.floor(rand() * 180) + 40, Math.floor(rand() * 180) + 40, Math.floor(rand() * 180) + 40];
  for (let y = 0; y < height; y++) {
    const t = y / Math.max(1, height - 1);
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      for (let ch = 0; ch < 3; ch++) {
        const base = c1[ch] + (c2[ch] - c1[ch]) * t;
        const noise = v.noisy ? (rand() - 0.5) * 220 : (rand() - 0.5) * 24;
        raw[i + ch] = Math.max(0, Math.min(255, Math.round(base + noise)));
      }
    }
  }
  const img = sharp(raw, { raw: { width, height, channels: 3 } });
  return v.ext === "png" ? img.png().toBuffer() : img.webp({ quality: 82 }).toBuffer();
}

// ---------- dữ liệu giả ----------

const CATEGORIES: Array<{ name: string; slug: string; parentSlug: string | null; featured: boolean }> = [
  { name: "Hoa sinh nhật (Diễn tập)", slug: "rehearsal-hoa-sinh-nhat", parentSlug: null, featured: true },
  { name: "Hoa sinh nhật cao cấp (Diễn tập)", slug: "rehearsal-hoa-sinh-nhat-cao-cap", parentSlug: "rehearsal-hoa-sinh-nhat", featured: false },
  { name: "Hoa sinh nhật mini (Diễn tập)", slug: "rehearsal-hoa-sinh-nhat-mini", parentSlug: "rehearsal-hoa-sinh-nhat", featured: false },
  { name: "Hoa khai trương (Diễn tập)", slug: "rehearsal-hoa-khai-truong", parentSlug: null, featured: false },
  { name: "Kệ hoa khai trương (Diễn tập)", slug: "rehearsal-ke-hoa-khai-truong", parentSlug: "rehearsal-hoa-khai-truong", featured: false },
  { name: "Hoa cưới (Diễn tập)", slug: "rehearsal-hoa-cuoi", parentSlug: null, featured: true },
  { name: "Hoa chia buồn (Diễn tập)", slug: "rehearsal-hoa-chia-buon", parentSlug: null, featured: false },
  { name: "Giỏ quà trái cây (Diễn tập)", slug: "rehearsal-gio-qua-trai-cay", parentSlug: null, featured: false },
  { name: "Hoa lan hồ điệp (Diễn tập)", slug: "rehearsal-hoa-lan-ho-diep", parentSlug: null, featured: false },
  { name: "Hoa chúc mừng (Diễn tập)", slug: "rehearsal-hoa-chuc-mung", parentSlug: null, featured: false },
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
          if (names.size >= 79) return [...names];
          names.add(`${kind} ${flower} ${color} ${style} (Diễn Tập)`);
        }
      }
    }
  }
  return [...names];
}

function longName160(): string {
  const base =
    "Bó Hoa Hồng Đỏ Nhung Cao Cấp Kèm Thiệp Chúc Mừng Sinh Nhật Viết Tay Hộp Quà Sang Trọng Giao Nhanh Trong Ngày";
  let name = base;
  while (name.length < 160) name += " Hoa Tươi";
  return name.slice(0, 160);
}

const NEWS: Array<{ slug: string; title: string; status: "published" | "draft" | "scheduled"; daysOffset: number }> = [
  { slug: "rehearsal-tin-01", title: "Cách chọn hoa sinh nhật phù hợp (Diễn tập)", status: "published", daysOffset: -10 },
  { slug: "rehearsal-tin-02", title: "Hoa khai trương nên tặng loại nào (Diễn tập)", status: "published", daysOffset: -9 },
  { slug: "rehearsal-tin-03", title: "Bảo quản hoa tươi được lâu (Diễn tập)", status: "published", daysOffset: -8 },
  { slug: "rehearsal-tin-04", title: "Ý nghĩa các màu hoa hồng (Diễn tập)", status: "published", daysOffset: -7 },
  { slug: "rehearsal-tin-05", title: "Hoa cưới mùa thu 2026 (Diễn tập)", status: "published", daysOffset: -6 },
  { slug: "rehearsal-tin-06", title: "Giỏ quà trái cây tặng đối tác (Diễn tập)", status: "published", daysOffset: -5 },
  { slug: "rehearsal-tin-07", title: "Hoa lan hồ điệp chưng Tết (Diễn tập)", status: "published", daysOffset: -4 },
  { slug: "rehearsal-tin-08", title: "Nháp: bài chưa xong (Diễn tập)", status: "draft", daysOffset: 0 },
  { slug: "rehearsal-tin-09", title: "Nháp: ghi chú nội bộ (Diễn tập)", status: "draft", daysOffset: 0 },
  { slug: "rehearsal-tin-10", title: "Hẹn giờ: bài ra mắt tuần sau (Diễn tập)", status: "scheduled", daysOffset: 7 },
  { slug: "rehearsal-tin-11", title: "Mẹo cắm hoa tại nhà (Diễn tập)", status: "published", daysOffset: -2 },
  { slug: "rehearsal-tin-12", title: "Hoa theo tháng sinh (Diễn tập)", status: "published", daysOffset: -1 },
];

const PAGES: Array<{ slug: string; title: string }> = [
  { slug: "rehearsal-chinh-sach-doi-tra", title: "Chính sách đổi trả (Diễn tập)" },
  { slug: "rehearsal-giao-hang", title: "Chính sách giao hàng (Diễn tập)" },
  { slug: "rehearsal-bao-mat", title: "Chính sách bảo mật (Diễn tập)" },
  { slug: "rehearsal-dieu-khoan", title: "Điều khoản sử dụng (Diễn tập)" },
];

const ZONES = [
  { name: "Khu vực diễn tập 1", fee: 15000 },
  { name: "Khu vực diễn tập 2", fee: 25000 },
  { name: "Khu vực diễn tập 3", fee: 35000 },
  { name: "Khu vực diễn tập 4", fee: 50000 },
  { name: "Khu vực diễn tập 5", fee: 70000 },
];

// 6 hàng lỗi cố ý trong bộ CSV (B4 kiểm đường nhập xử lý lỗi):
// hàng 5 thiếu giá; 12 trùng SKU với hàng 11; 20 giá âm; 33 ảnh URL
// hỏng; 47 danh mục không có trong mapping; 60 thiếu tên.
const CSV_BAD_ROWS: Record<number, string> = {
  5: "thiếu giá",
  12: "trùng SKU với hàng 11",
  20: "giá âm",
  33: "ảnh URL hỏng",
  47: "danh mục không có trong mapping",
  60: "thiếu tên",
};

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

async function seed(): Promise<void> {
  const existing = await db.product.findFirst({ where: { sku: { startsWith: "RH-" } } });
  if (existing) {
    console.error("[rehearsal-seed] Đã có dữ liệu diễn tập (SKU RH-*) — chạy --delete trước rồi seed lại.");
    process.exitCode = 1;
    return;
  }

  // 1. Ảnh: sinh 16 biến thể, đưa qua đường tải lên thật (disk adapter).
  const adapter = createDiskAdapter();
  const pool: Array<{ url: string; bytes: number; variant: string }> = [];
  for (let i = 0; i < IMAGE_VARIANTS.length; i++) {
    const v = IMAGE_VARIANTS[i];
    const buf = await makeImage(v, 1000 + i * 77);
    if (buf.length > 2 * 1024 * 1024) {
      throw new Error(`[rehearsal-seed] Ảnh ${v.key} vượt 2 MB (${buf.length} byte) — giảm kích thước.`);
    }
    const url = await adapter.save(buf, v.ext);
    pool.push({ url, bytes: buf.length, variant: `${v.key} ${v.width}x${v.height} ${v.ext}` });
  }
  console.log(`[rehearsal-seed] Ảnh: ${pool.length} biến thể qua đường tải lên thật (lớn nhất ${Math.max(...pool.map((p) => p.bytes))} byte).`);

  // 2. Danh mục: 6 cấp 1 (2 có con) = 10 danh mục.
  const catIds = new Map<string, number>();
  for (const c of CATEGORIES) {
    const created = await db.category.create({
      data: {
        name: c.name,
        slug: c.slug,
        parentId: c.parentSlug ? catIds.get(c.parentSlug) ?? null : null,
        sortOrder: catIds.size,
        isFeatured: c.featured,
      },
    });
    catIds.set(c.slug, created.id);
  }
  const catIdList = [...catIds.values()];

  // 3. Sản phẩm: 80 — phân bổ ảnh 0/1/3/8, hết hàng/sale/ẩn/chờ
  // duyệt/nổi bật theo chỉ số (xác định, lặp lại được).
  const names = productNames();
  const longName = longName160();
  if (longName.length !== 160) throw new Error(`[rehearsal-seed] Tên dài phải đúng 160 ký tự, hiện ${longName.length}.`);
  const counts = { noImage: 0, oneImage: 0, threeImages: 0, eightImages: 0, outOfStock: 0, sale: 0, hidden: 0, pending: 0, featured: 0 };
  for (let i = 0; i < 80; i++) {
    const imageCount = [0, 1, 3, 8][i % 4];
    const images: string[] = [];
    for (let k = 0; k < imageCount; k++) {
      images.push(pool[(i * 3 + k) % pool.length].url);
    }
    const price = Math.floor((150000 + ((i * 137000) % 1800000)) / 1000) * 1000;
    const isSale = i % 4 === 1;
    const salePrice = isSale ? Math.round((price * 0.8) / 1000) * 1000 : null;
    const name = i === 0 ? longName : names[i - 1];
    const description =
      i % 3 === 0
        ? `Mô tả diễn tập ${i + 1} — dòng 1: bó hoa tươi được bó tay trong ngày.\nDòng 2: giao nhanh trong 2 giờ nội thành.\nDòng 3: kèm thiệp chúc mừng viết tay miễn phí.`
        : `Mô tả diễn tập ${i + 1}: bó hoa tươi được bó tay trong ngày, giao nhanh trong 2 giờ nội thành.`;
    const data = {
      // Phân bổ theo khối 8 SP liên tiếp/danh mục (KHÔNG dùng i % 10:
      // i % 10 trùng chu kỳ với cờ ẩn/chờ duyệt/sale nên một danh mục
      // sẽ toàn SP ẩn hoặc toàn SP chờ duyệt).
      categoryId: catIdList[Math.floor(i / 8)],
      name,
      slug: `rehearsal-sp-${String(i + 1).padStart(3, "0")}`,
      sku: `RH-${String(i + 1).padStart(3, "0")}`,
      description,
      price,
      salePrice,
      images,
      tags: ["dien-tap", "hoa-tuoi"],
      sortOrder: i,
      isActive: i % 10 !== 1,
      inStock: i % 10 !== 0,
      isFastDelivery: i % 5 === 0,
      isFeatured: i % 7 === 0,
      needsReview: i % 10 === 2,
      source: "manual" as const,
    };
    await db.product.create({ data });
    if (imageCount === 0) counts.noImage++;
    if (imageCount === 1) counts.oneImage++;
    if (imageCount === 3) counts.threeImages++;
    if (imageCount === 8) counts.eightImages++;
    if (!data.inStock) counts.outOfStock++;
    if (isSale) counts.sale++;
    if (!data.isActive) counts.hidden++;
    if (data.needsReview) counts.pending++;
    if (data.isFeatured) counts.featured++;
  }
  console.log(`[rehearsal-seed] Sản phẩm: 80 (0 ảnh ${counts.noImage}, 1 ảnh ${counts.oneImage}, 3 ảnh ${counts.threeImages}, 8 ảnh ${counts.eightImages}; hết hàng ${counts.outOfStock}, sale ${counts.sale}, ẩn ${counts.hidden}, chờ duyệt ${counts.pending}, nổi bật ${counts.featured}; tên dài 160 ký tự ở RH-001).`);

  // 4. Tin tức: 12 (9 đã xuất bản, 2 nháp, 1 hẹn giờ).
  const now = Date.now();
  for (const n of NEWS) {
    const isPublished = n.status !== "draft";
    await db.newsArticle.create({
      data: {
        slug: n.slug,
        title: n.title,
        excerpt: `Tóm tắt giả cho bài "${n.title}".`,
        content: `# ${n.title}\n\nNội dung giả phục vụ diễn tập Ngày 24 B1. Đoạn 1: hoa tươi mỗi ngày.\n\nĐoạn 2: cách chăm sóc và bảo quản.\n\nĐoạn 3: liên hệ shop để được tư vấn thêm.`,
        isPublished,
        publishedAt: n.status === "scheduled" ? new Date(now + 7 * 24 * 3600_000) : new Date(now + n.daysOffset * 24 * 3600_000),
      },
    });
  }

  // 5. Trang tĩnh: 4, đã xuất bản.
  for (const p of PAGES) {
    await db.page.create({
      data: {
        slug: p.slug,
        title: p.title,
        content: `# ${p.title}\n\nNội dung giả phục vụ diễn tập Ngày 24 B1.\n\n- Điều 1: nội dung minh họa.\n- Điều 2: không phải chính sách thật.\n\nLiên hệ shop để biết thêm.`,
        isPublished: true,
      },
    });
  }

  // 6. Khu vực: 5.
  for (let i = 0; i < ZONES.length; i++) {
    await db.shippingZone.create({
      data: { name: ZONES[i].name, fee: ZONES[i].fee, sortOrder: i + 1, isActive: true },
    });
  }
  console.log("[rehearsal-seed] Tin: 12 (9 xuất bản, 2 nháp, 1 hẹn giờ). Trang tĩnh: 4. Khu vực: 5.");

  // 7. Bộ CSV 80 hàng + ảnh cho máy chủ ảnh giả (B4 diễn tập đường nhập).
  await mkdir(CSV_IMAGE_DIR, { recursive: true });
  const csvImageUrls: string[] = [];
  for (let i = 0; i < 10; i++) {
    const v = IMAGE_VARIANTS[i % IMAGE_VARIANTS.length];
    const buf = await makeImage(v, 5000 + i * 131);
    const fileName = `csv-${String(i + 1).padStart(2, "0")}.${v.ext}`;
    await writeFile(path.join(CSV_IMAGE_DIR, fileName), buf);
    csvImageUrls.push(`http://127.0.0.1:${IMAGE_SERVER_PORT}/img/${fileName}`);
  }
  const header = "sku,name,description,price,salePrice,categoryName,imageUrls,stock";
  const rows: string[] = [header];
  for (let i = 1; i <= 80; i++) {
    const sku = `RH-CSV-${String(i).padStart(3, "0")}`;
    const cat = CATEGORIES[(i - 1) % 6].name;
    const price = 200000 + ((i * 53000) % 1500000);
    const sale = i % 3 === 0 ? String(Math.round((price * 0.85) / 1000) * 1000) : "";
    // Parser nhập chia imageUrls bằng `|` (src/lib/import/parse.ts) —
    // KHÔNG dùng `;` (lần đầu dùng `;` khiến chuỗi 2 URL thành 1 URL
    // hỏng, SP tạo ra 0 ảnh — lỗi dữ liệu diễn tập, đã sửa Ngày 24 B4).
    const images = i % 2 === 0 ? csvImageUrls[(i - 1) % csvImageUrls.length] : `${csvImageUrls[(i - 1) % csvImageUrls.length]}|${csvImageUrls[i % csvImageUrls.length]}`;
    let row: string[];
    if (i === 5) row = [sku, `Hoa nhập diễn tập ${i}`, "Mô tả giả", "", sale, cat, images, "10"];
    else if (i === 12) row = ["RH-CSV-011", `Hoa nhập diễn tập ${i}`, "Mô tả giả", String(price), sale, cat, images, "10"];
    else if (i === 20) row = [sku, `Hoa nhập diễn tập ${i}`, "Mô tả giả", "-50000", sale, cat, images, "10"];
    else if (i === 33) row = [sku, `Hoa nhập diễn tập ${i}`, "Mô tả giả", String(price), sale, cat, "http://127.0.0.1:18777/img/khong-ton-tai.png", "10"];
    else if (i === 47) row = [sku, `Hoa nhập diễn tập ${i}`, "Mô tả giả", String(price), sale, "Danh mục không có thật", images, "10"];
    else if (i === 60) row = [sku, "", "Mô tả giả", String(price), sale, cat, images, "10"];
    else row = [sku, `Hoa nhập diễn tập ${i}`, "Mô tả giả dòng 1\nMô tả giả dòng 2", String(price), sale, cat, images, "10"];
    rows.push(row.map(csvEscape).join(","));
  }
  await writeFile(CSV_PATH, rows.join("\n") + "\n", "utf8");
  await writeFile(
    MANIFEST_PATH,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        categories: 10,
        products: 80,
        news: 12,
        pages: 4,
        zones: 5,
        imagePool: pool,
        csvPath: CSV_PATH,
        csvRows: 80,
        csvBadRows: CSV_BAD_ROWS,
        imageServerPort: IMAGE_SERVER_PORT,
        imageServerDir: CSV_IMAGE_DIR,
      },
      null,
      2,
    ),
    "utf8",
  );
  console.log(`[rehearsal-seed] CSV: ${CSV_PATH} (80 hàng, 6 hàng lỗi cố ý: ${Object.entries(CSV_BAD_ROWS).map(([r, why]) => `hàng ${r} ${why}`).join("; ")}).`);
  console.log(`[rehearsal-seed] Máy chủ ảnh giả: npx tsx scripts/rehearsal-image-server.ts (cổng ${IMAGE_SERVER_PORT}, thư mục ${CSV_IMAGE_DIR}).`);
  console.log("[rehearsal-seed] XONG — kiểm DB bằng: npx tsx ~/workspace/day19-shots/count-db.ts");
}

async function deleteAll(): Promise<void> {
  // Thứ tự: đơn (sự kiện → dòng → đơn → giỏ) → sản phẩm (+ảnh,
  // +nhật ký) → danh mục con → danh mục cha → tin/trang/khu vực →
  // lô nhập. Mọi điều kiện đều gắn tiền tố diễn tập, không đụng
  // dữ liệu demo/thật.
  let orderCodes: string[] = [];
  try {
    const raw = await readFile(ORDERS_PATH, "utf8");
    orderCodes = (JSON.parse(raw) as string[]).filter((c) => typeof c === "string");
  } catch {
    orderCodes = [];
  }
  const rehearsalOrders = await db.order.findMany({
    where: {
      OR: [
        { senderName: { startsWith: "Nguyễn Diễn Tập" } },
        ...(orderCodes.length > 0 ? [{ code: { in: orderCodes } }] : []),
      ],
    },
    select: { id: true, code: true, cartId: true },
  });
  const orderIds = rehearsalOrders.map((o) => o.id);
  const cartIds = rehearsalOrders.map((o) => o.cartId).filter((c): c is string => c !== null);
  if (orderIds.length > 0) {
    await db.orderEvent.deleteMany({ where: { orderId: { in: orderIds } } });
    await db.orderItem.deleteMany({ where: { orderId: { in: orderIds } } });
    await db.order.deleteMany({ where: { id: { in: orderIds } } });
    console.log(`[rehearsal-seed] Đã xóa ${orderIds.length} đơn diễn tập.`);
  }
  if (cartIds.length > 0) {
    await db.cartItem.deleteMany({ where: { cartId: { in: cartIds } } });
    await db.cart.deleteMany({ where: { id: { in: cartIds } } });
    console.log(`[rehearsal-seed] Đã xóa ${cartIds.length} giỏ của đơn diễn tập.`);
  }

  // Sản phẩm diễn tập (trực tiếp RH-* + nhập CSV RH-CSV-*) + ảnh.
  const products = await db.product.findMany({
    where: { sku: { startsWith: "RH-" } },
    select: { id: true, sku: true, images: true },
  });
  const adapter = createDiskAdapter();
  let removedFiles = 0;
  const seenFiles = new Set<string>();
  for (const p of products) {
    for (const url of p.images ?? []) {
      if (seenFiles.has(url)) continue;
      seenFiles.add(url);
      if (await adapter.remove(url)) removedFiles++;
    }
  }
  if (products.length > 0) {
    await db.product.deleteMany({ where: { id: { in: products.map((p) => p.id) } } });
    console.log(`[rehearsal-seed] Đã xóa ${products.length} sản phẩm diễn tập + ${removedFiles} file ảnh.`);
  }
  const audit = await db.settingsAudit.deleteMany({ where: { key: { startsWith: "product:RH-" } } });
  if (audit.count > 0) console.log(`[rehearsal-seed] Đã xóa ${audit.count} dòng nhật ký của sản phẩm diễn tập.`);

  // Danh mục: con trước, cha sau (FK RESTRICT).
  const cats = await db.category.findMany({
    where: { slug: { startsWith: "rehearsal-" } },
    select: { id: true, parentId: true },
  });
  const children = cats.filter((c) => c.parentId !== null);
  const parents = cats.filter((c) => c.parentId === null);
  if (children.length > 0) await db.category.deleteMany({ where: { id: { in: children.map((c) => c.id) } } });
  if (parents.length > 0) await db.category.deleteMany({ where: { id: { in: parents.map((c) => c.id) } } });
  if (cats.length > 0) console.log(`[rehearsal-seed] Đã xóa ${cats.length} danh mục diễn tập.`);

  const news = await db.newsArticle.deleteMany({ where: { slug: { startsWith: "rehearsal-" } } });
  if (news.count > 0) console.log(`[rehearsal-seed] Đã xóa ${news.count} bài tin diễn tập.`);
  const pages = await db.page.deleteMany({ where: { slug: { startsWith: "rehearsal-" } } });
  if (pages.count > 0) console.log(`[rehearsal-seed] Đã xóa ${pages.count} trang tĩnh diễn tập.`);
  const zones = await db.shippingZone.deleteMany({ where: { name: { startsWith: "Khu vực diễn tập" } } });
  if (zones.count > 0) console.log(`[rehearsal-seed] Đã xóa ${zones.count} khu vực diễn tập.`);

  // Lô nhập diễn tập (hàng trước, lô sau).
  const batches = await db.importBatch.findMany({
    where: { sourceName: { startsWith: "Diễn tập" } },
    select: { id: true },
  });
  if (batches.length > 0) {
    const ids = batches.map((b) => b.id);
    await db.importRow.deleteMany({ where: { batchId: { in: ids } } });
    await db.importBatch.deleteMany({ where: { id: { in: ids } } });
    console.log(`[rehearsal-seed] Đã xóa ${ids.length} lô nhập diễn tập.`);
  }
  console.log("[rehearsal-seed] DỌN XONG — kiểm DB bằng: npx tsx ~/workspace/day19-shots/count-db.ts");
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    console.error("[rehearsal-seed] Từ chối chạy khi NODE_ENV=production.");
    process.exitCode = 1;
    return;
  }
  if (!dbHostIsLocalhost()) {
    console.error("[rehearsal-seed] Từ chối chạy: DATABASE_URL không phải localhost.");
    process.exitCode = 1;
    return;
  }
  if (process.argv.includes("--delete")) {
    await deleteAll();
  } else {
    await seed();
  }
}

main()
  .catch((error) => {
    console.error("[rehearsal-seed] LỖI:", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
