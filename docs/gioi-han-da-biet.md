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

## 2. Tra cứu đơn vượt giới hạn trả 200 thay vì 429 (Ngày 19 A4.1, mức Low, 28/11)

- **Hiện tượng:** tra cứu đơn `/order/[code]` vượt giới hạn 30
  lần/phút theo IP thì trang hiện thông báo "Bạn tra cứu quá
  nhiều lần, vui lòng thử lại sau" kèm **HTTP 200**, không phải
  429. Hành vi chặn vẫn đúng (không lộ dữ liệu đơn); chỉ mã
  trạng thái là sai chuẩn.
- **Bằng chứng:** `src/app/order/[code]/page.tsx:37` (comment
  "page trong App Router không đặt được mã trạng thái 429 nên
  thông báo này trả kèm 200"); kiểm tra ở page (fail-closed:
  bộ đếm DB lỗi → hiện "Hệ thống đang bận" thay vì cho qua).
- **Nguyên nhân:** đã thử chặn ở middleware bằng fetch route
  nội bộ `/api/internal/lookup-limit`, nhưng **fetch của Edge
  runtime tới chính server standalone trên VM hỏng** — 6 build
  + ~15 lần thử: không proxy thì fail nhanh `fetch failed`
  (cause HTTPParserError); có proxy thì treo tới timeout 3 s;
  cả ba đích đều hỏng (`localhost`, `127.0.0.1`, IP LAN); đối
  chứng curl/Node fetch tới cùng URL trả 200 trong 0,015–
  0,13 s; route nội bộ tự nó đúng.
- **Quyết định (Ngày 19, giữ ở Ngày 25): CHẤP NHẬN GIỚI HẠN,
  mức Low.** Giữ kiểm tra ở page (200 + thông báo). Trên
  Vercel, fetch Edge tới domain deploy đi qua hạ tầng nội bộ
  của Vercel nên cách middleware-fetch có thể chạy được, nhưng
  CHƯA kiểm chứng — không khẳng định.
- **Mở lại khi:** kiểm chứng được middleware-fetch trên
  Vercel, hoặc Next.js cho page đặt mã trạng thái.

## 3. Skew Protection không bật được trên gói Hobby (kiểm 29/11 09:04–09:07)

- **Hiện tượng:** Vercel Project Settings → Advanced → Skew
  Protection tồn tại, trạng thái **Disabled**, mục ghi nhãn
  **Pro**, chỉ có nút "Upgrade" — team đang là **ACME Hobby**,
  bật cần gói Pro trả phí nên KHÔNG bật được miễn phí.
- **Bằng chứng:** kiểm bằng Chrome của Henry (29/11
  09:04–09:07, báo cáo Ngày 22 §A1.3); không bấm Upgrade,
  không đổi cài đặt nào.
- **Quyết định (29/11): CHẤP NHẬN GIỚI HẠN.** Deploy mới vẫn
  có thể phục vụ một phần request cũ trong lúc lan truyền
  (version skew); rủi ro đã giảm bằng probe CDP Ngày 25 delta
  A6 (UI reload đúng một lần khi gặp lỗi version-mismatch,
  không lặp). Không mua Pro chỉ vì mục này.
- **Mở lại khi:** dự án lên gói Pro, hoặc Vercel mở Skew
  Protection cho Hobby.

## 4. Cold start trên live: lần chạm đầu 2–7 s sau thời gian dài không có traffic (29/11)

- **Hiện tượng:** lần chạm đầu sau thời gian dài không có
  traffic: `/` 0,88 s; `/hoa-tuoi` 2,59 s; trang sản phẩm
  4,43 s; `/faq` 3,53 s; `/search` 2,98 s (trung vị, đo 29/11,
  lần đầu chưa làm ấm). Các lần sau về mức ấm bình thường
  (~0,6–0,7 s).
