import { thumbUrl } from "@/lib/image-urls";
import Image from "next/image";
import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import { newsDisplayDate } from "@/lib/admin/news";
import type { HomeNewsItem } from "@/lib/queries";
import { formatVnDate } from "@/lib/vn-datetime";

// Tin tức mới nhất (Ngày 23 B5.6): 3 bài đã xuất bản và đến giờ.
// Khối này không render khi chưa có bài nào (page.tsx ẩn gọn).
export default function LatestNews({ news }: { news: HomeNewsItem[] }) {
  return (
    <section className="shell py-10" data-testid="latest-news">
      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl text-ink sm:text-3xl">Tin tức mới nhất</h2>
            <p className="mt-1 text-ink-soft">
              Mẹo chọn hoa, chăm hoa và quà tặng theo dịp.
            </p>
          </div>
          <Link
            href="/tin-tuc"
            className="inline-flex min-h-11 items-center justify-center rounded-[3px] border border-green-800 px-5 text-sm font-bold uppercase tracking-wide text-green-800 transition-all duration-150 hover:bg-green-800 hover:text-white active:scale-[0.97]"
          >
            Xem tất cả →
          </Link>
        </div>
      </Reveal>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {news.map((a, i) => (
          <Reveal key={a.id} index={i} className="h-full">
            <article className="flex h-full flex-col overflow-hidden rounded-[3px] border border-line bg-white">
              <Link href={`/tin-tuc/${a.slug}`} className="block" aria-label={a.title}>
                <span className="relative block aspect-[16/10] w-full overflow-hidden bg-cream-100">
                  <Image
                    src={thumbUrl(a.coverImage || "/images/placeholder.svg")}
                    alt=""
                    width={600}
                    height={375}
                    sizes="(max-width: 768px) 100vw, 600px"
                    decoding="async"
                    loading="lazy"
                    unoptimized
                    className="h-full w-full object-cover"
                  />
                </span>
              </Link>
              <div className="flex flex-1 flex-col px-4 py-3">
                <p className="text-xs text-muted">
                  {formatVnDate(newsDisplayDate(a))}
                  {a.author ? ` · ${a.author}` : ""}
                </p>
                <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-ink">
                  <Link href={`/tin-tuc/${a.slug}`} className="hover:text-green-800 hover:underline">
                    {a.title}
                  </Link>
                </h3>
                {a.excerpt ? (
                  <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-ink-soft">
                    {a.excerpt}
                  </p>
                ) : null}
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
