// Khởi động server standalone local cho e2e.
// An toàn: TỪ CHỐI khi DATABASE_URL không phải localhost hoặc
// NODE_ENV=production (theo mẫu scripts/clean-test-data.ts).
// Server chạy bằng file .env TẠM (.env.e2e) — copy của .env với
// ADMIN_PASSWORD_HASH thay bằng mật khẩu tạm ngẫu nhiên của lần
// chạy (băm scrypt, ghi bằng Node để không nội suy `$` trong hash).
// File .env gốc KHÔNG BAO GIỜ bị sửa; .env.e2e xóa sau khi chạy.
import { spawn, execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { randomBytes, scryptSync } from "node:crypto";
import { createRequire } from "node:module";
import { sleep } from "./cdp.mjs";

const require = createRequire(import.meta.url);

export function dbHostIsLocalhost(databaseUrl) {
  try {
    const host = new URL((databaseUrl ?? "").trim()).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

export function guardLocalhost(repoRoot) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("e2e: từ chối chạy khi NODE_ENV=production");
  }
  const envPath = path.join(repoRoot, ".env");
  if (!fs.existsSync(envPath)) throw new Error("e2e: thiếu file .env");
  const lines = fs.readFileSync(envPath, "utf8").split("\n");
  const dbLine = lines.find((l) => l.startsWith("DATABASE_URL="));
  let url = (dbLine ?? "").slice("DATABASE_URL=".length).trim();
  // .env có thể bọc giá trị trong "..." — bỏ ngoặc trước khi parse.
  if ((url.startsWith('"') && url.endsWith('"')) || (url.startsWith("'") && url.endsWith("'"))) {
    url = url.slice(1, -1);
  }
  if (!dbHostIsLocalhost(url)) {
    throw new Error("e2e: từ chối chạy — host của DATABASE_URL không phải localhost");
  }
  return url;
}

export function makeTempPassword() {
  return "e2e-" + randomBytes(9).toString("base64url");
}

export function hashAdminPassword(password) {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

// Viết .env.e2e: thay đúng dòng ADMIN_PASSWORD_HASH (ghi bằng Node,
// không qua shell/perl để `$` trong hash không bị nội suy).
export function writeTempEnv(repoRoot, tempPassword, siteUrl) {
  const src = fs.readFileSync(path.join(repoRoot, ".env"), "utf8");
  const hash = hashAdminPassword(tempPassword);
  const lines = src.split("\n");
  let replaced = false;
  let siteReplaced = false;
  const out = lines.map((l) => {
    if (l.startsWith("ADMIN_PASSWORD_HASH=")) {
      replaced = true;
      return `ADMIN_PASSWORD_HASH=${hash}`;
    }
    // Ảnh upload lưu URL tuyệt đối theo SITE_URL (siteConfig.url):
    // phải trỏ đúng origin server e2e, không thì CSP img-src 'self'
    // chặn ảnh (server chạy cổng trống, khác :3000 trong .env).
    if (siteUrl && l.startsWith("SITE_URL=")) {
      siteReplaced = true;
      return `SITE_URL=${siteUrl}`;
    }
    return l;
  });
  if (!replaced) out.push(`ADMIN_PASSWORD_HASH=${hash}`);
  if (siteUrl && !siteReplaced) out.push(`SITE_URL=${siteUrl}`);
  const tmpPath = path.join(repoRoot, ".env.e2e");
  fs.writeFileSync(tmpPath, out.join("\n"), "utf8");
  return tmpPath;
}

function execAsync(file, args, opts) {
  return new Promise((resolve, reject) => {
    execFile(file, args, opts, (err, stdout, stderr) => {
      if (err) reject(new Error(`${file} ${args.join(" ")} thất bại: ${stderr || err.message}`));
      else resolve({ stdout, stderr });
    });
  });
}

export async function ensureBuild(repoRoot, log) {
  const serverJs = path.join(repoRoot, ".next/standalone/server.js");
  // Ngày 32 A: mặc định LUÔN build lại — build cũ trong
  // .next/standalone không tự đổi sau khi sửa code server, suite
  // e2e đã từng chạy nhầm build cũ (Ngày 31). Chỉ bỏ qua khi đặt
  // E2E_SKIP_BUILD=1 (verify:full đặt biến này vì verify.sh vừa
  // build xong ngay trước bước e2e), và phải log cảnh báo rõ.
  if (process.env.E2E_SKIP_BUILD === "1") {
    if (fs.existsSync(serverJs)) {
      log("e2e: CẢNH BÁO — E2E_SKIP_BUILD=1, BỎ QUA build và dùng build hiện có (có thể là code cũ — chỉ dùng khi vừa build xong, vd trong verify:full).");
      return;
    }
    log("e2e: CẢNH BÁO — E2E_SKIP_BUILD=1 nhưng chưa có build standalone, vẫn phải build...");
  } else {
    log("e2e: build lại code hiện tại (mặc định luôn build — tránh chạy build cũ sau khi sửa code)...");
  }
  await execAsync("npm", ["run", "build"], { cwd: repoRoot, env: { ...process.env, PATH: `${process.env.HOME}/tools/node22/bin:${process.env.PATH}` } });
  log("e2e: build xong.");
}

function pidOnPort(port) {
  try {
    const out = require("node:child_process").execSync(
      `ss -ltnp 2>/dev/null | grep ":${port} " | grep -oP 'pid=\\K[0-9]+' | head -1`,
      { encoding: "utf8" },
    );
    return out.trim() || null;
  } catch {
    return null;
  }
}

export async function startStandalone(repoRoot, port, envFile, log) {
  const nodeBin = fs.existsSync(`${process.env.HOME}/tools/node22/bin/node`)
    ? `${process.env.HOME}/tools/node22/bin/node`
    : "node";
  // Ngày 45 Ưu tiên 3, phát hiện 3: cổng vừa được freePort() xác nhận
  // trống nên bình thường không có ai giữ. Nếu có PID giữ cổng thì đó
  // là tiến trình lạ chen vào giữa chừng — TỪ CHỐI khởi động, KHÔNG
  // tự tắt server của người khác.
  const oldPid = pidOnPort(port);
  if (oldPid) {
    throw new Error(
      `e2e: TỪ CHỐI khởi động — cổng ${port} đang bị tiến trình khác giữ (PID ${oldPid}); KHÔNG tự tắt server của người khác. Dừng tay tiến trình đó rồi chạy lại.`,
    );
  }
  // Xóa cache đĩa của standalone để đọc cài đặt mới từ DB (bài học
  // Ngày 15: sửa site_settings bằng SQL không làm mất hiệu lực cache).
  fs.rmSync(path.join(repoRoot, ".next/standalone/.next/cache"), { recursive: true, force: true });
  // Copy static + public vào standalone SAU build (như start-standalone.sh).
  fs.rmSync(path.join(repoRoot, ".next/standalone/.next/static"), { recursive: true, force: true });
  fs.rmSync(path.join(repoRoot, ".next/standalone/public"), { recursive: true, force: true });
  fs.cpSync(path.join(repoRoot, ".next/static"), path.join(repoRoot, ".next/standalone/.next/static"), { recursive: true });
  fs.cpSync(path.join(repoRoot, "public"), path.join(repoRoot, ".next/standalone/public"), { recursive: true });

  const logFile = path.join(repoRoot, ".next/standalone-server.log");
  const logFd = fs.openSync(logFile, "a");
  const server = spawn(
    nodeBin,
    [`--env-file=${envFile}`, ".next/standalone/server.js"],
    { cwd: repoRoot, stdio: ["ignore", logFd, logFd], env: { ...process.env, PORT: String(port) } },
  );
  const base = `http://localhost:${port}`;
  let up = false;
  for (let i = 0; i < 30; i++) {
    await sleep(1000);
    try {
      const res = await fetch(`${base}/`);
      if (res.status === 200) {
        up = true;
        break;
      }
    } catch {}
    if (server.exitCode !== null) throw new Error(`e2e: server thoát sớm (mã ${server.exitCode}) — xem ${logFile}`);
  }
  if (!up) throw new Error(`e2e: server không trả 200 sau 30 s — xem ${logFile}`);
  // Kiểm một chunk JS mà trang chủ tham chiếu trả 200.
  const homeHtml = await (await fetch(`${base}/`)).text();
  const chunk = /\/_next\/static\/chunks\/[^"]*\.js/.exec(homeHtml)?.[0];
  if (chunk) {
    const rc = await fetch(`${base}${chunk}`);
    if (rc.status !== 200) throw new Error(`e2e: chunk ${chunk} trả ${rc.status}`);
  }
  log(`e2e: server lên tại ${base} (PID ${server.pid}).`);
  return { server, base, uploadsDir: path.join(repoRoot, ".next/standalone/public/uploads"), logFile };
}

// Dừng server riêng của phép kiểm / e2e. Chỉ kill tiến trình do chính
// mình khởi động (proc.pid). Trả true khi cổng đã trống, false khi cổng
// vẫn bị giữ (kể cả khi tiến trình giữ cổng không phải của mình — khi
// đó KHÔNG kill, chỉ log rõ để người gọi tính là FAIL).
// Ngày 45 Ưu tiên 3, phát hiện 3: code cũ kill bất kỳ PID nào giữ cổng
// ở bước fallback — nếu server của mình chết và tiến trình khác chiếm
// cổng thì tiến trình khác sẽ bị tắt oan.
export async function stopServer(proc, port) {
  try {
    proc.kill();
  } catch {}
  for (let i = 0; i < 10; i++) {
    if (!pidOnPort(port)) return true;
    await sleep(500);
  }
  const pid = pidOnPort(port);
  if (!pid) return true;
  if (Number(pid) !== proc.pid) {
    console.log(
      `e2e: KHÔNG DỪNG — cổng ${port} đang bị giữ bởi PID ${pid}, không phải server của mình (PID ${proc.pid}); KHÔNG tự tắt server của người khác.`,
    );
    return false;
  }
  try {
    process.kill(Number(pid));
  } catch {}
  for (let i = 0; i < 10; i++) {
    if (!pidOnPort(port)) return true;
    await sleep(500);
  }
  return !pidOnPort(port);
}

export function freePort(start = 3321) {
  // Tìm cổng trống bằng cách bind thử (đồng bộ, đủ cho runner).
  const net = require("node:net");
  return new Promise((resolve) => {
    const tryPort = (p) => {
      const s = net.createServer();
      s.once("error", () => tryPort(p + 1));
      s.once("listening", () => s.close(() => resolve(p)));
      s.listen(p, "127.0.0.1");
    };
    tryPort(start);
  });
}
