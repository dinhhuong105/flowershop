// Kiểm HTTP chống hồi quy lộ settings nội bộ (Ngày 42 Ưu tiên 2).
// Chạy bằng tsx, thường qua `npm run test:security` (bước cuối nhóm
// kiểm động trong scripts/test-security.mjs):
//   npx tsx scripts/check-no-internal-settings.ts [restore]
//
// Cách kiểm: seed marker GIẢ vào 10 trường nội bộ của site_settings
// (bankCode, accountNumber, accountName, transferNoteTemplate,
// bankEnabled, telegramChatId, telegramEnabled, notifyEnabled,
// notifyOwnerEmail, notifySendCustomerConfirmation) + 6 trường công
// khai, khởi server standalone RIÊNG trên cổng trống, tải /, một
// trang sản phẩm thật và /cart, assert KHÔNG có marker nội bộ và
// KHÔNG có tên trường nội bộ trong HTML/RSC trả về, đồng thời các
// trường công khai PHẢI vẫn hiện. Sau đó trả marker về giá trị gốc.
//
// Vì sao KHÔNG dùng lại server :3000 của battery: getSettings() đọc
// qua unstable_cache (tag "site-settings", không TTL) nên seed marker
// sau khi server đã chạy sẽ KHÔNG làm mất hiệu lực cache — kiểm trên
// :3000 sẽ xanh giả. Server riêng khởi động với cache đĩa đã xóa nên
// đọc đúng marker vừa seed (giống check-home-no-internal41.mjs
// Ngày 41). Vì bước này xóa cache đĩa của standalone khi khởi server
// riêng, nó chạy CUỐI trong nhóm kiểm động của test:security, và
// server :3000 được dừng ngay sau đó khi do battery khởi động.
//
// KHÔNG thay thế unit test toPublicSettings (src/lib/settings.test.ts,
// 5 test Ngày 41 vẫn giữ nguyên): unit test kiểm hàm lọc, phép kiểm
// này kiểm HTML/RSC thật mà trình duyệt nhận — nếu ai đó sửa
// layout.tsx về lại settings={settings} thì vẫn compile được (kiểu
// cấu trúc) nhưng battery PHẢI đỏ ở đây.
//
// GIỚI HẠN: phép kiểm này KHÔNG áp cho trang đơn chuyển khoản
// (/order/[code], /checkout...): STK/tên chủ TK hiển thị có chủ đích
// ở đó cho chính khách đặt đơn, không phải lộ qua layout.
//
// An toàn dữ liệu:
// - CHỈ chạy khi DATABASE_URL là localhost (từ chối remote).
// - Giá trị gốc lưu vào markers42-originals.json TRƯỚC khi seed; nếu
//   file đã tồn tại (lần chạy trước chết giữa chừng) thì từ chối seed
//   để không ghi đè giá trị gốc thật — chạy với đối số `restore` để
//   khôi phục từ file đó trước.
// - Khôi phục trong try/finally: kể cả khi test FAIL hay process
//   throw, marker vẫn được trả về gốc và đối chiếu lại từng trường
//   (chỉ in số trường khớp, KHÔNG in giá trị thật ra log).
// - Không chạm bảng nào khác ngoài site_settings; đếm products /
//   orders / categories trước và sau để khẳng định baseline không đổi.
import fs from "node:fs";
import path from "node:path";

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
    `[check-no-internal-settings] Từ chối: DATABASE_URL không phải localhost (host: ${dbHost || "(trống)"}).`,
  );
}

import { db } from "../src/lib/db";
import { SETTING_KEYS, type ShopSettings } from "../src/lib/settings";

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

const ORIGINALS = path.resolve(
  process.env.HOME ?? "~",
  "workspace/day42-shots/markers42-originals.json",
);

