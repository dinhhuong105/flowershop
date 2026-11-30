// Test DB cho GET /api/health/backup (Ngày 28 B5): 200 {"ok":true}
// khi lần sao lưu tự động thành công gần nhất dưới 36 giờ, ngược
// lại 503 {"ok":false} (quá 36 giờ, chưa từng có, hoặc DB lỗi).
// Chỉ chạy khi DATABASE_URL trỏ localhost.
// Chạy: npx tsx --test src/app/api/health/backup/route.db.test.ts
process.loadEnvFile(".env");

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

const dbHost = (() => {
  try {
    return new URL((process.env.DATABASE_URL ?? "").trim()).hostname;
  } catch {
    return "";
  }
})();
if (dbHost !== "localhost" && dbHost !== "127.0.0.1" && dbHost !== "::1") {
  throw new Error(
    `[test:db] Từ chối chạy: DATABASE_URL không phải localhost (host: ${dbHost || "(trống)"}).`,
  );
}

import { db } from "@/lib/db";
import { LAST_AUTO_BACKUP_KEY } from "@/lib/backup/cron";
import { GET } from "./route";

let saved: string | null = null;

async function setLastAuto(iso: string | null): Promise<void> {
  if (iso === null) {
    await db.siteSetting.deleteMany({ where: { key: LAST_AUTO_BACKUP_KEY } });
  } else {
    await db.siteSetting.upsert({
      where: { key: LAST_AUTO_BACKUP_KEY },
      update: { value: iso },
      create: { key: LAST_AUTO_BACKUP_KEY, value: iso },
    });
  }
}

describe("GET /api/health/backup (Ngày 28 B5)", () => {
  before(async () => {
    saved = await db.siteSetting
      .findUnique({ where: { key: LAST_AUTO_BACKUP_KEY } })
      .then((r) => r?.value ?? null);
  });

  after(async () => {
    await setLastAuto(saved);
    await db.$disconnect();
  });

  it("thành công dưới 36 giờ → 200 {\"ok\":true}, body chỉ có ok, no-store", async () => {
    await setLastAuto(new Date(Date.now() - 10 * 60 * 60 * 1000).toISOString());
    const res = await GET(new Request("http://localhost/api/health/backup"));
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.equal(res.headers.get("Cache-Control"), "no-store");
  });

  it("thành công quá 36 giờ → 503 {\"ok\":false}", async () => {
    await setLastAuto(new Date(Date.now() - 40 * 60 * 60 * 1000).toISOString());
    const res = await GET(new Request("http://localhost/api/health/backup"));
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { ok: false });
  });

  it("chưa từng thành công → 503 {\"ok\":false}", async () => {
    await setLastAuto(null);
    const res = await GET(new Request("http://localhost/api/health/backup"));
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { ok: false });
  });
});
