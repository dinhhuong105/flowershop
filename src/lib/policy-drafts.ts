// Bản nháp chính sách (Ngày 26 Phần D) — nội dung tiếng Việt cho ba
// trang tĩnh: Giao hàng & thanh toán, Đổi trả, Bảo mật thông tin.
//
// QUY TẮC NỘI DUNG (đặc tả Phần D): chỉ viết điều đúng với cách hệ
// thống hoạt động (đối chiếu mã nguồn — xem bảng khẳng định | bằng
// chứng trong báo cáo Ngày 26). Mọi cam kết kinh doanh không có nguồn
// trong hệ thống (thời hạn, điều kiện hoàn tiền, thời gian lưu dữ
// liệu, thời gian giao cụ thể) viết dưới dạng chỗ trống có dấu
// `[CẦN ĐIỀN: ...]` — KHÔNG TỰ ĐẶT SỐ. Trang có chỗ trống thì không
// xuất bản được (chặn ở máy chủ trong src/lib/admin/pages.ts).
//
// Module thuần (không chạm DB) để test thuần kiểm được: số chỗ trống
// từng trang, định dạng chỗ trống, và không có cam kết tự đặt.

export const POLICY_PLACEHOLDER_MARKER = "[CẦN ĐIỀN";

/** Đếm số chỗ `[CẦN ĐIỀN: ...]` trong một nội dung trang. */
export function countPlaceholders(content: string): number {
  let count = 0;
  let from = 0;
  for (;;) {
    const at = content.indexOf(POLICY_PLACEHOLDER_MARKER, from);
    if (at === -1) return count;
    count += 1;
    from = at + POLICY_PLACEHOLDER_MARKER.length;
  }
}

/** Trang còn chỗ chưa điền thì không được xuất bản. */
export function hasUnfilledPlaceholders(content: string): boolean {
  return countPlaceholders(content) > 0;
}

export type PolicyDraft = {
  slug: string;
  title: string;
  content: string;
  sortOrder: number;
};

export const POLICY_DRAFT_SLUGS = [
  "chinh-sach-giao-hang-thanh-toan",
  "chinh-sach-doi-tra",
  "chinh-sach-bao-mat",
] as const;

