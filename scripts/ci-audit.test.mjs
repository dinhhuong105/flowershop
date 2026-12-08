// Test cho scripts/ci-audit.mjs (Ngày 78 — sửa CI đỏ lần đầu).
//
// Máy này KHÔNG chạy được `npm audit` thật (proxy chặn, 403) nên test
// dùng fixture JSON giả qua cờ --fixture của script. 4 trường hợp:
//   1. chỉ có advisory đã biết GHSA-3xgq-45jj-v275 → exit 0;
//   2. có thêm 1 High khác → exit 1 (cổng vẫn chặn lỗ hổng mới);
//   3. không có lỗ hổng → exit 0;
//   4. endpoint audit lỗi (JSON có trường `error`) → exit 1, fail-closed,
//      không được lặng lẽ pass (phát hiện Ngày 78 khi chạy local).
//
// Chạy: node --test scripts/ci-audit.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(DIR, "ci-audit.mjs");

function run(fixture) {
  try {
    const out = execFileSync(
      "node",
      [SCRIPT, "--fixture", join(DIR, "fixtures", "ci-audit", fixture)],
      { encoding: "utf8" },
    );
    return { code: 0, out };
  } catch (err) {
    return {
      code: err.status,
      out: String(err.stdout ?? "") + String(err.stderr ?? ""),
    };
  }
}

test("chỉ có advisory đã biết GHSA-3xgq-45jj-v275 → exit 0", () => {
  const { code, out } = run("only-known.json");
  assert.equal(code, 0, out);
  assert.match(out, /Bỏ qua \(đã biết/);
  assert.match(out, /GHSA-3XGQ-45JJ-V275/);
  assert.match(out, /bỏ qua 2, còn lại 0/);
});

test("có thêm 1 High khác → exit 1, cổng vẫn chặn", () => {
  const { code, out } = run("known-plus-other.json");
  assert.equal(code, 1, out);
  assert.match(out, /Bỏ qua \(đã biết/);
  assert.match(out, /Còn lại \(High\/Critical/);
  assert.match(out, /lodash \[high\] \(GHSA-P6MC-M468-83GW\)/);
  assert.match(out, /bỏ qua 1, còn lại 1/);
});

test("không có lỗ hổng → exit 0", () => {
  const { code, out } = run("empty.json");
  assert.equal(code, 0, out);
  assert.match(out, /Không có lỗ hổng High\/Critical/);
  assert.match(out, /bỏ qua 0, còn lại 0/);
});

test("endpoint audit lỗi (JSON có trường error) → exit 1, fail-closed", () => {
  const { code, out } = run("error.json");
  assert.equal(code, 1, out);
  assert.match(out, /không đọc được kết quả npm audit/);
  assert.match(out, /E403/);
});
