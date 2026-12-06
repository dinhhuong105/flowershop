// Runner e2e — `npm run test:e2e [-- --only shop,checkout]`
// Chạy toàn bộ suite trên server standalone local + Chrome headless
// thật (CDP thô, không thêm phụ thuộc). Mỗi suite tự dọn dữ liệu
// của mình; cuối lần chạy: dọn toàn bộ tiền tố E2E + kiểm DB về
// đúng đường chuẩn (21 SP / 3 đơn / 4 danh mục, allowIndexing=false).
// An toàn: từ chối khi DATABASE_URL không phải localhost.
// Log đầy đủ ghi ra e2e/shots/e2e-<timestamp>.log.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFile, execSync } from "node:child_process";
import { CDP, evaljs, launchChrome, sleep } from "./lib/cdp.mjs";
import { Checks } from "./lib/checks.mjs";
import { createPageCtx } from "./lib/ctx.mjs";
import {
  ensureBuild,
  freePort,
  guardLocalhost,
  makeTempPassword,
  startStandalone,
  stopServer,
  writeTempEnv,
} from "./lib/server.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shotsDir = path.join(repoRoot, "e2e", "shots");
const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const logFile = path.join(shotsDir, `e2e-${ts}.log`);
fs.mkdirSync(shotsDir, { recursive: true });
const logStream = fs.createWriteStream(logFile, { flags: "a" });
// Ngày 37-2: đếm "418"/"Hydration" trong log e2e để theo dõi #418.
// Ngày 60 P2: chỉ khớp ngữ cảnh HTTP thật ("HTTP 418", "status 418",
// "418 I'm a teapot", "#418") hoặc từ "Hydration" — mẫu cũ /418/
// đếm nhầm cả PID/cổng chứa 418 (vd "pid 41823", "port 4180").
const HYDRATION_HIT_RE = /HTTP 418|status 418|418 I'm a teapot|#418|Hydration/;
let hydrationHits = 0;
function log(...args) {
  const line = args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" ");
  if (HYDRATION_HIT_RE.test(line)) hydrationHits++;
  console.log(line);
  logStream.write(line + "\n");
}

// Ngày 37-2: chẩn đoán flake "server e2e chết giữa suite"
// (Ngày 36 §10.4 — server cổng 3321 chết giữa suite admin, chưa rõ
// nguyên nhân, 1/2 lần chạy của Pi Em). Log server được cắt theo
// từng suite; cuối mỗi suite ghi snapshot free -m + dmesg tail.
// Không tự retry ngầm để che lỗi: server chết thì ghi rõ và để
// các suite sau rớt tự nhiên.
const serverLogPath = path.join(repoRoot, ".next/standalone-server.log");

async function checkServerAlive(serverProc, base) {
  if (!serverProc) return { alive: false, why: "chưa có tiến trình server" };
  if (serverProc.exitCode !== null) return { alive: false, why: `tiến trình đã thoát (mã ${serverProc.exitCode})` };
  try {
    const res = await fetch(`${base}/`, { signal: AbortSignal.timeout(5000) });
    if (res.status === 200) return { alive: true };
    return { alive: false, why: `trả ${res.status} thay vì 200` };
  } catch (err) {
    return { alive: false, why: `fetch lỗi: ${String(err).slice(0, 120)}` };
  }
}

function vnStamp() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().replace("T", " ").slice(0, 19);
}

function snapshotHealth(outFile, suite, aliveInfo) {
  let free = "(không đọc được free -m)";
  try {
    free = execSync("free -m", { encoding: "utf8" }).trim();
  } catch {}
  let dmesg = "(không đọc được dmesg)";
  try {
    dmesg = execSync("dmesg 2>/dev/null | tail -20", { encoding: "utf8" }).trim() || "(dmesg trống)";
  } catch {}
  fs.writeFileSync(
    outFile,
    [
      `server-health sau suite ${suite} — ${vnStamp()} giờ VN`,
      `server: ${aliveInfo.alive ? "SỐNG" : "CHẾT — " + aliveInfo.why}`,
      "--- free -m ---",
      free,
      "--- dmesg tail -20 ---",
      dmesg,
      "",
    ].join("\n"),
  );
}

