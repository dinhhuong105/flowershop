// Form tải ảnh dự phòng khi tắt JavaScript (Ngày 26 A2).
// Chỉ hiển thị khi không có JS (<noscript>): gửi file gốc trực
// tiếp tới /api/admin/upload?nojs=1 bằng POST multipart của
// trình duyệt; máy chủ trả trang HTML nhỏ ghi URL ảnh đã lưu
// (hoặc thông báo lỗi) để quản trị viên sao chép. Khi có JS,
// thành phần tải ảnh chính (upload-client) xử lý thay.
//
// Giới hạn: không có JS thì không tự gắn URL vào biểu mẫu đang
// mở — quản trị viên cần bật JS để gắn ảnh vào sản phẩm/danh
// mục/bài viết (ghi rõ trong giao diện).
export default function NoJsUploadForm({
  kind,
  productId,
  inputId,
}: {
  kind: "product" | "category" | "article";
  productId?: number;
  inputId: string;
}) {
  return (
    <noscript>
      <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
        <p className="text-sm font-medium text-slate-900">
          Trình duyệt chưa bật JavaScript — tải ảnh ở đây (tối đa 4 MB/ảnh).
        </p>
        <form
          method="post"
          action="/api/admin/upload?nojs=1"
          encType="multipart/form-data"
          className="mt-3 space-y-3"
        >
          <input type="hidden" name="kind" value={kind} />
          {productId !== undefined ? (
            <input type="hidden" name="productId" value={String(productId)} />
          ) : null}
          <input
            id={inputId}
            type="file"
            name="file"
            accept="image/jpeg,image/png,image/webp"
            className="block w-full text-sm text-slate-900"
          />
          <button
            type="submit"
            className="flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-5 text-sm font-bold text-white"
          >
            Tải ảnh lên
          </button>
        </form>
        <p className="mt-2 text-xs text-slate-500">
          Sau khi tải, trang kết quả hiện URL ảnh đã lưu. Để gắn ảnh
          vào sản phẩm, hãy bật JavaScript rồi tải lại bằng nút &ldquo;Tải ảnh lên&rdquo; phía trên.
        </p>
      </div>
    </noscript>
  );
}
