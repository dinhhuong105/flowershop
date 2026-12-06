// Helper DB cho e2e — chạy bằng `npx tsx e2e/lib/e2e-db.ts <lệnh>`.
//   baseline  — in JSON { products, orders, categories, allowIndexing, backupHold, backupCountsConfirmedAt }
//     (backupHold / backupCountsConfirmedAt: true nếu khóa trạng thái giữ sao lưu còn tồn tại)
//   cleanup   — xóa mọi dữ liệu mang tiền tố E2E + dọn rate_limit_events
//   seed-backup-hold / clear-backup-hold — gieo/dọn trạng thái giữ
//     sao lưu để thử route xác nhận số liệu giảm (Ngày 31 B).
//   seed-voucher — gieo mã giảm giá E2E10 (giảm 10%, không giới
//     hạn) cho suite Ngày 58; cleanup() dọn mã E2E.
//   seed-edengift-pending / cleanup-edengift — gieo/dọn 2 SP
//     EdenGift CHỜ DUYỆT (slug e2e-eden-*, sourceName
//     "edengift-hoa-tuoi") cho suite Ngày 61; cleanup-edengift
//     chỉ xóa đúng 2 SP đó (slug e2e-eden-*), không đụng SP thật.
//   seed-review-queue / cleanup-review-queue — gieo/dọn 3 SP chờ
//     duyệt (slug e2e-rv-*) cho suite Ngày 62 (hàng đợi duyệt:
//     lọc tag/giá/tên lệch slug + duyệt hàng loạt).
//   rate-limit-events — liệt kê rate_limit_events theo khóa (chỉ
//     đọc) cho suite Ngày 60 P3; clear-voucher-preview-limits —
//     xóa riêng các sự kiện xem trước mã ("voucher-preview:…").
// Chỉ chạy khi DATABASE_URL trỏ localhost (như clean-test-data.ts).
// Tiền tố nhận diện: SKU "E2E-%", slug "e2e-%", tên "E2E %",
// đơn có senderName bắt đầu "E2E", lô nhập sourceName "E2E-%".
import { db } from "../../src/lib/db";
import {
  BACKUP_COUNTS_CONFIRMED_AT_KEY,
  BACKUP_HOLD_KEY,
} from "../../src/lib/backup/cron";

function dbHostIsLocalhost(): boolean {
  try {
    const host = new URL((process.env.DATABASE_URL ?? "").trim()).hostname;
    // WHATWG URL giữ ngoặc vuông cho IPv6 ("[::1]") — chuẩn hóa trước
    // khi so, nếu không guard chặn nhầm ::1 (Ngày 34). So khớp chính
    // xác, không endsWith — "localhost.evil.example" vẫn bị từ chối.
    const bare = host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
    return bare === "localhost" || bare === "127.0.0.1" || bare === "::1";
  } catch {
    return false;
  }
}

async function baseline() {
  const [products, orders, categories] = await Promise.all([
    db.product.count(),
    db.order.count(),
    db.category.count(),
  ]);
  const allow = await db.siteSetting.findUnique({ where: { key: "seo.allowIndexing" } });
  // Ngày 32 B: trạng thái giữ sao lưu còn sót cũng làm baseline SAI —
  // ca confirm-counts gieo backup.hold (và ca 200 ghi mốc xác nhận),
  // nên hai khóa này phải về false thì DB mới coi là sạch.
  const hold = await db.siteSetting.findUnique({ where: { key: BACKUP_HOLD_KEY } });
  const confirmed = await db.siteSetting.findUnique({
    where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY },
  });
  console.log(
    JSON.stringify({
      products,
      orders,
      categories,
      allowIndexing: allow?.value ?? null,
      backupHold: hold !== null,
      backupCountsConfirmedAt: confirmed !== null,
    }),
  );
}