const SUITES = [
  { name: "shop", file: "./shop.e2e.mjs" },
  { name: "checkout", file: "./checkout.e2e.mjs" },
  { name: "day58", file: "./day58.e2e.mjs" },
  { name: "day59voucher", file: "./day59-voucher-form.e2e.mjs" },
  { name: "day60ratelimit", file: "./day60-voucher-ratelimit.e2e.mjs" },
  { name: "day61edengift", file: "./day61-edengift.e2e.mjs" },
  { name: "day62reviewqueue", file: "./day62-review-queue.e2e.mjs" },
  { name: "admin", file: "./admin.e2e.mjs" },
  { name: "totp", file: "./totp.e2e.mjs" },
  { name: "quality", file: "./quality.e2e.mjs" },
];

function parseArgs() {
  const onlyArg = process.argv.find((a) => a.startsWith("--only="));
  const only = onlyArg ? onlyArg.slice("--only=".length).split(",").map((s) => s.trim()) : null;
  // Hỗ trợ cả dạng `npm run test:e2e -- --only shop,checkout` (npm
  // truyền nguyên chuỗi sau `--` vào argv).
  const onlyIdx = process.argv.indexOf("--only");
  const only2 = onlyIdx >= 0 ? process.argv[onlyIdx + 1]?.split(",").map((s) => s.trim()) : null;
  return { only: only ?? only2 };
}

function runTsx(script, args) {
  return new Promise((resolve) => {
    const nodeBin = fs.existsSync(`${process.env.HOME}/tools/node22/bin/node`)
      ? `${process.env.HOME}/tools/node22/bin/node`
      : "node";
    execFile(
      nodeBin,
      ["./node_modules/tsx/dist/cli.mjs", script, ...args],
      { cwd: repoRoot, env: { ...process.env, PATH: `${process.env.HOME}/tools/node22/bin:${process.env.PATH}` } },
      (err, stdout, stderr) => resolve({ ok: !err, out: (stdout + stderr).trim() }),
    );
  });
}

