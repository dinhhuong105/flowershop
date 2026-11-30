// TOTP RFC 6238 (SHA-1, chu kỳ 30 s, 6 chữ số) — dùng để xác minh
// 2FA của admin trong e2e mà không cần app authenticator.
// Logic khớp src/lib/admin/totp.ts (totpCodeAtStep: HMAC-SHA1,
// dynamic truncation, mod 10^6).
import { createHmac } from "node:crypto";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Decode(str) {
  const clean = str.replace(/[\s=-]/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx === -1) throw new Error(`base32 không hợp lệ: ký tự ${ch}`);
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >> bits) & 0xff);
    }
  }
  return Buffer.from(out);
}

export function totpCodeAtStep(secretBase32, step) {
  const key = base32Decode(secretBase32);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const hmac = createHmac("sha1", key).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, "0");
}

export function totpStepAt(now = new Date()) {
  return Math.floor(now.getTime() / 1000 / 30);
}

export function totpCode(secretBase32, now = new Date()) {
  return totpCodeAtStep(secretBase32, totpStepAt(now));
}

// Mã chắc chắn SAI ở bước hiện tại (đổi một chữ số).
export function wrongTotpCode(secretBase32, now = new Date()) {
  const good = totpCode(secretBase32, now);
  const first = good[0] === "0" ? "1" : "0";
  return first + good.slice(1);
}
