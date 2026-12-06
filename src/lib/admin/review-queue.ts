// Hàng đợi duyệt sản phẩm import (Ngày 62 P2): cờ "tên lệch slug"
// + đọc param lọc (tag, khoảng giá).
//
// Cờ tên lệch slug: tên và slug khác nghĩa — như ví dụ EdenGift
// slug "gio-hoa-hong-cam-sang-trong" mà tên là "Kệ Hoa Hồng Cam
// Sang Trọng" (giỏ ≠ kệ). Chỉ là cờ để Henry xem tay, không phải
// kết luận ngữ nghĩa: slug sinh từ tên thì không lệch; slug có hậu
// tố trùng -1/-2 thì so phần gốc.

import { slugifyName } from "./product-validation";

/** Tag lọc hợp lệ: slug chữ thường, số, gạch nối. */
export const REVIEW_TAG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** true khi tên và slug lệch nhau (sau khi bỏ hậu tố trùng -N). */
export function isNameSlugMismatched(name: string, slug: string): boolean {
  if (name.trim() === "" || slug.trim() === "") return true;
  const expected = slugifyName(name);
  if (expected === "") return true;
  const base = slug.replace(/-\d+$/, "");
  return slug !== expected && base !== expected;
}

/** Đọc param khoảng giá: số nguyên không âm hợp lệ → số đó, còn
 *  lại (rỗng/chữ/âm/lẻ) → undefined = bỏ lọc. */
export function parseReviewPriceParam(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return undefined;
  const n = Number(trimmed);
  return Number.isSafeInteger(n) ? n : undefined;
}
