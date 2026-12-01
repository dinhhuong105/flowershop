# Hướng dẫn quản trị cho chủ shop

Dành cho người trực tiếp quản lý shop hoa (không cần biết kỹ thuật).
Muốn hiểu sâu hơn từng phần, xem `docs/van-hanh.md`.

## 1. Đăng nhập và bảo mật hai lớp (2FA)

- Mở trang đăng nhập của shop, nhập tên đăng nhập và mật khẩu quản trị.
- Nếu đã bật 2FA: mở ứng dụng xác thực trên điện thoại (Google
  Authenticator, Authy hoặc 1Password), nhập mã 6 số đang hiện.
  Mã đổi mỗi 30 giây — nhập mã đang hiện lúc đó, không nhập mã cũ.
- **Đừng làm:** đừng tắt 2FA chỉ vì thấy phiền; đừng chụp ảnh mã QR
  hay 10 mã khôi phục gửi cho người khác; đừng đăng nhập trên máy
  lạ rồi quên đăng xuất.
- Quên mật khẩu hoặc mất điện thoại: xem mục 11 bên dưới.

## 2. Xử lý đơn hàng

- Vào **Đơn hàng**: xem danh sách, bấm vào một đơn để xem chi tiết
  (người đặt, người nhận, địa chỉ, món đã đặt, phí giao, tổng tiền).
- Đổi trạng thái đơn theo đúng luồng: Mới → Đã xác nhận → Đang giao
  → Đã giao. Chỉ hủy đơn khi khách yêu cầu hoặc không liên lạc được.
- In phiếu: mở chi tiết đơn, dùng nút in của trình duyệt.
- **Xuất đơn hàng ra CSV:** trong trang Đơn hàng, bấm **Xuất CSV**,
  chọn khoảng ngày (tối đa 90 ngày, tối đa 5.000 đơn), rồi **nhập
  lại mật khẩu quản trị** để xác nhận (nếu đã bật 2FA thì nhập thêm
  mã 6 số). File tải về gồm 8 cột: mã đơn, ngày tạo, ngày giao,
  trạng thái, phương thức, tổng tiền, tên người nhận, khu vực.
  Tick thêm "Gồm thông tin liên hệ" thì có thêm 2 cột SĐT người
  nhận và địa chỉ (mặc định không gồm). Lần xuất nào cũng được ghi
  vào Nhật ký hoạt động.
- **Đừng làm:** đừng tự sửa tổng tiền trong đơn; đừng xóa đơn đã
  giao; đừng đổi trạng thái nhảy cóc (ví dụ từ Mới thẳng sang Đã giao).

## 3. Thêm và sửa sản phẩm, ảnh

- Vào **Sản phẩm** → **Thêm sản phẩm**: nhập tên, giá, giá khuyến mãi
  (nếu có), mô tả, chọn danh mục, tải ảnh lên. Mỗi sản phẩm nên có
  ít nhất một ảnh rõ, đúng hoa thật mình bán.
- Ảnh phải là JPEG, PNG hoặc WebP, mỗi ảnh không quá 2 MB. Ảnh chụp
  từ điện thoại thường quá lớn — nén trước khi tải.
- Sửa sản phẩm: bấm vào tên sản phẩm, sửa rồi bấm Lưu. Giá đổi thì
  giá ngoài shop đổi theo ngay.
- **Đừng làm:** đừng dùng ảnh của shop khác khi chưa được phép;
  đừng đặt tên sản phẩm trùng nhau; đừng để giá khuyến mãi cao hơn
  giá gốc.

## 4. Ẩn / hiện, nổi bật

- Muốn tạm ngừng bán một sản phẩm mà không xóa: bấm nút Ẩn. Muốn bán
  lại: bấm Hiện.
