// Bộ test bảo mật Ngày 17 (S1–S12) — chạy offline trên server
// standalone LOCAL, không đụng production:
//   npm run test:security
//
// Cổng battery RIÊNG: 3443 (Ngày 45 Ưu tiên 3) — không trùng :3000
// của SeeCar / `next dev` mặc định, không trùng 3442 của server riêng
// trong phép kiểm không lộ settings.
//
// Thứ tự:
//   1. Unit test bảo mật (tsx --test, không cần server).
//   2. Quét tĩnh (scripts/security-scan.mjs): phân quyền, allowlist
//      dangerouslySetInnerHTML, SQL thô, bí mật.
//   3. Khởi động server standalone trên cổng battery nếu chưa chạy
//      (NODE_ENV=production để kiểm HSTS), rồi kiểm động
//      (scripts/security-live-check.ts) + quét live chỉ GET/HEAD
//      (scripts/security-scan-live.sh) + so <head> với đường chuẩn
//      (scripts/head-snapshot.ts, Ngày 24 A4), rồi DỪNG cổng battery
//      trước bước kiểm không lộ settings nội bộ (Ngày 44 Ưu tiên 2 —
//      script kiểm TỪ CHỐI chạy nếu cổng battery còn sống).
//   4. Dừng server nếu chính script này đã khởi động nó.
// Thoát != 0 khi có bước nào FAIL. Server log: .next/standalone-server.log.
//
// CHỈ KILL PID DO CHÍNH MÌNH KHỞI ĐỘNG (Ngày 45 Ưu tiên 3, phát hiện 3):
// PID server do start-standalone.sh ghi vào .next/standalone-server.pid
// (lấy từ `ss` sau khi server lên). Trước khi kill, đối chiếu PID đang
// giữ cổng với PID trong file + cwd/tên tiến trình là server standalone
// của repo này (chống PID bị tái sử dụng; Next tự đổi tên tiến trình
// thành "next-server (v...)" nên cmdline không còn chứa đường dẫn
// server.js — đã kiểm thực tế Ngày 45). Nếu cổng do tiến trình khác giữ
// thì DỪNG LẠI và báo, KHÔNG tự tắt server của người khác — battery FAIL ở bước đó.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
// Cổng battery riêng (Ngày 45): mọi bước local dùng cổng này, không dùng :3000.
const BATTERY_PORT = 3443;
const BASE = process.env.SECURITY_BASE_URL ?? `http://localhost:${BATTERY_PORT}`;
const PID_FILE = path.join(ROOT, ".next/standalone-server.pid");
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

// serverUp() là kiểm SẴN SÀNG (server có trả HTTP 200 không) — khác với
// kiểm cổng BẬN (xem portListening bên dưới). Một cổng bị chiếm mà không
// trả lời HTTP vẫn tính là "server chưa sẵn sàng" ở đây, nhưng tính là
// BẬN khi quyết định có được khởi động server mới hay không (phát hiện 2).
async function serverUp() {
  try {
    const r = await fetch(`${BASE}/`, { signal: AbortSignal.timeout(3000) });
    return r.status === 200;
  } catch {
    return false;
  }
}

// Ngày 45 Ưu tiên 3, phát hiện 2: kiểm cổng BẬN bằng socket đang nghe
// (`ss -ltn`), KHÔNG bằng phản hồi HTTP. Một tiến trình chiếm cổng mà
// không trả lời HTTP (treo, hoặc không phải HTTP) vẫn bị tính là BẬN —
// logic cũ (fetch timeout 3s → coi là trống) cho qua nhầm, đã tái hiện
// ĐỎ Ngày 45 (red-port45.log).
function portListening(port) {
  try {
    const out = execFileSync("ss", ["-ltn"], { cwd: ROOT, encoding: "utf8" });
    return out.split("\n").some((line) => line.includes(`:${port} `));
  } catch {
    // Không chạy được `ss` thì không xác định được cổng trống hay bận —
    // fail-closed: coi như BẬN để không khởi động chồng lên server khác.
    console.log("!! không kiểm được cổng bằng `ss` — coi như cổng bận (fail-closed).");
    return true;
  }
}

// PID đang giữ một cổng (lấy chính xác từ `ss`, không pgrep theo pattern).
function pidOnPort(port) {
  try {
    return execFileSync("bash", ["-c", `ss -ltnp 2>/dev/null | grep ':${port} ' | grep -oP 'pid=\\K[0-9]+' | head -1`], {
      cwd: ROOT,
      encoding: "utf8",
    }).trim() || null;
  } catch {
    return null;
  }
}

