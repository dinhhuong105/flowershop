# Hướng dẫn vận hành — dành cho chủ shop (người trực admin)

Tài liệu này hướng dẫn các thao tác thường xuyên trong trang quản trị
(`/admin`), cách sao lưu/khôi phục và cách xử lý khi gặp sự cố. Đăng
nhập tại `/login` bằng tài khoản quản trị duy nhất (tài khoản + mật
khẩu đặt trong biến môi trường `ADMIN_USERNAME` /
`ADMIN_PASSWORD_HASH`). Phiên hết hạn tuyệt đối sau 12 giờ và tự hết
hạn sau 30 phút không thao tác — bị văng ra thì đăng nhập lại, đó là
hành vi đúng, không phải lỗi.

Mọi thay đổi trong admin (đổi trạng thái đơn, hoàn tiền, sửa sản phẩm,
danh mục, khu vực, cài đặt, ngân hàng…) đều được ghi vào **nhật ký
hoạt động** (`/admin/activity`) và **không có đường xóa/sửa** trong
giao diện — xem lại ở đó khi cần đối chiếu.

## 1. Quản lý đơn hàng (`/admin/orders`)

### Xem và tìm đơn

- Danh sách chia tab theo trạng thái: **Đã tiếp nhận (NEW) → Đã xác
  nhận (CONFIRMED) → Đang giao (DELIVERING) → Đã giao (COMPLETED)**,
  tab **Đã hủy (CANCELLED)** và tab **Tất cả**. Thẻ **Đơn cần xử lý**
  ở trang Tổng quan (`/admin`) đếm các đơn NEW + CONFIRMED +
  DELIVERING.
- Lọc: theo phương thức thanh toán (COD/chuyển khoản), trạng thái
  thanh toán, ngày, khu vực; tìm theo mã đơn, tên hoặc số điện thoại
  người đặt/nhận. Bộ lọc nằm trên URL nên có thể bookmark hoặc gửi
  link cho nhau.
- Bấm vào một đơn để xem chi tiết: người đặt, người nhận, địa chỉ,
  khu vực, ngày/khung giờ giao, từng dòng hàng, phí giao, tổng tiền,
  phương thức thanh toán và trạng thái thanh toán.

### Đổi trạng thái — chỉ đi theo luồng cho phép

| Từ | Được chuyển tới |
|---|---|
| Đã tiếp nhận | Đã xác nhận, Đã hủy |
| Đã xác nhận | Đang giao, Đã hủy |
| Đang giao | Đã giao, Đã hủy |
| Đã giao / Đã hủy | (trạng thái cuối — không chuyển tiếp được) |

- Nút chuyển trạng thái chỉ hiện các bước hợp lệ; máy chủ cũng chặn
  bước chuyển sai nên không thể "nhảy cóc" (vd NEW → Đã giao).
- **Hủy đơn bắt buộc nhập lý do** — lý do được lưu cùng đơn và ghi
  nhật ký. Đơn đã hủy không chuyển lại được.
- Trạng thái **Đang chuẩn bị (PREPARING)** có trong hệ thống nhưng
  hiện không dùng: không có bước chuyển nào vào/ra, không tính vào
  "Cần xử lý" — đơn ở trạng thái này (nếu có từ trước) chỉ thấy
  trong tab "Tất cả".
- **In phiếu giao hàng (khổ A5):** trong trang chi tiết đơn, nút
  "In phiếu giao hàng" mở trang in — in hoặc lưu PDF rồi giao cho
  shipper.

### Hoàn tiền

Hoàn tiền (khi khách đã chuyển khoản mà đơn bị hủy, hoặc thỏa thuận
hoàn lại) được ghi lý do rõ ràng trong đơn và nhật ký. Ghi đúng lý
do thật (vd "khách hủy sau khi đã chuyển khoản", "hết hàng — hoàn
100%") để sau này đối chiếu với sao kê ngân hàng. Tiền hoàn được
chuyển tay qua ngân hàng — shop chưa có hoàn tiền tự động.

### Tra cứu đơn của khách

Khách tự tra cứu tại `/order/<mã đơn>` (mã 10 ký tự in trên trang xác
nhận sau khi đặt). Trang này hiện tên, địa chỉ, số điện thoại đã che
một phần (vd `090****567`) và trạng thái đơn. Nếu khách báo "không
tìm thấy đơn": kiểm tra mã khách nhập (đủ 10 ký tự, không lẫn
chữ O/I), rồi tìm đơn đó trong `/admin/orders` bằng ô tìm kiếm.

**Quyết định A4.1 (Ngày 20, chốt ở mức Low):** khi bộ đếm giới hạn tốc độ tra cứu bị lỗi, trang tra cứu trả 200 kèm thông báo thân thiện và không lộ dữ liệu đơn (chặn ở cấp trang, đóng khi bộ đếm lỗi); không dùng middleware-fetch để trả 429. Trang có `Cache-Control: no-store` và `X-Robots-Tag: noindex`.

### Xuất đơn hàng ra CSV (Ngày 25 C — cần nhập lại mật khẩu)

- Trong trang Đơn hàng, bấm **Xuất CSV**: chọn khoảng ngày (tối
  đa **90 ngày**, tối đa **5.000 đơn**), tick "Gồm thông tin liên
  hệ" nếu cần thêm cột SĐT người nhận + địa chỉ (mặc định không
  gồm), rồi **nhập lại mật khẩu quản trị** — nếu đã bật 2FA thì
  nhập thêm mã 6 số. Quá 90 ngày hoặc quá 5.000 đơn thì hệ thống
  từ chối kèm thông báo rõ ràng, không trả file.
- File gồm 8 cột: mã đơn, ngày tạo, ngày giao, trạng thái, phương
  thức, tổng tiền, tên người nhận, khu vực. Ô bắt đầu bằng `=`,
  `+`, `-`, `@` được vô hiệu hóa (thêm dấu `'`) để mở bằng bảng
  tính không chạy công thức lạ.
- Giới hạn **10 lần xuất/giờ**; mỗi lần xuất (kể cả bị từ chối)
  đều ghi vào Nhật ký hoạt động. File không lưu lại trên máy chủ
  (trả về kèm `Cache-Control: no-store`).
- **Đừng làm:** đừng gửi file CSV chứa SĐT/địa chỉ khách qua
  kênh không an toàn; đừng xuất quá 90 ngày để "lấy hết một lần".

## 2. Quản lý sản phẩm và danh mục

### Sản phẩm (`/admin/products`)

- **Thêm/sửa:** tên, danh mục, mô tả, giá, giá khuyến mãi (để trống
  nếu không giảm), ảnh (tối đa 6 ảnh, mỗi ảnh JPEG/PNG/WebP ≤ 2 MB,
  mỗi chiều ≤ 6000 px; KHÔNG nhận SVG), tag, thứ tự hiển thị, cờ
  "còn hàng". Sản phẩm hết hàng (`inStock` tắt) hiện **"Tạm hết
  hàng"** ngoài shop và khách không đặt được.
- **Ẩn/hiện:** sản phẩm không bán nữa thì **ẩn** (không xóa cứng —
  đơn cũ vẫn giữ được liên kết tới sản phẩm). Sản phẩm đã ẩn vẫn thấy
  trong danh sách admin, không thấy ngoài shop.