- Muốn một sản phẩm hiện ở khối "Sản phẩm nổi bật" trên trang chủ:
  bật công tắc **Nổi bật** ở cột Nổi bật trong danh sách, hoặc tick
  ô "Hiển thị trong mục Sản phẩm nổi bật ở trang chủ" trong form sửa.
  Tối đa 8 sản phẩm hiện ở khối này; sản phẩm đang ẩn hoặc đang chờ
  duyệt sẽ không hiện dù đã bật cờ.
- Nút nổi bật là hình **ngôi sao**: sao tô đầy màu vàng đậm nghĩa là
  ĐANG nổi bật, sao chỉ có viền nghĩa là CHƯA nổi bật. Đọc bằng
  trình đọc màn hình, nút sẽ đọc "Bỏ nổi bật" hoặc "Đánh dấu nổi
  bật" kèm tên sản phẩm.
- Lọc danh sách theo **Nổi bật**: chọn "Có" chỉ hiện sản phẩm đang
  nổi bật, chọn "Không" chỉ hiện sản phẩm chưa nổi bật.
- Tên sản phẩm dài sẽ hiện tối đa 2 dòng rồi "..." — di chuột vào
  để xem tên đầy đủ.
- Bấm nhầm thì bấm **Hoàn tác** trong thông báo hiện ra (có 5 giây).
- **Đừng làm:** đừng bật Nổi bật cho sản phẩm đã hết hàng hoặc chưa
  có ảnh thật.

## 5. Danh mục cha – con

- Danh mục có hai cấp: cấp 1 (ví dụ "Hoa tươi") và cấp con
  (ví dụ "Hoa sinh nhật" nằm trong "Hoa tươi").
- Khi tạo danh mục con, chọn **Danh mục cha** là một danh mục cấp 1.
  Danh mục con không được có con nữa.
- Không xóa được danh mục cha khi nó còn danh mục con hoặc còn sản
  phẩm — phải chuyển/xóa hết con và sản phẩm trước.
- **Menu "Xem thêm":** khi shop có nhiều danh mục cấp 1, thanh menu
  chỉ hiện những danh mục vừa khung màn hình, số còn lại nằm trong
  mục **"Xem thêm ▾"** — bấm vào sẽ mở danh sách thả xuống. Dùng
  bàn phím: mở mục bằng Enter, di chuyển bằng phím mũi tên, đóng
  bằng Esc. Trên điện thoại, menu trượt (drawer) cuộn được như cũ.
- **Đừng làm:** đừng đổi đường dẫn (slug) của danh mục đang có khách
  truy cập, vì link cũ sẽ hỏng.

## 6. Tin tức

- Vào **Bài viết / Tin tức** → **Thêm bài**: nhập tiêu đề, nội dung,
  ảnh bìa. Bài chỉ hiện ngoài shop khi đã **xuất bản** và **đến giờ
  đăng** (có thể hẹn giờ đăng bằng cách đặt ngày giờ tương lai).
- Bài nháp hoặc chưa đến giờ đăng sẽ không ai xem được ngoài shop.
- **Đừng làm:** đừng đăng bài sao chép nguyên văn từ nơi khác;
  đừng để tiêu đề quá dài (tối đa 160 ký tự).

## 7. Trang tĩnh

- Vào **Trang tĩnh**: các trang như Giới thiệu, Chính sách giao hàng
  & thanh toán, Chính sách đổi trả, Chính sách bảo mật thông tin.
  Soạn nội dung rồi **xuất bản** thì khách mới xem được.
- Trang chưa xuất bản sẽ không hiện ngoài shop và không vào được
  bằng đường dẫn.

### 7a. Điền bản nháp chính sách rồi mới xuất bản

- Ba trang chính sách đã có sẵn bản nháp: phần nào hệ thống đã biết
  chắc (ví dụ: luôn nhận COD, phí giao theo khu vực hiện ở bước
  thanh toán, thông tin nào thu thập khi đặt hàng) thì nháp đã viết
  sẵn; phần nào là quyết định kinh doanh của shop (thời hạn đổi trả,
  điều kiện hoàn tiền, thời gian giao cụ thể, thời gian lưu dữ liệu)
  thì nháp để chỗ trống dạng `[CẦN ĐIỀN: ...]`.