- **Nguyên nhân:** Neon Free tạm dừng (pause) + Vercel Hobby
  cold start — đặc tính của gói Free khi idle, không phải hồi
  quy của bản deploy (deploy live không đổi).
- **Quyết định (29/11): CHẤP NHẬN GIỚI HẠN.** Không phải lỗi
  code; hết khi lên gói trả phí (Neon/Vercel) hoặc có traffic
  giữ ấm. Không đo TTFB live bằng lần chạm đầu chưa làm ấm.
- **Mở lại khi:** chuyển khỏi gói Free, hoặc TTFB ấm vượt
  ngưỡng (lúc đó mới là hồi quy thật).

## 5. Khối chạy nhập CSV không đếm vào giới hạn thao tác nhập 30 lần/10 phút (Ngày 25 v1 E, 29/11)

- **Hiện tượng:** giới hạn thao tác nhập (`import:ip`, 30
  lần/10 phút) vẫn áp dụng cho tạo lô / ánh xạ / xác nhận
  nhập, nhưng **không** áp dụng cho từng khối chạy nhập
  (`runImportChunkAction`).
- **Bằng chứng:** nhập 500 dòng qua wizard cần ~53 lần gọi
  (50 khối + 3 lần tạo/ánh xạ/xác nhận) > 30 nên trước khi sửa
  wizard **dừng ở 270/500** với lỗi "Bạn thao tác nhập quá
  nhiều lần trong thời gian ngắn" — mỗi khối chỉ ~0,3 s/10
  dòng, không phải chậm. Sau sửa: nhập 500 dòng hết 9,8 s.
- **Lý do chấp nhận:** khối chạy là bước tiếp nối của một lô
  đã được tạo và xác nhận (đã qua giới hạn ở bước tạo), không
  phải thao tác nhập mới; đếm khối vào giới hạn khiến nhập
  lớn không thể hoàn thành. Giới hạn chống flood vẫn giữ ở
  tầng tạo lô.
- **Quyết định (Ngày 25 v1): CHẤP NHẬN NGOẠI LỆ** — giữ
  nguyên ở delta (không hoàn tác). Cần Claude duyệt lệch so
  với đặc tả v1 (ghi trong báo cáo Ngày 25 §5.2).
- **Mở lại khi:** có yêu cầu giới hạn riêng cho khối chạy
  (ví dụ đếm theo lô thay vì theo lần gọi).

## 6. Tìm kiếm admin dùng GET nên tên/SĐT khách lọt vào URL (Ngày 25 delta B3, mức Low, 30/11)

- **Hiện tượng:** form tìm kiếm/lọc ở khu vực admin (ví dụ
  `/admin/orders?q=090…`) gửi bằng GET nên tên hoặc SĐT khách hàng
  nằm trong URL — lưu vào lịch sử trình duyệt và nhật ký request
  của máy chủ.
- **Bằng chứng:** `src/app/admin/orders/page.tsx` dùng form GET
  với ô `q` (thiết kế lọc bookmark được từ Ngày 10); kiểm tra
  bằng soát code Ngày 25 delta (báo cáo delta §6/§9) — không
  sửa code.
- **Quyết định (Claude 30/11, verdict Ngày 25 delta): CHẤP NHẬN
  MỨC LOW, ĐỂ NGUYÊN.** Chỉ Henry xem được nhật ký request
  (người duy nhất có tài khoản quản trị và quyền truy cập máy
  chủ/log); sửa đúng cách là chuyển lọc sang POST thì mất tính
  bookmark được của bộ lọc (thiết kế từ Ngày 10). Không có
  no-store thiếu: header no-store đã có cho khu vực admin và
  tra cứu đơn.
- **Mở lại khi:** có thêm người dùng admin ngoài Henry, hoặc
  nhật ký request được chia sẻ cho bên thứ ba.

## 7. (Dự trữ — thêm mục mới vào đây khi phát hiện giới hạn khác)