- **Nổi bật (Ngày 24 v1, sửa Ngày 25 delta A2):** nút hình ngôi sao
  ở cột Nổi bật — sao tô đầy màu vàng đậm là ĐANG nổi bật, sao chỉ
  có viền là CHƯA nổi bật; nút đọc kèm tên sản phẩm ("Bỏ nổi bật /
  Đánh dấu nổi bật …"). Tối đa 8 sản phẩm nổi bật hiện ở khối
  "Sản phẩm nổi bật" trên trang chủ; sản phẩm đang ẩn hoặc đang chờ
  duyệt không hiện dù đã bật cờ. Lọc danh sách bằng bộ lọc **Nổi
  bật**: "Có" chỉ hiện sản phẩm đang nổi bật, "Không" chỉ hiện sản
  phẩm chưa nổi bật. Tên sản phẩm dài hiện tối đa 2 dòng rồi "…"
  (di chuột vào xem tên đầy đủ).
- **Cột Nguồn:** mỗi sản phẩm ghi rõ nguồn `Seed mẫu` (20 sản phẩm
  mẫu ban đầu) hay `Nhập tay` (thêm trong admin) / `Nhập từ file`
  (nhập hàng loạt, xem dưới). Lọc theo nguồn để biết sản phẩm nào là
  dữ liệu mẫu.
- **Thao tác hàng loạt:** tick chọn nhiều sản phẩm → thanh thao tác
  hiện ra → **Ẩn/Hiện nhiều sản phẩm cùng lúc** (có hộp xác nhận ghi
  rõ số lượng trước khi áp dụng).
- **Nhập sản phẩm từ nguồn ngoài:** nhập từ URL nguồn dữ liệu
  (chỉ `http(s)`, có giới hạn tốc độ, chỉ chạy khi đã đăng nhập
  admin) hoặc tệp CSV/JSON (tối đa 5 MB, 2.000 dòng/lô, tối đa
  5 lô/ngày) qua trang `/admin/products/import` theo 6 bước:
  nguồn → ánh xạ cột → xem trước → xác nhận quyền → chạy →
  kết quả. Hàng nhập luôn ở trạng thái **Chờ duyệt** và **ẩn**
  khỏi shop/sitemap/tìm kiếm cho tới khi duyệt; duyệt từng cái
  hoặc tối đa 50/lần (tùy chọn đồng thời Hiện); từ chối = xóa;
  hoàn tác lô xóa mọi sản phẩm của lô còn chờ duyệt (giữ lại
  sản phẩm đã duyệt). Nhập lại cùng nguồn: cập nhật theo khóa
  (tên nguồn + mã ngoài); sản phẩm đã duyệt mà sửa tay sau khi
  nhập thì mặc định bỏ qua (bật ghi đè mới cập nhật); không bao
  giờ ghi đè sản phẩm hệ thống (trùng SKU/slug → bỏ qua + lý do).
  Nguồn không hợp lệ hoặc trỏ về địa chỉ nội bộ sẽ bị từ
  chối — đó là hành vi đúng. Kiểm lại từng sản phẩm sau khi nhập
  (tên, giá, ảnh) trước khi để hiện ngoài shop.
- **Ô công thức trong dữ liệu nhập (CSV/JSON):** ô bắt đầu bằng
  `=`, `+`, `-`, `@`, tab hoặc ký tự xuống dòng được **giữ
  nguyên** khi nhập (có đánh cờ) — nhưng nếu sau này có chức
  năng **xuất CSV**, bắt buộc phải vô hiệu hóa công thức trước
  khi xuất (ví dụ thêm dấu `'` ở đầu ô) để file xuất ra mở bằng
  bảng tính không chạy công thức lạ.
- **Cờ test `SAFE_FETCH_ALLOW_LOOPBACK` + `SAFE_FETCH_TEST_MODE`
  (chỉ máy local, Ngày 21 A2):** mặc định tắt — server chỉ fetch
  feed/ảnh từ địa chỉ công khai. Khi cần probe với máy chủ giả trên
  chính máy này thì khởi động server local với CẢ HAI biến
  `SAFE_FETCH_ALLOW_LOOPBACK=1 SAFE_FETCH_TEST_MODE=1`; thiếu một
  trong hai thì cờ không có tác dụng. **Không bao giờ đặt hai biến
  này trên Vercel** (ở đó biến môi trường `VERCEL=1` nên mọi cờ bị
  ép tắt). Khi cờ bật, safe-fetch ghi một cảnh báo to vào log
  server — nếu thấy cảnh báo đó trên production thì phải tắt ngay.
  Quét tĩnh (test:security) báo lỗi nếu hai tên biến xuất hiện
  trong `.env.example`, `vercel.json` hay CI.

### Danh mục (`/admin/categories`)

- Thêm/sửa tên, mô tả, ảnh đại diện, thứ tự. **Xóa danh mục chỉ được
  khi danh mục đang trống** (không còn sản phẩm) — nút xóa bị khóa
  khi còn sản phẩm; muốn xóa thì chuyển/hide hết sản phẩm trong đó
  trước.
- Slug danh mục không được trùng slug trang tĩnh hay đường dẫn cố
  định (`cart`, `checkout`, `search`, `admin`, …) — hệ thống báo lỗi
  đúng ô slug khi trùng. Đổi slug danh mục làm link cũ hỏng (không
  tự chuyển hướng) nên hạn chế đổi sau khi đã công bố.
- **Menu "Xem thêm" (Ngày 25 delta A1):** khi shop có nhiều danh
  mục cấp 1, thanh menu trên shop chỉ hiện những danh mục vừa khung
  màn hình, số còn lại nằm trong mục **"Xem thêm ▾"** (bấm mở danh
  sách thả xuống; dùng bàn phím: mũi tên di chuyển, Esc đóng và
  trả focus về nút). Trên điện thoại, menu trượt cuộn được như cũ.
  Tắt JavaScript thì menu hiện đủ mọi danh mục (xếp 2 hàng).

### Trang tĩnh và bài viết

- Trang tĩnh (`/admin/pages`): giới thiệu, liên hệ, chính sách,
  FAQ… — soạn bằng Markdown, xuất bản/nháp bằng nút mắt. Trang nháp
  ngoài shop trả 404. **Chưa có mục Tin tức/Bài viết** — trong menu
  admin mục "Bài viết / Tin tức" đang để "Sắp có", chưa dùng được.
- Xem trước Markdown 2 cột (B6): ô soạn bên trái, bản xem trước bên
  phải (màn hình hẹp thì xếp dọc).

## 3. Cài đặt (`/admin/settings/*`)

| Trang | Đổi được |
|---|---|
| Chung (`general`) | Tên shop, slogan, logo, favicon |
| Liên hệ (`contact`) | Hotline, Zalo, email, địa chỉ, giờ mở cửa, mạng xã hội |
| SEO (`seo`) | Tiêu đề/description mặc định, ảnh OG |
| Ngân hàng & QR (`bank`) | Ngân hàng nhận chuyển khoản (BIN, số tài khoản, tên chủ TK), bật/tắt chuyển khoản, mẫu nội dung chuyển khoản `DH {ORDER_CODE}` |
| Khu vực & phí (`shipping-zones`) | Danh sách khu vực giao + phí từng khu vực; tắt khu vực thì đơn mới không chọn được khu vực đó |
| Telegram (`telegram`) | Bot token + chat ID để báo đơn mới (không bắt buộc — Henry quyết không dùng; thiếu thì đơn vẫn tạo bình thường, chỉ không gửi báo) |

- **Đổi thông tin ngân hàng là thao tác nhạy cảm** (khách chuyển
  khoản theo đúng số này): đổi xong kiểm tra lại ngay ngoài trang
  checkout (chọn "Chuyển khoản" xem QR có đúng số tài khoản mới
  không). Mọi lần đổi đều ghi nhật ký, số tài khoản trong nhật ký
  chỉ hiện dạng che (`****1098`).
- **Lưu cài đặt cần nhập lại mật khẩu admin để xác nhận** (khi form
  yêu cầu) — đó là lớp bảo vệ chống người khác dùng máy bạn đang
  đăng nhập để đổi ngân hàng.
- Lưu xong, mặt shop cập nhật ngay (không cần deploy lại). Nếu đổi
  mà ngoài shop chưa thấy: tải lại trang (F5) — cài đặt được cache
  theo tag, lần lưu nào cũng xóa cache; đừng sửa trực tiếp trong DB.

### 3.1. Xác thực hai bước (TOTP) cho admin — `/admin/security` (Ngày 19 Phần C)

**Chờ Henry (C4):** 2FA tắt mặc định trên production. Để bật, Henry làm 5 bước sau trên điện thoại của mình (cần app Google Authenticator, Authy hoặc 1Password):

1. Đăng nhập admin trên production, mở **Cài đặt → Bảo mật**.
2. Bấm **Bắt đầu bật xác thực hai bước**, quét mã QR bằng app xác thực (hoặc nhập tay khóa hiện trên màn hình).
3. Nhập mã 6 số vừa hiện trong app, bấm **Xác nhận và bật 2FA**.
4. Cất **10 mã khôi phục** hiện ra một lần duy nhất ở nơi an toàn (quản lý mật khẩu hoặc giấy) — mỗi mã dùng được đúng một lần khi mất điện thoại; rời trang là không xem lại được.
5. Từ nay đăng nhập cần thêm mã 6 số; lưu thông tin ngân hàng cần thêm mã 6 số (ngoài nhập lại mật khẩu).

**Trước bước trên (agent/dev):** đặt biến môi trường `AUTH_ENCRYPTION_KEY` trên Vercel (Dashboard → Project → Settings → Environment Variables → Production). Sinh giá trị bằng lệnh `openssl rand -base64 32` trên máy dev (đúng 32 byte, base64) rồi dán vào — không in giá trị ra log/báo cáo/chat, không commit vào repo. **Cất một bản sao khóa vào trình quản lý mật khẩu của chủ shop** (cùng nơi cất 10 mã khôi phục) — nếu đổi/mất khóa thì 2FA hiện tại không còn xác minh được (bí mật cũ không giải mã được), phải đặt lại an toàn theo mục thoát hiểm bên dưới rồi bật lại 2FA từ đầu. **(Ngày 20 bản sau Retry, A2 — hành vi đã đổi: khóa không dùng được thì 2FA ĐÓNG chứ không tự tắt.)** Nếu 2FA đã bật mà khóa bị thiếu/đổi/hỏng, trang Bảo mật và mọi trang admin hiện biểu ngữ đỏ "2FA đã bật nhưng khóa mã hóa không dùng được — chỉ đăng nhập được bằng mã khôi phục"; mã 6 số không còn vào được, chỉ còn **mã khôi phục** (mỗi mã dùng một lần) hoặc cờ thoát hiểm mới đăng nhập được. Cách gỡ: đăng nhập bằng một mã khôi phục, vào **Cài đặt → Bảo mật** tắt 2FA rồi bật lại từ đầu với khóa đúng; hoặc dùng cờ thoát hiểm (xem dưới) rồi tắt/bật lại 2FA. Không bao giờ tự tắt 2FA chỉ vì thiếu khóa.

**Mất điện thoại + mã khôi phục (thoát hiểm):** chủ sở hữu Vercel đặt biến môi trường `ADMIN_TOTP_DISABLE=1` (Production) rồi redeploy — đăng nhập tạm thời chỉ cần mật khẩu. Mỗi lần dùng cơ chế này đều ghi nhật ký (`totp.escape-used`, xem ở Nhật ký hoạt động → Bảo mật). Trong lúc biến thoát hiểm đang bật, trang **Sẵn sàng chạy thật** cảnh báo ở cả hai mục 2FA và chuyển khoản (xem như 2FA đang tắt — Ngày 24 E-F2). Xong việc **gỡ biến này ngay và redeploy** để bật lại bước TOTP (không để biến thoát hiểm nằm lại trên production), rồi bật lại 2FA/tạo lại mã khôi phục nếu cần; sau khi bật lại, **kiểm tra lại trạng thái 2FA ở trang Bảo mật** (phải hiện "Đang bật") và thử đăng xuất → đăng nhập một lần để chắc chắn mã 6 số hoạt động.

**Không đưa mã khôi phục hay khóa thật vào ảnh chụp/báo cáo** (quy tắc Ngày 20 B5 — ảnh/báo cáo chỉ dùng dữ liệu kiểm thử, và mã trong ảnh Ngày 19 là mã kiểm thử đã xóa ngay sau khi kiểm).

**Lưu ý về gói Vercel (Ngày 20 B5):** gói Hobby của Vercel chỉ dành cho dự án phi thương mại; trước khi nhận đơn thật nên chuyển sang gói phù hợp (ghi chú vận hành chung, không chặn triển khai).

**Lưu ý:** bật/tắt 2FA sẽ buộc đăng nhập lại mọi phiên admin khác (chỉ giữ phiên đang thao tác). Mã 6 số đổi mỗi 30 giây; nhập sai 5 lần trong 15 phút thì bị khóa tạm 15 phút.

## 4. Theo dõi đơn mới khi không có thông báo đẩy

Shop chưa dùng Telegram hay email để báo đơn mới — mọi báo hiệu đều
chạy ngay trong tab quản trị đang mở. Đọc kỹ mục 4.1 trước: **đóng
hết tab admin thì không có báo hiệu gì cả**.

### 4.1. Nguyên tắc: báo hiệu chỉ chạy khi có tab admin đang mở

- Khi một tab quản trị đang mở (trang Tổng quan, Đơn hàng, hay bất kỳ
  trang `/admin` nào), trình duyệt tự hỏi máy chủ mỗi **60 giây** xem
  có đơn mới cần xử lý không.
- Tab bị ẩn (chuyển sang tab khác, thu nhỏ cửa sổ) thì trình duyệt
  **tạm dừng hỏi**; quay lại tab thì hỏi lại ngay rồi tiếp tục mỗi
  60 giây.
- **Đóng hết tab admin thì không có báo hiệu gì** — trình duyệt không
  chạy nền, máy chủ không tự gửi gì về điện thoại hay máy tính của
  bạn. Đây là giới hạn có chủ đích của cơ chế này (không cần tài
  khoản dịch vụ ngoài), không phải lỗi.

### 4.2. Cách vận hành trong giờ làm việc

Chọn một trong hai cách, giữ trong suốt giờ làm việc:

1. **Máy tính:** mở sẵn một tab trang Tổng quan (`/admin`) và để đó.
   Có đơn mới, tab sẽ báo ngay trong vòng 60 giây (xem mục 4.3).
2. **Điện thoại:** mở trình duyệt, đăng nhập admin, mở sẵn trang Tổng
   quan (`/admin`) và để tab đó mở. Lưu ý: điện thoại khóa màn hình
   hay trình duyệt bị hệ thống đóng tab thì cũng mất báo hiệu như
   đóng tab trên máy tính — thỉnh thoảng mở lại trang Tổng quan để
   kiểm tra (mục 4.4).

Ngoài giờ làm việc, không cần để tab mở. Sáng hôm sau mở trang Tổng
quan là thấy ngay số đơn chờ xử lý.

### 4.3. Khi có đơn mới, bạn sẽ thấy gì

Khi số đơn cần xử lý tăng so với lần hỏi trước (có đơn mới vào):

- **Chuông** trên thanh đầu trang hiện số đơn cần xử lý hiện tại.
- **Tiêu đề tab** đổi thành `(N) Hoa Tươi Demo — Quản trị` (N là số
  đơn mới chưa xem).
- **Toast** hiện ở góc dưới-phải: `Có N đơn mới`, kèm liên kết
  **Xem danh sách** tới danh sách đơn cần xử lý.
- Bấm vào chuông, hoặc mở danh sách đơn, là đã xem — số mới biến
  mất, tiêu đề tab trở lại bình thường.

Hai tùy chọn thêm (đều **mặc định TẮT**, bật trong menu người dùng —
bấm vào tên/ảnh đại diện ở góc trên-phải):

- **Âm báo đơn mới:** tiếng "bíp" ngắn khi có đơn mới. Chỉ phát sau
  khi bạn đã bấm/phím gì đó trên trang (trình duyệt cấm trang tự
  phát âm khi chưa có thao tác). Tùy chọn được nhớ trên trình duyệt
  đó.
- **Thông báo trình duyệt:** hiện thông báo hệ thống ngay cả khi tab
  admin không phải tab đang xem (nhưng trình duyệt vẫn phải đang
  chạy và tab vẫn mở). Trình duyệt **chỉ hỏi quyền khi bạn bấm công
  tắc bật** — không tự hỏi lúc mở trang. Nếu bạn đã từng bấm "Chặn"
  thì công tắc không bật được nữa; muốn bật lại thì cho phép quyền
  thông báo trong cài đặt của trang (biểu tượng ổ khóa/khóa bên cạnh
  thanh địa chỉ).

### 4.4. Kiểm tra thủ công (không cần chờ báo hiệu)

Bất cứ lúc nào, mở trang Tổng quan (`/admin`) và xem thẻ
**Đơn cần xử lý**:

- Số lớn trên thẻ = số đơn đang chờ (mới nhận, đã xác nhận, đang giao).
- Dòng dưới thẻ: **"N đơn đã quá hạn giao"** — số đơn cần xử lý mà
  ngày giao đã qua (ngày giao trước hôm nay theo giờ Việt Nam, đơn
  chưa giao xong và chưa hủy). Bấm vào dòng đó để xem đúng N đơn đó.
- Nếu số trên thẻ là 0 và không có dòng quá hạn thì không còn đơn
  nào chờ xử lý.

### 4.5. Cổng kiểm tra toàn bộ trước khi đẩy — `npm run verify` (Ngày 24 A6)

Chạy `npm run verify` trước mỗi lần đẩy code (hoặc trước khi báo
xong một ngày làm việc). Lệnh chạy tuần tự: typecheck → lint →
unit → test:db → build → test:security (kèm kiểm migrate diff);
bước nào rớt thì dừng ngay và thoát khác 0, in tóm tắt PASS/FAIL +
thời gian từng bước. Chi tiết xem `scripts/verify.sh`.

Lưu ý:

- Script tự dừng server standalone trên cổng 3000 trước bước build
  — sau verify, khởi động lại bằng
  `bash scripts/start-standalone.sh 3000`.
- `test:db` đặt lại `seo.allowIndexing=true` — đặt lại `false`
  sau lần test:db cuối (kiểm bằng
  `npx tsx ~/workspace/day19-shots/count-db.ts` hoặc xem trực tiếp
  trong `/admin/settings`).

### 4.5. Những gì cơ chế này KHÔNG làm

- Không gửi email, không gửi tin nhắn Telegram/Zalo.
- Không báo khi đóng hết tab, tắt máy, hay tắt trình duyệt.
- Không tự động xử lý, xác nhận hay giao đơn — mọi thao tác trên đơn
  vẫn do bạn bấm tay trong trang quản trị.
- Không thu thập thêm dữ liệu khách: lần hỏi mỗi 60 giây chỉ lấy về
  hai con số (số đơn cần xử lý và mã đơn mới nhất), không lấy tên,
  số điện thoại, địa chỉ hay tổng tiền.

## 5. Sao lưu và khôi phục

### 5.1. Hiện trạng (Ngày 27 — ghi đúng sự thật)

**Sao lưu tự động ĐÃ CÓ trong repo** (Ngày 27 Phần A + C):

- Cron Vercel chạy **mỗi ngày một lần**, lịch `0 19 * * *`
  (19:00–19:59 UTC ≈ **02:00–02:59 giờ VN** — Vercel gói Hobby
  chạy trong khoảng giờ đã đặt, **không đúng 02:00 sharp**).
  Cron gọi `GET /api/cron/daily` với `Authorization: Bearer
  $CRON_SECRET`; thiếu `CRON_SECRET` thì trả 503 và không chạm
  DB.
- Mỗi lần chạy tạo một **tệp sao lưu mã hóa AES-256-GCM**
  (khóa `BACKUP_ENCRYPTION_KEY`, định dạng xem
  `src/lib/backup/FORMAT.md`), tải lên **Vercel Blob, prefix
  `backups/`**, giữ **14 bản mới nhất + bản mới nhất mỗi tuần
  trong 8 tuần (tối đa 22 bản, Ngày 29 B)** (bản cũ chỉ xóa sau
  khi bản mới đã lên thành công). Cùng cron còn dọn
  `rate_limit_events` cũ hơn 24 giờ và giỏ ACTIVE đã hết hạn (xem
  `src/lib/cleanup.ts`).
- **Giữ bản cũ khi số liệu giảm mạnh (Ngày 29 A):** tên tệp mang
  số đơn/SP (`backup-<stamp>-o<đơn>-p<sp>-<32 hex>.bin`); mốc =
  giá trị lớn nhất từng chỉ số trong các bản đang có. Bản mới có
  đơn/SP dưới 50% mốc (mốc ≥ 10) hoặc về 0 khi mốc > 0 thì hệ
  thống **không xóa bản cũ nào** — bản mới vẫn lên, Tổng quan +
  trang Sao lưu cảnh báo "đang tạm giữ bản cũ" kèm số mốc + số
  mới. Mở khóa bằng nút **"Xác nhận số liệu giảm là đúng"** trong
  trang Sao lưu (nhập lại mật khẩu quản trị + mã 6 số nếu đã bật
  2FA; ghi nhật ký `backup:counts-confirmed`). Dọn dữ liệu mẫu
  trước khi mở bán sẽ kích hoạt luật này — xác nhận sau khi dọn
  xong để lần sau dọn lại bình thường.
- **Lần sao lưu bị ngắt giữa chừng (Ngày 29 C):** cron ghi trạng
  thái `running` trước khi tạo bản, ghi đè bằng `ok`/`error` kèm
  thời gian chạy khi kết thúc. Lần thử `running` quá 10 phút mà
  chưa xong thì Tổng quan + trang Sao lưu cảnh báo "bị ngắt giữa
  chừng" — kiểm tra log trên Vercel. Route cron + route tải đặt
  `maxDuration = 300` (cần project bật fluid compute; nếu deploy
  báo lỗi giới hạn thì quay về 60 và hạ `maxWait`/timeout cho vừa
  — xem `src/lib/backup/cron.ts`).
- Kiểm lần sao lưu tự động gần nhất: vào **Cài đặt → Sao lưu**
  (`/admin/settings/backup`) — trang này hiện thời gian lần sao
  lưu tự động thành công gần nhất VÀ lần thử gần nhất (kể cả
  bỏ qua/lỗi, Ngày 28 B2); trang **Sẵn sàng chạy thật**
  cảnh báo khi lần đó đã quá 36 giờ.
- **Sao lưu live — bản đầu tiên đã có (05/12/2026, đính chính Ngày 52):**
  cả ba biến `CRON_SECRET`, `BACKUP_ENCRYPTION_KEY` và
  `AUTH_ENCRYPTION_KEY` đã đặt Production trên Vercel (Henry làm sáng
  05/12; lưu ý Ngày 51: chỉ nêu hai biến đầu là thiếu sót — sao lưu
  không chạy được nếu thiếu `AUTH_ENCRYPTION_KEY`, vì hàm
  `getBackupKey()` bắt buộc có khóa AUTH hợp lệ và khác khóa sao lưu;
  thiếu/sai khóa AUTH thì lần sao lưu lỗi `backup-failed`, không ra
  503). Redeploy xong Ready lúc 08:22:43 05/12; chạy tay kích hoạt lúc
  08:24:08 05/12 → **200, `backup.status` là `"ok"`** (bản 8.979 byte,
  tạo ~08:24:14 giờ VN), `/api/health/backup` → `{"ok":true}`. Cron
  không kèm secret trả **401** là đúng. Diễn tập khôi phục từ bản này
  (mục A) vẫn CHƯA KIỂM — đang chờ Henry tải bản + đọc ba số live
  (xem `docs/phan-f-checklist.md` Bước 5).

**Sửa câu sai cũ:** tài liệu trước đây ghi "sao lưu tự động 2h
sáng + giữ 7 ngày" — **câu "giữ 7 ngày" là SAI**. Gói **Neon
Free chỉ giữ lịch sử 6 giờ**, không có sao lưu tự động 7 ngày
nào trên Neon. Nhánh snapshot Neon `snapshot-2026-11-26`
(Henry tạo ngày 26/11/2026 lúc ~20:44) chỉ là **một điểm khôi
phục thủ công cũ**, không phải sao lưu tự động — phương án chính
từ nay là **tệp sao lưu mã hóa** (Blob, giữ 14 bản mới nhất + 8 bản
tuần, tối đa 22 bản — Ngày 29 B); nhánh
snapshot Neon chỉ còn là **phương án dự phòng** (xem mục 5.4).

**Ảnh Blob KHÔNG nằm trong tệp sao lưu** (tệp chỉ chứa dữ liệu
DB; URL ảnh nằm trong các hàng). Muốn giữ ảnh ngoài Vercel thì
chạy `npm run backup:images` (xem mục 5.5).

Mọi script xóa dữ liệu hàng loạt trong repo
(`scripts/clean-production.ts`) đều **bắt buộc phải có snapshot
chụp TRƯỚC** (tham số `--snapshot=<vị trí/tên snapshot>`) — không
có snapshot thì script từ chối xóa. Đây là chốt chặn cuối cùng,
đừng tìm cách vòng qua nó.

### 5.2. Trước khi xóa dữ liệu hàng loạt (bắt buộc)

1. Chụp snapshot production TRƯỚC (Neon dashboard → tạo branch/
   snapshot mới, hoặc `pg_dump` ra file và giữ file ở chỗ an toàn).
2. Ghi lại tên/vị trí snapshot.
3. Chạy script xóa ở chế độ liệt kê trước (dry-run, mặc định), đọc
   kỹ danh sách sẽ xóa, rồi mới chạy `--confirm` kèm `--snapshot`
   và `--i-know-this-is-production`.
4. Xóa xong kiểm tra lại số lượng trên production ngay.

### 5.3. Khôi phục từ tệp sao lưu mã hóa (phương án chính)

**Lấy tệp sao lưu ở đâu:**

- Bản tự động: Vercel Dashboard → project `flowershop` →
  Storage → Blob store → thư mục `backups/` (tên tệp dạng
  `backup-<yyyyMMdd-HHmmss>-o<đơn>-p<sp>-<32 ký tự hex>.bin`,
  Ngày 29 A). Tải tệp `.bin` về máy.
- Bản tải tay: trong admin, **Cài đặt → Sao lưu** → nút **Tải
  bản sao lưu** (cần nhập lại mật khẩu quản trị, + mã 6 số nếu
  đã bật 2FA) — tệp tải về cũng là tệp mã hóa cùng định dạng.
- **Diễn tập local (Ngày 28 D5):** hai nguồn trên đều không có
  trên máy local — tạo tệp sao lưu bằng lệnh
  `npm run backup:create` (tạo từ DB hiện tại trong `.env`,
  ghi ra tệp `.bin` trong thư mục hiện tại; có thể đặt tên
  riêng: `npm run backup:create -- <tên-tệp>`). Tệp này giống
  hệt tệp cron tải lên Blob.

**Cách trỏ lệnh sang DB đích (Ngày 28 D5):** KHÔNG sửa file
`.env` (sửa rồi quên khôi phục là trỏ nhầm DB chính). Giữ
nguyên `.env`, truyền `DATABASE_URL` của DB đích qua biến môi
trường của từng lệnh — biến môi trường thắng `.env` (vì
`loadEnvFile` không ghi đè biến đã có):
`DATABASE_URL=<connection-string-của-DB-đích> <lệnh...>`

**Khóa giải mã cất ở đâu — đọc kỹ trước khi làm gì khác (Ngày 28 D4):**

- Cần giữ **CẢ HAI khóa**, không chỉ khóa sao lưu:
  - `BACKUP_ENCRYPTION_KEY` (32 byte base64) — giải mã tệp
    sao lưu. Trên production khóa nằm trong Vercel Dashboard →
    Project → Settings → Environment Variables; bản sao khóa
    phải nằm trong **trình quản lý mật khẩu của Henry** (cùng
    nơi cất 10 mã khôi phục 2FA).
  - `AUTH_ENCRYPTION_KEY` (32 byte base64, khác khóa sao lưu)
    — mã hóa **bí mật 2FA** của tài khoản quản trị. Bí mật 2FA
    nằm TRONG tệp sao lưu (bảng `admin_two_factor`) và được mã
    hóa bằng khóa AUTH, không phải khóa sao lưu. Khôi phục xong
    mà thiếu/sai khóa AUTH thì 2FA cũ không xác minh được nữa
    (phải bật lại 2FA từ đầu theo mục 3.1). **Ngoài ra khóa AUTH
    còn là điều kiện để sao lưu chạy được:** hàm `getBackupKey()`
    từ chối chạy nếu thiếu/sai khóa AUTH hoặc nếu nó trùng khóa sao
    lưu (thiếu/sai khóa AUTH → lần sao lưu lỗi `backup-failed`,
    xem `docs/phan-f-checklist.md` Bước 4) — nên trên Production
    phải đặt cả hai khóa, không chỉ khóa sao lưu.
- **MẤT KHÓA LÀ MẤT MỌI BẢN SAO LƯU — không có đường khôi phục
  nào.** Sai khóa, tệp bị sửa hay bị cụt thì lệnh khôi phục từ
  chối ngay, không ghi gì. Trên máy khôi phục, đặt cả hai khóa
  vào file `.env` local (file này không commit lên Git) rồi mới
  chạy lệnh.

**Quy trình từng bước — khôi phục production** (Ngày 28 D3;
làm trên máy dev, DB đích là database mới tạo — KHÔNG khôi phục
thẳng vào database production đang chạy):

1. **Dừng nhận đơn mới** nếu có thể (tạm thời không xử lý đơn
   trong admin) để tránh ghi thêm dữ liệu lên nền dữ liệu lỗi.
   (Diễn tập local, không có traffic: bỏ qua bước này.)
2. Xác định thời điểm dữ liệu còn đúng lần cuối — đối chiếu nhật
   ký hoạt động (`/admin/activity`) và đơn gần nhất; chọn tệp
   sao lưu có `createdAt` trong header gần nhất TRƯỚC thời điểm
   lỗi. (Diễn tập local: lấy luôn `createdAt` trong header của
   bản vừa tạo bằng `npm run backup:create`.)
3. **Tạo database MỚI, TRỐNG làm đích** (Neon dashboard → tạo
   database/branch mới). **CHÚ Ý: nhánh Neon tạo từ `main` CÓ
   SẴN dữ liệu của `main` — KHÔNG dùng làm đích khôi phục.**
   Đích phải là database trống hoàn toàn (branch mới tạo từ
   "Empty" / database mới rỗng), lấy connection string của nó.
   Trên máy local thì tạo bằng `createdb <tên-db-mới>` (vd
   `createdb hoa_shop_rehearsal`) rồi ghép connection string
   theo mẫu trong `.env` (chỉ đổi tên database).
4. **Migrate DB đích:** `DATABASE_URL=<connection-string-của-DB-đích> npx prisma migrate deploy` (chỉ
   migrate, KHÔNG chạy seed). **Bản sao lưu cũ hơn migration
   hiện tại thì sao?** Migration trong header phải khớp
   migration mới nhất đã áp dụng ở DB đích, nếu không lệnh từ
   chối. Muốn khôi phục bản sao lưu cũ: checkout đúng commit
   có migration đó (`git checkout <commit>` — xem migration
   trong header rồi tìm commit chứa nó), rồi mới chạy
   `migrate deploy` ở commit đó.
5. **Xem trước (dry-run, mặc định — không ghi gì):**
   `DATABASE_URL=<connection-string-của-DB-đích> npm run backup:restore -- <tệp.bin> --clear-migration-rows`
   Lệnh giải mã, in header (thời điểm sao lưu, migration, số
   hàng từng bảng, checksum) và báo DB đích hiện có trống hay
   không. Đọc kỹ: migration trong header phải khớp migration mới
   nhất đã áp dụng ở DB đích, nếu không lệnh từ chối.
   DB vừa `migrate deploy` KHÔNG trống hẳn — migration Ngày 26
   chèn sẵn 1 trang (`chinh-sach-bao-mat`); dry-run kèm cờ sẽ
   báo "DB đích chỉ có đúng 1 hàng do migration chèn — chạy
   --confirm --clear-migration-rows sẽ dọn và khôi phục được".
   Nếu dry-run báo thêm hàng nào khác thì DỪNG — DB đích
   không phải DB trống, xem lại bước 3. (Chạy dry-run KHÔNG
   kèm cờ thì chỉ thấy cảnh báo "DB đích hiện KHÔNG trống" —
   đó là hành vi đúng khi chưa có cờ dọn.)
6. **Ghi thật:** `DATABASE_URL=<connection-string-của-DB-đích> npm run backup:restore -- <tệp.bin> --confirm --clear-migration-rows`
   (đích không phải localhost thì thêm
   `--i-know-this-is-production`). Cờ `--clear-migration-rows`
   dọn trong cùng transaction ĐÚNG 1 hàng do migration chèn
   (lệnh in ra hàng đó trước khi xóa); còn bất kỳ hàng nào khác
   thì lệnh vẫn từ chối, không xóa gì. Lệnh ghi toàn bộ trong
   MỘT transaction — lỗi thì rollback hết, giữ nguyên ID và
   thời gian, đặt lại sequence về max(id).
7. **Kiểm số hàng từng bảng đối chiếu header:** lệnh in bảng
   "khớp/LỆCH" cho từng bảng sau khi ghi — mọi bảng phải "khớp".
   Kiểm thêm bằng tay: số sản phẩm, số đơn, cài đặt ngân hàng.
8. **Chứng minh sequence đúng:** đặt một đơn mới (COD) và tạo
   một sản phẩm mới trong admin — cả hai phải thành công, không
   lỗi trùng ID. Xong thì xóa đơn/sản phẩm thử này. (Trên máy
   local không mở được admin thì làm bằng Prisma trực tiếp trên
   DB đích cũng được — chỉ cần chứng minh sequence, không cần
   qua UI.)
9. **Diễn tập local KẾT THÚC ở bước 8** (xóa database diễn tập
   sau khi xong). Các bước 10–12 dưới đây CHỈ làm khi khôi phục
   production thật — không làm trong diễn tập.
10. **Chỉ SAU KHI bước 6–8 đều đạt mới trỏ production sang DB
   mới:** đổi `DATABASE_URL` trên Vercel (Dashboard → Project →
   Settings → Environment Variables → Production) sang
   connection string của DB đích vừa khôi phục, rồi **redeploy**
   (Deployments → redeploy deployment đang chạy). **ĐỪNG đổi
   `DATABASE_URL` trước khi khôi phục xong** — build trên Vercel
   chạy `prisma db seed`: trỏ vào DB trống trước khi khôi phục
   thì seed sẽ chèn dữ liệu mẫu (danh mục, sản phẩm mẫu, đơn
   mẫu) và lệnh khôi phục `--confirm` sẽ từ chối vì DB không
   còn trống.
11. Sau khi trỏ production sang DB mới: mở trang chủ, trang danh
    mục, trang chi tiết, đăng nhập admin, kiểm tra một đơn gần
    nhất còn đủ thông tin; chạy `bash scripts/smoke-live.sh
    https://flowershop-steel.vercel.app/` để kiểm nhanh.
12. **Nhớ:** khôi phục từ tệp sao lưu sẽ mất mọi thay đổi sau thời
    điểm sao lưu (đơn mới, sửa giá, cài đặt mới) — ghi lại những
    gì sẽ mất trước khi khôi phục, và nhập lại tay sau đó nếu cần.
    **Ảnh không nằm trong tệp này** — ảnh vẫn ở Blob, đường dẫn
    trong DB vẫn trỏ đúng nên ảnh hiện lại bình thường; nếu ảnh
    trong Blob cũng đã mất thì khôi phục bằng bản sao ảnh từ
    `npm run backup:images` (mục 5.5), không phải bằng tệp sao
    lưu DB.

**Kết quả diễn tập (Ngày 28 D5):** một agent chưa viết tài liệu
này đã làm theo §5.3 từ đầu đến cuối trên máy local: 69/69 hàng,
17/17 bảng khớp header, sequence đúng (SP mới id 22, đơn mới
id 4), DB diễn tập đã xóa. Các chỗ vướng gặp trong diễn tập
(thiếu cách lấy tệp local, cách trỏ DB đích, mô tả dry-run sai)
đã sửa trong chính mục này.

### 5.4. Khôi phục từ nhánh snapshot Neon (phương án dự phòng)

Chỉ dùng khi không có tệp sao lưu mã hóa dùng được (vd mất khóa).
Thao tác trong Neon dashboard — việc này do Henry/người giữ tài
khoản Neon làm, vì cần đăng nhập Neon. **Quy trình này chưa từng
chạy thử end-to-end trên production** — lần đầu chạy thật cần làm
cẩn thận và kiểm tra lại toàn bộ sau khi khôi phục (số sản phẩm,
số đơn, cài đặt ngân hàng).

1. Dừng nhận đơn mới, xác định thời điểm dữ liệu còn đúng lần
   cuối (như mục 5.3 bước 1–2).
2. Khôi phục từ nhánh snapshot Neon gần nhất TRƯỚC thời điểm lỗi
   (xem cách tạo/kiểm nhánh ở mục 5.4a dưới đây).
3. Sau khôi phục kiểm tra như mục 5.3 bước 6–8. Khôi phục từ
   snapshot cũng mất mọi thay đổi sau thời điểm snapshot.

#### 5.4a. Tạo nhánh snapshot Neon + kiểm tra + những gì KHÔNG nằm trong sao lưu (Ngày 24 D3)

**Tạo bản chụp trước mỗi thay đổi lớn** (nhập/xóa dữ liệu hàng loạt,
đổi ngân hàng, dọn dữ liệu test, trước khi mở bán thật):

1. Mở Neon Console (https://console.neon.tech) → project
   `flowershop-db` → **Branches** → **Create Branch**.
2. Đặt tên theo ngày, ví dụ `snapshot-2026-11-29-truoc-khi-mo-ban`
   (không đặt tên trùng nhánh cũ). Ở mục **Parent branch** chọn
   `main` (nhánh production). Để nguyên các tùy chọn còn lại → tạo.
3. Nhánh mới **không bao giờ hết hạn** (Neon giữ tới khi xóa tay) —
   ghi tên nhánh + ngày giờ tạo vào sổ vận hành.

**Kiểm tra bản chụp có dữ liệu thật không** (đừng tin tên nhánh):

1. Trong Neon Console, mở nhánh vừa tạo → **Connection Details**,
   copy chuỗi kết nối (chỉ dùng để đọc).
2. Kết nối bằng công cụ SQL (psql hoặc SQL Editor của Neon) rồi chạy:
   `SELECT (SELECT count(*) FROM products) AS san_pham, (SELECT
   count(*) FROM orders) AS don_hang, (SELECT count(*) FROM
   categories) AS danh_muc;`
3. Đối chiếu với số liệu production lúc chụp (sản phẩm, đơn hàng,
   danh mục phải khớp, sai lệch quá 1–2 là có vấn đề — kiểm tra lại
   xem có chọn nhầm nhánh cha không).

**Những gì KHÔNG nằm trong bản sao lưu cơ sở dữ liệu:**

- **Ảnh trên Vercel Blob KHÔNG nằm trong snapshot Neon.** Snapshot
  chỉ lưu bảng dữ liệu (sản phẩm, đơn, cài đặt, trang, tin tức) —
  còn file ảnh vẫn nằm trong Blob store. Khôi phục DB không làm mất
  ảnh (ảnh vẫn ở Blob, đường dẫn trong DB vẫn trỏ đúng), nhưng nếu
  **xóa nhầm ảnh trong Blob thì snapshot DB không cứu được** —
  đừng xóa ảnh trong Blob khi chưa chắc chắn.
- Ngược lại, nếu xóa nhầm dữ liệu trong DB mà ảnh còn nguyên trong
  Blob, khôi phục từ snapshot sẽ trả lại đúng đường dẫn ảnh cũ.

**Danh sách việc làm trước khi chạy thật (mở bán):**

1. Tạo một nhánh snapshot Neon mới ngay trước giờ mở bán (theo các
   bước trên), kiểm tra số liệu khớp.
2. Mở trang **Cài đặt → Sẵn sàng chạy thật** trong admin, làm hết
   các mục còn thiếu (13 mục từ Ngày 25 delta — thêm mục "Nội dung
   trang cố định cần chủ shop xác nhận"; đặc biệt: dọn dữ liệu thử,
   bật 2FA, bật chuyển khoản sau khi bật 2FA).
3. Chạy checklist chạy thật `docs/go-live-checklist.md` từ đầu tới
   cuối, không bỏ bước.

### 5.5. Sao lưu ảnh: `npm run backup:images`

Tệp sao lưu mã hóa (mục 5.3) và snapshot Neon (mục 5.4) đều KHÔNG
chứa file ảnh — chỉ chứa URL ảnh. Lệnh này tải mọi ảnh mà DB đang
trỏ tới về máy local, để giữ một bản ngoài Vercel Blob:

```powershell
npm run backup:images
```

**Sao lưu ảnh của live (Ngày 28 E):** lệnh trên chỉ đọc DB
local — muốn lưu ảnh live thì KHÔNG đưa DB live về local mà lấy
từ một bản sao lưu đã tải về:

```powershell
npm run backup:images -- --from-backup=<tệp.bin>
```

Chế độ này giải mã tệp sao lưu, lấy tham chiếu ảnh từ các bảng
trong tệp, **không cần DB** (không kiểm tra `DATABASE_URL`, không
chạm DB). Cần `BACKUP_ENCRYPTION_KEY` trong `.env` để giải mã tệp
(v1 vẫn đọc được, có cảnh báo header không xác thực). Ảnh tải về
vẫn qua `safeFetch` (chặn loopback/IP nội bộ) như chế độ thường.

- Thư mục đích: `backup-images/<yyyyMMdd-HHmmss>/`, giữ cấu trúc
  theo bảng/id: `products/<id>/`, `categories/<id>/`,
  `news/<id>/`, `order-items/<id>/`, `settings/<khóa>/`, kèm
  `manifest.json` liệt kê từng tham chiếu (nguồn, URL, file đã
  tải hoặc lý do thiếu).
- Ảnh được liệt kê (đọc từ schema thật): ảnh sản phẩm
  (`Product.images`, kèm bản thu nhỏ `-t.webp` suy ra từ ảnh
  `-d.webp`), ảnh đại diện danh mục (`Category.coverImage`), ảnh
  bìa bài tin (`NewsArticle.coverImage`), ảnh chụp trong dòng đơn
  (`OrderItem.image`), logo/favicon/ảnh OG trong cài đặt
  (`general.logo`, `general.favicon`, `seo.defaultOgImage`).
  URL http(s) (Blob/CDN) tải qua mạng; đường dẫn bắt đầu `/`
  đọc từ thư mục `public/` local.
- **Ảnh thiếu** (URL 404, không tải được, file local không tồn
  tại) được in thành danh sách cuối cùng và lệnh **thoát khác 0**
  — nhưng những ảnh còn lại vẫn đã tải xong. Kiểm tra và sửa
  từng URL thiếu trong admin rồi chạy lại.
- Lệnh chỉ chạy với DB local (từ chối khi `DATABASE_URL` trỏ
  production) và chỉ đọc DB, không ghi gì vào DB. Chạy thử
  30/11 trên DB local: 20 tham chiếu, 1 URL duy nhất
  (`/images/placeholder.svg` — toàn bộ sản phẩm mẫu đang dùng
  ảnh giữ chỗ này), tải được 1, thiếu 0. Chế độ
  `--from-backup` kiểm 01/12 trên tệp v2 và tệp v1: đều 20 tham
  chiếu, tải được 1, thiếu 0 (kể cả khi `DATABASE_URL` trỏ
  production giả — chế độ này không chạm DB).
- **Ảnh Blob của live: CHƯA KIỂM (01/12).** Chưa xác minh được
  live có ảnh Blob thật nào không: sản phẩm live hiện vẫn là
  20 sản phẩm mẫu (ảnh giữ chỗ `/images/placeholder.svg`, không
  phải Blob — Henry chưa gửi ảnh thật), và lần kiểm trực tiếp
  trang live bị chặn truy cập (HTTP 403) nên không đối chiếu
  được URL ảnh thật trên live. Khi Henry gửi ảnh thật và sản
  phẩm live có ảnh Blob, chạy
  `npm run backup:images -- --from-backup=<tệp sao lưu của live>`
  để tải thử một ảnh Blob đầu cuối rồi cập nhật dòng này.

### 5.6. Lùi code về bản trước (Vercel Instant Rollback)

Khi bản deploy mới (Ngày 17) gây lỗi trên live mà chưa rõ nguyên
nhân, lùi code về bản trước thay vì sửa vội trên production:

1. Mở Vercel Dashboard → project `flowershop` → **Deployments**.
2. Tìm deployment của commit **`6e4a514`** (bản live trước Ngày 17 —
   "Ngày 16 fixup 3") → bấm `⋯` → **Instant Rollback** (hoặc
   **Promote to Production**) → xác nhận.
3. Kiểm tra: mở https://flowershop-steel.vercel.app/ — trang chủ
   phải trả 200, đăng nhập admin được; chạy
   `bash scripts/smoke-live.sh https://flowershop-steel.vercel.app/`
   (kỳ vọng 21/21).
4. **Lưu ý:** rollback chỉ lùi CODE, không lùi dữ liệu. Migration
   Ngày 17 chỉ thêm cột `source` và bảng `rate_limit_events` mới —
   code cũ không đọc chúng nên chạy bình thường; đơn hàng/sản phẩm
   tạo sau deploy Ngày 17 vẫn còn nguyên trong DB.
5. Lùi xong vẫn lỗi thì xem Runtime Logs của deployment đang chạy
   (Deployments → deployment → **Runtime Logs**) và báo lại cho
   người phụ trách kỹ thuật kèm ảnh chụp. Đừng push lại commit
   Ngày 17 cho tới khi rõ nguyên nhân lỗi.

### 5.7. Dữ liệu test local (không phải production)

Trên máy dev, dựng lại DB bằng `~/workspace/rebuild-flower-db.mjs`
+ `prisma migrate deploy` + `prisma db seed` (đủ 20 sản phẩm, 4 danh
mục, 4 khu vực, 3 trang tĩnh). Dữ liệu test (SP TEST-001 + 3 đơn
mẫu) tạo bằng `npx tsx scripts/recreate-test-data.ts`, dọn bằng
`npx tsx scripts/clean-test-data.ts --delete`. **Không bao giờ chạy
hai script này trỏ vào DB production** — chúng tự từ chối khi
`DATABASE_URL` không phải localhost.

## 6. Xử lý sự cố thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Có đơn mới mà tab không báo | Tab admin có đang mở không (mục 4.1)? Đã quá 60 giây chưa? Tải lại trang (F5) rồi xem thẻ "Đơn cần xử lý" — số trên thẻ luôn đúng dù cơ chế báo có trục trặc. |
| Tiêu đề tab vẫn còn `(N)` sau khi đã xem đơn | Bấm vào chuông một lần, hoặc mở lại danh sách đơn — số mới sẽ xóa. |
| Bật âm báo mà không nghe tiếng | Âm chỉ phát sau khi bạn đã thao tác trên trang; bấm chuột một lần vào trang rồi chờ đơn mới tiếp theo. Kiểm tra loa/âm lượng của máy và công tắc trong menu người dùng. |
| Bật thông báo trình duyệt mà không thấy | Kiểm tra quyền thông báo của trang trong cài đặt trình duyệt (biểu tượng bên cạnh thanh địa chỉ). Trình duyệt phải đang chạy và tab admin vẫn mở. |
| Đăng nhập bị văng ra giữa chừng | Phiên admin hết hạn sau 30 phút không có thao tác nào (kể cả hỏi đơn mới cũng tính là có hoạt động khi tab đang mở). Đăng nhập lại. |
| Đăng nhập sai 5 lần liên tiếp → báo lỗi 429 | Đã vượt giới hạn thử sai (5 lần/15 phút theo IP). Đợi 15 phút rồi thử lại; kiểm tra kỹ mật khẩu (phân biệt hoa/thường). |
| Khách báo đặt hàng lỗi / không tạo được đơn | Hỏi khách: mã lỗi hiện gì, đang ở bước nào (giỏ, thanh toán), phương thức nào (COD/chuyển khoản — chuyển khoản chỉ hiện khi đã cấu hình ngân hàng). Kiểm tra trong admin: sản phẩm còn hàng không, khu vực giao còn bật không, phương thức thanh toán còn bật không. |
| Ảnh tải lên bị từ chối | Kiểm: đúng JPEG/PNG/WebP không (không nhận SVG), ≤ 2 MB (logo ≤ 1 MB, favicon ≤ 256 KB), mỗi chiều ≤ 6000 px, tên file không chứa `../`. Ảnh chụp từ điện thoại thường quá lớn — nén/xoay ảnh trước khi tải. |
| Đổi cài đặt mà ngoài shop chưa thấy | Tải lại trang (F5). Nếu vẫn chưa thấy, kiểm tra xem mình có đang xem đúng shop (local hay production) không; cài đặt lưu xong là revalidate ngay, không cần deploy. |
| Trang báo lỗi 500 | Chụp màn hình + ghi lại đang làm gì, lúc nào; thử tải lại. **Hiện chưa có cảnh báo 500 tự động** (không có dịch vụ cảnh báo) nên lỗi chỉ phát hiện khi có người báo hoặc tự kiểm tra. Kiểm tra bằng `bash scripts/smoke-live.sh <link-shop>`; lỗi lặp lại thì báo lại cho người phụ trách kỹ thuật kèm ảnh chụp. |
| Shop chậm hoặc báo lỗi 500 (Ngày 24 D4) | 1) Mở trang kiểm tra sức khỏe `https://flowershop-steel.vercel.app/api/health` — trả `{"ok":true}` là DB còn chạy được; trả 503 là DB đang lỗi. 2) Mở Vercel Dashboard → Deployments → deployment đang chạy → **Runtime Logs** xem lỗi gần nhất. 3) Nếu lỗi bắt đầu từ bản deploy mới nhất: lùi code bằng **Instant Rollback** (xem mục 5.6). 4) Vẫn lỗi thì báo lại cho người phụ trách kỹ thuật kèm ảnh chụp trang health và dòng log lỗi. |
| Nghi lộ bí mật — token, mật khẩu, khóa, mã QR ngân hàng lọt ra ngoài (Ngày 24 D4) | Làm ngay, theo thứ tự: 1) **Thu hồi** thứ đã lộ (GitHub: vào Settings → Developer settings → Tokens → Revoke; Vercel: xóa biến môi trường cũ rồi tạo lại; ngân hàng: báo ngân hàng khóa/đổi nếu lộ số tài khoản kèm thông tin khác). 2) **Đổi mật khẩu** admin và mọi tài khoản dùng chung mật khẩu đó. 3) **Đặt lại khóa** liên quan (`AUTH_ENCRYPTION_KEY` mới — 2FA cũ sẽ không xác minh được nữa, phải bật lại 2FA từ đầu theo mục 3.1). 4) Kiểm tra Nhật ký hoạt động xem có thay đổi lạ không (mục dưới). |
| Nghi bị truy cập trái phép (Ngày 24 D4) | 1) Vào **Nhật ký hoạt động** (`/admin/activity`), lọc khu vực Bảo mật/Đơn hàng/Cài đặt, xem có thay đổi nào mình không làm không (đổi giá, đổi ngân hàng, đổi trạng thái đơn). 2) **Đăng xuất mọi phiên**: vào **Cài đặt → Bảo mật** (hoặc nhờ người phụ trách kỹ thuật) đăng xuất tất cả phiên admin đang mở. 3) Đổi mật khẩu admin ngay, **bật 2FA** nếu chưa bật. 4) Nếu phát hiện đơn hàng/cài đặt đã bị sửa: khôi phục từ snapshot Neon gần nhất trước thời điểm lạ (mục 5.3–5.4). |
| Trang chủ/danh mục trắng tinh hoặc thiếu ảnh | Kiểm tra ảnh sản phẩm còn không (đổi adapter Blob/đĩa có thể làm mất ảnh cũ nếu URL đổi); kiểm tra cài đặt tên shop/logo còn không. |
| Muốn xóa dữ liệu test khỏi production | Chỉ dùng `scripts/clean-production.ts`, theo đúng mục 5.2 — bắt buộc có snapshot trước. Không xóa tay trong DB production. |