// Marker GIẢ cho 10 trường nội bộ + 6 trường công khai (để assert vẫn hiện).
// Tiền tố MARK42 phân biệt với marker Ngày 41 (MARK41).
const MARKERS: Record<string, string> = {
  // nội bộ — KHÔNG được xuất hiện trong HTML/RSC của /, trang SP, /cart
  bankCode: "MARK42-bankCode-9x7q2",
  accountNumber: "MARK42-accountNumber-4k8d1",
  accountName: "MARK42-accountName-2m5p6",
  transferNoteTemplate: "MARK42-transferNoteTemplate-7w3z8",
  bankEnabled: "true",
  telegramChatId: "MARK42-telegramChatId-6t2v7",
  telegramEnabled: "true",
  notifyEnabled: "true",
  notifyOwnerEmail: "MARK42-notifyOwnerEmail-5h6d3",
  notifySendCustomerConfirmation: "true",
  // công khai — PHẢI vẫn hiện (Header render trên mọi trang shop)
  siteName: "MARK42-siteName-pub1",
  logo: "",
  hotline: "MARK42-hotline-pub5",
  zalo: "MARK42-zalo-pub6",
  openHours: "MARK42-openHours-pub9",
  topBarNote: "MARK42-topBarNote-pub13",
};

const INTERNAL_FIELDS = [
  "bankCode",
  "accountNumber",
  "accountName",
  "transferNoteTemplate",
  "bankEnabled",
  "telegramChatId",
  "telegramEnabled",
  "notifyEnabled",
  "notifyOwnerEmail",
  "notifySendCustomerConfirmation",
] as const;

// 6 trường chuỗi nội bộ: kiểm cả marker lẫn tên key (object settings
// serialize nguyên vẹn vào RSC payload thì tên key phải xuất hiện).
// 4 trường boolean nội bộ (bankEnabled, telegramEnabled,
// notifyEnabled, notifySendCustomerConfirmation) không có marker
// chuỗi riêng ("true" xuất hiện khắp HTML) nên chỉ kiểm tên key —
// vòng lặp tên key dưới đây duyệt cả 10 trường.
const INTERNAL_STRING_FIELDS = [
  "bankCode",
  "accountNumber",
  "accountName",
  "transferNoteTemplate",
  "telegramChatId",
  "notifyOwnerEmail",
] as const;

const PUBLIC_FIELDS = ["siteName", "logo", "hotline", "zalo", "openHours", "topBarNote"] as const;

// Trường công khai PHẢI hiện trên cả 3 trang (Header ở layout gốc).
const PUBLIC_MUST_SHOW = ["siteName", "hotline", "topBarNote"] as const;

const PRODUCT_PATH = "/hoa-tuoi/bo-hong-do-tinh-yeu";
const PAGES = ["/", PRODUCT_PATH, "/cart"];

async function baselineCounts() {
  const [products, orders, categories] = await Promise.all([
    db.product.count(),
    db.order.count(),
    db.category.count(),
  ]);
  return { products, orders, categories };
}

async function seed() {
  if (fs.existsSync(ORIGINALS)) {
    throw new Error(
      `[check-no-internal-settings] File gốc ${ORIGINALS} đã tồn tại — lần chạy trước có thể chết giữa chừng. ` +
        `Chạy 'npx tsx scripts/check-no-internal-settings.ts restore' để khôi phục rồi chạy lại.`,
    );
  }
  const rows = await db.siteSetting.findMany();
  const originals: Record<string, string | null> = {};
  for (const field of [...INTERNAL_FIELDS, ...PUBLIC_FIELDS] as Array<keyof ShopSettings>) {
    const key = SETTING_KEYS[field];
    const row = rows.find((r) => r.key === key);
    originals[key] = row ? row.value : null;
  }
  fs.mkdirSync(path.dirname(ORIGINALS), { recursive: true });
  fs.writeFileSync(ORIGINALS, JSON.stringify(originals, null, 2), "utf8");
  for (const field of [...INTERNAL_FIELDS, ...PUBLIC_FIELDS] as Array<keyof ShopSettings>) {
    const key = SETTING_KEYS[field];
    await db.siteSetting.upsert({
      where: { key },
      update: { value: MARKERS[field], updatedBy: "day42-marker" },
      create: { key, value: MARKERS[field], updatedBy: "day42-marker" },
    });
  }
  console.log(
    `[check-no-internal-settings] đã ghi ${INTERNAL_FIELDS.length + PUBLIC_FIELDS.length} marker; gốc lưu tại ${ORIGINALS}`,
  );
}