async function cleanup() {
  // Đơn trước (OrderItem/Event cascade theo schema), rồi sản phẩm.
  const orders = await db.order.deleteMany({ where: { senderName: { startsWith: "E2E" } } });
  const products = await db.product.deleteMany({ where: { sku: { startsWith: "E2E-" } } });
  // Sản phẩm nhập từ lô E2E mang SKU theo CSV (đã có tiền tố E2E- nên
  // xóa ở trên); sản phẩm import không SKU thì xóa theo sourceName.
  const imported = await db.product.deleteMany({
    where: { source: "import", sourceName: { startsWith: "E2E-" } },
  });
  const cats = await db.category.deleteMany({ where: { slug: { startsWith: "e2e-" } } });
  const news = await db.newsArticle.deleteMany({ where: { slug: { startsWith: "e2e-" } } });
  const pages = await db.page.deleteMany({ where: { slug: { startsWith: "e2e-" } } });
  const batches = await db.importBatch.deleteMany({ where: { sourceName: { startsWith: "E2E-" } } });
  const rate = await db.rateLimitEvent.deleteMany({});
  // Lần đăng nhập sai của suite admin ghi vào admin_login_attempts
  // (bảng riêng, không phải rate_limit_events) — dọn để lần chạy
  // sau không bị khóa giới hạn 5 sai/15 phút (bẫy đã biết).
  const loginAttempts = await db.adminLoginAttempt.deleteMany({});
  // Phiên admin do các suite e2e tạo (đăng nhập để kiểm tra): dọn
  // hết để DB sạch — phiên sót làm rớt test-db totp.db.test.ts
  // (revokeOtherAdminSessions đếm cả phiên ngoài test). Phiên chờ
  // xác minh 2FA cũng dọn cùng.
  const sessions = await db.adminSession.deleteMany({});
  const pending = await db.adminPendingSession.deleteMany({});
  // Ngày 32 B: trạng thái giữ sao lưu của ca confirm-counts cũng
  // phải dọn ở đây (không chỉ dựa vào clear-backup-hold trong
  // suite) — sót một trong hai khóa thì baseline báo SAI.
  const backupHold = await db.siteSetting.deleteMany({ where: { key: BACKUP_HOLD_KEY } });
  const backupConfirmed = await db.siteSetting.deleteMany({
    where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY },
  });
  // Mã giảm giá E2E (đơn E2E đã xóa ở trên nên redemption đã
  // cascade theo; xóa mã sau đơn để không vướng FK Restrict).
  const vouchers = await db.voucher.deleteMany({ where: { code: { startsWith: "E2E" } } });
  // Ảnh mồ côi mang tên băm thì không nhận diện được bằng tiền tố —
  // chỉ dọn khi suite tự ghi lại URL ảnh đã tải (không làm ở đây).
  console.log(
    JSON.stringify({
      orders: orders.count,
      products: products.count + imported.count,
      categories: cats.count,
      news: news.count,
      pages: pages.count,
      batches: batches.count,
      rateLimitEvents: rate.count,
      loginAttempts: loginAttempts.count,
      sessions: sessions.count,
      pendingSessions: pending.count,
      backupHold: backupHold.count,
      backupCountsConfirmedAt: backupConfirmed.count,
      vouchers: vouchers.count,
    }),
  );
}

// Xóa một đơn theo mã (dùng khi suite checkout dọn đơn của mình).
async function deleteOrder(code: string) {
  const o = await db.order.deleteMany({ where: { code } });
  console.log(JSON.stringify({ deleted: o.count }));
}

// Gieo mã giảm giá cho suite Ngày 58 (e2e): E2E10 giảm 10% tiền
// hàng, không giới hạn lượt, không hết hạn. Upsert để chạy lại
// sau lần dở dang vẫn được; cleanup() dọn mã E2E.
async function seedVoucher() {
  const v = await db.voucher.upsert({
    where: { code: "E2E10" },
    update: {
      type: "PERCENT",
      value: 10,
      minOrder: 0,
      maxUses: null,
      usedCount: 0,
      expiresAt: null,
      isActive: true,
    },
    create: {
      code: "E2E10",
      type: "PERCENT",
      value: 10,
      minOrder: 0,
      maxUses: null,
      usedCount: 0,
      expiresAt: null,
      isActive: true,
    },
  });
  console.log(JSON.stringify({ code: v.code, id: v.id }));
}

// Gieo 2 SP EdenGift chờ duyệt cho suite Ngày 61 (e2e): cùng
// trạng thái mà pha 2 import tạo ra (needsReview=true,
// isActive=false, chỉ giá bán, không mô tả/SKU). Slug mang tiền
// tố e2e-eden- để cleanup-edengift dọn đúng 2 SP này; upsert để
// chạy lại sau lần dở dang vẫn được.
async function seedEdengiftPending() {
  const cat = await db.category.findUnique({ where: { slug: "hoa-tuoi" } });
  if (!cat) throw new Error("[e2e-db] cần danh mục seed hoa-tuoi");
  const rows = [
    {
      slug: "e2e-eden-mot",
      name: "E2E Kệ Hoa Eden Một",
      price: 1900000,
      sourceExternalId: "e2e-eden-mot",
      sourceUrl: "https://edengift.com.vn/products/e2e-eden-mot",
    },
    {
      slug: "e2e-eden-hai",
      name: "E2E Giỏ Hoa Eden Hai",
      price: 1500000,
      sourceExternalId: "e2e-eden-hai",
      sourceUrl: "https://edengift.com.vn/products/e2e-eden-hai",
    },
  ];
  for (const r of rows) {
    await db.product.upsert({
      where: { categoryId_slug: { categoryId: cat.id, slug: r.slug } },
      update: {
        name: r.name,
        price: r.price,
        salePrice: null,
        description: "",
        sku: null,
        needsReview: true,
        isActive: false,
        source: "import",
        sourceName: "edengift-hoa-tuoi",
        sourceExternalId: r.sourceExternalId,
        sourceUrl: r.sourceUrl,
        categoryId: cat.id,
      },
      create: {
        ...r,
        salePrice: null,
        description: "",
        sku: null,
        needsReview: true,
        isActive: false,
        source: "import",
        sourceName: "edengift-hoa-tuoi",
        categoryId: cat.id,
        images: [],
        tags: [],
      },
    });
  }
  console.log(JSON.stringify({ seeded: 2, slugs: rows.map((r) => r.slug) }));
}