async function main() {
  const started = Date.now();
  const { only } = parseArgs();
  const selected = only ? SUITES.filter((s) => only.includes(s.name)) : SUITES;
  if (only && selected.length === 0) {
    log(`e2e: không có suite nào khớp --only=${only.join(",")} (có: ${SUITES.map((s) => s.name).join(",")})`);
    process.exitCode = 2;
    return;
  }
  log(`e2e: bắt đầu ${new Date().toLocaleString("vi-VN")} — suites: ${selected.map((s) => s.name).join(", ")}`);
  log(`e2e: log đầy đủ: ${logFile}`);

  let serverProc = null;
  let chromeProc = null;
  let cdp = null;
  let port = 0;
  const allChecks = [];
  try {
    guardLocalhost(repoRoot);
    log("e2e: guard localhost OK (DATABASE_URL trỏ localhost, không production).");
    // Suite shop cần danh mục phụ để menu tràn vào "Xem thêm" — seed
    // TRƯỚC khi server lên vì header dùng Data Cache (seed sau khi
    // server lên thì menu không thấy danh mục mới cho tới khi restart).
    if (selected.some((s) => s.name === "shop")) {
      const pre = await runTsx("e2e/lib/e2e-db.ts", ["seed-shop"]);
      log(`e2e: seed-shop trước khi lên server: ${pre.out.slice(-80)}`);
    }
    await ensureBuild(repoRoot, log);
    const tempPassword = makeTempPassword();
    // Chọn cổng TRƯỚC khi viết .env.e2e để SITE_URL trỏ đúng origin
    // server e2e (xem writeTempEnv).
    port = await freePort(3321);
    const envFile = writeTempEnv(repoRoot, tempPassword, `http://localhost:${port}`);
    log("e2e: đã viết .env.e2e tạm (mật khẩu admin tạm ngẫu nhiên, chỉ trong tiến trình này).");
    const startedServer = await startStandalone(repoRoot, port, envFile, log);
    serverProc = startedServer.server;
    const base = startedServer.base;
    const uploadsDir = startedServer.uploadsDir;

    const chromePort = port + 100;
    const profileDir = path.join(repoRoot, "e2e", ".chrome-profile");
    const launched = await launchChrome(chromePort, profileDir);
    chromeProc = launched.chrome;
    cdp = await CDP.connect(launched.wsUrl);
    log("e2e: Chrome headless đã lên.");

    const shared = { base, repoRoot, shotsDir, uploadsDir, adminPassword: tempPassword, log };

    for (const suite of selected) {
      const checks = new Checks(suite.name, log);
      allChecks.push(checks);
      // Ngày 37-2: kiểm server còn sống TRƯỚC suite — chết thì ghi rõ.
      const aliveBefore = await checkServerAlive(serverProc, base);
      if (!aliveBefore.alive) {
        log(`SERVER DIED trước suite ${suite.name} — ${aliveBefore.why}`);
      }
      const sliceStart = fs.existsSync(serverLogPath) ? fs.statSync(serverLogPath).size : 0;
      const mod = await import(suite.file);
      const sessionId = await cdp.newPage();
      // Cô lập phiên giữa các suite: checkout đăng nhập admin để
      // kiểm đơn, cookie phiên đó nằm chung browser context — nếu
      // không xóa, suite admin/totp sau đó vào /login sẽ bị redirect
      // sang /admin (không còn #login-username) và rớt ngay bước đầu.
      await cdp.send("Network.enable", {}, sessionId).catch(() => {});
      await cdp.send("Network.clearBrowserCookies", {}, sessionId).catch(() => {});
      await evaljs(cdp, sessionId, "localStorage.clear(); sessionStorage.clear();").catch(() => {});
      const ctx = createPageCtx({ cdp, sessionId, base, checks, log, shotsDir, repoRoot });
      ctx.shared = shared;
      log(`\n== e2e: suite ${suite.name} ==`);
      const t0 = Date.now();
      try {
        await mod.run(ctx);
      } catch (err) {
        checks.check(`suite ${suite.name} chạy hết không ném lỗi`, false, String(err).slice(0, 400));
        log(`e2e: suite ${suite.name} ném lỗi: ${err?.stack || err}`);
      } finally {
        try {
          if (typeof mod.cleanup === "function") await mod.cleanup(ctx);
        } catch (err) {
          checks.check(`suite ${suite.name} tự dọn không ném lỗi`, false, String(err).slice(0, 300));
        }
        try {
          await cdp.closePage(sessionId);
        } catch {}
      }
      log(`== e2e: suite ${suite.name}: ${checks.pass} PASS, ${checks.fail} FAIL (${Math.round((Date.now() - t0) / 1000)}s) ==`);
      // Ngày 37-2: cắt log server của suite này + snapshot sức khỏe.
      try {
        const buf = fs.existsSync(serverLogPath) ? fs.readFileSync(serverLogPath) : Buffer.alloc(0);
        const sliceEnd = Math.min(buf.length, fs.existsSync(serverLogPath) ? fs.statSync(serverLogPath).size : 0);
        fs.writeFileSync(path.join(shotsDir, `server-${suite.name}.log`), buf.subarray(sliceStart, sliceEnd));
        log(`e2e: log server suite ${suite.name}: e2e/shots/server-${suite.name}.log (${Math.max(0, sliceEnd - sliceStart)} byte)`);
      } catch (err) {
        log(`e2e: không cắt được log server suite ${suite.name}: ${err.message}`);
      }
      const aliveAfter = await checkServerAlive(serverProc, base);
      try {
        snapshotHealth(path.join(shotsDir, `server-health-${suite.name}.log`), suite.name, aliveAfter);
      } catch (err) {
        log(`e2e: không ghi được snapshot sức khỏe suite ${suite.name}: ${err.message}`);
      }
      if (!aliveAfter.alive) {
        log(`SERVER DIED sau suite ${suite.name} — ${aliveAfter.why}`);
      }
    }
  } catch (err) {
    log(`e2e: LỖI RUNNER: ${err?.stack || err}`);
    process.exitCode = 1;
  } finally {
    // Dọn toàn bộ dữ liệu E2E còn sót (mọi suite) + kiểm đường chuẩn.
    try {
      const r = await runTsx("e2e/lib/e2e-db.ts", ["cleanup"]);
      log(`e2e: dọn cuối: ${r.out}`);
    } catch (err) {
      log(`e2e: dọn cuối lỗi: ${err}`);
    }
    let baselineOk = false;
    try {
      const r = await runTsx("e2e/lib/e2e-db.ts", ["baseline"]);
      log(`e2e: baseline sau chạy: ${r.out}`);
      const m = /\{[^}]*\}/.exec(r.out);
      const b = JSON.parse(m[0]);
      // Ngày 32 B: baseline SAI nếu còn khóa trạng thái giữ sao lưu
      // (backup.hold / backup.countsConfirmedAt) — ca confirm-counts
      // gieo trạng thái giữ, phải dọn hết thì DB mới sạch.
      baselineOk =
        b.products === 21 &&
        b.orders === 3 &&
        b.categories === 4 &&
        b.allowIndexing === "false" &&
        b.backupHold === false &&
        b.backupCountsConfirmedAt === false;
      log(`e2e: DB về đường chuẩn (21 SP / 3 đơn / 4 danh mục, allowIndexing=false): ${baselineOk ? "ĐÚNG" : "SAI"}`);
    } catch (err) {
      log(`e2e: kiểm baseline lỗi: ${err}`);
    }
    try {
      if (cdp) cdp.close();
    } catch {}
    try {
      if (chromeProc) chromeProc.kill();
    } catch {}
    try {
      // Xóa profile Chrome sau khi dừng Chrome: trong profile có
      // symlink gãy (SingletonCookie...) làm security-scan quét cây
      // repo crash (ENOENT) — và đây vốn là file tạm của lần chạy.
      fs.rmSync(path.join(repoRoot, "e2e", ".chrome-profile"), { recursive: true, force: true });
    } catch {}
    try {
      if (serverProc) await stopServer(serverProc, port);
    } catch {}
    try {
      fs.rmSync(path.join(repoRoot, ".env.e2e"), { force: true });
      log("e2e: đã xóa .env.e2e tạm.");
    } catch {}
    const totalPass = allChecks.reduce((a, c) => a + c.pass, 0);
    const totalFail = allChecks.reduce((a, c) => a + c.fail, 0);
    const elapsed = Math.round((Date.now() - started) / 1000);
    log(`\n== e2e: TÓM TẮT ==`);
    for (const c of allChecks) log(`  ${c.suite}: ${c.pass} PASS, ${c.fail} FAIL${c.failed.length ? " — rớt: " + c.failed.join("; ") : ""}`);
    log(`  TỔNG: ${totalPass} PASS, ${totalFail} FAIL — thời gian ${elapsed}s`);
    log(`  Ảnh chụp: ${shotsDir}`);
    log(`  Log đầy đủ: ${logFile}`);
    log(`  DB đường chuẩn: ${baselineOk ? "ĐÚNG" : "SAI"}`);
    const ok = totalFail === 0 && baselineOk;
    log(`e2e: ${ok ? "TẤT CẢ PASS" : "CÓ FAIL"}`);
    if (!ok) process.exitCode = 1;
    log(`e2e: đếm 418/Hydration trong log: ${hydrationHits}`);
    logStream.end();
  }
}

await main();
