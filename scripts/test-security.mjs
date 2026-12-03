// Bộ test bảo mật Ngày 17 (S1–S12) — chạy offline trên server
// standalone LOCAL, không đụng production:
//   npm run test:security
//
// Thứ tự:
//   1. Unit test bảo mật (tsx --test, không cần server).
//   2. Quét tĩnh (scripts/security-scan.mjs): phân quyền, allowlist
//      dangerouslySetInnerHTML, SQL thô, bí mật.
//   3. Khởi động server standalone :3000 nếu chưa chạy (NODE_ENV
//      =production để kiểm HSTS), rồi kiểm động
//      (scripts/security-live-check.ts) + quét live chỉ GET/HEAD
//      (scripts/security-scan-live.sh) + so <head> với đường chuẩn
//      (scripts/head-snapshot.ts, Ngày 24 A4), rồi DỪNG :3000 trước
//      bước kiểm không lộ settings nội bộ (Ngày 44 Ưu tiên 2 —
//      script kiểm TỪ CHỐI chạy nếu :3000 còn sống; chỉ dừng khi do
//      battery khởi động, KHÔNG tự tắt server của người khác; không
//      bước nào sau đó còn cần :3000 nên không khởi động lại).
//   4. Dừng server nếu chính script này đã khởi động nó.
// Thoát != 0 khi có bước nào FAIL. Server log: .next/standalone-server.log.
import { execFileSync, spawnSync } from "node:child_process";

const ROOT = new URL("..", import.meta.url).pathname;
const BASE = process.env.SECURITY_BASE_URL ?? "http://localhost:3000";
let failures = 0;

function runStep(name, cmd, args, opts = {}) {
  console.log(`\n== ${name}: ${cmd} ${args.join(" ")} ==`);
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit", ...opts });
  if (r.status !== 0) {
    failures += 1;
    console.log(`!! ${name} FAIL (exit ${r.status})`);
  } else {
    console.log(`-- ${name} OK`);
  }
  return r.status === 0;
}

async function serverUp() {
  try {
    const r = await fetch(`${BASE}/`, { signal: AbortSignal.timeout(3000) });
    return r.status === 200;
  } catch {
    return false;
  }
}

// Ngày 44 Ưu tiên 2: dừng server :3000 (lấy PID chính xác từ `ss`,
// không pgrep theo pattern). Chỉ gọi khi server do battery khởi động
// (startedByUs) — KHÔNG tự tắt server của người khác. Trả true khi
// cổng 3000 đã trống, false khi vẫn còn server sau 5 giây.
function pidOn3000() {
  try {
    return execFileSync("bash", ["-c", "ss -ltnp 2>/dev/null | grep ':3000 ' | grep -oP 'pid=\\K[0-9]+' | head -1"], {
      cwd: ROOT,
      encoding: "utf8",
    }).trim() || null;
  } catch {
    return null;
  }
}

async function stopServer3000() {
  const pid = pidOn3000();
  if (!pid) return true;
  try {
    execFileSync("kill", [pid]);
  } catch {
    return false;
  }
  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (!pidOn3000()) return true;
  }
  return false;
}

const nodeBin = process.execPath;
const npxBin = "npx"; // dùng npx trên PATH — chạy được cả local lẫn CI
// (trước đây ghi cứng ~/tools/node22/bin/node|npx nên trên GitHub
// Actions không chạy được; process.execPath chính là node đang chạy
// script này nên hành vi local không đổi — Ngày 17 Phần D).

// 1. Unit test bảo mật.
runStep("unit test bảo mật", npxBin, [
  "tsx",
  "--test",
  "src/lib/rate-limit.test.ts",
  "src/lib/admin/session-idle.test.ts",
  "src/lib/admin/session-cookie.test.ts",
  "src/lib/security-headers.test.ts",
  "src/lib/markdown.test.ts",
  "src/lib/admin/uploads.test.ts",
  "src/lib/image-pipeline.test.ts",
  "src/lib/client-image.test.ts",
  "src/lib/admin/news-validation.test.ts",
  "src/lib/news-jsonld.test.ts",
  "src/lib/storage.test.ts",
  "src/lib/admin/ip.test.ts",
  "src/lib/admin/password.test.ts",
  // Ngày 20 C7: bộ đọc + safe-fetch của bộ nhập (SSRF, tài nguyên,
  // phân tích dữ liệu, ô công thức).
  "src/lib/import/parse.test.ts",
  "src/lib/safe-fetch.test.ts",
  // Ngày 24 C: xuất CSV (vô hiệu công thức, BOM, ngày giờ VN).
  "src/lib/admin/export.test.ts",
  // Ngày 26 C: thông báo email (chèn tiêu đề, HTML escape, TLS bắt
  // buộc, giới hạn gửi, không rò bí mật/PII).
  "src/lib/email.test.ts",
  // Ngày 27 Phần C: xác thực cron (timing-safe, 503/401, không chạm DB).
  "src/lib/cron-auth.test.ts",
]);