// Tiến trình này có phải server standalone của repo này không —
// cwd phải là <repo>/.next/standalone (server.js tự chdir vào đó khi
// chạy) và tên tiến trình phải bắt đầu bằng "next-server". Next tự đổi
// tên tiến trình nên /proc/<pid>/cmdline KHÔNG còn chứa đường dẫn
// server.js (đã kiểm thực tế Ngày 45). Chống PID trong file bị hệ điều
// hành tái sử dụng cho tiến trình khác.
function isOwnStandaloneServer(pid) {
  try {
    const cwd = fs.readlinkSync(`/proc/${pid}/cwd`);
    if (cwd !== path.join(ROOT, ".next/standalone")) return false;
    const cmdline = fs.readFileSync(`/proc/${pid}/cmdline`, "utf8").replaceAll("\0", " ");
    return cmdline.startsWith("next-server");
  } catch {
    return false;
  }
}

function readRecordedPid() {
  try {
    return fs.readFileSync(PID_FILE, "utf8").trim() || null;
  } catch {
    return null;
  }
}

// Ngày 45 Ưu tiên 3, phát hiện 3: chỉ dừng server do CHÍNH MÌNH khởi
// động. Đối chiếu 2 lớp trước khi kill: (a) PID đang giữ cổng phải
// khớp expectedPid (PID do start-standalone.sh ghi vào file PID sau
// khi server lên); (b) cwd của PID đó phải là <repo>/.next/standalone
// và tên tiến trình phải bắt đầu bằng "next-server". Nếu cổng trống thì
// trả true ngay (không có gì để dừng).
// Nếu cổng do tiến trình khác giữ thì KHÔNG kill, in rõ lý do và trả
// false — người gọi phải DỪNG LẠI và báo, không tự tắt.
async function stopOwnServer(port, expectedPid) {
  const pid = pidOnPort(port);
  if (!pid) {
    console.log(`stopOwnServer: cổng ${port} đã trống — không có gì để dừng.`);
    return true;
  }
  console.log(`stopOwnServer: cổng ${port} đang bị giữ bởi PID ${pid}; PID do battery khởi động: ${expectedPid ?? "(không có)"}.`);
  if (!expectedPid || pid !== String(expectedPid) || !isOwnStandaloneServer(pid)) {
    console.log(
      `!! KHÔNG DỪNG: PID ${pid} trên cổng ${port} KHÔNG phải server do battery khởi động — KHÔNG tự tắt server của người khác.`,
    );
    return false;
  }
  try {
    execFileSync("kill", [pid]);
  } catch {
    return false;
  }
  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (!pidOnPort(port)) {
      console.log(`stopOwnServer: đã dừng server của mình (PID ${pid}) trên cổng ${port}.`);
      try {
        fs.rmSync(PID_FILE, { force: true });
      } catch {}
      return true;
    }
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

// 3. Server standalone + kiểm động (cổng battery riêng, Ngày 45).
// Quản lý server local CHỈ khi BASE là localhost; BASE remote (vd live)
// thì bỏ qua mọi bước khởi động/dừng local.
// Nếu cổng battery đang bận: chỉ dùng lại khi PID giữ cổng khớp file PID
// + cwd là <repo>/.next/standalone và tên tiến trình bắt đầu bằng
// "next-server" (server do battery lần trước để lại); nếu do tiến trình
// khác giữ thì DỪNG LẠI, báo rõ, FAIL —
// KHÔNG tự tắt, KHÔNG chạy kiểm động lên server của người khác.
const baseUrl = (() => {
  try {
    return new URL(BASE);
  } catch {
    return null;
  }
})();
const isLocalBase =
  baseUrl &&
  (baseUrl.hostname === "localhost" || baseUrl.hostname === "127.0.0.1" || baseUrl.hostname === "::1");
const localPort = isLocalBase ? Number(baseUrl.port || BATTERY_PORT) : BATTERY_PORT;

let startedByUs = false;
let startedPid = null;
let serverAvailable = false;
if (!isLocalBase) {
  serverAvailable = await serverUp();
  if (!serverAvailable) {
    failures += 1;
    console.log(`!! BASE remote (${BASE}) không trả 200 — không kiểm được.`);
  }
} else if (portListening(localPort)) {
  // Cổng bận: có phải server của chính battery (lần chạy trước để lại)?
  const holderPid = pidOnPort(localPort);
  const recordedPid = readRecordedPid();
  if (holderPid && recordedPid && holderPid === recordedPid && isOwnStandaloneServer(holderPid)) {
    console.log(`\n== cổng battery ${localPort} đang chạy server của battery lần trước (PID ${holderPid}, khớp file PID) — dùng lại ==`);
    startedByUs = true;
    startedPid = holderPid;
    serverAvailable = await serverUp();
    if (!serverAvailable) {
      failures += 1;
      console.log(`!! server của mình trên cổng ${localPort} (PID ${holderPid}) không trả 200 — không dùng được.`);
    }
  } else {
    failures += 1;
    console.log(
      `\n!! cổng battery ${localPort} đang bị tiến trình khác giữ (PID ${holderPid ?? "(không rõ)"}, file PID ghi: ${recordedPid ?? "(không có)"}) — KHÔNG tự tắt server của người khác, KHÔNG chạy kiểm động lên đó. Dừng tay tiến trình đó rồi chạy lại.`,
    );
  }
} else {
  console.log(`\n== khởi động server standalone cổng battery ${localPort} (NODE_ENV=production) ==`);
  const r = spawnSync("bash", ["scripts/start-standalone.sh", String(localPort)], {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "production", PATH: `${process.env.HOME}/tools/node22/bin:${process.env.PATH}` },
  });
  if (r.status !== 0 || !(await serverUp())) {
    failures += 1;
    console.log("!! không khởi động được server standalone");
  } else {
    startedByUs = true;
    startedPid = readRecordedPid();
    serverAvailable = true;
    console.log(`test-security: server do battery khởi động (PID ${startedPid ?? "(không rõ)"}) trên cổng ${localPort}.`);
  }
}