- Cách điền: mở từng trang, tìm từng chỗ `[CẦN ĐIỀN: ...]`, thay
  cả cụm — kể cả dấu ngoặc — bằng quyết định thật của shop, rồi bấm
  **Lưu**. Cứ lưu nháp thoải mái, chưa điền xong thì chưa xuất bản
  được nên không sợ lộ ra ngoài.
- Khi nào hết chỗ trống mới xuất bản được: bấm nút **Xuất bản**
  (nút nhanh ở danh sách) hoặc tick **Xuất bản** trong form rồi
  **Lưu** — nếu còn dù chỉ một chỗ `[CẦN ĐIỀN`, hệ thống báo
  "Trang còn chỗ chưa điền" và giữ nguyên trạng thái nháp.
- Trang **Sẵn sàng chạy thật** (mục 10) ghi rõ "đã có bản nháp,
  N chỗ cần điền" để biết còn bao nhiêu chỗ phải điền.
- **Đừng làm:** đừng xóa dấu `[CẦN ĐIỀN: ...]` mà không điền gì
  vào; đừng tự bịa số (ngày, giờ, tiền) cho xong — số nào chưa
  quyết được thì cứ để nguyên chỗ trống, trang vẫn ở nháp.

### 7b. Thay thế trang cũ

- Ô **"Thay thế trang cũ"** trong form trang tĩnh dùng khi muốn
  trang mới này nhận lấy đường dẫn cũ của shop (`/about`, `/faq`,
  `/contact`, `/policy`): sau khi trang mới xuất bản, ai vào đường
  dẫn cũ sẽ được chuyển vĩnh viễn sang trang mới.
- Mỗi đường dẫn cũ chỉ một trang được thay. Trang cũ `/policy`
  gộp cả giao hàng, đổi trả và bảo mật, nên đừng vội chọn nó thay
  cho một trang chính sách riêng lẻ — nếu chưa chắc, cứ để
  "Không thay trang cũ nào", xuất bản trang mới theo đường dẫn
  riêng của nó, rồi quyết sau.
- Khi chọn thay `/contact`, `/faq` hoặc `/policy` thì phải tick
  thêm ô **"Tôi hiểu"** hiện ra dưới ô đó thì mới lưu được.
- **Đừng làm:** đừng xóa trang chính sách đang được link từ trang
  thanh toán; đừng đăng nội dung chưa kiểm tra kỹ (giá, số điện
  thoại, địa chỉ phải đúng).

## 8. Nhập sản phẩm từ tệp và hàng chờ duyệt

- Vào **Sản phẩm** → **Nhập sản phẩm**: tải lên tệp CSV theo mẫu
  (xem `docs/nhap-san-pham.md` và tệp mẫu trong `docs/mau-nhap/`).
  Làm theo từng bước: tải tệp → xem trước → đối chiếu cột → chạy.
- Sản phẩm nhập vào ở trạng thái **chờ duyệt** — phải vào hàng chờ,
  kiểm tra từng sản phẩm rồi bấm **Duyệt** mới bán được. Bấm nhầm
  thì dùng **Hoàn tác lô** để quay lại.
- **Đừng làm:** đừng nhập dữ liệu hoặc ảnh của website khác khi chưa
  có thỏa thuận bằng văn bản; đừng duyệt hàng loạt mà không xem trước.

## 9. Cài đặt

- **Cài đặt → Chung:** tên shop, khẩu hiệu, logo, favicon.
- **Cài đặt → Liên hệ:** số hotline, Zalo, email, địa chỉ, giờ mở
  cửa, mạng xã hội.
- **Cài đặt → Ngân hàng & QR:** mã ngân hàng, số tài khoản, tên chủ
  tài khoản. Chỉ bật **chuyển khoản** khi đã bật 2FA (mục 1).
  Mã QR của từng đơn được tạo tự động theo đơn đó.
