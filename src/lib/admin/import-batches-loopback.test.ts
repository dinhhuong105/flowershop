// Test cổng kép của cờ loopback (Ngày 21 A2).
//
// isLoopbackTestAllowed() chỉ trả true khi ĐỦ CẢ HAI biến
// SAFE_FETCH_ALLOW_LOOPBACK=1 VÀ SAFE_FETCH_TEST_MODE=1, và KHÔNG
// có biến VERCEL. Thiếu một trong hai cờ test, hoặc VERCEL=1 thì
// luôn false — SSRF vẫn chặn loopback trên production.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isLoopbackTestAllowed } from "./import-batches";

const FLAG_A = "SAFE_FETCH_ALLOW_LOOPBACK";
const FLAG_B = "SAFE_FETCH_TEST_MODE";
const VERCEL = "VERCEL";

function setEnv(a: string | undefined, b: string | undefined, v: string | undefined): void {
  if (a === undefined) delete process.env[FLAG_A];
  else process.env[FLAG_A] = a;
  if (b === undefined) delete process.env[FLAG_B];
  else process.env[FLAG_B] = b;
  if (v === undefined) delete process.env[VERCEL];
  else process.env[VERCEL] = v;
}

describe("isLoopbackTestAllowed (Ngày 21 A2)", () => {
  it("đủ cả hai cờ, không có VERCEL → true", () => {
    setEnv("1", "1", undefined);
    assert.equal(isLoopbackTestAllowed(), true);
    setEnv(undefined, undefined, undefined);
  });

  it("chỉ có ALLOW_LOOPBACK (thiếu TEST_MODE) → false", () => {
    setEnv("1", undefined, undefined);
    assert.equal(isLoopbackTestAllowed(), false);
    setEnv(undefined, undefined, undefined);
  });

  it("chỉ có TEST_MODE (thiếu ALLOW_LOOPBACK) → false", () => {
    setEnv(undefined, "1", undefined);
    assert.equal(isLoopbackTestAllowed(), false);
    setEnv(undefined, undefined, undefined);
  });

  it("đủ cả hai cờ nhưng VERCEL=1 → false (mọi cờ bị ép tắt)", () => {
    setEnv("1", "1", "1");
    assert.equal(isLoopbackTestAllowed(), false);
    setEnv(undefined, undefined, undefined);
  });

  it("không có cờ nào → false", () => {
    setEnv(undefined, undefined, undefined);
    assert.equal(isLoopbackTestAllowed(), false);
  });

  it("giá trị khác '1' → false", () => {
    setEnv("true", "1", undefined);
    assert.equal(isLoopbackTestAllowed(), false);
    setEnv("1", "yes", undefined);
    assert.equal(isLoopbackTestAllowed(), false);
    setEnv(undefined, undefined, undefined);
  });
});
