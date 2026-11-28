import Link from "next/link";
import { formatVND } from "@/lib/format";
import { telHref, zaloHref } from "@/config/site";

// Khối Giao hàng trang chi tiết (Ngày 22 C2) — CHỈ dữ liệu thật:
// phí "từ X ₫" lấy từ khu vực đang bật có phí thấp nhất (ẩn dòng phí
// khi không có khu vực nào bật); giờ làm việc + liên hệ (gọi/Zalo)
// từ Cài đặt; link tới trang chính sách đã xuất bản (chỉ khi có).
// Không bịa cam kết thời gian giao ("giao trong 2 giờ", ...).
export default function DeliveryInfo({
  minFee,
  openHours,
  hotline,
  zalo,
  policyPage,
}: {
  minFee: number | null;
  openHours: string;
  hotline: string;
  zalo: string;
  policyPage: { slug: string; title: string } | null;
}) {
  return (
    <section
      data-testid="pdp-delivery"
      aria-label="Giao hàng"
      className="mt-6 rounded-[3px] border border-line bg-cream-50 px-4 py-4"
    >
      <h2 className="text-sm font-bold uppercase tracking-wide text-ink">Giao hàng</h2>
      <ul className="mt-2 space-y-1.5 text-sm text-ink-soft">
        {minFee !== null ? (
          <li data-testid="pdp-delivery-fee">Phí giao hàng từ {formatVND(minFee)}</li>
        ) : null}
        {openHours !== "" ? (
          <li data-testid="pdp-delivery-hours">Giờ làm việc: {openHours}</li>
        ) : null}
        {hotline !== "" || zalo !== "" ? (
          <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>Liên hệ:</span>
            {hotline !== "" ? (
              <a href={telHref(hotline)} className="font-bold text-green-800 underline underline-offset-2">
                Gọi {hotline}
              </a>
            ) : null}
            {zalo !== "" ? (
              <a
                href={zaloHref(zalo)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#0057b8] underline underline-offset-2"
              >
                Nhắn Zalo
              </a>
            ) : null}
          </li>
        ) : null}
        {policyPage !== null ? (
          <li>
            <Link
              href={`/${policyPage.slug}`}
              className="font-bold text-green-800 underline underline-offset-2"
            >
              {policyPage.title}
            </Link>
          </li>
        ) : null}
      </ul>
    </section>
  );
}
