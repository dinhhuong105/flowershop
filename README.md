# Hoa Tươi Demo — Website bán hoa

Website bán hoa (tên tạm: Hoa Tươi Demo), xây bằng Next.js + TypeScript +
Tailwind CSS + Prisma + PostgreSQL 16, chạy bằng Docker.

Link deploy (production, Vercel): https://flowershop-steel.vercel.app/

Ngày 1 chỉ làm khung dự án và dữ liệu mẫu: trang chủ tối thiểu hiển thị tên
shop, danh mục và sản phẩm lấy từ cơ sở dữ liệu.

## Yêu cầu

- Docker Desktop (bật WSL2).
- Git.

## Chạy lần đầu (PowerShell, Windows)

```powershell
Copy-Item .env.example .env
```

Sửa mật khẩu trong file `.env` vừa tạo, rồi chạy:

```powershell
docker compose up --build -d
docker compose --profile tools run --rm seed
```

Mở http://localhost:3000.

## Chạy local không dùng Docker (Ngày 17)

```powershell
npm install
Copy-Item .env.example .env   # rồi điền DATABASE_URL, ADMIN_PASSWORD_HASH...
npx prisma migrate deploy
npm run db:seed
npm run dev                   # http://localhost:3000
```

PostgreSQL 16 phải đang chạy local (vd `pg_ctlcluster 16 main start`
trên máy dev). Bản production-like: `npm run build` rồi
`bash scripts/start-standalone.sh` (xem mục "Chạy bản standalone").

## Biến môi trường (Ngày 17)

Đầy đủ trong `.env.example` (chỉ tên biến, không giá trị thật — KHÔNG
commit `.env`). Các biến chính:

