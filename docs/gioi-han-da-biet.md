# Giới hạn đã biết

Các giới hạn đã được kiểm chứng và CHẤP NHẬN (không sửa trong
phạm vi hiện tại), để người đọc sau không mất thời gian điều tra
lại. Mỗi mục ghi rõ bằng chứng, nguyên nhân và điều kiện mở lại.

## 1. Trang 404 không hiển thị nội dung khi tắt JavaScript (Ngày 24 v1-A3, kiểm lại v2-A1)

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
- **Kiểm lại theo đặc tả v2 A1 (29/11, time-box 1 giờ — kết quả:**
  **không sửa được, dừng):**
  - `loading.tsx`: `find src/app -name loading.tsx` = không có file
    nào (đã gỡ từ Ngày 4). Giả thuyết 1 loại.
  - `<Suspense>`: grep toàn `src/app` (trừ admin) chỉ còn 1 dòng
    comment nhắc tới Suspense trong
    `src/app/[category]/[product]/layout.tsx:12`; không có
    component `<Suspense>` thật nào bọc route shop. Giả thuyết 2 loại.
  - `force-dynamic`: đã có sẵn ở root layout
    (`src/app/layout.tsx:29`), `[category]/page.tsx`,
    `[category]/[product]/page.tsx:25`, `search/page.tsx:15`,
    `order/[code]/page.tsx:18`. Giả thuyết 3 loại (đã áp dụng rồi).
  - Lỗi đồng nhất trên MỌI đường 404, không riêng route nào:
    `/khong-ton-tai-xyz` (danh mục), `/aaa/bbb` (sản phẩm, layout
    kiểm tra trước page), `/order/INVALIDCODE123` (tra cứu đơn),
    `/tin-tuc/khong-co-bai-nay` (tin tức) — cả 4 đều HTTP 404,
    0 thẻ `<h1>` trong HTML thô. Vì vậy dời `notFound()` lên
    trước biên Suspense theo từng route cũng không thể sửa.
  - Đối chứng trang thường SSR đầy đủ: `/` có `<h1>` +
    `<main id="noi-dung-chinh">` trong HTML thô; `/hoa-tuoi` có
    `<h1>Hoa tươi` — chỉ riêng trang lỗi 404 là không SSR.
  - Cơ chế (đo từ HTML thô của `/khong-ton-tai-xyz`, 21.402
    byte): body chỉ còn khung + `<div hidden id="S:0">`,
    không có `<main>`; nội dung "Không tìm thấy trang" xuất
    hiện 3 lần — 1 lần trong `<title>`, 2 lần trong flight
    payload (`self.__next_f`). Root layout là async
    (`await headers()` ở `src/app/layout.tsx:110` để lấy nonce
    CSP) nên Next 15 stream nội dung not-found qua flight sau
    khi đã gửi shell. Gỡ `await headers()` = bỏ cơ chế nonce
    (quyết định bảo mật Ngày 17/19) — không làm.
- **Nguyên nhân:** đây là hành vi có sẵn của Next.js với trang lỗi
  (`not-found.tsx` được stream qua flight payload, không SSR đầy
  đủ như trang thường). Sửa đúng cách cần đổi routing/middleware
  — ngoài phạm vi cho phép của Ngày 24 (đặc tả cấm đổi
  routing/middleware cho mục này).
- **Quyết định (Ngày 24 v2-A1): CHẤP NHẬN GIỚI HẠN.** Ba cách
  sửa đặc tả gợi ý đều đã kiểm trong time-box 1 giờ và đều loại
  (không có loading.tsx/Suspense để gỡ, force-dynamic đã có sẵn).
  Không dành thêm thời gian. Người dùng tắt JavaScript gặp link
  hỏng sẽ thấy trang trắng; họ vẫn dùng được toàn bộ luồng mua
  hàng (trang chủ, danh mục, giỏ, thanh toán đều SSR đầy đủ, đã
  kiểm ở Ngày 23 D1). Bot vẫn nhận đúng HTTP 404 + `<title>` đúng.
- **Mở lại khi:** có yêu cầu sửa routing/middleware riêng, hoặc
  Next.js đổi hành vi SSR cho trang lỗi ở phiên bản mới (kiểm lại
  bằng curl tắt JS như trên).

## 2. (Dự trữ — thêm mục mới vào đây khi phát hiện giới hạn khác)