async function cleanupEdengift() {
  const deleted = await db.product.deleteMany({
    where: { slug: { startsWith: "e2e-eden-" } },
  });
  console.log(JSON.stringify({ deleted: deleted.count }));
}

// Gieo 3 SP chờ duyệt cho suite Ngày 62 (hàng đợi duyệt): A khớp
// tên/slug, tag sinh-nhat, giá 1.200.000; B lệch tên/slug (tên "Kệ"
// mà slug "gio-"), tag khai-truong, giá bán 1.900.000 (gốc
// 2.000.000), có sourceUrl EdenGift; C khớp tên/slug, tag chuc-mung,
// giá bán 750.000 (gốc 800.000). Tiền tố e2e-rv- để cleanup dọn
// đúng 3 SP này; upsert để chạy lại sau lần dở dang vẫn được.
async function seedReviewQueue() {
  const cat = await db.category.findUnique({ where: { slug: "hoa-tuoi" } });
  if (!cat) throw new Error("[e2e-db] cần danh mục seed hoa-tuoi");
  const rows = [
    {
      slug: "e2e-rv-hoa-hong-sinh-nhat",
      name: "E2E RV Hoa Hồng Sinh Nhật",
      price: 1200000,
      salePrice: null,
      tags: ["sinh-nhat"],
      sourceUrl: "https://edengift.com.vn/products/e2e-rv-hoa-hong-sinh-nhat",
    },
    {
      slug: "e2e-rv-gio-hoa-khai-truong",
      name: "E2E RV Kệ Hoa Khai Trương",
      price: 2000000,
      salePrice: 1900000,
      tags: ["khai-truong"],
      sourceUrl: "https://edengift.com.vn/products/e2e-rv-gio-hoa-khai-truong",
    },
    {
      slug: "e2e-rv-bo-hoa-chuc-mung",
      name: "E2E RV Bó Hoa Chúc Mừng",
      price: 800000,
      salePrice: 750000,
      tags: ["chuc-mung"],
      sourceUrl: "https://edengift.com.vn/products/e2e-rv-bo-hoa-chuc-mung",
    },
  ];
  for (const r of rows) {
    await db.product.upsert({
      where: { categoryId_slug: { categoryId: cat.id, slug: r.slug } },
      update: {
        name: r.name,
        price: r.price,
        salePrice: r.salePrice,
        description: "",
        sku: null,
        needsReview: true,
        isActive: false,
        source: "import",
        sourceName: "edengift-hoa-tuoi",
        sourceExternalId: r.slug,
        sourceUrl: r.sourceUrl,
        categoryId: cat.id,
        images: [],
        tags: r.tags,
      },
      create: {
        ...r,
        description: "",
        sku: null,
        needsReview: true,
        isActive: false,
        source: "import",
        sourceName: "edengift-hoa-tuoi",
        sourceExternalId: r.slug,
        categoryId: cat.id,
        images: [],
      },
    });
  }
  console.log(JSON.stringify({ seeded: 3, slugs: rows.map((r) => r.slug) }));
}

async function cleanupReviewQueue() {
  const deleted = await db.product.deleteMany({
    where: { slug: { startsWith: "e2e-rv-" } },
  });
  console.log(JSON.stringify({ deleted: deleted.count }));
}

// Dữ liệu riêng cho suite shop: 8 danh mục phụ (đủ nhiều để menu
// tràn vào "Xem thêm") + 1 bài tin tức đã xuất bản (seed có 0 bài).
// Mọi thứ mang tiền tố e2e- nên `cleanup` dọn được.
async function seedShop() {
  for (let i = 1; i <= 8; i++) {
    await db.category.upsert({
      where: { slug: `e2e-menu-${String(i).padStart(2, "0")}` },
      update: {},
      create: {
        name: `E2E Menu ${String(i).padStart(2, "0")}`,
        slug: `e2e-menu-${String(i).padStart(2, "0")}`,
        sortOrder: 100 + i,
      },
    });
  }
  await db.newsArticle.upsert({
    where: { slug: "e2e-tin-shop" },
    update: { isPublished: true },
    create: {
      title: "E2E Tin shop",
      slug: "e2e-tin-shop",
      excerpt: "Bài tin E2E cho suite shop.",
      content: "Nội dung bài tin E2E — chỉ để kiểm thử.",
      isPublished: true,
      publishedAt: new Date(),
    },
  });
  console.log(JSON.stringify({ seeded: true }));
}

