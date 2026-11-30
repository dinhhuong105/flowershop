import { thumbUrl } from "@/lib/image-urls";
import Image from "next/image";
import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import type { HomeFeaturedCategory } from "@/lib/queries";

// Danh mục nổi bật (Ngày 23 B5.3): ô lưới tối đa 6 danh mục cấp 1 đã
// đánh dấu; ảnh = coverImage, rồi ảnh SP đầu tiên, rồi mặc định
// (đã chọn ở getHomeData); tên + số SP (gồm cả danh mục con).
export default function FeaturedCategories({
  categories,
}: {
  categories: HomeFeaturedCategory[];
}) {
  return (
    <section className="shell py-10" data-testid="featured-categories">
      <Reveal>
        <h2 className="text-2xl text-ink sm:text-3xl">Danh mục nổi bật</h2>
        <p className="mt-1 text-ink-soft">
          Chọn theo loại hoa và quà tặng bạn cần.
        </p>
      </Reveal>
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
        {categories.map((c, i) => (
          <Reveal key={c.id} index={i} className="h-full">
            <Link
              href={`/${c.slug}`}
              className="group block h-full overflow-hidden rounded-[3px] border border-line bg-white transition-shadow duration-150 hover:shadow-lg"
            >
              <span className="relative block aspect-[4/3] w-full overflow-hidden bg-cream-100">
                <Image
                  src={thumbUrl(c.image)}
                  alt={c.name}
                  width={600}
                  height={450}
                  sizes="(max-width: 768px) 50vw, 600px"
                  decoding="async"
                  loading="lazy"
                  unoptimized
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </span>
              <span className="block px-4 py-3">
                <span className="block font-display text-lg font-semibold text-ink group-hover:text-green-800">
                  {c.name}
                </span>
                <span className="mt-0.5 block text-sm text-muted">
                  {c.productCount} sản phẩm
                </span>
              </span>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