- **Cài đặt → Khu vực & phí giao hàng:** thêm khu vực, đặt phí từng
  khu vực, bật/tắt khu vực.
- **Cài đặt → SEO:** mô tả mặc định, ảnh đại diện khi chia sẻ link,
  mẫu tiêu đề, bật/tắt lập chỉ mục.
- **Cài đặt → Sao lưu:** xem lần sao lưu tự động gần nhất (chạy
  hằng ngày khoảng 02:00 giờ VN, giữ 14 bản mới nhất + 8 bản tuần)
  và tải một bản sao lưu
  mã hóa về máy — cần nhập lại mật khẩu quản trị (thêm mã 6 số nếu
  đã bật 2FA). Ảnh không nằm trong tệp sao lưu này; quy trình khôi
  phục từng bước xem `docs/van-hanh.md` mục 5.
- **Đừng làm:** đừng bật chuyển khoản khi chưa bật 2FA; đừng bật
  lập chỉ mục khi shop chưa sẵn sàng mở bán thật.

## 10. Đọc Nhật ký hoạt động và trang "Sẵn sàng chạy thật"

- **Nhật ký hoạt động:** xem ai đã thay đổi gì, lúc nào (đổi giá,
  ẩn/hiện sản phẩm, đổi cài đặt, đăng nhập). Khi thấy thay đổi lạ
  mà mình không làm, xem mục 12 bên dưới.
- **Cài đặt → Sẵn sàng chạy thật:** bảng kiểm tra shop còn thiếu gì
  trước khi mở bán (13 mục: tên shop, liên hệ, ngân hàng, 2FA, ảnh,
  khu vực, sản phẩm, chính sách, nội dung trang cố định, SEO, tên
  miền, dữ liệu thử còn sót). Làm theo danh sách "Việc nên làm
  tiếp" ở đầu trang, từng mục một.
- **Mục "Nội dung trang cố định":** ba trang Giới thiệu, Câu hỏi
  thường gặp và Chính sách hiện dùng nội dung soạn sẵn — chủ shop
  phải đọc và xác nhận, hoặc viết trang mới thay thế rồi xuất bản
  (vào **Trang tĩnh**, chọn trang, điền đường dẫn cũ cần thay).
  Chừng nào chưa thay đủ cả ba, mục này vẫn hiện "Cần xem".
- **Đừng làm:** đừng bỏ qua mục "Dữ liệu thử còn sót" — phải dọn
  hết sản phẩm/đơn thử trước khi mở bán thật.

## 11. Quên mật khẩu, mất điện thoại (thoát hiểm)

- **Quên mật khẩu:** không có nút "Quên mật khẩu" trong shop. Liên
  hệ người phụ trách kỹ thuật để đặt lại mật khẩu quản trị.
- **Mất điện thoại (đang bật 2FA):** dùng một trong 10 mã khôi phục
  đã cất lúc bật 2FA (mỗi mã dùng đúng một lần) để đăng nhập, rồi
  vào **Cài đặt → Bảo mật** tắt 2FA và bật lại từ đầu với điện thoại
  mới.
- **Mất cả điện thoại lẫn mã khôi phục:** chủ sở hữu tài khoản
  Vercel đặt biến môi trường `ADMIN_TOTP_DISABLE=1` rồi deploy lại
  — đăng nhập tạm thời chỉ cần mật khẩu. Xong việc **gỡ biến này
  ngay và deploy lại** để bật lại 2FA, rồi tạo lại mã khôi phục.
  Mỗi lần dùng cách này đều được ghi vào Nhật ký hoạt động. Trong
  lúc biến thoát hiểm đang bật, trang "Sẵn sàng chạy thật" sẽ cảnh
  báo ở cả hai mục 2FA và chuyển khoản (xem như 2FA đang tắt).
- **Đừng làm:** đừng để 10 mã khôi phục trong cùng điện thoại dùng
  xác thực; đừng để biến thoát hiểm nằm lại trên production.