// Dữ liệu riêng cho suite admin (Ngày 31 B): gieo trạng thái giữ
// sao lưu để thử route xác nhận số liệu giảm qua HTTP. In JSON
// { seeded, at } để test lấy đúng hold.at. Xóa mốc xác nhận cũ
// (nếu ca 200 trước đó để lại) để mỗi lần thử bắt đầu sạch.
async function seedBackupHold() {
  const at = "2026-12-01T00:00:00.000Z";
  await db.siteSetting.deleteMany({ where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY } });
  await db.siteSetting.upsert({
    where: { key: BACKUP_HOLD_KEY },
    update: {
      value: JSON.stringify({
        at,
        baselineOrders: 100,
        baselineProducts: 100,
        newOrders: 100,
        newProducts: 40,
      }),
    },
    create: {
      key: BACKUP_HOLD_KEY,
      value: JSON.stringify({
        at,
        baselineOrders: 100,
        baselineProducts: 100,
        newOrders: 100,
        newProducts: 40,
      }),
    },
  });
  console.log(JSON.stringify({ seeded: true, at }));
}

// Ngày 60 P3 — đọc các sự kiện rate-limit hiện có (chỉ đọc, để
// suite kiểm khóa IP nào đã được dùng làm khóa giới hạn) và dọn
// riêng các sự kiện xem trước mã giảm giá (khóa "voucher-preview:…")
// do suite Ngày 60 tạo — cleanup() toàn cục vẫn dọn tất cả.
async function rateLimitEvents() {
  const rows = await db.rateLimitEvent.findMany({
    orderBy: { createdAt: "asc" },
    select: { key: true, createdAt: true },
  });
  const byKey = new Map<string, { count: number; first: string; last: string }>();
  for (const r of rows) {
    const cur = byKey.get(r.key) ?? {
      count: 0,
      first: r.createdAt.toISOString(),
      last: r.createdAt.toISOString(),
    };
    cur.count += 1;
    cur.last = r.createdAt.toISOString();
    byKey.set(r.key, cur);
  }
  console.log(
    JSON.stringify({
      events: [...byKey.entries()].map(([key, v]) => ({ key, ...v })),
    }),
  );
}

async function clearVoucherPreviewLimits() {
  const n = await db.rateLimitEvent.deleteMany({
    where: { key: { startsWith: "voucher-preview:" } },
  });
  console.log(JSON.stringify({ deleted: n.count }));
}

// Dọn sau ca thử route xác nhận (Ngày 31 B): xóa trạng thái giữ +
// mốc xác nhận (ca 200 ghi lại) để DB về sạch.
async function clearBackupHold() {
  const hold = await db.siteSetting.deleteMany({ where: { key: BACKUP_HOLD_KEY } });
  const confirmed = await db.siteSetting.deleteMany({
    where: { key: BACKUP_COUNTS_CONFIRMED_AT_KEY },
  });
  console.log(JSON.stringify({ hold: hold.count, confirmed: confirmed.count }));
}

async function main() {
  process.loadEnvFile(".env");
  if (process.env.NODE_ENV === "production" || !dbHostIsLocalhost()) {
    console.error("[e2e-db] Từ chối chạy: chỉ DB localhost, không production.");
    process.exitCode = 1;
    return;
  }
  const cmd = process.argv[2];
  if (cmd === "baseline") await baseline();
  else if (cmd === "cleanup") await cleanup();
  else if (cmd === "seed-shop") await seedShop();
  else if (cmd === "seed-backup-hold") await seedBackupHold();
  else if (cmd === "clear-backup-hold") await clearBackupHold();
  else if (cmd === "delete-order") await deleteOrder(process.argv[3] ?? "");
  else if (cmd === "seed-voucher") await seedVoucher();
  else if (cmd === "seed-edengift-pending") await seedEdengiftPending();
  else if (cmd === "cleanup-edengift") await cleanupEdengift();
  else if (cmd === "seed-review-queue") await seedReviewQueue();
  else if (cmd === "cleanup-review-queue") await cleanupReviewQueue();
  else if (cmd === "rate-limit-events") await rateLimitEvents();
  else if (cmd === "clear-voucher-preview-limits") await clearVoucherPreviewLimits();
  else {
    console.error("[e2e-db] lệnh chưa biết: baseline | cleanup | seed-shop | seed-backup-hold | clear-backup-hold | delete-order <code> | seed-voucher | seed-edengift-pending | cleanup-edengift | seed-review-queue | cleanup-review-queue | rate-limit-events | clear-voucher-preview-limits");
    process.exitCode = 1;
  }
  await db.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
