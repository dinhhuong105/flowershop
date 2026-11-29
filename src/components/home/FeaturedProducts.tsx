import ProductCard from "@/components/product/ProductCard";
import Reveal from "@/components/ui/Reveal";
import type { ProductSummary } from "@/lib/queries";

// Sản phẩm nổi bật (Ngày 23 B5.4): tối đa 8 SP đã đánh dấu isFeatured;
// chưa đánh dấu SP nào thì 8 SP đang bán mới nhất (chọn ở getHomeData).
export default function FeaturedProducts({
  products,
}: {
  products: ProductSummary[];
}) {
  return (
    <section className="shell py-10" data-testid="featured-products">
      <Reveal>
        <h2 className="text-2xl text-ink sm:text-3xl">Sản phẩm nổi bật</h2>
        <p className="mt-1 text-ink-soft">
          Những bó hoa và giỏ quà được chọn nhiều nhất.
        </p>
      </Reveal>
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {products.map((p, i) => (
          <Reveal key={p.id} index={i} className="h-full">
            <ProductCard product={p} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}
