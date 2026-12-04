// Diễn tập khôi phục từ bản sao lưu — engine của scripts/restore-drill.sh
// (Ngày 37-3, chuẩn bị cho mục A: khôi phục từ bản live đầu tiên;
// Ngày 50: bỏ số ghi cứng 21/3/4 — đối chiếu với header của chính
// bản sao lưu + số live Henry đọc lúc tải, truyền qua tham số).
//
//   BACKUP_ENCRYPTION_KEY=<khóa> bash scripts/restore-drill.sh <file.bin> [ten-db-tam]
//     [--expect-products N] [--expect-orders N] [--expect-categories N]
//
// Các bước: tạo DB trống riêng (mặc định hoa_shop_drill, không đụng DB
// chính) → prisma migrate deploy vào DB tạm → dry-run backup:restore để
// đọc header (số hàng từng bảng của chính bản sao lưu) → backup:restore
// --confirm --clear-migration-rows → đối chiếu baseline DB tạm với
// header → nếu có --expect-*, đối chiếu thêm với số live kỳ vọng
// → in PASS/FAIL → xóa DB tạm (kể cả khi rớt).
// Khóa mã hóa chỉ đi qua biến môi trường, KHÔNG BAO GIỜ in ra log.
// DATABASE_URL chỉ in dạng đã che (host + tên DB, không mật khẩu).
// Từ chối chạy khi DATABASE_URL không phải localhost (an toàn: không
// bao giờ diễn tập lên production).
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const repoRoot = resolve(import.meta.dirname, "..");

const USAGE =
  "BACKUP_ENCRYPTION_KEY=<khóa> bash scripts/restore-drill.sh <file-ban-sao-luu.bin> [ten-db-tam] [--expect-products N] [--expect-orders N] [--expect-categories N]";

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

// Ngày 50: parse cờ --expect-* (dạng "--expect-products 24" hoặc
// "--expect-products=24"); các tham số vị trí còn lại là file + tên DB tạm.
function parseArgs(argv: string[]): {
  fileArg: string | undefined;
  scratchDb: string;
  expect: { products?: number; orders?: number; categories?: number };
} {
  const expect: { products?: number; orders?: number; categories?: number } = {};
  const positionals: string[] = [];
  const flagMap: Record<string, "products" | "orders" | "categories"> = {
    "--expect-products": "products",
    "--expect-orders": "orders",
    "--expect-categories": "categories",
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    let flag = a;
    let value: string | undefined;
    const eq = a.indexOf("=");
    if (a.startsWith("--") && eq > 0) {
      flag = a.slice(0, eq);
      value = a.slice(eq + 1);
    }
    const key = flagMap[flag];
    if (key) {
      if (value === undefined) {
        value = argv[i + 1];
        i++;
      }
      if (value === undefined || !/^\d+$/.test(value)) {
        fail(`${flag} cần một số nguyên không âm (nhận: ${value ?? "(thiếu)"}). Dùng: ${USAGE}`);
      }
      expect[key] = Number(value);
    } else if (a.startsWith("-")) {
      fail(`cờ không rõ: ${a}. Dùng: ${USAGE}`);
    } else {
      positionals.push(a);
    }
  }
  return {
    fileArg: positionals[0],
    scratchDb: positionals[1] ?? "hoa_shop_drill",
    expect,
  };
}

// Ngày 50: đọc số hàng từng bảng trong header từ output dry-run của
// backup-restore.ts (các dòng "  - <Model>: <n>" do printHeader in).
function parseHeaderCounts(out: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const line of out.split("\n")) {
    const m = /^\s+- (\w+): (\d+)\s*$/.exec(line);
    if (m) counts[m[1]] = Number(m[2]);
  }
  return counts;
}