// Trả marker về giá trị gốc, đối chiếu lại từng trường, xóa file gốc.
// Trả { restored, mismatched }: mismatched là tên key chưa khớp gốc.
async function restore(): Promise<{ restored: number; mismatched: string[] }> {
  if (!fs.existsSync(ORIGINALS)) {
    console.log("[check-no-internal-settings] không có file gốc — không có gì để restore.");
    return { restored: 0, mismatched: [] };
  }
  const originals = JSON.parse(fs.readFileSync(ORIGINALS, "utf8")) as Record<string, string | null>;
  const errors: string[] = [];
  for (const [key, value] of Object.entries(originals)) {
    try {
      if (value === null) {
        await db.siteSetting.deleteMany({ where: { key } });
      } else {
        await db.siteSetting.upsert({
          where: { key },
          update: { value, updatedBy: "day42-restore" },
          create: { key, value, updatedBy: "day42-restore" },
        });
      }
    } catch (e) {
      errors.push(`${key}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  // Đối chiếu lại: đọc lại DB, so từng trường với gốc (không in giá trị).
  const mismatched: string[] = [];
  const rows = await db.siteSetting.findMany();
  for (const [key, value] of Object.entries(originals)) {
    const row = rows.find((r) => r.key === key);
    if (value === null) {
      if (row) mismatched.push(key);
    } else if (!row || row.value !== value) {
      mismatched.push(key);
    }
  }
  fs.unlinkSync(ORIGINALS);
  const restored = Object.keys(originals).length - mismatched.length;
  console.log(
    `[check-no-internal-settings] restore: ${restored}/${Object.keys(originals).length} trường khớp giá trị gốc` +
      (mismatched.length > 0 ? `; CHƯA KHỚP: ${mismatched.join(", ")}` : "") +
      (errors.length > 0 ? `; lỗi ghi: ${errors.join("; ")}` : ""),
  );
  return { restored, mismatched };
}

async function checkPages(base: string): Promise<boolean> {
  let failed = false;
  for (const page of PAGES) {
    const res = await fetch(`${base}${page}`);
    const html = await res.text();
    console.log(`GET ${page} → ${res.status}, ${html.length} byte`);
    if (res.status !== 200) {
      console.log(`FAIL ${page}: status ${res.status} (kỳ vọng 200)`);
      failed = true;
      continue;
    }
    for (const field of INTERNAL_STRING_FIELDS) {
      const found = html.includes(MARKERS[field]);
      console.log(
        `${found ? "FAIL" : "PASS"} ${page} nội bộ ${field}: marker ${found ? "XUẤT HIỆN trong HTML/RSC" : "không có"}`,
      );
      if (found) failed = true;
    }
    // Tên key của cả 10 trường nội bộ (kể cả trường chuỗi): object
    // settings serialize nguyên vẹn vào RSC payload thì tên key lọt ra.
    for (const field of [...INTERNAL_FIELDS] as string[]) {
      const found = html.includes(field);
      console.log(
        `${found ? "FAIL" : "PASS"} ${page} key nội bộ ${field}: ${found ? "CÓ trong HTML/RSC" : "không có"}`,
      );
      if (found) failed = true;
    }
    for (const field of PUBLIC_MUST_SHOW) {
      const found = html.includes(MARKERS[field]);
      console.log(
        `${found ? "PASS" : "FAIL"} ${page} công khai ${field}: marker ${found ? "vẫn hiện" : "MẤT khỏi HTML/RSC"}`,
      );
      if (!found) failed = true;
    }
  }
  return failed;
}

async function main() {
  const mode = process.argv[2];
  if (mode === "restore") {
    const { mismatched } = await restore();
    await db.$disconnect();
    process.exit(mismatched.length === 0 ? 0 : 1);
  }
  if (mode !== undefined) {
    throw new Error("dùng: npx tsx scripts/check-no-internal-settings.ts [restore]");
  }

  // Trang sản phẩm phải là slug thật trong DB — 404 cũng render
  // layout nên kiểm slug trước để phép kiểm không xanh giả.
  const product = await db.product.findFirst({
    where: { slug: "bo-hong-do-tinh-yeu" },
    select: { slug: true, category: { select: { slug: true } } },
  });
  if (!product || product.category.slug !== "hoa-tuoi") {
    throw new Error(
      "[check-no-internal-settings] Không tìm thấy sản phẩm /hoa-tuoi/bo-hong-do-tinh-yeu trong DB — dừng để không kiểm nhầm trang 404.",
    );
  }
  const countsBefore = await baselineCounts();
  console.log(
    `[check-no-internal-settings] baseline trước kiểm: products=${countsBefore.products} orders=${countsBefore.orders} categories=${countsBefore.categories}`,
  );

  let failed = false;
  let restoreOk = true;
  let server: { kill: () => void } | null = null;
  let port = 0;
  // Import động trong main(): file .ts này chạy dưới dạng CJS qua
  // tsx (package.json không có "type": "module") nên không dùng
  // được top-level await như file .mjs Ngày 41.
  const { freePort, startStandalone, stopServer } = await import("../e2e/lib/server.mjs");
  try {
    await seed();
    port = await freePort(3442);
    const started = await startStandalone(repoRoot, port, path.join(repoRoot, ".env"), console.log);
    server = started.server;
    const base = started.base;
    try {
      if (await checkPages(base)) failed = true;
    } finally {
      await stopServer(server, port);
      server = null;
    }
  } catch (e) {
    failed = true;
    console.log(
      `[check-no-internal-settings] LỖI: ${e instanceof Error ? e.message : String(e)}`,
    );
  } finally {
    // Khôi phục marker CẢ KHI test fail hay throw (bắt buộc).
    try {
      const { mismatched } = await restore();
      if (mismatched.length > 0) restoreOk = false;
    } catch (e) {
      restoreOk = false;
      console.log(
        `[check-no-internal-settings] RESTORE LỖI: ${e instanceof Error ? e.message : String(e)} — chạy lại với đối số 'restore'.`,
      );
    }
  }

  const countsAfter = await baselineCounts();
  const countsOk =
    countsAfter.products === countsBefore.products &&
    countsAfter.orders === countsBefore.orders &&
    countsAfter.categories === countsBefore.categories;
  console.log(
    `[check-no-internal-settings] baseline sau kiểm: products=${countsAfter.products} orders=${countsAfter.orders} categories=${countsAfter.categories} (${countsOk ? "không đổi" : "ĐÃ ĐỔI — kiểm tra lại DB"})`,
  );
  if (!countsOk) failed = true;
  if (!restoreOk) {
    failed = true;
    console.log("[check-no-internal-settings] FAIL — marker chưa khôi phục hết về giá trị gốc.");
  }
  await db.$disconnect();

  if (failed) {
    console.log("check-no-internal-settings: FAIL — còn lộ trường nội bộ, mất trường công khai, hoặc marker chưa khôi phục.");
    process.exit(1);
  }
  console.log("check-no-internal-settings: PASS — không lộ trường nội bộ trên /, trang sản phẩm, /cart; trường công khai vẫn hiện; marker đã khôi phục.");
}

main().catch(async (e) => {
  console.error("[check-no-internal-settings] lỗi không lường trước:", e instanceof Error ? e.message : e);
  try {
    // Cố khôi phục lần cuối nếu file gốc còn (vd seed xong rồi crash
    // trước khối finally) — không để marker giả sót trong DB.
    if (fs.existsSync(ORIGINALS)) await restore();
    await db.$disconnect();
  } catch { /* bỏ qua */ }
  process.exit(1);
});
