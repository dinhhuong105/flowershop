import type { Metadata } from "next";
import Accordion from "@/components/ui/Accordion";
import { redirectIfReplaced } from "@/lib/legacy-redirect";
import { getSettings } from "@/lib/settings-cache";
import { isBankConfiguredFromSettings } from "@/lib/bank";
import { faqPaymentAnswer } from "@/lib/payment-copy";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Chuyển vĩnh viễn sang trang tĩnh thay thế khi Henry đã xuất bản
// (Ngày 14 C2); chưa thay thì hiện trang cũ như thường.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  await redirectIfReplaced("/faq", await searchParams);
  return {
    title: "Câu hỏi thường gặp",
    description:
      "Cách đặt hoa, giao hàng, thanh toán và theo dõi đơn hàng tại Hoa Tươi Demo.",
  };
}

// Trang FAQ (Ngày 9, lộ trình gốc). Chỉ ghi điều đã xác nhận được
// từ cách website đang chạy; chỗ nào chờ Henry (khu vực/phí giao,
// chính sách đổi trả, hotline...) thì ghi rõ "Đang cập nhật." —
// không bịa cam kết hay con số.
const ITEMS = [
  {
    title: "Làm sao để đặt hoa trên website?",
    content:
      "Chọn sản phẩm rồi bấm “Thêm vào giỏ hàng” hoặc “Mua ngay”, điền thông tin người đặt và người nhận ở trang thanh toán rồi xác nhận. Sau khi đặt xong, bạn nhận được mã đơn hàng để theo dõi.",
  },
  {
    title: "Shop giao hàng như thế nào?",
    content:
      "Bạn chọn phương thức giao ở bước thanh toán. Khu vực giao hàng và phí giao: Đang cập nhật. Thời gian giao cụ thể: liên hệ shop để được tư vấn.",
  },
  {
    title: "Tôi có thể thanh toán bằng cách nào?",
    // Delta A5: chuỗi tĩnh dưới đây là dự phòng an toàn (chỉ COD) —
    // nội dung hiển thị thật do faqPaymentAnswer() dựng theo cài đặt
    // ngân hàng (xem FaqPage bên dưới); chuỗi cũ nhắc chuyển khoản
    // kể cả khi chuyển khoản đang tắt nên không được giữ làm dự phòng.
    content: "Thanh toán khi nhận hàng (COD).",
  },
  {
    title: "Làm sao để theo dõi đơn hàng của tôi?",
    content:
      "Mở trang đơn hàng theo mã đơn bạn nhận được sau khi đặt (địa chỉ dạng /order/MÃĐƠN). Trang này hiện trạng thái đơn, thông tin giao hàng và tình trạng thanh toán.",
  },
  {
    title: "Shop có đổi trả hoa không?",
    content: "Đang cập nhật. Chính sách đổi trả đang chờ cửa hàng xác nhận.",
  },
  {
    title: "Làm sao để giữ hoa tươi lâu?",
    content:
      "Cắm hoa vào nước sạch, thay nước mỗi ngày, đặt hoa nơi mát, tránh nắng gắt và gió mạnh. Cắt ngắn cuống hoa một ít trước khi cắm giúp hoa hút nước tốt hơn.",
  },
  {
    title: "Liên hệ shop bằng cách nào?",
    content:
      "Số điện thoại, Zalo và địa chỉ cửa hàng: Đang cập nhật.",
  },
];

export default async function FaqPage({ searchParams }: Props) {
  await redirectIfReplaced("/faq", await searchParams);
  // Ngày 25 D1: câu trả lời về thanh toán phụ thuộc cài đặt ngân hàng
  // — chuyển khoản chỉ được nhắc khi đã cấu hình và bật.
  const bankEnabled = isBankConfiguredFromSettings(await getSettings());
  const items = ITEMS.map((item) =>
    item.title === "Tôi có thể thanh toán bằng cách nào?"
      ? { ...item, content: faqPaymentAnswer(bankEnabled) }
      : item,
  );
  return (
    <div className="shell pb-12 pt-6">
      <h1 className="font-display text-3xl font-semibold text-ink sm:text-4xl">
        Câu hỏi thường gặp
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft sm:text-base">
        Những điều khách hàng hay hỏi khi đặt hoa. Mục nào ghi “Đang cập
        nhật.” là shop chưa xác nhận xong — sẽ bổ sung ngay khi có thông
        tin chính thức.
      </p>
      <div className="mt-8 max-w-3xl">
        <Accordion items={items} />
      </div>
    </div>
  );
}
