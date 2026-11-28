// Test thuần cho hàm chọn ảnh hover + huy hiệu thẻ sản phẩm
// (Ngày 22 A3/A5).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getHoverImage, getProductBadges } from "./product-card";

// Độ tương phản WCAG (chữ trắng trên nền huy hiệu phải đạt AA ≥ 4.5).
function luminance(hex: string): number {
  const channel = (i: number): number => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}
function contrastRatio(fg: string, bg: string): number {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe("getHoverImage (Ngày 22 A3)", () => {
  it("0 ảnh → null", () => {
    assert.equal(getHoverImage([]), null);
  });
  it("1 ảnh → null (không có ảnh thứ hai để đổi)", () => {
    assert.equal(getHoverImage(["/a.jpg"]), null);
  });
  it("2 ảnh → ảnh thứ hai", () => {
    assert.equal(getHoverImage(["/a.jpg", "/b.jpg"]), "/b.jpg");
  });
  it("3+ ảnh → vẫn ảnh thứ hai (không lấy ảnh 3)", () => {
    assert.equal(getHoverImage(["/a.jpg", "/b.jpg", "/c.jpg"]), "/b.jpg");
  });
});

describe("getProductBadges (Ngày 22 A5)", () => {
  const now = new Date("2026-11-29T00:00:00+07:00").getTime();
  const fresh = new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString();
  const old = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();

  it("tối đa 2 huy hiệu, ưu tiên Hết hàng → giảm giá → Mới", () => {
    const badges = getProductBadges({
      inStock: false,
      discountPercent: 10,
      createdAt: fresh,
      now,
    });
    assert.deepEqual(
      badges.map((b) => b.key),
      ["het-hang", "giam"],
    );
  });
  it("còn hàng + giảm giá + mới → giảm giá + Mới", () => {
    const badges = getProductBadges({
      inStock: true,
      discountPercent: 25,
      createdAt: fresh,
      now,
    });
    assert.deepEqual(
      badges.map((b) => b.key),
      ["giam", "moi"],
    );
  });
  it("cũ, còn hàng, không giảm giá → không huy hiệu", () => {
    assert.deepEqual(
      getProductBadges({ inStock: true, discountPercent: null, createdAt: old, now }),
      [],
    );
  });
  it("màu huy hiệu: giảm giá đỏ, Mới xanh lá, Hết hàng xám đậm", () => {
    const badges = getProductBadges({
      inStock: false,
      discountPercent: 10,
      createdAt: fresh,
      now,
    });
    assert.ok(badges[0].className.includes("bg-slate-800"));
    assert.ok(badges[1].className.includes("bg-danger"));
    const moi = getProductBadges({
      inStock: true,
      discountPercent: null,
      createdAt: fresh,
      now,
    });
    assert.ok(moi[0].className.includes("bg-green-800"));
  });
  it("chữ trắng trên cả 3 nền đều đạt tương phản AA (≥ 4.5)", () => {
    // Đỏ #b91c1c (danger), xanh #0d6532 (green-800), xám #1e293b (slate-800).
    const ratios: Record<string, number> = {
      "giảm giá": contrastRatio("#ffffff", "#b91c1c"),
      "Mới": contrastRatio("#ffffff", "#0d6532"),
      "Hết hàng": contrastRatio("#ffffff", "#1e293b"),
    };
    for (const [label, ratio] of Object.entries(ratios)) {
      assert.ok(ratio >= 4.5, `${label}: ${ratio.toFixed(2)} < 4.5`);
    }
    assert.ok(Math.abs(ratios["giảm giá"] - 6.47) < 0.05);
    assert.ok(Math.abs(ratios["Mới"] - 7.18) < 0.05);
    assert.ok(Math.abs(ratios["Hết hàng"] - 14.63) < 0.05);
  });
});
