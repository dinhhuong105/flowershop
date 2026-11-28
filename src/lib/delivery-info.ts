// Thông tin giao hàng thật cho khối Giao hàng trang chi tiết
// (Ngày 22 C2). Chỉ đọc dữ liệu thật: phí thấp nhất trong các khu vực
// đang bật; trang chính sách giao hàng đã xuất bản (nếu có).
// Không bịa cam kết thời gian giao — giờ làm việc/l liên hệ lấy từ
// Cài đặt shop ở trang gọi.
import { db } from "@/lib/db";
import { getCachedPublishedPages } from "./pages-cache";

// Phí giao thấp nhất trong các khu vực đang bật (VND); null khi
// không có khu vực nào bật → khối giao hàng ẩn dòng phí.
export async function getMinActiveShippingFee(): Promise<number | null> {
  const row = await db.shippingZone.aggregate({
    _min: { fee: true },
    where: { isActive: true },
  });
  return row._min.fee;
}

// Trang chính sách giao hàng đã xuất bản, nếu có: ưu tiên slug
// quen thuộc, rồi tới tiêu đề chứa "giao hàng"/"vận chuyển".
// Không có → null (không link tới trang chưa xuất bản).
const DELIVERY_POLICY_SLUGS = [
  "chinh-sach-giao-hang-thanh-toan",
  "chinh-sach-giao-hang",
  "giao-hang",
  "van-chuyen",
];

export async function getDeliveryPolicyPage(): Promise<{
  slug: string;
  title: string;
} | null> {
  const pages = await getCachedPublishedPages();
  for (const slug of DELIVERY_POLICY_SLUGS) {
    const found = pages.find((p) => p.slug === slug);
    if (found) return found;
  }
  const byTitle = pages.find((p) =>
    /giao hàng|vận chuyển/i.test(p.title),
  );
  return byTitle ?? null;
}
