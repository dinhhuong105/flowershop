// Hàm thuần cho thẻ sản phẩm (Ngày 22 A3/A5) — tách khỏi
// ProductCard để test đơn vị được mà không cần render.
// - getHoverImage: ảnh thứ hai khi rê chuột (0/1 ảnh → null).
// - getProductBadges: tối đa 2 huy hiệu, ưu tiên Hết hàng → giảm
//   giá → Mới; màu: giảm giá đỏ, Mới xanh lá (token green-800),
//   Hết hàng xám đậm (slate-800) — chữ trắng trên cả ba đều đạt
//   tương phản AA (đỏ 6.47, xanh 7.18, xám 14.63 — xem test).

export function getHoverImage(images: string[]): string | null {
  return images.length >= 2 ? images[1] : null;
}

export type ProductBadge = {
  key: "het-hang" | "giam" | "moi";
  label: string;
  className: string;
};

const BADGE_CLASS: Record<ProductBadge["key"], string> = {
  "het-hang": "bg-slate-800 text-white",
  giam: "bg-danger text-white",
  moi: "bg-green-800 text-white",
};

export function getProductBadges(input: {
  inStock: boolean;
  discountPercent: number | null;
  createdAt: Date | string;
  now?: number;
}): ProductBadge[] {
  const now = input.now ?? Date.now();
  const isNew =
    now - new Date(input.createdAt).getTime() <= 14 * 24 * 60 * 60 * 1000;
  const badges: ProductBadge[] = [];
  if (!input.inStock) {
    badges.push({
      key: "het-hang",
      label: "Hết hàng",
      className: BADGE_CLASS["het-hang"],
    });
  }
  if (input.discountPercent !== null) {
    badges.push({
      key: "giam",
      label: `-${input.discountPercent}%`,
      className: BADGE_CLASS["giam"],
    });
  }
  if (badges.length < 2 && isNew) {
    badges.push({
      key: "moi",
      label: "Mới",
      className: BADGE_CLASS["moi"],
    });
  }
  return badges;
}
