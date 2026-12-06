# Checklist chạy thật (go-live) — Hoa Tươi Demo

Danh sách đánh dấu theo thứ tự. Chỉ chuyển sang bước sau khi bước
trước đã đạt. Bước 7 (bật lập chỉ mục) làm CUỐI CÙNG — hiện tại
lập chỉ mục đang TẮT trên live theo quyết định của Henry (26/11);
không bật sớm hơn.

## 1. Trỏ tên miền vào Vercel — Henry
- Trỏ tên miền thật (mua ở nhà đăng ký tên miền) vào project
  `flowershop` trên Vercel theo hướng dẫn của Vercel (bản ghi DNS).
- Chọn **một tên miền chính** (có hoặc không có `www`); tên miền
  còn lại phải chuyển hướng vĩnh viễn sang tên chính.
- Kiểm: mở `https://<tên-miền-chính>/` thấy đúng shop; mở tên
  miền phụ thấy chuyển sang tên chính (mã 301/308).

## 2. Đặt biến môi trường chứa tên miền — Henry
- Biến đang dùng cho sitemap/robots/canonical là **`SITE_URL`**
  (`src/config/site.ts`: `process.env.SITE_URL`, mặc định
  `http://localhost:3000` khi chưa đặt).
- Đặt `SITE_URL=https://<tên-miền-chính>` (không có dấu `/` cuối)
  ở môi trường **Production** trong Vercel, rồi **redeploy**.
- Kiểm: mở `/sitemap.xml` — mọi `<loc>` bắt đầu bằng tên miền
  chính; mở `/robots.txt` — dòng `Sitemap:` đúng tên miền chính;
  mở trang chủ — `<link rel="canonical">` đúng tên miền chính.

## 3. Kiểm biến bắt buộc trên Vercel — Henry
- Trong Vercel → Project → Settings → Environment Variables,
  môi trường Production phải có: `DATABASE_URL`,
  `ADMIN_PASSWORD_HASH`, `BLOB_READ_WRITE_TOKEN`, `SITE_URL`,
  `CRON_SECRET`, `BACKUP_ENCRYPTION_KEY`, `AUTH_ENCRYPTION_KEY`.
  Token Telegram (`TELEGRAM_BOT_TOKEN`) + chat id Telegram chỉ
  cần khi dùng Telegram — Henry đã quyết không dùng Telegram
  (27/11), nên không bắt buộc.
  - `CRON_SECRET` + `BACKUP_ENCRYPTION_KEY` + `AUTH_ENCRYPTION_KEY`:
    để cron sao lưu hằng ngày chạy được (Phần F — xem
    `docs/phan-f-checklist.md`). Cả ba biến đều bắt buộc: thiếu/sai
    khóa AUTH thì lần sao lưu lỗi `backup-failed`, không ra 503.
  - `AUTH_ENCRYPTION_KEY`: **cần cho cả sao lưu lẫn 2FA** — hàm
    `getBackupKey()` bắt buộc có khóa AUTH hợp lệ và khác khóa sao lưu,
    nếu không sao lưu không chạy được (thiếu/sai khóa AUTH → lần sao lưu
    lỗi `backup-failed`, xem Phần F Bước 4); đồng thời để bật 2FA cho
    tài khoản admin (bước 6); phải khác khóa local, đặt trước khi quét
    mã QR.
- Không đặt `BANK_*` nếu đã dùng trang Ngân hàng & QR (thông tin
  ngân hàng nhập trong admin, không để trong env).
- Kiểm: mỗi biến hiện ở cột Production; redeploy sau khi thêm/sửa.

## 4. Chạy hai script kiểm — agent
- `bash scripts/smoke-live.sh https://<tên-miền-chính>`
- `bash scripts/go-live-check.sh https://<tên-miền-chính>`
- `bash scripts/go-live-check.sh https://<tên-miền-chính> --image-host sv2gh55kprjxi3pk.public.blob.vercel-storage.com`
  (host ảnh Blob đã xác nhận 07/12 ~01:55 giờ VN qua Vercel Storage — store `flowershop-blob`, gắn dự án flowershop, Production + Preview; kiểm live 07/12 với host này: 7/7 PASS, exit 0, log `~/workspace/day62-shots/pi-golive-live62.log`)
