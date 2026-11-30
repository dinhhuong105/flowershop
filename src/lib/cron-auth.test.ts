// Test đơn vị xác thực cron (Ngày 27 Phần C) — không chạm DB.
// So sánh timing-safe, 503 khi thiếu env, 401 khi sai secret,
// và route không chạm DB ở hai ca lỗi (kiểm tĩnh: cron-auth.ts
// không import DB; route gọi verifyCronSecret TRƯỚC runDailyJobs).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  parseBearerToken,
  timingSafeCompare,
  verifyCronSecret,
} from "./cron-auth";

const ROOT = path.resolve(import.meta.dirname, "../..");

describe("parseBearerToken", () => {
  it("nhận 'Bearer <token>', không phân biệt hoa thường ở scheme", () => {
    assert.equal(parseBearerToken("Bearer abc123"), "abc123");
    assert.equal(parseBearerToken("bearer abc123"), "abc123");
    assert.equal(parseBearerToken("BEARER abc123"), "abc123");
  });

  it("thiếu/sai dạng → null", () => {
    assert.equal(parseBearerToken(null), null);
    assert.equal(parseBearerToken(undefined), null);
    assert.equal(parseBearerToken(""), null);
    assert.equal(parseBearerToken("abc123"), null);
    assert.equal(parseBearerToken("Basic abc123"), null);
    assert.equal(parseBearerToken("Bearer"), null);
    assert.equal(parseBearerToken("Bearer  "), null);
  });
});

describe("timingSafeCompare", () => {
  it("đúng → true; sai → false; khác độ dài → false (không ném)", () => {
    assert.equal(timingSafeCompare("secret-dung", "secret-dung"), true);
    assert.equal(timingSafeCompare("secret-dung", "secret-sai"), false);
    assert.equal(timingSafeCompare("ngan", "mot-chuoi-rat-dai-khac-han"), false);
    assert.equal(timingSafeCompare("", ""), true);
    assert.equal(timingSafeCompare("", "x"), false);
  });

  it("băm SHA-256 cả hai phía trước khi so (không rò độ dài qua timingSafeEqual)", () => {
    const src = readFileSync(path.join(ROOT, "src/lib/cron-auth.ts"), "utf8");
    assert.ok(src.includes("createHash"), "phải băm trước khi so");
    assert.ok(src.includes("timingSafeEqual"), "phải dùng timingSafeEqual");
  });
});

describe("verifyCronSecret", () => {
  const env = { CRON_SECRET: "bi-mat-cron-e2e-test" };

  it("đúng secret → ok", () => {
    assert.deepEqual(
      verifyCronSecret("Bearer bi-mat-cron-e2e-test", env),
      { ok: true },
    );
  });

  it("sai secret → 401 bad-secret (không chạm DB)", () => {
    assert.deepEqual(verifyCronSecret("Bearer sai-secret", env), {
      ok: false,
      status: 401,
      reason: "bad-secret",
    });
    assert.deepEqual(verifyCronSecret(null, env), {
      ok: false,
      status: 401,
      reason: "bad-secret",
    });
    assert.deepEqual(verifyCronSecret("Bearer bi-mat-cron-e2e-tes", env), {
      ok: false,
      status: 401,
      reason: "bad-secret",
    });
  });

  it("thiếu env CRON_SECRET (trống/không có) → 503 missing-secret-env", () => {
    assert.deepEqual(verifyCronSecret("Bearer bat-ky", {}), {
      ok: false,
      status: 503,
      reason: "missing-secret-env",
    });
    assert.deepEqual(verifyCronSecret("Bearer bat-ky", { CRON_SECRET: "   " }), {
      ok: false,
      status: 503,
      reason: "missing-secret-env",
    });
    // Thiếu env thắng cả secret đúng — route trả 503 trước khi chạm DB.
    assert.deepEqual(verifyCronSecret("Bearer bi-mat-cron-e2e-test", {}), {
      ok: false,
      status: 503,
      reason: "missing-secret-env",
    });
  });

  it("route không chạm DB ở hai ca lỗi: cron-auth.ts không import DB; route kiểm secret trước khi chạy job", () => {
    const authSrc = readFileSync(path.join(ROOT, "src/lib/cron-auth.ts"), "utf8");
    assert.ok(!/from\s+["'].*\bdb\b["']/.test(authSrc), "cron-auth.ts không được import DB");
    assert.ok(!authSrc.includes("prisma"), "cron-auth.ts không được dùng Prisma");
    const routeSrc = readFileSync(
      path.join(ROOT, "src/app/api/cron/daily/route.ts"),
      "utf8",
    );
    const authAt = routeSrc.indexOf("verifyCronSecret");
    const jobsAt = routeSrc.indexOf("runDailyJobs");
    assert.ok(authAt !== -1 && jobsAt !== -1 && authAt < jobsAt,
      "route phải gọi verifyCronSecret TRƯỚC runDailyJobs");
  });
});
