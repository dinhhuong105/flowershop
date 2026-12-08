// Cổng audit CI (Ngày 19 A5; sửa Ngày 78 — CI đỏ lần đầu 08/12/2026).
//
// `npm audit --omit=dev --audit-level=high` fail khi có High/Critical.
// Lần chạy CI đầu tiên (run 48054567944, 08/12/2026) đỏ chỉ vì đúng 1
// advisory: cross-spawn ReDoS, GHSA-3xgq-45jj-v275, Critical,
// [no fix available] (cross-spawn 7.0.0–7.0.5 và 7.1.0). Không có bản
// vá nên `npm audit fix` không sửa được; chặn deploy mãi vì nó thì
// cổng audit mất tác dụng (mọi lần đẩy đều đỏ vì một lỗi không sửa được).
//
// Script này chạy `npm audit --omit=dev --json`, BỎ QUA đúng advisory
// GHSA-3xgq-45jj-v275, và exit 1 nếu còn bất kỳ High/Critical nào khác.
// Cổng audit vẫn chặn deploy khi có lỗ hổng mới — chỉ miễn trừ đúng
// advisory đã biết này, không miễn trừ theo gói hay theo mức.
//
// Kiểm lại khi có bản vá: xóa GHSA-3xgq-45jj-v275 khỏi ALLOWED dưới đây
// rồi chạy lại; nếu CI vẫn xanh thì gỡ miễn trừ hẳn.
//
// Fail-closed (sửa Ngày 78, sau khi phát hiện ở local): nếu `npm audit`
// trả JSON lỗi (có trường `error`, ví dụ proxy chặn endpoint audit với
// 403) hoặc JSON không có trường `vulnerabilities`, script PHẢI exit 1
// chứ không được lặng lẽ coi là "0 lỗ hổng" — một cổng kiểm lặng lẽ pass
// khi không đọc được kết quả thì tệ hơn là đỏ.
//
// Chạy: node scripts/ci-audit.mjs [--fixture <đường-dẫn-json>]
//   --fixture: đọc kết quả audit từ file JSON thay vì chạy `npm audit`
//   thật (dùng để test ở local — proxy của VM chặn npm audit, 403).
//   Không có --fixture thì chạy `npm audit --omit=dev --json` thật.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

// Advisory được miễn trừ (đúng 1 cái, có ghi chú rõ lý do + ngày):
//   GHSA-3xgq-45jj-v275 — cross-spawn Regular Expression Denial of
//   Service (ReDoS), Critical, [no fix available] tính đến 08/12/2026
//   (cross-spawn 7.0.0–7.0.5 và 7.1.0). Kiểm lại khi có bản vá.
//   (Lưu dạng VIẾT HOA vì ghsaIds() chuẩn hoá ID về viết hoa.)
const ALLOWED = new Set(["GHSA-3XGQ-45JJ-V275"]);

function ghsaIds(entry) {
  const ids = [];
  const via = Array.isArray(entry?.via) ? entry.via : [];
  for (const item of via) {
    if (item && typeof item === "object" && typeof item.url === "string") {
      const m = item.url.match(/\/advisories\/(GHSA-[a-z0-9-]+)/i);
      if (m) ids.push(m[1].toUpperCase());
    }
  }
  return ids;
}

function loadReport(argv) {
  const flag = argv.indexOf("--fixture");
  if (flag !== -1) {
    const path = argv[flag + 1];
    if (!path) throw new Error("thiếu đường dẫn sau --fixture");
    return JSON.parse(readFileSync(path, "utf8"));
  }
  let stdout = "";
  try {
    stdout = execFileSync(
      "npm",
      ["audit", "--omit=dev", "--json"],
      { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
    );
  } catch (err) {
    // `npm audit` exit 1 khi có lỗ hổng — vẫn lấy stdout để đọc JSON.
    stdout = err.stdout ? String(err.stdout) : "";
    if (!stdout.trim()) throw err;
  }
  return JSON.parse(stdout);
}

function main(argv) {
  let report;
  try {
    report = loadReport(argv);
  } catch (err) {
    console.error("ci-audit: không đọc được kết quả npm audit:", err.message);
    process.exitCode = 1;
    return;
  }
  // Fail-closed: JSON lỗi (có trường `error`) hoặc thiếu trường
  // `vulnerabilities` nghĩa là kết quả audit không đọc được — exit 1,
  // không được coi là "0 lỗ hổng".
  if (
    !report ||
    typeof report !== "object" ||
    report.error ||
    !report.vulnerabilities ||
    typeof report.vulnerabilities !== "object"
  ) {
    console.error(
      "ci-audit: không đọc được kết quả npm audit:",
      report?.error ? JSON.stringify(report.error) : "thiếu trường vulnerabilities",
    );
    process.exitCode = 1;
    return;
  }
  const vulns = report?.vulnerabilities ?? {};
  const skipped = [];
  const remaining = [];
  for (const [key, entry] of Object.entries(vulns)) {
    const severity = String(entry?.severity ?? "").toLowerCase();
    if (severity !== "high" && severity !== "critical") continue;
    const ids = ghsaIds(entry);
    const name = entry?.name ?? key;
    const label = `${name} [${severity}]${ids.length ? ` (${ids.join(", ")})` : " (không rõ advisory)"}`;
    // Chỉ bỏ qua khi mọi advisory của lỗ hổng đều nằm trong ALLOWED
    // và có ít nhất 1 advisory (không có GHSA thì không chứng minh
    // được là advisory đã biết → giữ lại để chặn).
    if (ids.length > 0 && ids.every((id) => ALLOWED.has(id))) {
      skipped.push(label);
    } else {
      remaining.push(label);
    }
  }

  if (skipped.length > 0) {
    console.log("Bỏ qua (đã biết, no fix available):");
    for (const s of skipped) console.log(`  - ${s}`);
  }
  if (remaining.length > 0) {
    console.log("Còn lại (High/Critical, chặn deploy):");
    for (const r of remaining) console.log(`  - ${r}`);
  }
  if (skipped.length === 0 && remaining.length === 0) {
    console.log("Không có lỗ hổng High/Critical.");
  }
  console.log(`ci-audit: bỏ qua ${skipped.length}, còn lại ${remaining.length}.`);
  if (remaining.length > 0) {
    process.exitCode = 1;
  }
}

main(process.argv.slice(2));