if (serverAvailable) {
  runStep("kiểm động", npxBin, ["tsx", "scripts/security-live-check.ts", BASE]);
  runStep("quét live (GET/HEAD)", "bash", ["scripts/security-scan-live.sh", BASE]);
  // Ngày 24 A4: so <head> với đường chuẩn (cần server đang chạy).
  runStep("so <head> với đường chuẩn", npxBin, ["tsx", "scripts/head-snapshot.ts", BASE]);
  // Ngày 42 Ưu tiên 2: kiểm HTTP chống hồi quy lộ settings nội bộ —
  // nếu layout.tsx bị sửa về settings={settings} thì vẫn compile
  // được (kiểu cấu trúc) nhưng bước này PHẢI đỏ. Script tự seed
  // marker giả → khởi server standalone RIÊNG trên cổng trống (3442) →
  // kiểm /, trang SP, /cart → restore marker trong finally (kể cả
  // khi FAIL) rồi xóa cache đĩa SAU restore (Ngày 44). Không dùng lại
  // server cổng battery: getSettings() đọc qua unstable_cache (tag
  // "site-settings", không TTL) nên seed sau khi server chạy không
  // làm mất hiệu lực cache — kiểm trên cổng battery sẽ xanh giả.
  // Ngày 44 Ưu tiên 2: DỪNG cổng battery trước bước này khi do battery
  // khởi động (startedByUs) — script kiểm TỪ CHỐI chạy nếu cổng battery
  // còn sống (server đang chạy giữ marker trong BỘ NHỚ, xóa cache đĩa
  // không đủ — thực nghiệm memcache44.log). Ngày 45: chỉ dừng PID đã
  // đối chiếu (stopOwnServer); nếu cổng battery do người khác bật thì
  // KHÔNG tự tắt: bước kiểm sẽ từ chối, battery FAIL và báo. Không
  // bước nào sau bước này còn cần cổng battery nên KHÔNG khởi động lại.
  if (startedByUs) {
    console.log(`\n== dừng server cổng battery ${localPort} (PID ${startedPid}) trước bước kiểm không lộ settings (Ngày 44/45) ==`);
    if (!(await stopOwnServer(localPort, startedPid))) {
      console.log(`!! không dừng được server cổng ${localPort} — bước kiểm sẽ từ chối chạy, battery FAIL ở bước đó`);
    }
  } else if (portListening(localPort)) {
    console.log(`\n== server cổng ${localPort} do người khác bật — KHÔNG tự tắt; bước kiểm sẽ từ chối chạy, battery FAIL ==`);
  }
  runStep("kiểm không lộ settings nội bộ (HTTP)", npxBin, ["tsx", "scripts/check-no-internal-settings.ts"]);
}

if (startedByUs) {
  console.log("\n== dừng server standalone đã khởi động ==");
  if (!(await stopOwnServer(localPort, startedPid))) {
    console.log(`(không dừng được server — kiểm tra tay cổng ${localPort})`);
  }
}

console.log(`\ntest:security: ${failures === 0 ? "TẤT CẢ ĐẠT" : `${failures} bước FAIL`}`);
process.exit(failures === 0 ? 0 : 1);
