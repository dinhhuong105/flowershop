// Xác thực cron Vercel (Ngày 27 Phần C): route GET /api/cron/daily
// KHÔNG dùng phiên admin (Vercel cron không có cookie admin) mà
// dùng header `Authorization: Bearer $CRON_SECRET`.
//
// So sánh timing-safe: băm SHA-256 cả hai phía trước rồi dùng
// crypto.timingSafeEqual trên buffer cùng độ dài (32 byte) —
// không rò độ dài secret qua thời gian so sánh. Thiếu env
// CRON_SECRET → 503 (không chạm DB); sai secret → 401 (không
// chạm DB). Logic thuần, không chạm DB, để test đơn vị được.

import { createHash, timingSafeEqual } from "node:crypto";

export type CronAuthResult =
  | { ok: true }
  | { ok: false; status: 503 | 401; reason: "missing-secret-env" | "bad-secret" };

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

// Trích token Bearer từ header Authorization (không phân biệt hoa
// thường ở scheme, đúng một khoảng trắng). Trả null khi thiếu/sai
// dạng — coi như sai secret (401), không phân biệt để khỏi rò.
export function parseBearerToken(authorization: string | null | undefined): string | null {
  if (!authorization) return null;
  const m = /^Bearer\s+(\S+)$/i.exec(authorization.trim());
  return m ? m[1] : null;
}

// So sánh timing-safe hai chuỗi: băm SHA-256 cả hai phía rồi so
// bằng timingSafeEqual trên buffer cùng độ dài. Chuỗi rỗng cũng
// so an toàn (hash của nó vẫn 32 byte).
export function timingSafeCompare(a: string, b: string): boolean {
  return timingSafeEqual(sha256(a), sha256(b));
}

export function verifyCronSecret(
  authorization: string | null | undefined,
  env: Record<string, string | undefined> = process.env,
): CronAuthResult {
  const secret = (env.CRON_SECRET ?? "").trim();
  if (secret === "") {
    // Thiếu env: 503, KHÔNG chạm DB (route kiểm tra trước mọi
    // truy vấn). Không ghi secret vào log.
    return { ok: false, status: 503, reason: "missing-secret-env" };
  }
  const token = parseBearerToken(authorization);
  if (token === null || !timingSafeCompare(token, secret)) {
    return { ok: false, status: 401, reason: "bad-secret" };
  }
  return { ok: true };
}