// Nội dung nháp — trạng thái luôn là NHÁP (isPublished=false ở seed
// và migration dữ liệu). Mỗi khẳng định không phải chỗ trống đều có
// bằng chứng trong mã (xem báo cáo Ngày 26, Phần D).
export const POLICY_DRAFTS: Record<string, PolicyDraft> = {
  "chinh-sach-giao-hang-thanh-toan": {
    slug: "chinh-sach-giao-hang-thanh-toan",
    title: "Chính sách giao hàng & thanh toán",
    sortOrder: 2,
    content: [
      "## Cách giao hàng",
      "",
      "- Bạn chọn phương thức giao ở bước thanh toán: giao nhanh, giao trong ngày, hoặc hẹn ngày giờ giao.",
      "- Khi hẹn ngày giờ, bạn chọn ngày giao và khung giờ giao trong các lựa chọn hiện ở bước thanh toán.",
      "- Phí giao hàng tính theo khu vực bạn chọn và hiển thị ở bước thanh toán trước khi bạn đặt hàng.",
      "- [CẦN ĐIỀN: khu vực giao hàng và phí giao của từng khu vực.]",
      "- [CẦN ĐIỀN: thời gian giao cụ thể — giao nhanh trong bao lâu, giao trong ngày đến mấy giờ, khung giờ giao nào áp dụng.]",
      "- [CẦN ĐIỀN: shop có giao ngoài các khu vực đã liệt kê không, và phí tính thế nào nếu có.]",
      "",
      "## Thanh toán",
      "",
      "- Shop luôn nhận thanh toán khi nhận hàng (COD): bạn trả tiền lúc nhận hoa.",
      "- Chuyển khoản ngân hàng chỉ có khi shop đã bật phương thức này: nếu đã bật, lựa chọn chuyển khoản sẽ hiện ở bước thanh toán, và trang đơn hàng hiển thị mã QR cùng nội dung chuyển khoản để bạn đối chiếu.",
      "- Bạn không cần đăng nhập hay tạo tài khoản để đặt hàng.",
      "- [CẦN ĐIỀN: shop có thu thêm phí nào khi thanh toán chuyển khoản không, và xử lý thế nào nếu chuyển khoản sai số tiền hoặc sai nội dung.]",
      "",
      "## Tra cứu đơn hàng",
      "",
      "- Sau khi đặt hàng, bạn nhận được mã đơn gồm 10 ký tự. Dùng mã này ở trang tra cứu đơn để xem trạng thái đơn.",
      "- Số điện thoại người nhận hiển thị che một phần trên trang tra cứu.",
    ].join("\n"),
  },
  "chinh-sach-doi-tra": {
    slug: "chinh-sach-doi-tra",
    title: "Chính sách đổi trả",
    sortOrder: 3,
    content: [
      "## Khi nào shop xem xét đổi trả",
      "",
      "- [CẦN ĐIỀN: điều kiện đổi trả — ví dụ hoa héo, giao sai hoa, giao thiếu, giao trễ so với hẹn.]",
      "- [CẦN ĐIỀN: thời hạn báo đổi trả tính từ lúc nhận hoa.]",
      "",
      "## Cách báo đổi trả",
      "",
      "- Khi báo đổi trả, bạn cần cung cấp mã đơn hàng (10 ký tự) để shop kiểm tra đơn.",
      "- [CẦN ĐIỀN: cách khách báo đổi trả — gọi hotline, nhắn Zalo, hay nhắn qua kênh nào; số liên hệ nào dùng cho đổi trả.]",
      "",
      "## Đổi hàng và hoàn tiền",
      "",
      "- [CẦN ĐIỀN: shop đổi hoa mới, giao bù, hay hoàn tiền trong từng trường hợp.]",
      "- [CẦN ĐIỀN: hoàn tiền bằng hình thức nào — tiền mặt khi giao lại, chuyển khoản — và trong bao lâu.]",
      "- [CẦN ĐIỀN: khách có cần giữ lại hoa lỗi để shop kiểm tra không, và giữ trong bao lâu.]",
    ].join("\n"),
  },
  "chinh-sach-bao-mat": {
    slug: "chinh-sach-bao-mat",
    title: "Chính sách bảo mật thông tin",
    sortOrder: 4,
    content: [
      "## Shop thu thập thông tin gì",
      "",
      "- Khi bạn đặt hàng, shop thu thập: tên người đặt và tên người nhận, số điện thoại, địa chỉ nhận hàng, và ghi chú giao hàng nếu bạn nhập.",
      "- Email chỉ thu thập khi bạn tự nhập ở bước thanh toán (không bắt buộc); nếu bạn không nhập email thì shop không có email của bạn.",
      "- Shop không yêu cầu bạn tạo tài khoản hay đăng nhập để đặt hàng, nên shop không thu thập mật khẩu của khách.",
      "",
      "## Thông tin dùng để làm gì",
      "",
      "- Thông tin trên chỉ dùng để chuẩn bị đơn, giao đơn, và liên hệ với bạn về đơn hàng đó.",
      "- [CẦN ĐIỀN: shop có dùng thông tin khách để gửi tin quảng cáo hay thông báo khuyến mãi không; nếu có, khách từ chối bằng cách nào.]",
      "",
      "## Cookie và theo dõi",
      "",
      "- Website dùng cookie để nhớ giỏ hàng của bạn (giỏ hàng lưu tối đa 30 ngày); không có tài khoản khách nên không có cookie đăng nhập cho khách.",
      "- Website không dùng công cụ theo dõi quảng cáo (không gắn mã theo dõi của mạng quảng cáo).",
      "- Trang tra cứu đơn hàng không cho công cụ tìm kiếm lập chỉ mục và không được lưu trong bộ nhớ đệm; số điện thoại người nhận hiển thị che một phần.",
      "",
      "## Ai xem được thông tin đơn hàng",
      "",
      "- Chỉ tài khoản quản trị của shop mới xem được đầy đủ thông tin đơn hàng trong trang quản trị.",
      "- [CẦN ĐIỀN: thời gian shop lưu dữ liệu khách hàng, và khách yêu cầu sửa hoặc xóa thông tin của mình bằng cách nào.]",
      "- [CẦN ĐIỀN: đầu mối liên hệ khi khách có thắc mắc về thông tin của mình — hotline hoặc email nào.]",
    ].join("\n"),
  },
};
