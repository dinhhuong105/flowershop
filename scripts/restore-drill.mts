// Diễn tập khôi phục từ bản sao lưu — engine của scripts/restore-drill.sh
// (Ngày 37-3, chuẩn bị cho mục A: khôi phục từ bản live đầu tiên).
//
//   BACKUP_ENCRYPTION_KEY=<khóa> bash scripts/restore-drill.sh <file.bin> [ten-db-tam]
//
// Các bước: tạo DB trống riêng (mặc định hoa_shop_drill, không đụng DB
// chính) → prisma migrate deploy vào DB tạm → backup:restore --confirm
// --clear-migration-rows → đối chiếu baseline 21 SP / 3 đơn / 4 danh mục
// → in PASS/FAIL → xóa DB tạm (kể cả khi rớt).
// Khóa mã hóa chỉ đi qua biến môi trường, KHÔNG BAO GIỜ in ra log.
// DATABASE_URL chỉ in dạng đã che (host + tên DB, không mật khẩu).
// Từ chối chạy khi DATABASE_URL không phải localhost (an toàn: không
// bao giờ diễn tập lên production).
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const repoRoot = resolve(import.meta.dirname, "..");

function fail(message: string): never {
  console.error(`[restore-drill] FAIL — ${message}`);
  process.exit(1);
}

function run(
  file: string,
  args: string[],
  env: NodeJS.ProcessEnv,
  label: string,
): Promise<{ code: number; out: string }> {
  return new Promise((resolvePromise) => {
    execFile(file, args, { cwd: repoRoot, env, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      const out = (stdout + stderr).trim();
      resolvePromise({ code: err ? (typeof err.code === "number" ? err.code : 1) : 0, out });
      if (label) console.log(`[restore-drill] ${label}: exit ${err ? (typeof err.code === "number" ? err.code : 1) : 0}`);
    });
  });
}

function maskedHost(url: string): string {
  try {
    const u = new URL(url);
    return `${u.hostname}:${u.port || "5432"}/${decodeURIComponent(u.pathname.slice(1))}`;
  } catch {
    return "(không parse được DATABASE_URL)";
  }
}

