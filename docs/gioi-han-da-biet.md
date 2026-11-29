# Giới hạn đã biết

Các giới hạn đã được kiểm chứng và CHẤP NHẬN (không sửa trong
phạm vi hiện tại), để người đọc sau không mất thời gian điều tra
lại. Mỗi mục ghi rõ bằng chứng, nguyên nhân và điều kiện mở lại.

## 1. Trang 404 không hiển thị nội dung khi tắt JavaScript (Ngày 24 A3)

- **Hiện tượng:** vào một đường dẫn không tồn tại (ví dụ
  `/404-khong-ton-tai-xyz`) với JavaScript tắt, trình duyệt hiện
  trang trắng — không có tiêu đề "Không tìm thấy trang", không có
  link "Về trang chủ". Bật JavaScript thì trang 404 hiển thị bình
  thường.
- **Bằng chứng (kiểm 29/11, server standalone local cổng 3000):**
  - HTML thô của trang 404 trả HTTP 404, chứa **0 thẻ `<h1>`**,
    thẻ `<html id="__next_error__">`, và khối nội dung rỗng
    `<div hidden id="S:0"></div>` — nội dung chỉ nằm trong payload
    flight (`self.__next_f`), cần JavaScript mới render.
  - Đối chứng: trang danh mục `/hoa-tuoi` trả HTTP 200, HTML thô
    có 1 thẻ `<h1>` — tức các trang thường vẫn SSR đầy đủ, chỉ
    riêng trang lỗi 404 là không.
  - Không có file `loading.tsx` nào trong cây `src/`; không có
    `Suspense` nào bọc ngoài trong `src/app/layout.tsx` hay
    `src/app/not-found.tsx`; `src/app/not-found.tsx` là component
    gốc, không đọc cài đặt động — giả thuyết "cách sửa rẻ bằng
    Suspense/loading" đã bị loại (không có gì để gỡ).
- **Nguyên nhân:** đây là hành vi có sẵn của Next.js với trang lỗi
  (`not-found.tsx` được stream qua flight payload, không SSR đầy
  đủ như trang thường). Sửa đúng cách cần đổi routing/middleware
  — ngoài phạm vi cho phép của Ngày 24 (đặc tả cấm đổi
  routing/middleware cho mục này).
- **Quyết định (Ngày 24): CHẤP NHẬN GIỚI HẠN.** Không dành thêm
  thời gian. Người dùng tắt JavaScript gặp link hỏng sẽ thấy trang
  trắng; họ vẫn dùng được toàn bộ luồng mua hàng (trang chủ, danh
  mục, giỏ, thanh toán đều SSR đầy đủ, đã kiểm ở Ngày 23 D1).
- **Mở lại khi:** có yêu cầu sửa routing/middleware riêng, hoặc
  Next.js đổi hành vi SSR cho trang lỗi ở phiên bản mới (kiểm lại
  bằng curl tắt JS như trên).

## 2. (Dự trữ — thêm mục mới vào đây khi phát hiện giới hạn khác)