## 7. Giám sát tự động bằng UptimeRobot và trang `/api/health` (Ngày 24 D1)

Trang `https://flowershop-steel.vercel.app/api/health` trả
`{"ok":true}` khi cơ sở dữ liệu trả lời được, trả 503 khi không.
Trang này không lộ phiên bản, tên DB hay chi tiết lỗi — an toàn để
gắn dịch vụ giám sát miễn phí bên ngoài. Agent không tạo tài khoản
giám sát thay Henry; các bước dưới đây Henry tự làm một lần:

1. Tạo tài khoản miễn phí tại https://uptimerobot.com (gói Free cho
   50 monitor, kiểm tra mỗi 5 phút là đủ).
2. **Add New Monitor** → Monitor Type: **Keyword** (không dùng
   HTTP(s) thường, vì trang health luôn trả 200 khi DB tốt và 503
   khi DB lỗi — monitor Keyword kiểm tra nội dung mới phân biệt
   được).
3. **Friendly Name:** `Hoa Tươi Demo — DB` (tên tùy ý).
4. **URL:** `https://flowershop-steel.vercel.app/api/health`.
5. **Keyword:** `ok` (chọn **Keyword Exists** — báo động khi nội
   dung không còn chữ `ok`, tức DB lỗi).
6. **Monitoring Interval:** 5 phút. **Alert Contacts:** thêm email
   của Henry để nhận cảnh báo khi shop lỗi.