| Biến | Ý nghĩa |
|---|---|
| `DATABASE_URL` | PostgreSQL, vd `postgresql://hoa:<mật-khẩu>@localhost:5432/hoa_shop` |
| `SITE_URL` | URL công khai của shop (dùng cho canonical, sitemap, JSON-LD) |
| `SHOP_NAME` | Tên shop hiển thị |
| `HOTLINE`, `ZALO_PHONE`, `SHOP_ADDRESS`, `OPEN_HOURS` | Liên hệ hiển thị ở footer/trang liên hệ |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH` | Tài khoản quản trị (`scrypt$<saltHex>$<hashHex>`, tạo bằng `scripts/hash-admin-password.ts`) |
| `ADMIN_COOKIE_SECURE` | `false` chỉ để thử qua HTTP; không tắt trên VPS thật |
| `TRUSTED_PROXY_HOPS` | Số proxy đáng tin trong `X-Forwarded-For` (mặc định 1) |
| `BLOB_READ_WRITE_TOKEN` | Có thì ảnh lưu Vercel Blob, không thì lưu đĩa (`UPLOAD_DIR`, mặc định `./public/uploads`) |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Báo đơn qua Telegram (không bắt buộc; thiếu thì đơn vẫn tạo) |
| `BANK_BIN`, `BANK_NAME`, `BANK_ACCOUNT`, `BANK_ACCOUNT_NAME` | Ngân hàng nhận chuyển khoản — thiếu thì ẩn lựa chọn "Chuyển khoản" (từ Ngày 12 cấu hình trong `/admin/settings/bank` thay vì chỉ `.env`) |

## Kiểm thử và CI (Ngày 17, cập nhật Ngày 24 A6)

Phân loại test: unit (`npm test`), test có DB thật (`npm run test:db`),
test bảo mật (`npm run test:security`).

**Cổng kiểm tra toàn bộ trước khi đẩy — `npm run verify` (Ngày 24
A6):** chạy tuần tự typecheck → lint → unit → test:db → build →
test:security (kèm migrate diff); bước nào rớt thì dừng ngay, thoát
khác 0, in tóm tắt PASS/FAIL + thời gian từng bước. Script tự dừng
server standalone trên cổng 3000 trước bước build (build khi server
đang chạy sẽ xóa `.next/standalone-server.log` → S4 FAIL giả) — sau
verify, khởi động lại bằng `bash scripts/start-standalone.sh 3000`.
Lưu ý: `test:db` đặt lại `seo.allowIndexing=true` — đặt lại `false`
sau lần test:db cuối.

```powershell
npm run verify            # cổng kiểm tra toàn bộ (Ngày 24 A6)
npm test                  # unit: 719 ca, không cần DB
npm run test:db           # 255 ca trên Postgres thật — đúng trình tự:
npx tsx scripts/recreate-test-data.ts   # 1. tạo dữ liệu test (SP TEST-001 + 3 đơn mẫu)
npm run test:db                         # 2. chạy test
npx tsx scripts/clean-test-data.ts --delete  # 3. dọn sạch dữ liệu test
npm run test:security     # bảo mật S1–S12: unit bảo mật + quét tĩnh + kiểm động trên server standalone local (tự khởi động server :3000 nếu chưa chạy; KHÔNG đụng production)
npm run typecheck         # 0 lỗi
npm run lint              # 0 lỗi (2 warning <img> có từ trước)
```

`test:db` và các script dữ liệu test CHỈ chạy khi `DATABASE_URL` trỏ
localhost và `NODE_ENV` khác production — không bao giờ chạy lên DB
production. Smoke sau deploy: `bash scripts/smoke-live.sh <base-url>`
(20/21 PASS trên local là đạt; FAIL duy nhất là sitemap-localhost, kỳ
vọng khi `SITE_URL` là localhost).

**CI — GitHub Actions (`.github/workflows/ci.yml`):** jobs `lint`,
`typecheck`, `test` (unit), `test-db` (Postgres 16 service, migrate +
seed + recreate → test:db → clean) và `security` (`test:security` trên
server standalone). Chạy trên mọi push/PR lên `main` và hằng đêm lúc
**02:00 giờ Việt Nam** (cron `0 19 * * *` UTC). Quy tắc: CI đang chạy
KHÔNG chặn deploy; CI báo đỏ thì CHẶN deploy cho tới khi sửa xong và
CI xanh lại. Chưa từng chạy thật trên GitHub — lần đầu chạy cần xem
log CI để xác nhận job `test-db`/`security` xanh (xem mục "Còn thiếu"
trong `docs/reports/ngay-17.md`).

**Ngân sách hiệu năng (Ngày 17 §3, chế độ cảnh báo — không chặn
deploy):** trang chủ tải trong 2,5 giây trên mạng 4G chậm, dưới 100 KB
JavaScript, điểm Lighthouse trên 90. Số đo Ngày 17: TTFB local trang
chủ ~41 ms, danh mục ~38 ms, sản phẩm ~52 ms (trung bình 3 lần,
server standalone local); First Load JS `/` = 115 kB (vượt ngân sách
100 kB — giữ nguyên theo quyết định Ngày 17, không tối ưu thêm trong
đợt này). Lighthouse chưa đo trên máy này (không có Chrome Lighthouse
CLI đáng tin) — xem `docs/reports/ngay-17.md`.

## Sao lưu/khôi phục và vận hành (Ngày 17)

Xem `docs/van-hanh.md` (tiếng Việt): quản lý đơn/sản phẩm, cài đặt,
sao lưu/khôi phục, xử lý sự cố, theo dõi đơn mới khi không có thông
báo đẩy. Tóm tắt: sao lưu tự động ĐÃ CÓ trong repo từ Ngày 27 —
cron Vercel hằng ngày `0 19 * * *` (≈ 02:00–02:59 giờ VN), tệp mã
hóa AES-256-GCM lên Blob, giữ 14 bản mới nhất + 8 bản tuần (tối đa
22 bản); nhánh Neon snapshot
`snapshot-2026-11-26` (Henry tạo 26/11) chỉ còn là điểm khôi phục
thủ công cũ, phương án dự phòng — gói Neon Free chỉ giữ lịch sử
6 giờ, không có sao lưu tự động 7 ngày. Sao lưu live — bản đầu tiên
đã có (05/12): cả ba biến `CRON_SECRET`, `BACKUP_ENCRYPTION_KEY` và
`AUTH_ENCRYPTION_KEY` đã đặt Production trên Vercel; chạy tay kích
hoạt lúc 08:24:08 05/12 → 200, `backup.status` là `"ok"`,
`/api/health/backup` → `{"ok":true}`. Cron không kèm secret trả 401
là đúng (chứng tỏ secret đã đặt); 503 chỉ xảy ra khi thiếu biến
(`missing-secret-env` / `missing-backup-key` /
`missing-blob-token`) — thiếu/sai khóa AUTH thì lần sao lưu lỗi
`backup-failed` (500), không ra 503. Ảnh Blob không nằm trong tệp
sao lưu — tải riêng bằng `npm run backup:images`. Chi tiết đầy đủ
(quy trình khôi phục từng bước, nơi cất khóa, xóa hàng migration
chèn sẵn trước khi khôi phục) xem `docs/van-hanh.md` mục 5.

```powershell
docker compose --profile tools up -d adminer
```

Mở http://localhost:8080 (hệ thống: PostgreSQL, máy chủ: `db`).

## Lệnh thường dùng

- Xem log: `docker compose logs -f app`
- Xem trạng thái: `docker compose ps`
- Dừng: `docker compose down`
- Xóa sạch dữ liệu (**mất dữ liệu**): `docker compose down -v`

## Cách đổi tên shop

Sửa `SHOP_NAME` trong file `.env` rồi chạy lại `docker compose up -d`.

## Cấu trúc URL

URL tối đa 2 cấp. Trang danh mục ở cấp 1, trang chi tiết sản phẩm ở cấp 2:

| URL | Trang |
|---|---|
| `/` | Trang chủ |
| `/<slug-danh-mục>` | Trang danh mục, ví dụ `/hoa-tuoi` |
| `/<slug-danh-mục>/<slug-sản-phẩm>` | Trang chi tiết sản phẩm (Ngày 4) |
| `/cart`, `/checkout` | Giỏ hàng, thanh toán (Ngày 4–5) |
| `/search` | Tìm kiếm không phân biệt dấu (Ngày 6) |
| `/order/[mã]` | Trang xác nhận/đơn hàng (Ngày 5) |
| `/faq`, `/about`, `/contact`, `/policy` | Câu hỏi thường gặp, giới thiệu, liên hệ, chính sách (Ngày 9) |
| `/login`, `/admin` | Đăng nhập và trang quản trị — `/admin` là tổng quan (Ngày 9), `/admin/orders`, `/admin/products` (Ngày 7–8) |

URL cũ tiếng Việt (`/gio-hang`, `/thanh-toan`, `/tim-kiem`,
`/don-hang`) chuyển 301 vĩnh viễn sang URL tiếng Anh tương ứng
(quyết định của Henry, Ngày 7). Slug danh mục/sản phẩm lấy từ DB
vẫn giữ tiếng Việt.

Tham số của trang danh mục (kết hợp được, giá trị sai bị bỏ qua):

| Tham số | Giá trị | Ý nghĩa |
|---|---|---|
| `dip` | `sinh-nhat`, `khai-truong`, `chuc-mung`, `tinh-yeu`, `chia-buon`, `tham-benh`, `qua-tang` | Lọc theo dịp |
| `gia` | `duoi-1tr`, `1-2tr`, `tren-2tr` | Lọc theo giá hiện tại (giá giảm nếu có) |
| `sx` | `gia-tang`, `gia-giam` | Sắp xếp theo giá hiện tại |
| `trang` | số nguyên dương | Trang hiện tại (8 sản phẩm/trang) |

### Trang tĩnh và danh mục — quy tắc ưu tiên slug (Ngày 14–15)

Trang tĩnh sống ở slug gốc (`/gioi-thieu`, …) nên danh mục và trang
tĩnh dùng chung một không gian đường dẫn. Hai chiều đều bị chặn lúc
lưu:

- Tạo/sửa **trang tĩnh** có slug trùng slug danh mục → từ chối, báo
  lỗi đúng ô slug (kiểm trong `findSlugClash`, `src/lib/admin/pages.ts`).
- Tạo/sửa **danh mục** có slug trùng slug bất kỳ trang tĩnh nào
  (nháp hay đã xuất bản) → từ chối, báo lỗi đúng ô slug (kiểm trong
  `findPageSlugClash`, `src/lib/admin/categories.ts`).
- **Xuất bản** trang (nút mắt ở bảng trang tĩnh) mà slug trùng slug
  danh mục → từ chối (`setAdminPagePublished` trả `slug-clash`).
- Slug trùng đường dẫn cố định (`RESERVED_SLUGS`: `trang`, `admin`,
  `cart`, `checkout`, `search`, …) bị chặn ở cả hai bên.

Nếu dữ liệu cũ vẫn trùng (tạo trước khi có các chặn này), **trang
tĩnh ĐÃ XUẤT BẢN thắng danh mục ở route gốc**: `[category]/page.tsx`
tra trang tĩnh trước (qua `getPublishedPageBySlugCached`, một query
duy nhất cho cả metadata lẫn render — Ngày 15 B3), có thì render
trang tĩnh, không thì mới render danh mục. Kiểm tra dữ liệu trùng
(chỉ đọc): `npx tsx scripts/check-slug-collisions.ts` (dự kiến 0 cặp).

## Giỏ hàng (Ngày 4)

Giỏ hàng lưu trong cơ sở dữ liệu, nhận diện bằng cookie `cart_token`
(`HttpOnly`, `SameSite=Lax`, `Path=/`, hạn 30 ngày). Chỉ xem trang không
tạo giỏ; giỏ chỉ được tạo khi thêm món lần đầu.

- Trang chi tiết `/<slug-danh-mục>/<slug-sản-phẩm>`: thư viện ảnh, giá
  (giá gốc gạch ngang + "Tiết kiệm" khi có giảm giá), chọn số lượng 1–20,
  "Thêm vào giỏ hàng" (toast + huy hiệu header) và "Mua ngay" (chuyển tới
  `/cart`). Cả hai nút đều là form + Server Action nên dùng được khi
  tắt JavaScript.
- Trang giỏ `/cart`: đổi số lượng, xóa dòng, tạm tính theo giá hiện
  tại trong DB (đổi giá bằng SQL phản ánh ngay). Nút "Tiến hành thanh
  toán" dẫn tới `/checkout` (Ngày 5).
- Mỗi sản phẩm có mã `SKU` (quy tắc: tiền tố danh mục + số thứ tự, vd
  `HT-001`) và cờ `inStock`; hết hàng hiện "Tạm hết hàng" và vô hiệu hóa
  các nút mua (kể cả khi gửi yêu cầu giả).
- Sản phẩm liên quan: tối đa 4, cùng danh mục trước rồi lấy bù từ danh
  mục khác.

Dọn giỏ hết hạn (không có đơn hàng) — chạy định kỳ, vd bằng cron:

```powershell
npm run cleanup:carts
```

Kiểm tra song song (10 lệnh thêm đồng thời rồi thêm 30 nữa, số lượng
kẹp ở 20):

```powershell
npm test
```

## Thanh toán và đơn hàng (Ngày 5)

- Trang `/checkout` (một trang): người đặt, người nhận ("Giống người
  đặt" mặc định bật), khu vực giao hàng, phương thức giao (giao nhanh 2
  giờ / giao trong ngày / hẹn ngày giờ), lời nhắn trên thiệp (tối đa 200
  ký tự), ghi chú (tối đa 300 ký tự), thanh toán COD hoặc chuyển khoản.
  Tắt JavaScript vẫn đặt được (form thường, máy chủ kiểm tra lại toàn bộ).
- Đơn tạo trong một giao dịch DB: giỏ ACTIVE → CONVERTED có điều kiện
  (chặn đặt trùng khi gửi song song), tính lại toàn bộ số tiền từ dữ liệu
  máy chủ, mã đơn 10 ký tự Crockford base32. Trang `/order/[mã]` là
  trang xác nhận kiêm theo dõi đơn (không lập chỉ mục, header
  `Cache-Control: no-store`).
- Chuyển khoản: mã QR VietQR tự dựng tại máy chủ (chuỗi payload EMVCo +
  CRC16), không gọi dịch vụ ngoài. Chỉ hiện lựa chọn "Chuyển khoản" khi
  đã cấu hình đủ `BANK_BIN`, `BANK_NAME`, `BANK_ACCOUNT`,
  `BANK_ACCOUNT_NAME` trong `.env`.
- Các giá trị mặc định tạm (giờ làm việc 07:30–21:00, khung giờ giao,
  thời gian chuẩn bị tối thiểu 120 phút, đặt trước tối đa 30 ngày, 4 khu
  vực mẫu) nằm trong `src/config/delivery.ts` — Henry cần xác nhận hoặc
  sửa trước khi mở bán thật.

### Báo đơn qua Telegram

1. Mở Telegram, nhắn cho `@BotFather`, gửi `/newbot` và làm theo hướng
   dẫn để lấy token.
2. Nhắn một tin bất kỳ cho bot vừa tạo.
3. Mở `https://api.telegram.org/bot<token>/getUpdates` trong trình
   duyệt, tìm `chat.id` trong kết quả.