- Kiểm: tất cả PASS (thoát 0). Mục nào FAIL thì sửa rồi chạy lại.

## 5. Dữ liệu thật đã nhập — Henry (+ agent kiểm)
- Ngân hàng đã cấu hình (trang Ngân hàng & QR) — **công tắc chuyển
  khoản vẫn TẮT ở bước này, chỉ bật ở bước 6 sau khi đã bật 2FA**
  (bước 5 cũ ghi "đã cấu hình + bật" là sai, mâu thuẫn bước 6 —
  sửa Ngày 50); khu vực + phí đã thay giá trị mẫu; liên hệ
  (hotline/Zalo/địa chỉ/giờ mở cửa) đã điền thật; tên shop khác mặc
  định; mô tả SEO mặc định + ảnh OG đã đặt. Telegram: không dùng
  (Henry quyết 27/11).
- Sản phẩm thật + ảnh thật đã nhập; ba trang chính sách đã xuất
  bản (Giới thiệu, Giao hàng & thanh toán, Đổi trả) — xem bảng F3
  trong báo cáo Ngày 14.
- **Nội dung trang cố định đã xác nhận (Ngày 25 delta, mục 14
  trang Sẵn sàng):** ba trang cũ Giới thiệu (`/about`), Câu hỏi
  thường gặp (`/faq`), Chính sách (`/policy`) hiện dùng nội dung
  soạn sẵn — chủ shop phải đọc và xác nhận, hoặc viết trang tĩnh
  mới thay thế rồi xuất bản (vào Trang tĩnh, điền đường dẫn cũ cần
  thay). Trang Sẵn sàng chạy thật hiện 13 mục (thêm mục này).
- Kiểm: đối chiếu bảng F3, mục nào còn ✗ thì nhập bổ sung.

## 6. Bật lại thanh toán chuyển khoản — Henry (CHỈ SAU KHI BẬT 2FA)
- Trong thời gian demo, chuyển khoản đang TẮT để đơn thử không
  hiện QR tài khoản thật. Sau khi dữ liệu thật đã vào (bước 5),
  bật lại công tắc "Bật thanh toán chuyển khoản" trong Cài đặt
  Ngân hàng & QR (`/admin/settings/bank`).
- **Điều kiện tiên quyết: bật 2FA cho tài khoản admin TRƯỚC**
  (đặt `AUTH_ENCRYPTION_KEY` khác local, quét mã QR, lưu 10 mã
  khôi phục) — tài khoản ngân hàng thật chỉ được hiện lại sau khi
  admin đã có lớp bảo vệ thứ hai. Xem mục S0 trong báo cáo ngày.
- Trước khi bật lại, kiểm tra biến thoát hiểm 2FA
  `ADMIN_TOTP_DISABLE` **không còn đặt** trên Vercel (nếu từng
  dùng để đăng nhập khi mất điện thoại thì phải gỡ + redeploy
  trước — trong lúc biến này bật, trang Sẵn sàng chạy thật cảnh
  báo ở cả hai mục 2FA và chuyển khoản).
- Kiểm: mở trang thanh toán của một đơn chuyển khoản — thấy đúng
  mã QR tài khoản thật (đúng ngân hàng, đúng số tiền, đúng mã đơn
  làm nội dung chuyển khoản).

## 7. Bật lập chỉ mục — Henry (CUỐI CÙNG)
- Chỉ làm khi bước 1–6 đều đạt. Bật "Cho phép công cụ tìm kiếm
  lập chỉ mục" trong Cài đặt SEO (`/admin/settings/seo`).
- Kiểm: mở trang chủ — có `<meta name="robots" content="index,
  follow"/>`; mở `/robots.txt` — không còn `Disallow: /`.

