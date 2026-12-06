// Mục đang hoãn trong admin (Ngày 61 P4, Henry giao 06/12 ~20:24).
//
// Danh sách tĩnh các việc đã quyết định HOÃN — chưa làm, chưa
// quên — hiển thị ngay trên trang tổng quan admin (/admin) để
// Henry nhìn thấy mỗi khi vào admin. Mỗi mục ghi rõ: mục đích,
// độ ưu tiên, hoãn từ khi nào, chặn cái gì, điều kiện làm lại.
// Thêm mục mới: thêm một phần tử vào DEFERRED_ITEMS (không cần
// migration, không chạm DB — danh sách này là quyết định quản trị,
// không phải dữ liệu vận hành).

export type DeferredItemPriority = "cao" | "trung bình" | "thấp";

export type DeferredItem = {
  /** Khóa ổn định, dùng để tìm mục trong test/e2e. */
  id: string;
  title: string;
  /** Mục đích của phần đó là gì (vì sao nó tồn tại). */
  purpose: string;
  priority: DeferredItemPriority;
  /** Ngày quyết định hoãn, dạng YYYY-MM-DD. */
  deferredSince: string;
  /** Việc này chặn cái gì (go-live, lập chỉ mục, chuyển khoản…). */
  blocks: string;
  /** Điều kiện để làm lại (nếu có). */
  resumeConditions: string;
  /** Hàng rào kỹ thuật (Ngày 63 P1): mục này còn trong danh sách
   *  thì chặn thao tác tương ứng ở tầng máy chủ (xem import-gates.ts).
   *  Henry gỡ mục khỏi danh sách thì hàng rào tự mở. */
  blocksImportActivation?: boolean;
  blocksBulkApprove?: boolean;
};

export const DEFERRED_ITEMS: DeferredItem[] = [
  {
    id: "restore-rehearsal",
    title: "Diễn tập khôi phục sao lưu (mục A)",
    purpose:
      "Chứng minh bản sao lưu mã hóa khôi phục được đúng dữ liệu (số sản phẩm/đơn/danh mục) trước khi mở bán — kiểm chứng lần cuối rằng sao lưu không chỉ 'tạo được' mà 'dùng được'.",
    priority: "cao",
    deferredSince: "2026-12-05",
    blocks: "Chặn go-live, bật lập chỉ mục và bật chuyển khoản.",
    resumeConditions:
      "Cần bản sao lưu tạo sau khi migration P4 (cột refundedAt) lên live + Henry xếp khung giờ 30–60 phút và đồng ý chạy trên VM của Pi Em.",
  },
  {
    id: "edengift-image-rights",
    title: "Quyền dùng ảnh và nội dung EdenGift",
    purpose:
      "179 ảnh import là ảnh của đối thủ. robots.txt trả 404 và trang /privacy không cấm crawl chỉ cho thấy không có cấm tường minh, chưa cho thấy được phép dùng lại ảnh và tên của họ.",
    priority: "cao",
    deferredSince: "2026-12-06",
    blocks: "Chặn go-live; chặn bật isActive cho bất kỳ sản phẩm import nào.",
    resumeConditions:
      "Henry quyết: dùng ảnh tự chụp, xin phép, hoặc chỉ dùng ảnh đã được cho phép.",
    blocksImportActivation: true,
  },
  {
    id: "edengift-promo-price",
    title: "Xác nhận giá khuyến mãi 5% đồng loạt",
    purpose:
      "Cả 179 sản phẩm import đều giảm đúng 5% vì EdenGift đang chạy khuyến mãi. Nếu copy nguyên, shop sẽ hiện “-5%” thường trực mà không có chương trình thật.",
    priority: "cao",
    deferredSince: "2026-12-06",
    blocks: "Chặn go-live; chặn duyệt hàng loạt sản phẩm import.",
    resumeConditions:
      "Henry xác nhận giữ nguyên -5% hay chỉnh giá trước khi duyệt hàng loạt.",
    blocksBulkApprove: true,
  },
];

/** Trả bản sao danh sách (sửa bản trả về không đổi danh sách gốc). */
export function getDeferredItems(): DeferredItem[] {
  return [...DEFERRED_ITEMS];
}

/** "2026-12-05" → "05/12/2026". Ném lỗi khi ngày không hợp lệ
 *  (dữ liệu tĩnh sai là lỗi code, phải lộ ngay ở test). */
export function formatDeferredSince(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) throw new Error(`Ngày hoãn không hợp lệ: ${isoDate}`);
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (
    d.getUTCFullYear() !== +m[1] ||
    d.getUTCMonth() !== +m[2] - 1 ||
    d.getUTCDate() !== +m[3]
  ) {
    throw new Error(`Ngày hoãn không hợp lệ: ${isoDate}`);
  }
  return `${m[3]}/${m[2]}/${m[1]}`;
}