4. Điền `TELEGRAM_BOT_TOKEN` và `TELEGRAM_CHAT_ID` vào `.env`, chạy lại
   ứng dụng. Thiếu hai biến này thì đơn vẫn tạo bình thường, chỉ không
   gửi báo.

Gửi lại báo cho các đơn chưa được báo (khi Telegram từng lỗi):

```powershell
npm run resend:notifications
```

**Hạn chế của cơ chế claim khi gửi lại (Ngày 9 D9-7):** nút "Gửi lại
thông báo" nhận đơn bằng cách cập nhật có điều kiện (`notifiedAt IS
NULL` → đặt `notifiedAt` = giờ hiện tại) TRƯỚC khi gọi Telegram, để
chống gửi trùng khi bấm đúp. Nếu tiến trình serverless chết đúng giữa
lúc nhận và lúc hoàn tác (khi gửi lỗi), `notifiedAt` vẫn giữ giờ đã
nhận dù chưa gửi gì, và đơn hiển thị "đã gửi" — nút gửi lại biến mất.
Chấp nhận được cho giai đoạn demo; khi gặp trường hợp này, đặt lại
`notifiedAt` về NULL trực tiếp trong DB rồi gửi lại.

## Tìm kiếm và "Xem nhanh" (Ngày 6)

- Tìm kiếm không phân biệt dấu (`/search`): tìm trong tên, SKU, tên
  danh mục và tag; mỗi từ phải xuất hiện dưới dạng chuỗi con (phép AND);
  xếp hạng: tên chứa đủ mọi từ đứng trước, rồi `sortOrder` danh mục,
  rồi `sortOrder` sản phẩm, rồi `id`. Ô tìm trên header kèm gợi ý
  (`/api/search/suggest`, tối đa 5) — tắt JavaScript vẫn tìm được vì
  ô tìm là form GET thường.
- Hàm `vi_unaccent(text)` trong DB (migration `search_unaccent`) dùng
  extension `unaccent` của PostgreSQL để bỏ dấu tiếng Việt (kể cả
  `đ/Đ` → `d`). Với vài trăm sản phẩm không cần chỉ mục; khi quá
  khoảng 2.000 sản phẩm thì thêm chỉ mục trigram (`pg_trgm`) trên biểu
  thức tìm kiếm để giữ tốc độ.
- "Xem nhanh": nút trên thẻ sản phẩm ở trang chủ, danh mục và tìm kiếm
  mở cửa sổ `<dialog>` (tải lười); khối "Những thiết kế đồng điệu" ở
  trang chi tiết giữ nút "Xem chi tiết". Tắt JS thì nút là liên kết
  tới trang chi tiết nên vẫn hoạt động.

## Trang quản trị (Ngày 7)

Đăng nhập bằng **tài khoản + mật khẩu** tại `/login`; quản lý sản
phẩm tại `/admin/products` (danh sách gồm cả sản phẩm đã ẩn, thêm/sửa/
ẩn, tải ảnh lên); quản lý đơn hàng tại `/admin/orders` (Ngày 8: danh
sách theo tab, tìm/lọc, chi tiết, đổi trạng thái, phiếu giao A5) và
tổng quan tại `/admin` (Ngày 9: 5 thẻ số liệu từ DB). Không xóa cứng
sản phẩm (chỉ ẩn).

### Trạng thái đơn hàng (sửa 12 mục verdict Ngày 9, mục 6)

Luồng chính: NEW ("Đã tiếp nhận") → CONFIRMED ("Đã xác nhận") →
DELIVERING ("Đang giao") → COMPLETED ("Đã giao"); CANCELLED ("Đã hủy")
từ NEW/CONFIRMED/DELIVERING (cần lý do). **PREPARING ("Đang chuẩn
bị") là trạng thái dự trữ trong enum, hiện không dùng trong luồng**:
không có bước chuyển nào vào/ra, không có tab riêng, không tính vào
"Cần xử lý" cũng không tính vào dashboard — đơn ở trạng thái này chỉ
thấy trong tab "Tất cả". Muốn dùng thì phải thêm vào pending ở cả
`src/lib/admin/orders.ts` lẫn `src/lib/admin/dashboard.ts`, đồng thời
thêm tab + bước chuyển.

```powershell
# Tạo hash mật khẩu (mật khẩu đọc từ stdin, không qua tham số dòng lệnh)
echo -n '<mật khẩu>' | npx tsx scripts/hash-admin-password.ts
```

Điền vào `.env` (xem `.env.example`):

- `ADMIN_USERNAME` — mặc định `admin` khi không đặt.
- `ADMIN_PASSWORD_HASH` — dạng `scrypt$<saltHex>$<hashHex>` do script
  trên in ra. Thiếu hoặc sai định dạng thì mọi `/admin/*` và `/login`
  trả **503** "Chưa cấu hình quản trị".
- `ADMIN_COOKIE_SECURE=false` — chỉ để thử qua HTTP; **không tắt trên
  VPS thật** (mặc định `Secure` khi `NODE_ENV=production`).

Phiên đăng nhập: cookie `admin_session` (`HttpOnly`, `SameSite=Strict`,
`Path=/`), hết hạn tuyệt đối 12 giờ; DB chỉ lưu hash sha256 của token.
Giới hạn thử sai: quá 5 lần sai trong 15 phút theo IP, hoặc 20 lần sai
toàn hệ thống, thì trả 429. IP lấy từ header `X-Forwarded-For` do
reverse proxy đặt — chỉ tin `TRUSTED_PROXY_HOPS` phần tử CUỐI của
danh sách (mặc định 1, đúng cho Vercel và nginx/Caddy 1 proxy); các
phần tử đầu do client tự đặt được nên không tin. Thiếu header thì
dự phòng `X-Real-IP`, không có thì "unknown". Khi chạy sau Caddy/
Nginx phải chắc proxy chuyển tiếp header này, nếu không mọi lần thử
sẽ tính chung một IP. `TRUSTED_PROXY_HOPS` đặt SAI (lớn hơn số proxy
đáng tin thật sự) thì lại tin IP do client đặt — kẻ tấn công đổi
header mỗi lần là né được giới hạn 5 lần/IP. Hệ quả của giới hạn
toàn hệ thống (chấp nhận, chỉ ghi chú): kẻ tấn công cố tình đăng
nhập sai 20 lần cũng khóa được Henry tối đa 15 phút.

### Ảnh tải lên (Ngày 11 B1)

- Mọi chỗ tải ảnh (ảnh sản phẩm, logo, favicon) đều qua một module
  duy nhất `src/lib/storage.ts` — giao diện `saveImage` /
  `deleteImage`; URL lưu/trả về luôn TUYỆT ĐỐI (đường dẫn tương đối
  được gắn domain shop, URL đã có domain giữ nguyên, không gắn 2
  lần — hàm `toAbsoluteImageUrl`).
- Hai adapter qua cùng giao diện, chọn theo biến môi trường: có
  `BLOB_READ_WRITE_TOKEN` thì dùng **Vercel Blob** (production trên
  Vercel — Henry tạo store trong Vercel dashboard, Vercel tự thêm
  token vào env vars), không thì dùng **đĩa** (thư mục
  `public/uploads` trong source — local và sau này trên VPS, nơi ổ
  đĩa bền). Chưa có token trên Vercel thì upload lỗi ghi đĩa với
  thông báo rõ ràng, không mất lặng.
- Mọi chỗ tải ảnh (ảnh sản phẩm, logo, favicon) đều qua một module
  duy nhất `src/lib/storage.ts` — giao diện `saveImage` /
  `deleteImage`; URL lưu/trả về luôn TUYỆT ĐỐI (đường dẫn tương đối
  được gắn domain shop, URL đã có domain giữ nguyên, không gắn 2
  lần — hàm `toAbsoluteImageUrl`).
- Hai adapter qua cùng giao diện, chọn theo biến môi trường: có
  `BLOB_READ_WRITE_TOKEN` thì dùng **Vercel Blob** (production trên
  Vercel — Henry tạo store trong Vercel dashboard, Vercel tự thêm
  token vào env vars), không thì dùng **đĩa** (thư mục
  `public/uploads` trong source — local và sau này trên VPS, nơi ổ
  đĩa bền). Chưa có token trên Vercel thì upload lỗi ghi đĩa với
  thông báo rõ ràng, không mất lặng.
- Tải lên qua `POST /api/admin/upload` (ảnh sản phẩm: chỉ
  JPEG/PNG/WebP theo magic bytes, ≤ 2 MB/ảnh, ≤ 6 ảnh/sản phẩm, mỗi
  chiều ≤ 6000 px — giới hạn Ngày 17 S5; KHÔNG nhận SVG) và
  `POST /api/admin/settings/upload` (logo ≤ 1 MB, favicon ≤ 256 KB;
  nhận thêm SVG tĩnh — SVG chứa mã bị từ chối vì phục vụ cùng
  origin với shop). Tên file do máy chủ sinh (`<12 ký tự đầu
  sha256>.<ext>`), lưu ở `UPLOAD_DIR` (mặc định
  `./public/uploads`, tự tạo; file ảnh không commit lên Git — chỉ
  giữ thư mục trống qua `.gitkeep`). Ảnh đĩa phục vụ ở
  `/uploads/<tên>` (header `immutable`, `nosniff`); ảnh Blob phục
  vụ thẳng từ CDN của Vercel.
- Ảnh không qua xử lý `sharp` (chưa có trong bản build): lưu nguyên
  file đã kiểm, không xoay theo EXIF, không bỏ metadata.
- Dọn file mồ côi (không sản phẩm nào dùng, cũ hơn 24 giờ):
  `npx tsx scripts/prune-uploads.ts` (chỉ liệt kê) hoặc thêm
  `--delete` để xóa thật.

**Volume trên VPS (Ngày 10, cập nhật Ngày 11):** ảnh tải lên phải
nằm ngoài image Docker (volume) và ghi được bởi user không phải
root của container — vd trong `docker-compose.yml` thêm:

```yaml
volumes:
  - uploads:/app/public/uploads
```

(kèm `UPLOAD_DIR=/app/public/uploads`). `Dockerfile` /
`docker-compose.yml` hiện chưa có volume uploads — thêm khi chuyển
sang VPS (quyết cùng Henry). **Trên Vercel dùng Vercel Blob**
(đã có adapter từ Ngày 11), không dùng đĩa.

### Dọn dữ liệu test khỏi production (Ngày 11 A2)

`npx tsx scripts/clean-production.ts --orders=CODE1,CODE2 --skus=SKU1`
— chạy tay, KHÔNG chạy trong build. Mặc định chỉ liệt kê
(dry-run); thêm `--confirm` mới xóa thật, trong một transaction.
Chỉ xóa đơn có tên người đặt bắt đầu `[TEST]` hoặc mã trong
`--orders`, và sản phẩm có SKU trong `--skus`. Từ chối khi > 20
đơn khớp, hoặc có đơn COMPLETED+PAID mà thiếu `--allow-paid`.
Production (DATABASE_URL không phải localhost) yêu cầu thêm
`--i-know-this-is-production`. Xóa thật yêu cầu thêm
`--snapshot=<vị trí/tên snapshot>` — snapshot phải chụp TRƯỚC
bằng `pg_dump` hoặc snapshot của nhà cung cấp (máy này không có
quyền pg_dump production). Sản phẩm còn dòng đơn thì giữ lại và
báo rõ. Production hiện có 0 đơn, 20 sản phẩm, không có đơn/sản
phẩm test — chưa có gì để xóa.

### Cài đặt shop (Ngày 11 B2/B3)

Tên website, slogan, logo, favicon (trang `/admin/settings/general`)
và hotline, Zalo, email, địa chỉ, giờ mở cửa, mạng xã hội (trang
`/admin/settings/contact`) lưu trong bảng `site_settings`
(key-value `"nhóm.trường"`), đọc qua `getSettings()` (cache theo
tag `site-settings`; lưu xong revalidate để mặt shop cập nhật
ngay). Chưa có dòng nào thì dùng đúng chữ đang hiển thị trên shop
(mặc định trong `src/lib/settings.ts`); seed chỉ ghi mặc định khi
bảng trống, không ghi đè dữ liệu Henry đã nhập. Mọi lần đổi khóa
ghi vào `settings_audit` (giá trị cũ/mới, ai, lúc nào). Mặt shop
(header/footer/title/favicon/hotline/Zalo/địa chỉ/giờ mở cửa/trang
Liên hệ) đọc từ cài đặt; trường trống thì ẩn dòng đó, không hiện
"Đang cập nhật." từng dòng. JSON-LD, sitemap, robots và canonical
vẫn lấy từ env (`SITE_URL`), không đổi. Ngân hàng & QR, Khu vực &
phí, Telegram đã có trang quản trị riêng từ Ngày 12
(`/admin/settings/bank`, `/admin/shipping-zones`,
`/admin/settings/telegram`).

## Chạy bản standalone (không dùng Docker)

Sau `npm run build`, Next tạo thư mục `.next/standalone/` chứa máy chủ
độc lập. Script `postbuild` tự xóa `.next/standalone/.env*` (file này có
thể chứa mật khẩu DB thật) nên không bao giờ chạy máy chủ bằng file đó.
Chạy bằng biến môi trường từ `.env` của dự án:

```powershell
node --env-file=.env .next/standalone/server.js
```

(Ngày 10: chạy trên VPS theo cách này, xem thêm hướng dẫn triển khai.)

## Triển khai production (Vercel) và migration (Ngày 9 D9-1)

Quy trình đưa migration lên production từ nay: build trên Vercel chạy
`prisma generate && prisma migrate deploy && prisma db seed && next
build` — migration áp tự động trong lúc build (build lỗi thì deploy
không lên). Sau mỗi lần deploy, kiểm chứng bằng: (1) deployment
Vercel báo Ready cho đúng commit; (2) `prisma migrate status` với DB
production (chỉ đọc) để xác nhận mọi migration đã áp; (3) kiểm live
bằng GET (trang chủ, chi tiết SP, giỏ, checkout, `/order/KHONGTONTAI`
→ 404 + đúng tiêu đề, `/admin/orders` khi chưa đăng nhập → 307
`/login`). Không tạo đơn test trên production.

## Seed và dữ liệu (Ngày 10 D10-6)

**Seed chỉ tạo mới, không ghi đè.** `prisma/seed.ts` dùng `upsert` với
`update: {}` cho danh mục, sản phẩm và khu vực giao — chạy lại seed là
no-op đối với dữ liệu đã có. Build trên Vercel chạy `prisma db seed`
mỗi lần deploy nên seed chạy lại thường xuyên, nhưng không động vào
dữ liệu thật. (Trước đây `update:` ghi đầy đủ nên mỗi lần build lại
ghi đè tên/giá/giá khuyến mãi/ảnh/tag/thứ tự/SKU/tình trạng còn hàng
mà Henry đã sửa trong trang quản trị — đã sửa ở mục 1 verdict Ngày 9.)

**Seed không hồi sinh dữ liệu đã xóa (mục 1 verdict Ngày 10).**
Upsert vẫn TẠO LẠI dòng đã bị xóa dù `update: {}` — Henry xóa sản
phẩm hay khu vực demo trong admin thì lần deploy sau nó mọc lại.
Nên `prisma/seed.ts` tự chặn: đếm 3 bảng danh mục/sản phẩm/khu vực
trước khi seed; chỉ seed khi CẢ 3 bảng đều trống, còn không thì
thoát ngay (in log "DB đã có dữ liệu … — bỏ qua seed") và không tạo
lại gì cả. Logic chặn là hàm thuần `shouldSeed` trong
`src/lib/seed-guard.ts` (có unit test). Muốn seed lại thật sự (vd
dựng lại DB sau khi xóa nhầm): chạy tay
`npm run db:seed -- -- --force` — cần 2 dấu `--` (npm ăn 1, prisma
ăn 1, còn `--force` chuyển cho script); gọi trực tiếp thì
`npx prisma db seed -- --force`. Cờ `--force` bỏ qua chặn.

**A3 (Ngày 11): `--force` trên production bị từ chối trừ khi có
thêm `--i-know-this-is-production`** — production nhận diện qua
host của `DATABASE_URL` (không phải localhost). Seed cài đặt mặc
định (12 khóa `site_settings`) chạy độc lập với chặn trên: chỉ ghi
khi bảng trống, không ghi đè dữ liệu Henry đã nhập.

- **Muốn đổi sản phẩm/danh mục/khu vực đang chạy thì sửa trong trang
  quản trị, không sửa seed** — sửa seed rồi chạy lại sẽ không áp lên
  production nữa. Đổi lớn, đổi hàng loạt thì làm bằng migration.
- **Seed chỉ để dựng DB trống.** Lần khởi tạo đầu cần chạy seed để có
  dữ liệu gốc (4 danh mục, 20 sản phẩm, 4 khu vực); DB đã có dữ liệu
  thì không cần chạy seed nữa.
- **Cách kiểm seed không ghi đè dữ liệu thật:** sửa tay tên/giá một
  sản phẩm (hoặc phí một khu vực) trong DB rồi chạy `npm run db:seed`,
  kiểm lại thấy giữ nguyên giá trị vừa sửa — đã kiểm trực tiếp khi
  sửa mục 1 (đổi SP 1 thành tên/giá khác, chạy seed, vẫn giữ nguyên,
  sau đó khôi phục đúng giá gốc).

**Trạng thái 24/11 ~21:03 (ĐÃ XÁC MINH — không còn bị chặn):** redeploy
an toàn cùng commit 821f3a7 lên Vercel xong, deployment
`DdeCACjzUXVph3EJyz5XzSJnuary`, trạng thái Ready/Production lúc
21:03:47. Log build ghi nguyên văn: lệnh build `prisma generate &&
prisma migrate deploy && prisma db seed && next build`; đã kết nối
Neon database "neondb"; `6 migrations found in prisma/migrations`;
`No pending migrations to apply.` — cả 6 migration đã áp trên
production, gồm `20261123210000_admin` (Ngày 7) và
`20261124144500_order_management` (Ngày 8). Seed cũng chạy xong (4
danh mục, 20 sản phẩm, 4 khu vực giao). Kết luận: `DATABASE_URL` trên
production còn nguyên — sự kiện "edited" lúc ~20:37 chỉ là thao tác
mở form rồi hủy, không thay đổi giá trị — và không cần Henry đặt lại
từ Neon nữa. Kiểm live bằng GET sau redeploy cũng đạt (xem báo cáo
Ngày 9, mục D9-1).

## Thông tin liên hệ

Hotline, Zalo, địa chỉ và giờ mở cửa đọc từ file `.env`, đổi không cần sửa code:

- `HOTLINE` — số điện thoại hiển thị và liên kết `tel:`.
- `ZALO_PHONE` — số Zalo (mặc định theo `HOTLINE` nếu để trống).
- `SHOP_ADDRESS` — địa chỉ cửa hàng hiển thị ở footer.
- `OPEN_HOURS` — giờ mở cửa hiển thị ở footer.

Sau khi sửa `.env`, chạy lại để áp dụng:

```powershell
docker compose up -d
```

## Xử lý sự cố

- Docker Desktop chưa chạy: mở Docker Desktop rồi chạy lại lệnh.
- Trùng cổng 3000 hoặc 5432: đổi `APP_PORT` hoặc `DB_PORT` trong file `.env`.
- Lỗi xuống dòng CRLF: file đã ép LF bằng `.gitattributes`; nếu Git báo khác, kiểm tra lại cấu hình Git `core.autocrlf`.
