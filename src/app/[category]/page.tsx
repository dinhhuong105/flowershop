import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PAGE_SIZE } from "@/config/catalog";
import { getCategoryPage } from "@/lib/catalog";
import { hasActiveFilter, parseCatalogParams } from "@/lib/catalog-params";
import { getCachedPublishedPageBySlug } from "@/lib/pages-cache";
import { getSettings } from "@/lib/settings-cache";
import { renderMarkdown } from "@/lib/markdown";
import { escapeJsonForScript } from "@/lib/security-headers";
import Breadcrumb from "@/components/catalog/Breadcrumb";
import FilterBar from "@/components/catalog/FilterBar";
import ProductGrid from "@/components/catalog/ProductGrid";
import Pagination from "@/components/catalog/Pagination";
import EmptyState from "@/components/catalog/EmptyState";
import SortForm from "@/components/catalog/SortForm";
import UspStrip from "@/components/layout/UspStrip";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ category: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { category: slug } = await params;
  // Trang tĩnh ở slug gốc (Ngày 14, lệnh Henry 26/11: bỏ /trang):
  // slug trùng trang tĩnh ĐÃ XUẤT BẢN thì trả metadata của trang đó
  // (không tạo route /[slug] riêng — Next cấm hai đoạn động cùng cấp).
  // Trang nháp/không có thì đi tiếp sang danh mục như trước.
  // QUY TẮC ƯU TIÊN (Ngày 15 B1): nếu dữ liệu cũ vẫn trùng slug,
  // trang tĩnh ĐÃ XUẤT BẢN thắng danh mục ở route gốc — tra trang
  // trước, có thì dùng trang, không thì mới tra danh mục. Hai chiều
  // đều bị chặn lúc lưu nên va chạm mới không tạo ra được (xem
  // README "Trang tĩnh và danh mục — quy tắc ưu tiên slug").
  // Tra dùng chung qua getCachedPublishedPageBySlug (Ngày 15 B3, cache Ngày 19 B2):
  // metadata + render gộp thành một query trong cùng request.
  const page = await getCachedPublishedPageBySlug(slug);
  if (page) {
    const settings = await getSettings();
    return {
      title: page.seoTitle !== "" ? page.seoTitle : page.title,
      description:
        page.seoDescription !== "" ? page.seoDescription : settings.defaultDescription,
      alternates: { canonical: `/${slug}` },
    };
  }
  const parsed = parseCatalogParams(await searchParams);
  const data = await getCategoryPage(slug, parsed);
  // notFound() ở đây để HTTP trả đúng 404. LƯU Ý (Ngày 4): Next 15.5.29
  // + `loading.tsx` trong cây route làm notFound() chỉ render giao diện
  // 404 với HTTP 200 (đã đo: chỉ cần MỘT loading.tsx là mọi notFound()
  // trong cây đó đều trả 200). Vì vậy đã GỠ src/app/loading.tsx và
  // src/app/[category]/loading.tsx; trang chi tiết giữ skeleton nhờ
  // layout [product]/layout.tsx kiểm tra sản phẩm trước (xem file đó).
  if (!data) notFound();
  if (data.totalPages === 0 ? parsed.trang !== 1 : parsed.trang > data.totalPages) {
    notFound();
  }
  const { category } = data;
  // Canonical (Ngày 21 B4): LUÔN trỏ URL không tham số, kể cả khi
  // đang ở trang 2+ hoặc đã lọc/sắp xếp — trang có tham số không
  // được coi là trang chuẩn.
  const canonical = `/${slug}`;
  // SEO riêng (Ngày 14 D2): có seoTitle/seoDescription thì dùng,
  // không thì như hiện nay. Chỉ thêm openGraph khi có SEO riêng —
  // không thì <head> phải y hệt baseline (og:title mặc định của
  // layout, không tự ghi đè).
  // Ngày 22 A6: meta description mặc định = mô tả danh mục (cột
  // description, đã backfill đúng chữ CATEGORY_DESCRIPTIONS cũ cho
  // 4 danh mục hiện hữu nên <head> của chúng không đổi); cả hai
  // trống thì dùng mô tả mặc định của shop, KHÔNG tự sinh câu mẫu.
  const settings = await getSettings();
  const defaultDescription =
    category.description ?? settings.defaultDescription;
  const hasSeo = category.seoTitle !== "" || category.seoDescription !== "";
  const title = category.seoTitle !== "" ? category.seoTitle : category.name;
  const description =
    category.seoDescription !== "" ? category.seoDescription : defaultDescription;
  return {
    title,
    description,
    alternates: { canonical },
    ...(hasActiveFilter(parsed) ? { robots: { index: false, follow: true } } : {}),
    ...(hasSeo
      ? {
          openGraph: {
            title: `${title} | ${settings.siteName}`,
            description,
            type: "website",
            locale: "vi_VN",
          },
        }
      : {}),
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { category: slug } = await params;
  // Trang tĩnh ở slug gốc (Ngày 14, lệnh Henry 26/11: bỏ /trang):
  // kiểm tra trang đã xuất bản TRƯỚC danh mục. Slug trang không
  // được trùng slug danh mục (findSlugClash chặn lúc lưu) nên hai
  // nhánh không bao giờ tranh nhau — dữ liệu cũ trùng thì trang
  // tĩnh thắng (quy tắc ưu tiên, xem generateMetadata ở trên).
  // Dùng hàm tra đã cache theo request (Ngày 15 B3).
  const page = await getCachedPublishedPageBySlug(slug);
  if (page) {
    return (
      <div className="shell pb-12 pt-6">
        <h1 className="font-display text-3xl font-semibold text-ink sm:text-4xl">
          {page.title}
        </h1>
        <div
          className="mt-6 max-w-3xl text-sm leading-relaxed text-ink-soft sm:text-base [&_a]:font-bold [&_a]:text-green-800 [&_a]:underline [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-ink [&_h3]:mt-6 [&_h3]:font-display [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-ink [&_h4]:mt-4 [&_h4]:font-semibold [&_h4]:text-ink [&_ol]:mt-3 [&_ol_li]:list-decimal [&_ol_li]:ml-5 [&_p]:mt-3 [&_ul]:mt-3 [&_ul_li]:list-disc [&_ul_li]:ml-5"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(page.content) }}
        />
      </div>
    );
  }
  const parsed = parseCatalogParams(await searchParams);
  const data = await getCategoryPage(slug, parsed);
  if (!data) notFound();
  // trang lớn hơn tổng số trang thì 404; nếu rỗng (0 trang) chỉ trang=1 hợp lệ.
  if (data.totalPages === 0 ? parsed.trang !== 1 : parsed.trang > data.totalPages) {
    notFound();
  }
  const { category, products, total, totalPages, availableTags } = data;
  const from = total === 0 ? 0 : (parsed.trang - 1) * PAGE_SIZE + 1;
  const to = Math.min(parsed.trang * PAGE_SIZE, total);
  // JSON-LD BreadcrumbList (Ngày 21 B4): Trang chủ → [cha] → danh mục.
  // Chỉ tên + URL (không bịa thêm trường). Thoát bằng
  // escapeJsonForScript như layout/tin chi tiết (S3).
  const breadcrumbItems = [
    { "@type": "ListItem", position: 1, name: "Trang chủ", item: "/" },
    ...(category.parent
      ? [
          {
            "@type": "ListItem",
            position: 2,
            name: category.parent.name,
            item: `/${category.parent.slug}`,
          },
        ]
      : []),
    {
      "@type": "ListItem",
      position: category.parent ? 3 : 2,
      name: category.name,
      item: `/${category.slug}`,
    },
  ];
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbItems,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: escapeJsonForScript(JSON.stringify(breadcrumbJsonLd)) }}
      />
      {/* Banner danh mục (mục 5.2 phụ lục): nền xanh đậm ~160px, breadcrumb
          + tiêu đề Playfair trắng + mô tả ngắn; họa tiết lá vàng SVG bên
          trái, hình hoa cách điệu bên phải. */}
      <section className="relative overflow-hidden bg-green-900 text-white" data-testid="category-banner">
        <svg
          width="220"
          height="220"
          viewBox="0 0 220 220"
          fill="none"
          aria-hidden="true"
          className="absolute -left-8 -top-10 hidden text-gold-500/70 sm:block"
        >
          <path
            d="M30 200C30 120 90 50 180 30c-10 90-70 150-150 170Z"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path d="M40 190C70 130 120 90 170 60" stroke="currentColor" strokeWidth="2" />
          <path d="M60 170c20-30 50-55 85-70M80 150c15-25 40-45 70-55" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <Image
          src="/images/hero-flower.svg"
          alt=""
          width={360}
          height={360}
          unoptimized
          className="absolute -right-6 top-1/2 hidden h-[130%] w-auto -translate-y-1/2 opacity-90 md:block"
        />
        <div className="shell relative py-10 sm:py-12">
          <Breadcrumb categoryName={category.name} tone="dark" />
          <h1 className="mt-4 text-white">{category.name}</h1>
          {/* Ngày 22 A6: chỉ hiện mô tả khi danh mục có mô tả thật;
              cả description lẫn seoDescription trống thì KHÔNG hiện
              câu mẫu tự sinh. */}
          {category.description ? (
            <p className="mt-2 max-w-2xl text-base text-white/85">
              {category.description}
            </p>
          ) : null}
        </div>
      </section>
      <div className="shell pb-12">
        {/* Chip danh mục con (Ngày 21 B4): chỉ trang cha có con mới
            hiện; mỗi chip là liên kết thật tới trang con. */}
        {category.children.length > 0 ? (
          <nav aria-label="Danh mục con" className="mt-6">
            <ul className="flex flex-wrap gap-2">
              {category.children.map((child) => (
                <li key={child.slug}>
                  <Link
                    href={`/${child.slug}`}
                    className="inline-flex min-h-11 items-center rounded-[3px] border border-green-800 px-4 text-sm font-semibold text-green-800 transition-colors duration-150 hover:bg-cream-100 active:scale-[0.97]"
                  >
                    {child.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p data-testid="result-count" data-total={total} className="text-base text-ink">
            Hiển thị {from} – {to} của {total} sản phẩm
          </p>
          <SortForm dip={parsed.dip} gia={parsed.gia} sx={parsed.sx} />
        </div>
        <FilterBar slug={slug} params={parsed} availableTags={availableTags} />
        {total === 0 ? (
          <EmptyState slug={slug} />
        ) : (
          <ProductGrid products={products} />
        )}
        <Pagination slug={slug} params={parsed} totalPages={totalPages} />
      </div>
      {/* Dải USP trên footer (F-2; trang chủ đã có USP riêng dưới hero). */}
      <UspStrip />
    </>
  );
}
