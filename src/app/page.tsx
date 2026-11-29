import type { Metadata } from "next";
import { getHomeData } from "@/lib/queries";
import { heroSlides } from "@/config/home";
import HeroSlider from "@/components/ui/HeroSlider";
import UspStrip from "@/components/layout/UspStrip";
import FeaturedCategories from "@/components/home/FeaturedCategories";
import FeaturedProducts from "@/components/home/FeaturedProducts";
import Promotions from "@/components/home/Promotions";
import LatestNews from "@/components/home/LatestNews";

export const dynamic = "force-dynamic";

// Canonical tự tham chiếu cho trang chủ (Ngày 14 F2: script
// go-live-check yêu cầu trang chủ có <link rel="canonical"> dùng
// đúng domain; trước đây trang chủ không có canonical trong khi
// trang sản phẩm/danh mục đã có). Chỉ ảnh hưởng "/", không đổi
// tiêu đề/mô tả (kế thừa từ layout).
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// Trang chủ Ngày 23 B5 — 6 khối theo thứ tự: hero, hàng cam kết,
// danh mục nổi bật, sản phẩm nổi bật, khuyến mãi, tin tức mới nhất.
// Khối nào không có dữ liệu thì ẩn gọn (không khối rỗng, không nội
// dung giả). Trang chủ là force-dynamic nên đổi dữ liệu trong admin
// (nổi bật, ảnh đại diện, tin tức) hiện ngay sau khi lưu.
export default async function Home() {
  const { featuredCategories, featuredProducts, promotions, latestNews } =
    await getHomeData();
  return (
    <>
      <HeroSlider slides={heroSlides} />
      <UspStrip />
      {featuredCategories.length > 0 ? (
        <FeaturedCategories categories={featuredCategories} />
      ) : null}
      {featuredProducts.length > 0 ? (
        <FeaturedProducts products={featuredProducts} />
      ) : null}
      {promotions.length > 0 ? <Promotions products={promotions} /> : null}
      {latestNews.length > 0 ? <LatestNews news={latestNews} /> : null}
    </>
  );
}
