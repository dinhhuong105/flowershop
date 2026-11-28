// Kiểm lệch schema ↔ migration (Ngày 21 A1) — chạy từ
// `npm run test:security` (bước sau quét tĩnh):
//   npx tsx scripts/check-migrate-diff.ts
//
// Chạy `prisma migrate diff --from-migrations --to-schema-datamodel
// --shadow-database-url <db>_shadow --exit-code`: có lệch thì
// exit != 0 (test:security FAIL). Shadow DB chỉ tạo trên máy
// local/CI khi DATABASE_URL trỏ localhost — KHÔNG tạo shadow DB
// trên Neon/production (khi đó bỏ qua, exit 0).
//
// Tạo shadow DB nếu chưa có (thử theo thứ tự):
//   1. Bằng chính quyền của DATABASE_URL (CI: user hoa là
//      superuser của Postgres service nên tạo được).
//   2. sudo -n -u postgres psql (VM local: user hoa không có
//      CREATEDB nên phải nhờ superuser postgres).
// Cả hai đều thất bại → exit 1 với thông báo rõ ràng (không bỏ
// qua âm thầm — cổng này phải thật).
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

function databaseUrl(): string | null {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envFile = path.join(ROOT, ".env");
  if (!existsSync(envFile)) return null;
  const m = readFileSync(envFile, "utf8").match(/^DATABASE_URL="?(.*?)"?$/m);
  return m ? m[1] : null;
}

const rawUrl = databaseUrl();
if (rawUrl === null) {
  console.log("(bỏ qua) không có DATABASE_URL — không kiểm migrate diff");
  process.exit(0);
}
// Alias đã thu hẹp kiểu string — dùng trong các hàm bên dưới
// (TS không giữ narrowing của biến module trong closure).
const DB_URL: string = rawUrl;
const url = new URL(rawUrl);
if (url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
  console.log(
    `(bỏ qua) DATABASE_URL không phải localhost (${url.hostname}) — không tạo shadow DB trên remote`,
  );
  process.exit(0);
}
const dbName = decodeURIComponent(url.pathname.slice(1));
const shadowName = `${dbName}_shadow`;
if (!/^[A-Za-z0-9_]+$/.test(shadowName)) {
  console.error(`tên shadow DB không hợp lệ: ${shadowName}`);
  process.exit(1);
}

// --- Tạo shadow DB nếu chưa có ---
async function ensureShadowDb(): Promise<boolean> {
  const maintenance = new URL(DB_URL);
  maintenance.pathname = "/postgres";
  const prisma = new PrismaClient({
    datasources: { db: { url: maintenance.toString() } },
  });
  try {
    const found = await prisma.$queryRaw<Array<{ one: number }>>`
      SELECT 1 AS one FROM pg_database WHERE datname = ${shadowName}`;
    if (found.length > 0) {
      console.log(`shadow DB ${shadowName} đã có`);
      return true;
    }
    await prisma.$executeRawUnsafe(`CREATE DATABASE "${shadowName}"`);
    console.log(`đã tạo shadow DB ${shadowName} (bằng quyền DATABASE_URL)`);
    return true;
  } catch (err) {
    console.log(
      `không tạo được shadow DB bằng quyền DATABASE_URL (${err instanceof Error ? err.message : "lỗi"}) — thử sudo -u postgres`,
    );
    return false;
  } finally {
    await prisma.$disconnect();
  }
}

function ensureShadowDbViaSudo(): boolean {
  const owner = decodeURIComponent(url.username);
  if (!/^[A-Za-z0-9_]+$/.test(owner)) return false;
  const check = spawnSync(
    "sudo",
    ["-n", "-u", "postgres", "psql", "-t", "-A", "-c", `SELECT 1 FROM pg_database WHERE datname='${shadowName}';`],
    { encoding: "utf8" },
  );
  if (check.status !== 0) return false;
  if (check.stdout.trim() === "1") {
    console.log(`shadow DB ${shadowName} đã có`);
    return true;
  }
  const create = spawnSync(
    "sudo",
    ["-n", "-u", "postgres", "psql", "-v", "ON_ERROR_STOP=1", "-c", `CREATE DATABASE ${shadowName} OWNER ${owner};`],
    { encoding: "utf8" },
  );
  if (create.status !== 0) return false;
  console.log(`đã tạo shadow DB ${shadowName} (bằng sudo -u postgres)`);
  return true;
}

async function main(): Promise<void> {
  const ok = (await ensureShadowDb()) || ensureShadowDbViaSudo();
  if (!ok) {
    console.error(
      "KHÔNG tạo được shadow DB — cần quyền CREATEDB cho user DATABASE_URL hoặc sudo -u postgres",
    );
    process.exit(1);
  }

  // --- Chạy migrate diff ---
  const shadowUrl = new URL(DB_URL);
  shadowUrl.pathname = `/${shadowName}`;
  const diff = spawnSync(
    "npx",
    [
      "prisma",
      "migrate",
      "diff",
      "--from-migrations",
      "prisma/migrations",
      "--to-schema-datamodel",
      "prisma/schema.prisma",
      "--shadow-database-url",
      shadowUrl.toString(),
      "--exit-code",
    ],
    { cwd: ROOT, stdio: "inherit" },
  );
  if (diff.status !== 0) {
    console.error(
      "migrate diff PHÁT HIỆN LỆCH schema ↔ migration — sửa bằng migration đồng bộ mới (xem Ngày 21 A1), không sửa tay file migration cũ",
    );
  }
  process.exit(diff.status ?? 1);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