async function main(): Promise<void> {
  process.loadEnvFile(".env");
  const { fileArg, scratchDb, expect } = parseArgs(process.argv.slice(2));
  if (!fileArg) {
    console.error(`[restore-drill] Dùng: ${USAGE}`);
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
  const expectKeys = Object.keys(expect);
  if (expectKeys.length > 0) {
    console.log(
      `[restore-drill] số live kỳ vọng (--expect-*): ${expectKeys.map((k) => `${k}=${expect[k as keyof typeof expect]}`).join(", ")}`,
    );
  } else {
    console.log(
      "[restore-drill] không có số live kỳ vọng (--expect-*) — chỉ đối chiếu với header; khi diễn tập bản live, Henry đọc số live lúc tải và truyền --expect-products/--expect-orders/--expect-categories.",
    );
  }

  let ok = true;
  const problems: string[] = [];
  // Ngày 50: số hàng trong header của chính bản sao lưu (đọc ở bước 2b).
  let headerCounts: Record<string, number> = {};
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
        // 2b. (Ngày 50) Dry-run backup:restore để đọc header — KHÔNG ghi gì.
        const dryRun = await run(
          "./node_modules/.bin/tsx",
          ["scripts/backup-restore.ts", backupFile],
          { ...process.env, DATABASE_URL: scratchUrlStr },
          "dry-run backup:restore để đọc header",
        );
        if (dryRun.code !== 0) {
          ok = false;
          problems.push("dry-run backup:restore thất bại (sai khóa, tệp hỏng, hoặc header không đọc được)");
          console.log(dryRun.out.slice(-800));
        } else {
          headerCounts = parseHeaderCounts(dryRun.out);
          const headerModels = ["Product", "Order", "Category"];
          if (headerModels.some((m) => headerCounts[m] === undefined)) {
            ok = false;
            problems.push("không đọc được số hàng Product/Order/Category trong header bản sao lưu");
            console.log(dryRun.out.slice(-800));
          } else {
            console.log(
              `[restore-drill] header bản sao lưu: products=${headerCounts["Product"]}, orders=${headerCounts["Order"]}, categories=${headerCounts["Category"]}`,
            );
            if (dryRun.out.includes("không được xác thực")) {
              console.log(
                "[restore-drill] CẢNH BÁO: header bản v1 không được xác thực — số header chỉ tham khảo, đối chiếu với số live kỳ vọng (--expect-*) mới là kiểm chính.",
              );
            }
          }
        }
        if (ok) {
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
      }
      // 4. Đối chiếu baseline trong DB tạm với HEADER (Ngày 50: không còn số ghi cứng 21/3/4).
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
            ["products", b.products, headerCounts["Product"]],
            ["orders", b.orders, headerCounts["Order"]],
            ["categories", b.categories, headerCounts["Category"]],
          ];
          for (const [name, got, wantN] of want) {
            const pass = got === wantN;
            console.log(`[restore-drill] đối chiếu ${name} với header: ${pass ? "PASS" : "FAIL"} (nhận ${got}, header ${wantN})`);
            if (!pass) {
              ok = false;
              problems.push(`${name} = ${got}, header ${wantN}`);
            }
          }
          // 5. (Ngày 50) Đối chiếu thêm với số live kỳ vọng nếu Henry truyền --expect-*.
          if (ok && expectKeys.length > 0) {
            const liveWant: Array<[string, number, number | undefined]> = [
              ["products", b.products, expect.products],
              ["orders", b.orders, expect.orders],
              ["categories", b.categories, expect.categories],
            ];
            for (const [name, got, wantN] of liveWant) {
              if (wantN === undefined) continue;
              const pass = got === wantN;
              console.log(`[restore-drill] đối chiếu ${name} với số live kỳ vọng: ${pass ? "PASS" : "FAIL"} (nhận ${got}, kỳ vọng ${wantN})`);
              if (!pass) {
                ok = false;
                problems.push(`${name} = ${got}, số live kỳ vọng ${wantN}`);
              }
            }
          }
        }
      }
    }
  } finally {
    // 6. Xóa DB tạm kể cả khi rớt.
    const drop = await run(
      "sudo",
      ["-n", "-u", "postgres", "psql", "-v", "ON_ERROR_STOP=1", "-t", "-A", "-c", `DROP DATABASE IF EXISTS "${scratchDb}";`],
      process.env,
      "xóa DB tạm",
    );
    if (drop.code !== 0) console.log("[restore-drill] CẢNH BÁO: không xóa được DB tạm — dọn tay sau.");
  }

  if (ok) {
    const h = `products=${headerCounts["Product"]}, orders=${headerCounts["Order"]}, categories=${headerCounts["Category"]}`;
    const liveNote =
      expectKeys.length > 0 ? " và khớp số live kỳ vọng" : " (chưa đối chiếu số live — không truyền --expect-*)";
    console.log(`[restore-drill] KẾT QUẢ: PASS — khôi phục đúng header (${h})${liveNote}, DB tạm đã xóa.`);
  } else {
    console.log(`[restore-drill] KẾT QUẢ: FAIL — ${problems.join("; ")}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("[restore-drill] Lỗi:", error instanceof Error ? error.message : error);
  process.exit(1);
});