7. Kiểm tra: sau khi tạo, monitor phải hiện **Up**. Thử đổi Keyword
   thành một chữ không có trong trang (ví dụ `zzz-khong-co`) rồi
   đợi 5 phút — phải nhận được cảnh báo — rồi đổi lại `ok`.
   (Không cần làm shop lỗi thật để thử.)

### 7.1. Monitor thứ hai: sao lưu tự động (Ngày 28 B5)

Sau khi đã đặt `CRON_SECRET` + `BACKUP_ENCRYPTION_KEY` +
`AUTH_ENCRYPTION_KEY` trên Vercel và redeploy (xem mục 3.1 — cả ba
biến đều bắt buộc cho sao lưu, không chỉ hai biến đầu), tạo thêm một monitor Keyword
nữa giống hệt các bước trên, chỉ khác:

- **Friendly Name:** `Hoa Tươi Demo — Sao lưu`.
- **URL:** `https://flowershop-steel.vercel.app/api/health/backup`.
- **Keyword:** `"ok":true` (chọn **Keyword Exists** — bắt buộc
  dùng đúng chuỗi này, có dấu ngoặc kép: từ `ok` trần cũng khớp
  cả `{"ok":false}`, tức là sao lưu hỏng vẫn hiện Up, mất tác
  dụng cảnh báo).