// 2. Quét tĩnh.
runStep("quét tĩnh", nodeBin, ["scripts/security-scan.mjs"]);

// 2b. Lệch schema ↔ migration (Ngày 21 A1): prisma migrate diff
// phải trả "không khác" — lệch thì FAIL (sửa bằng migration
// đồng bộ mới, không sửa tay file migration cũ). Chỉ chạy khi
// DATABASE_URL trỏ localhost; script tự bỏ qua trên remote.
runStep("kiểm migrate diff", npxBin, ["tsx", "scripts/check-migrate-diff.ts"]);

// 2c. Đặt lại indexing TẮT (Ngày 24 F): test:db gieo lại hạt giống
// với mặc định allowIndexing=true → <head> mất thẻ robots noindex
// và test:head FAIL giả. Chỉ chạm DB localhost; script tự bỏ qua
// trên remote. Chạy TRƯỚC khi khởi động server (server cache cài đặt).
runStep("đặt lại indexing TẮT", npxBin, ["tsx", "scripts/reset-allow-indexing-off.ts"]);

// 3. Server standalone + kiểm động.
const alreadyUp = await serverUp();
let startedByUs = false;
if (!alreadyUp) {
  console.log("\n== khởi động server standalone :3000 (NODE_ENV=production) ==");
  const r = spawnSync("bash", ["scripts/start-standalone.sh", "3000"], {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "production", PATH: `${process.env.HOME}/tools/node22/bin:${process.env.PATH}` },
  });
  if (r.status !== 0 || !(await serverUp())) {
    failures += 1;
    console.log("!! không khởi động được server standalone");
  } else {
    startedByUs = true;
  }
} else {
  console.log("\n== server :3000 đã chạy — dùng luôn (không dừng sau khi xong) ==");
}

if (failures === 0 || (await serverUp())) {
  runStep("kiểm động", npxBin, ["tsx", "scripts/security-live-check.ts", BASE]);
  runStep("quét live (GET/HEAD)", "bash", ["scripts/security-scan-live.sh", BASE]);
  // Ngày 24 A4: so <head> với đường chuẩn (cần server đang chạy).
  runStep("so <head> với đường chuẩn", npxBin, ["tsx", "scripts/head-snapshot.ts", BASE]);
  // Ngày 42 Ưu tiên 2: kiểm HTTP chống hồi quy lộ settings nội bộ —
  // nếu layout.tsx bị sửa về settings={settings} thì vẫn compile
  // được (kiểu cấu trúc) nhưng bước này PHẢI đỏ. Script tự seed
  // marker giả → khởi server standalone RIÊNG trên cổng trống →
  // kiểm /, trang SP, /cart → restore marker trong finally (kể cả
  // khi FAIL) rồi xóa cache đĩa SAU restore (Ngày 44). Không dùng lại
  // server :3000: getSettings() đọc qua unstable_cache (tag
  // "site-settings", không TTL) nên seed sau khi server chạy không
  // làm mất hiệu lực cache — kiểm trên :3000 sẽ xanh giả.
  // Ngày 44 Ưu tiên 2: DỪNG :3000 trước bước này khi do battery khởi
  // động (startedByUs) — script kiểm TỪ CHỐI chạy nếu :3000 còn sống
  // (server đang chạy giữ marker trong BỘ NHỚ, xóa cache đĩa không
  // đủ — thực nghiệm memcache44.log). Nếu :3000 do người khác bật thì
  // KHÔNG tự tắt: bước kiểm sẽ từ chối, battery FAIL và báo. Không
  // bước nào sau bước này còn cần :3000 nên KHÔNG khởi động lại.
  if (startedByUs) {
    console.log("\n== dừng server :3000 trước bước kiểm không lộ settings (Ngày 44) ==");
    if (!(await stopServer3000())) {
      console.log("!! không dừng được server :3000 — bước kiểm sẽ từ chối chạy, battery FAIL ở bước đó");
    }
  } else if (await serverUp()) {
    console.log("\n== server :3000 do người khác bật — KHÔNG tự tắt (Ngày 44); bước kiểm sẽ từ chối chạy, battery FAIL ==");
  }
  runStep("kiểm không lộ settings nội bộ (HTTP)", npxBin, ["tsx", "scripts/check-no-internal-settings.ts"]);
}

if (startedByUs) {
  console.log("\n== dừng server standalone đã khởi động ==");
  if (!(await stopServer3000())) {
    console.log("(không dừng được server — kiểm tra tay cổng 3000)");
  }
}

console.log(`\ntest:security: ${failures === 0 ? "TẤT CẢ ĐẠT" : `${failures} bước FAIL`}`);
process.exit(failures === 0 ? 0 : 1);
