import ProductCard from "@/components/product/ProductCard";
import Reveal from "@/components/ui/Reveal";
import type { ProductSummary } from "@/lib/queries";

// Khuyến mãi (Ngày 23 B5.5): SP đang có giá khuyến mãi, tối đa 4.
// Khối này không render khi không có SP giảm giá (page.tsx ẩn gọn).
export default function Promotions({ products }: { products: ProductSummary[] }) {
  return (
    <section className="shell py-10" data-testid="promotions">
      <Reveal>
        <h2 className="text-2xl text-ink sm:text-3xl">Khuyến mãi</h2>
        <p className="mt-1 text-ink-soft">
          Ưu đãi đang áp dụng — giá hiển thị đã là giá sau giảm.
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