## 8. Gửi sitemap lên Google Search Console — Henry
- Thêm tài sản tên miền chính vào Google Search Console, gửi
  sitemap `https://<tên-miền-chính>/sitemap.xml`.
- Kiểm: Search Console báo sitemap đã đọc; trang chủ đã được lập
  chỉ mục (có thể mất vài ngày).

## 9. Đặt một đơn COD thật cuối cùng — Henry (+ agent dọn)
- Đặt một đơn COD `[TEST]` cuối cùng trên tên miền thật, kiểm:
  đơn hiện trong admin với đúng thông tin.
  (Telegram không dùng — Henry quyết 27/11 — nên không kiểm tin
  báo đơn qua Telegram.)
- Dọn đơn đó bằng `scripts/clean-production.ts`: chạy dry-run
  trước, rồi `--confirm` sau khi Henry duyệt (xem hướng dẫn trong
  script; bắt buộc có snapshot Neon trước khi xóa — xem A3).
- Kiểm: đơn `[TEST]` không còn trong admin; shop vẫn chạy bình
  thường.

## 10. Gói Vercel trước khi mở bán — Henry (CẦN TỰ XÁC NHẬN)

- Gói **Hobby** của Vercel chỉ dành cho mục đích cá nhân hoặc phi
  thương mại — shop bán hoa thật (nhận đơn, thu tiền) nhiều khả
  năng **cần gói Pro hoặc chuyển nơi host** trước khi mở bán.
- **Trích đúng điều khoản Vercel (§4, bản cập nhật 19/10/2026 —
  đã đọc ngày 01/12/2026):** "You shall only use the Services under
  a Hobby plan for your personal or non-commercial use." — xem
  https://vercel.com/legal/terms. Shop bán hoa thật (nhận đơn, thu
  tiền) nhiều khả năng **cần gói Pro hoặc chuyển nơi host** trước
  khi mở bán.
- Henry đọc thêm **toàn bộ điều khoản huấn luyện ở §3** của trang
  Điều khoản trên trước khi quyết định — §3 nói Vercel được dùng
  nội dung trên gói Hobby để huấn luyện như thế nào; đó là điều
  cần biết trước khi đưa dữ liệu thật của shop lên gói này.
- Kiểm: Henry xác nhận đã đọc điều khoản gói đang dùng và quyết
  định giữ Hobby / nâng Pro / chuyển host, ghi quyết định vào sổ
  vận hành.
- Mục này là quyết định về gói host — làm trước khi nhận đơn thật
  (cùng lúc với bước 5–6); không làm thay đổi thứ tự bước 7 (bật
  lập chỉ mục vẫn làm cuối cùng).

## Việc của Henry — trạng thái mới nhất

Bảng sẵn sàng dữ liệu cũ từ 29/11/2026 đã lỗi thời và được thay bằng
trang riêng **`docs/viec-cua-henry.md`** (Ngày 50): danh sách việc của
Henry theo thứ tự, mỗi việc gắn với mục kiểm trên trang
`/admin/readiness` trên live (đó là nguồn trạng thái mới nhất —
mở trang đó để xem số hiện tại) kèm trạng thái mới nhất đã biết +
ngày + nguồn. Đừng dùng bảng 29/11 nữa.

## Điều kiện tiên quyết (nợ Ngày 13 — xem báo cáo Ngày 14)
- **A1 Blob:** store `flowershop-blob` phải ở chế độ Public (hoặc
  tạo store Public mới + connect + redeploy) thì ảnh tải lên mới
  hiện. Chưa xong thì bước 5 (ảnh thật) không đạt.
- **A3 Neon:** Henry kích hoạt email Neon + tạo nhánh snapshot
  trước khi nhập dữ liệu thật hàng loạt hoặc xóa dữ liệu production.
- **A4 Telegram: KHÔNG DÙNG** — Henry quyết 27/11 ("không cần
  telegram, có thì dùng, không có thì thôi"): không cần token/chat
  id, không kiểm "Gửi thử", không còn là mục chờ.