Monitor này báo động khi lần sao lưu tự động thành công gần nhất
đã quá 36 giờ (hoặc chưa từng thành công, hoặc DB lỗi). Khi nhận
cảnh báo, mở trang Sao lưu trong quản trị (`/admin/settings/backup`)
xem "Lần thử gần nhất" để biết cron bỏ qua hay lỗi, rồi kiểm tra
Vercel Dashboard → Cron Jobs và Runtime Logs.

## 8. Quy tắc làm việc của team kỹ thuật (Ngày 34)

Hai quy tắc dưới đây là quy tắc vận hành nội bộ của team (Pi Em +
coordinator), ghi ở đây để lần sau ai làm cũng thấy — không phải việc
của chủ shop.

### 8.1. Đọc log sau 5 phút, không chỉ chờ tín hiệu hoàn thành

Khi chờ một job nền dài (battery `verify:full`, `build`, suite e2e):
sau **5 phút** không có tín hiệu hoàn thành thì **đọc log trực tiếp**
(file log + exit code), không chờ thêm handoff hoàn thành. Handoff có
thể bị mất — đã xảy ra Ngày 28 (battery xong nhưng không có tín hiệu,
VM lại bị thay) và Ngày 33 (battery xong 08:39 nhưng tới 11:31 Henry
hỏi mới phát hiện). Cách kiểm: đọc đuôi file log xem tới bước nào,
`pgrep` xem tiến trình còn chạy không, rồi mới kết luận xong hay chưa.

### 8.2. Đẩy/tag GitHub: token chỉ đi qua `env`, không bao giờ ghi đè `GH_TOKEN`

Token GitHub chỉ truyền qua tham số `env` của lệnh chạy + askpass
script tạm (xem quy tắc đẩy trong `~/AGENTS.md`). **Không bao giờ
gán `GH_TOKEN=$(...)` trong cùng lệnh đẩy** — Ngày 33 đã xảy ra: ghi
đè bằng kết quả của một lệnh placeholder không tồn tại → token rỗng →
GitHub báo "Invalid username or token". Chạy lại với token nguyên văn
qua `env` (không ghi đè) thì đẩy thành công ngay. Xóa askpass script
sau khi đẩy xong.