async function main(): Promise<void> {
  process.loadEnvFile(".env");
  const fileArg = process.argv.slice(2).find((a) => !a.startsWith("-"));
  const scratchDb = process.argv.slice(2).find((a) => !a.startsWith("-") && a !== fileArg) ?? "hoa_shop_drill";
  if (!fileArg) {
    console.error("[restore-drill] Dùng: BACKUP_ENCRYPTION_KEY=<khóa> bash scripts/restore-drill.sh <file-ban-sao-luu.bin> [ten-db-tam]");
    process.exit(2);
  }
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(scratchDb)) {
    fail(`tên DB tạm không hợp lệ: ${scratchDb}`);
  }
  const backupFile = resolve(process.cwd(), fileArg);
  if (!existsSync(backupFile)) fail(`không thấy file sao lưu: ${fileArg}`);
  const key = process.env.BACKUP_ENCRYPTION_KEY ?? "";
  if (key.length === 0) {
    fail("thiếu BACKUP_ENCRYPTION_KEY trong môi trường — lấy từ password manager, không dán vào file.");
  }
  const rawUrl = (process.env.DATABASE_URL ?? "").trim().replace(/^"|"$/g, "");
  if (!rawUrl) fail("thiếu DATABASE_URL.");
  let mainUrl: URL;
  try {
    mainUrl = new URL(rawUrl);
  } catch {
    fail("DATABASE_URL không parse được.");
  }
  const host = mainUrl.hostname;
  if (host !== "localhost" && host !== "127.0.0.1" && host !== "::1") {
    fail(`từ chối chạy — DATABASE_URL trỏ ${host}, không phải localhost.`);
  }
  const dbUser = decodeURIComponent(mainUrl.username);
  const scratchUrl = new URL(rawUrl);
  scratchUrl.pathname = `/${scratchDb}`;
  const scratchUrlStr = scratchUrl.toString();
  console.log(`[restore-drill] file: ${fileArg}`);
  console.log(`[restore-drill] DB chính: ${maskedHost(rawUrl)} — DB tạm: ${scratchDb} (sẽ xóa sau khi xong)`);

  let ok = true;
  const problems: string[] = [];
  try {
    // 1. Tạo DB tạm (xóa bản cũ cùng tên nếu còn).
    const dropCreate = await run(
      "sudo",
      ["-n", "-u", "postgres", "psql", "-v", "ON_ERROR_STOP=1", "-t", "-A", "-c", `DROP DATABASE IF EXISTS "${scratchDb}";`, "-c", `CREATE DATABASE "${scratchDb}" OWNER "${dbUser}";`],
      process.env,
      "tạo DB tạm",
    );
    if (dropCreate.code !== 0) {
      ok = false;
      problems.push(`không tạo được DB tạm ${scratchDb}`);
      console.log(dropCreate.out.slice(-500));
    } else {
      // 2. Migrate vào DB tạm.
      const migrate = await run(
        "./node_modules/.bin/prisma",
        ["migrate", "deploy"],
        { ...process.env, DATABASE_URL: scratchUrlStr },
        "migrate deploy vào DB tạm",
      );
      if (migrate.code !== 0) {
        ok = false;
        problems.push("prisma migrate deploy vào DB tạm thất bại");
        console.log(migrate.out.slice(-800));
      } else {
        // 3. Khôi phục --confirm --clear-migration-rows (dọn đúng 1 trang do migration chèn).
        const restore = await run(
          "./node_modules/.bin/tsx",
          ["scripts/backup-restore.ts", backupFile, "--confirm", "--clear-migration-rows"],
          { ...process.env, DATABASE_URL: scratchUrlStr },
          "backup:restore --confirm vào DB tạm",
        );
        console.log(restore.out);
        if (restore.code !== 0) {
          ok = false;
          problems.push("backup:restore --confirm thất bại");
        } else if (restore.out.includes("LỆCH")) {
          ok = false;
          problems.push("số hàng khôi phục LỆCH so với header");
        }
      }
      // 4. Đối chiếu baseline trong DB tạm.
      if (ok) {
        const baseline = await run(
          "./node_modules/.bin/tsx",
          ["--env-file=.env", "e2e/lib/e2e-db.ts", "baseline"],
          { ...process.env, DATABASE_URL: scratchUrlStr },
          "đọc baseline DB tạm",
        );
        console.log(`[restore-drill] baseline DB tạm: ${baseline.out}`);
        const m = /\{[^}]*\}/.exec(baseline.out);
        if (!m) {
          ok = false;
          problems.push("không đọc được baseline DB tạm");
        } else {
          const b = JSON.parse(m[0]) as { products: number; orders: number; categories: number };
          const want: Array<[string, number, number]> = [
            ["products", b.products, 21],
            ["orders", b.orders, 3],
            ["categories", b.categories, 4],
          ];
          for (const [name, got, wantN] of want) {
            const pass = got === wantN;
            console.log(`[restore-drill] đối chiếu ${name}: ${pass ? "PASS" : "FAIL"} (nhận ${got}, muốn ${wantN})`);
            if (!pass) {
              ok = false;
              problems.push(`${name} = ${got}, muốn ${wantN}`);
            }
          }
        }
      }
    }
  } finally {
    // 5. Xóa DB tạm kể cả khi rớt.
    const drop = await run(
      "sudo",
      ["-n", "-u", "postgres", "psql", "-v", "ON_ERROR_STOP=1", "-t", "-A", "-c", `DROP DATABASE IF EXISTS "${scratchDb}";`],
      process.env,
      "xóa DB tạm",
    );
    if (drop.code !== 0) console.log("[restore-drill] CẢNH BÁO: không xóa được DB tạm — dọn tay sau.");
  }

  if (ok) {
    console.log("[restore-drill] KẾT QUẢ: PASS — khôi phục đúng baseline 21/3/4, DB tạm đã xóa.");
  } else {
    console.log(`[restore-drill] KẾT QUẢ: FAIL — ${problems.join("; ")}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("[restore-drill] Lỗi:", error instanceof Error ? error.message : error);
  process.exit(1);
});
