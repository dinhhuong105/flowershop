import Image from "next/image";
import Link from "next/link";
import { formatVND } from "@/lib/format";
import { getDisplayPrice } from "@/lib/pricing";
import { buyNow } from "@/app/actions/cart";
import { asFormAction } from "@/lib/form-action";
import type { FeaturedProduct } from "@/lib/queries";
import { getHoverImage, getProductBadges } from "@/lib/product-card";
import { thumbUrl } from "@/lib/image-urls";
import QuickViewButton from "./QuickViewButton";

// Thẻ sản phẩm (Ngày 4, theo M12/M14 + mục 3.3 phụ lục; Ngày 21 B3;
// Ngày 22 A3/A5: ảnh hover + huy hiệu tách thành hàm thuần ở
// lib/product-card.ts để test đơn vị).
//
// Bố cục: ảnh 4/5 (hover zoom 1.06, 400ms — CSS .product-card trong
// globals.css), ảnh thứ hai hiện khi rê chuột nếu SP có ≥ 2 ảnh
// (chỉ desktop, `hidden lg:block`); huy hiệu CHỈ từ dữ liệu thật,
// tối đa 2: "-{n}%" từ giá/KM, "Mới" nếu tạo trong 14 ngày, "Hết
// hàng" khi inStock = false — thứ tự ưu tiên: Hết hàng, -X%, Mới
// ("Giao nhanh" đã bỏ, không nằm trong danh sách huy hiệu của đặc tả
// Ngày 21 B3); màu Ngày 22 A5: giảm giá đỏ, Mới xanh lá, Hết hàng
// xám đậm; tên danh mục, tên sản phẩm (tối đa 2 dòng), giá; hàng
// nút "Xem chi tiết" + "Mua ngay". Tên sản phẩm là stretched link
// (lớp .stretched-link phủ toàn thẻ): bấm vào đâu trên thẻ cũng vào
// trang chi tiết, TRỪ hai nút (hai nút nằm trên lớp phủ nhờ relative
// + z-10).
//
// KHÁC ĐẶC TẢ NHỎ: nút "Thêm vào giỏ" (icon, form addToCart) không có
// trong thẻ — thêm vào giỏ chỉ có trên trang chi tiết; thẻ chỉ có
// "Xem chi tiết" (đi tới trang chi tiết) và "Mua ngay". Lý do: thêm
// vào giỏ từ thẻ sẽ cần toast + số lượng mặc định, nhưng trên thẻ
// không có chỗ chọn số lượng; đưa người dùng tới trang chi tiết rồi
// thêm là rõ ràng hơn. Ghi rõ ở báo cáo Ngày 4.
//
// prefetch BẬT LẠI (F-6/D4-30): không còn prefetch={false}; trang chi
// tiết đã tồn tại nên prefetch không còn 404.
export default function ProductCard({
  product,
  testId = "product-card",
  // Ngày 6 (mục 3.1): nút phụ mặc định là "Xem nhanh" (mở cửa sổ);
  // khối "Những thiết kế đồng điệu" ở trang chi tiết giữ "Xem chi
  // tiết" (đúng cách EdenGift).
  secondaryAction = "quick",
}: {
  product: FeaturedProduct;
  testId?: string;
  secondaryAction?: "quick" | "detail";
}) {
  const price = getDisplayPrice(product);
  // Phòng thủ: cột images nullable, $queryRaw trả null khi DB là NULL
  // (Prisma findMany che thành []) — xem catalog.ts.
  const images = product.images ?? [];
  // Ngày 26 A4: lưới dùng bản thu nhỏ (-t.webp, ≤480 px).
  const image = thumbUrl(images[0] ?? "/images/placeholder.svg");
  const secondImage = thumbUrl(getHoverImage(images) ?? "");
  const detailHref = `/${product.categorySlug}/${product.slug}`;
  // Huy hiệu (Ngày 21 B3, màu Ngày 22 A5): chỉ 3 loại từ dữ liệu
  // thật, tối đa 2, ưu tiên Hết hàng → -X% → Mới.
  const badges = getProductBadges({
    inStock: product.inStock,
    discountPercent: price.discountPercent,
    createdAt: product.createdAt,
  });
  return (
    <article
      data-testid={testId}
      className="product-card group relative flex h-full flex-col overflow-hidden rounded-[3px] border border-line bg-white"
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-cream-100">
        <Image
          src={image}
          alt={product.name}
          width={400}
          height={500}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 400px"
          decoding="async"
          loading="lazy"
          unoptimized
          className="product-card-img animate-fade-in h-full w-full object-cover"
        />
        {secondImage ? (
          <Image
            src={secondImage}
            alt=""
            aria-hidden="true"
            width={400}
            height={500}
            sizes="400px"
            decoding="async"
            loading="lazy"
            unoptimized
            className="product-card-img absolute inset-0 hidden h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100 lg:block"
          />
        ) : null}
        {badges.length > 0 ? (
          <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
            {badges.map((b) => (
              <span
                key={b.key}
                className={`rounded-[2px] px-2 py-1 text-[11px] font-bold uppercase tracking-wide ${b.className}`}
              >
                {b.label}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-3">
        <span className="block text-xs font-bold uppercase tracking-[0.08em] text-gold-text">
          {product.categoryName}
        </span>
        <h3 className="mt-1 min-h-12 text-base font-bold leading-snug text-ink line-clamp-2">
          <Link
            href={detailHref}
            className="stretched-link focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-800 focus-visible:ring-offset-2"
          >
            {product.name}
          </Link>
        </h3>
        <p className="mt-2 flex flex-wrap items-baseline gap-2">
          <span className="text-lg font-bold text-ink">{formatVND(price.current)}</span>
          {price.original !== null ? (
            <span className="text-sm text-muted line-through">{formatVND(price.original)}</span>
          ) : null}
        </p>
        <div className="relative z-10 mt-auto flex gap-2 pt-3">
          {/* G-8a: aria-label riêng từng thẻ ("Xem chi tiết {tên}") vì
              nhiều liên kết cùng nhãn "Xem chi tiết" trên một trang.
              Ngày 6: mặc định là "Xem nhanh" (QuickViewButton — liên kết
              thật tới trang chi tiết, JS chặn và mở cửa sổ); khối liên
              quan ở trang chi tiết giữ "Xem chi tiết". */}
          {secondaryAction === "quick" ? (
            <QuickViewButton product={product} />
          ) : (
            <Link
              href={detailHref}
              aria-label={`Xem chi tiết ${product.name}`}
              className="flex min-h-11 flex-1 items-center justify-center rounded-[3px] border border-green-800 px-2 text-sm font-bold text-green-800 transition-colors duration-150 hover:bg-cream-100 active:scale-[0.97]"
            >
              Xem chi tiết
            </Link>
          )}
          <form action={asFormAction(buyNow)} className="flex-1">
            <input type="hidden" name="productId" value={product.id} />
            <input type="hidden" name="quantity" value={1} />
            <button
              type="submit"
              disabled={!product.inStock}
              aria-label={
                product.inStock
                  ? `Mua ngay ${product.name}`
                  : `Mua ngay ${product.name} (hết hàng)`
              }
              className="flex min-h-11 w-full items-center justify-center rounded-[3px] bg-gold-300 px-2 text-sm font-bold uppercase tracking-wide text-green-900 transition-all duration-150 hover:opacity-90 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Mua ngay
            </button>
          </form>
        </div>
      </div>
    </article>
  );
}
