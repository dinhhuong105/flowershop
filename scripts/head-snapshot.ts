// Đường chuẩn <head> (Ngày 24 v2-A4): lưu bản <head> của 8 trang vào
// docs/baselines/head/ để phát hiện thay đổi ngoài ý muốn.
//
//   npx tsx scripts/head-snapshot.ts [BASE]            — so sánh với đường chuẩn (mặc định BASE=http://localhost:3443, cổng battery riêng Ngày 45)
//   npx tsx scripts/head-snapshot.ts [BASE] --update   — ghi lại đường chuẩn từ server đang chạy
//                                                        (CHỈ khi thay đổi có chủ ý; ghi vào báo cáo)
//   npm run test:head                                 — so sánh (dùng trong test:security)
//
// Ngày 30 D: fetch gửi User-Agent: Twitterbot — bot nằm trong
// htmlLimitedBots của Next nên nhận metadata kiểu chặn (đầy đủ
// trong <head>), không stream. Nhờ đó cổng kiểm không còn báo sai
// khi metadata stream sau shell (flake /faq, Ngày 29 F) và thấy
// được metadata của /cart. Cách trích <head> và so sánh giữ nguyên.
//
// Chuẩn hóa trước khi so (mã băm/nonce/chunk thay đổi mỗi lần build
// hoặc mỗi request nên không so nguyên văn):
//   - nonce="..."            → nonce="NONCE"
//   - /_next/static/css/<hash>.css     → .../HASH.css
//   - /_next/static/chunks/<file>.js   → .../CHUNK.js (giữ số lượng + thứ tự thẻ script)
//   - /icon.svg?<hash>      → /icon.svg?HASH
//   - origin của BASE (vd http://localhost:3443) → __BASE__ (để
//     cùng một đường chuẩn dùng được cho cả local lẫn production;
//     canonical trỏ sai domain vẫn bị phát hiện vì không khớp origin)
// Đường chuẩn là của LOCAL (canonical localhost); so với production
// vẫn đúng nhờ chuẩn hóa origin.
//
// Trang "volatile" (danh mục con, tin chi tiết): cần dữ liệu mẫu
// trong DB mới có trang thật. Lúc tạo đường chuẩn thì tạo fixture
// tạm, snapshot xong xóa. Lúc so sánh, nếu trang trả khác 200 thì
// SKIP (không FAIL) và in rõ lý do.

import { writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE_DIR = join(ROOT, "docs/baselines/head");
// Ngày 29 F: thư mục ghi lại bằng chứng khi test:head rớt — HTML
// đầy đủ của trang rớt + đuôi log server. Không commit (xem
// .gitignore); để lần flake sau chẩn đoán được thay vì chỉ thấy
// diff dòng `-`.
const FAILURES_DIR = join(BASE_DIR, "failures");
const SERVER_LOG = join(ROOT, ".next/standalone-server.log");
const SERVER_LOG_TAIL_LINES = 100;

function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

// Ghi HTML đầy đủ + đuôi log server lúc rớt. Không bao giờ ném lỗi
// (ghi bằng chứng lỗi không được làm hỏng lần chạy kiểm).
function captureFailure(pageName: string, html: string, note: string): void {
  try {
    mkdirSync(FAILURES_DIR, { recursive: true });
    const s = stamp();
    writeFileSync(join(FAILURES_DIR, `${pageName}-${s}.html`), html);
    let logTail = "(không có file log server .next/standalone-server.log)";
    try {
      if (existsSync(SERVER_LOG)) {
        const lines = readFileSync(SERVER_LOG, "utf8").split("\n");
        logTail = lines.slice(-SERVER_LOG_TAIL_LINES).join("\n");
      }
    } catch {
      logTail = "(không đọc được file log server)";
    }
    writeFileSync(
      join(FAILURES_DIR, `${pageName}-${s}.server-log.txt`),
      `Trang: ${pageName}\nThời điểm: ${new Date().toISOString()}\nGhi chú: ${note}\n--- đuôi ${SERVER_LOG_TAIL_LINES} dòng log server ---\n${logTail}\n`,
    );
    console.log(`    (đã ghi HTML + log server vào docs/baselines/head/failures/${pageName}-${s}.*)`);
  } catch (error) {
    console.log(`    (không ghi được bằng chứng rớt: ${error instanceof Error ? error.message : error})`);
  }
}

type BaselinePage = {
  name: string;
  path: string;
  file: string;
  /** Cần fixture trong DB; so sánh SKIP khi trang không trả 200. */
  volatile?: boolean;
};

export const BASELINE_PAGES: BaselinePage[] = [
  { name: "home", path: "/", file: "home.html" },
  { name: "category-parent", path: "/hoa-tuoi", file: "category-parent.html" },
  // URL danh mục phẳng /<slug> (Ngày 21 B1) — danh mục con KHÔNG nằm
  // dưới slug của cha.
  { name: "category-child", path: "/danh-muc-con-mau", file: "category-child.html", volatile: true },
  { name: "product", path: "/hoa-tuoi/bo-hong-do-tinh-yeu", file: "product.html" },
  { name: "news-list", path: "/tin-tuc", file: "news-list.html" },
  { name: "news-detail", path: "/tin-tuc/tin-mau", file: "news-detail.html", volatile: true },
  { name: "static-faq", path: "/faq", file: "static-faq.html" },
  { name: "cart", path: "/cart", file: "cart.html" },
];

export function normalizeHead(head: string, baseOrigin: string): string {
  let out = head;
  if (baseOrigin !== "") {
    out = out.split(baseOrigin).join("__BASE__");
  }
  out = out
    .replace(/nonce="[^"]*"/g, 'nonce="NONCE"')
    .replace(/\/_next\/static\/css\/[0-9a-f]+\.css/g, "/_next/static/css/HASH.css")
    .replace(/\/_next\/static\/chunks\/[^"'\s>]+\.js/g, "/_next/static/chunks/CHUNK.js")
    .replace(/(\/icon\.svg\?)[0-9a-f]+/g, "$1HASH");
  // Một thẻ một dòng để file đường chuẩn đọc/diff được.
  return out
    .replace(/></g, ">\n<")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .join("\n") + "\n";
}

function extractHead(html: string): string | null {
  const m = html.match(/<head>([\s\S]*?)<\/head>/);
  return m ? m[1] : null;
}

function diffLines(baseline: string, live: string): string[] {
  const baseLines = new Set(baseline.split("\n"));
  const liveLines = new Set(live.split("\n"));
  const out: string[] = [];
  for (const line of baseline.split("\n")) {
    if (line !== "" && !liveLines.has(line)) out.push(`- ${line}`);
  }
  for (const line of live.split("\n")) {
    if (line !== "" && !baseLines.has(line)) out.push(`+ ${line}`);
  }
  return out;
}

const ABSENT_MARKER = "<!-- ABSENT: không có trang thật lúc tạo đường chuẩn -->";

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const update = args.includes("--update");
  const base = (args.find((a) => !a.startsWith("--")) ?? "http://localhost:3443").replace(/\/$/, "");
  const baseOrigin = (() => {
    try {
      return new URL(base).origin;
    } catch {
      return "";
    }
  })();
  mkdirSync(BASE_DIR, { recursive: true });

  let failures = 0;
  for (const page of BASELINE_PAGES) {
    const filePath = join(BASE_DIR, page.file);
    let status = 0;
    let html = "";
    try {
      const res = await fetch(`${base}${page.path}`, {
        // Ngày 30 D: giả bot trong htmlLimitedBots (Twitterbot) để
        // Next render chặn — metadata đầy đủ trong <head>, không
        // stream sau shell như với trình duyệt thường.
        headers: { "User-Agent": "Twitterbot/1.0" },
        signal: AbortSignal.timeout(10000),
      });
      status = res.status;
      html = await res.text();
    } catch (error) {
      console.log(`FAIL ${page.name} (${page.path}): không fetch được — ${error instanceof Error ? error.message : error}`);
      captureFailure(page.name, "", `không fetch được: ${error instanceof Error ? error.message : error}`);
      failures += 1;
      continue;
    }
    if (update) {
      if (status !== 200) {
        writeFileSync(filePath, `${ABSENT_MARKER}\n`);
        console.log(`ABSENT ${page.name} (${page.path}): HTTP ${status} — ghi marker, test:head sẽ bỏ qua tới khi có trang thật.`);
        continue;
      }
      const head = extractHead(html);
      if (head === null) {
        console.log(`FAIL ${page.name} (${page.path}): HTTP 200 nhưng không có <head>.`);
        failures += 1;
        continue;
      }
      writeFileSync(filePath, normalizeHead(head, baseOrigin));
      console.log(`UPDATE ${page.name} (${page.path})`);
      continue;
    }
    // Compare mode.
    if (!existsSync(filePath)) {
      console.log(`FAIL ${page.name}: chưa có file đường chuẩn ${page.file} — chạy với --update.`);
      failures += 1;
      continue;
    }
    const baseline = readFileSync(filePath, "utf8");
    if (baseline.trim() === ABSENT_MARKER) {
      console.log(`SKIP ${page.name} (${page.path}): chưa có trang thật lúc tạo đường chuẩn.`);
      continue;
    }
    if (status !== 200) {
      if (page.volatile) {
        console.log(`SKIP ${page.name} (${page.path}): HTTP ${status} — trang volatile, cần fixture trong DB.`);
        continue;
      }
      console.log(`FAIL ${page.name} (${page.path}): HTTP ${status}, muốn 200.`);
      captureFailure(page.name, html, `HTTP ${status}, muốn 200`);
      failures += 1;
      continue;
    }
    const head = extractHead(html);
    if (head === null) {
      console.log(`FAIL ${page.name} (${page.path}): HTTP 200 nhưng không có <head>.`);
      captureFailure(page.name, html, "HTTP 200 nhưng không có <head>");
      failures += 1;
      continue;
    }
    const live = normalizeHead(head, baseOrigin);
    if (live === baseline) {
      console.log(`PASS ${page.name} (${page.path})`);
    } else {
      console.log(`FAIL ${page.name} (${page.path}): <head> khác đường chuẩn:`);
      for (const line of diffLines(baseline, live).slice(0, 20)) console.log(`    ${line}`);
      captureFailure(page.name, html, "<head> khác đường chuẩn");
      failures += 1;
    }
  }
  console.log(failures === 0 ? "test:head: TẤT CẢ ĐẠT" : `test:head: ${failures} mục FAIL`);
  return failures === 0 ? 0 : 1;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
