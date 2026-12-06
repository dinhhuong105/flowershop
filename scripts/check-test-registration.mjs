// Kiểm chống bỏ sót test (Ngày 63 P2).
//
// Ngày 62 phát hiện 2 file test mới không được ghi vào danh sách
// file trong package.json nên battery không chạy chúng. Script này
// liệt kê mọi file *.test.ts(x) trên đĩa (src/ + e2e/) rồi so với
// các danh sách trong package.json (scripts.test, scripts["test:db"],
// scripts["test:blob-v1:mock"]); file nào lạc (không nằm trong danh
// sách nào) thì FAIL (exit 1) và in tên file. Chạy trong battery
// (verify.sh, bước test-registration) và qua `npm run test:registration`.
//
// Chạy: node scripts/check-test-registration.mjs
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;

function listTestFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    let st;
    try {
      st = statSync(full);
    } catch {
      // File biến mất giữa chừng (vd lock/socket của Chrome đang
      // chạy) — bỏ qua, không crash cả lần kiểm (Ngày 65 P4).
      continue;
    }
    if (st.isDirectory()) {
      // .chrome-profile là thư mục runtime của Chrome headless
      // (lock/socket, không chứa test) — bỏ qua như node_modules
      // (Ngày 65 P4: script từng crash ENOENT ở SingletonCookie
      // khi Chrome đang chạy song song).
      if (entry === "node_modules" || entry === ".next" || entry === ".chrome-profile") continue;
      out.push(...listTestFiles(full));
      continue;
    }
    if (/\.test\.tsx?$/.test(entry)) out.push(relative(ROOT, full));
  }
  return out;
}

function filesInScript(script) {
  if (!script) return [];
  return script
    .split(/\s+/)
    .filter((token) => /\.test\.tsx?$/.test(token))
    .map((token) => token.replace(/^\.\//, ""));
}

const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const registered = new Set([
  ...filesInScript(pkg.scripts?.test),
  ...filesInScript(pkg.scripts?.["test:db"]),
  ...filesInScript(pkg.scripts?.["test:blob-v1:mock"]),
]);

const onDisk = [
  ...listTestFiles(join(ROOT, "src")),
  ...listTestFiles(join(ROOT, "e2e")),
];
const missing = onDisk.filter((f) => !registered.has(f));

if (missing.length > 0) {
  console.error(
    `check-test-registration: FAIL — ${missing.length} file test chưa đăng ký trong package.json:`,
  );
  for (const f of missing) console.error(`  - ${f}`);
  console.error(
    "Thêm file vào scripts.test (unit) hoặc scripts['test:db'] (test DB) rồi chạy lại.",
  );
  process.exit(1);
}
console.log(
  `check-test-registration: PASS — ${onDisk.length} file test đều đã đăng ký.`,
);
