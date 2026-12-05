# Checklist Phần F — bật sao lưu tự động trên live (Henry làm)

> Sao lưu live (mục A) đang CHƯA KIỂM vòng làm việc thứ mười bảy liên
> tiếp (tính đến Ngày 51, 05/12/2026) — production hiện chưa có bản
> sao lưu nào chạy được. Xong checklist này thì báo Pi Em để chạy diễn
> tập khôi phục từ bản live đầu tiên trong một phiên.
>
> **Đính chính (Ngày 51, verdict Ngày 50 của Claude):** sao lưu KHÔNG
> chạy được nếu Production chỉ có `CRON_SECRET` và
> `BACKUP_ENCRYPTION_KEY` — hàm `getBackupKey()`
> (`src/lib/backup/index.ts`) bắt buộc có thêm `AUTH_ENCRYPTION_KEY`
> hợp lệ và khác khóa sao lưu. Đây nhiều khả năng là lý do cron đêm
> 04/12→05/12 không tạo được bản nào dù `CRON_SECRET` đã đặt đúng.
> Henry đang xoay lại cả ba khóa (làm mất 2 khóa tạo ngày 04/12 —
> xoay khóa lúc này không mất gì vì chưa có bản sao lưu nào).
>
> **Không dán khóa/mật khẩu vào chat hay file.**
> `BACKUP_ENCRYPTION_KEY`, `AUTH_ENCRYPTION_KEY` và `CRON_SECRET`
> chỉ đi qua biến môi trường / password manager.

## Bước 1 — Tạo 3 khóa (máy của Henry)

- Mở password manager, tạo một mục mới tên `flowershop BACKUP_ENCRYPTION_KEY`.
- Tạo khóa sao lưu: 32 byte ngẫu nhiên, dạng base64 (bằng lệnh
  `openssl rand -base64 32` trên máy có OpenSSL, hoặc trên máy có
  Node: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`,
  hoặc bằng trình tạo mật khẩu của password manager).
- Tạo khóa AUTH: **một giá trị khác**, cũng 32 byte base64 bằng cùng
  lệnh trên — `AUTH_ENCRYPTION_KEY` **phải khác**
  `BACKUP_ENCRYPTION_KEY` (sao lưu từ chối chạy nếu hai khóa trùng
  nhau, hoặc nếu thiếu/sai khóa AUTH).
- Tạo thêm một chuỗi ngẫu nhiên dài khác làm `CRON_SECRET` (bất kỳ chuỗi
  khó đoán nào, lưu vào password manager luôn).
- **Lưu cả ba khóa vào password manager ngay.** Mất khóa sao lưu = mất
  mọi bản sao lưu (không khôi phục được bản nào, kể cả bản đã tải về).

## Bước 2 — Đặt 3 biến môi trường trên Vercel (Production)

- Mở Vercel Dashboard → project `flowershop-steel` → Settings →
  Environment Variables.
- Thêm `CRON_SECRET` = chuỗi ở Bước 1, chọn môi trường **Production**.
- Thêm `BACKUP_ENCRYPTION_KEY` = khóa sao lưu ở Bước 1, chọn môi trường
  **Production**.
- Thêm `AUTH_ENCRYPTION_KEY` = khóa AUTH ở Bước 1, chọn môi trường
  **Production** (khác khóa sao lưu — sao lưu không chạy nếu thiếu
  biến này hoặc nếu nó trùng khóa sao lưu).
- **Lưu ý 2FA (verdict Ngày 51):** khóa AUTH còn mã hóa bí mật 2FA.
  Nếu biến này **chưa từng có** trên Production thì cứ thêm mới. Nếu
  biến **đã có sẵn và 2FA đang bật** thì **đừng ghi đè ngay** — thay
  khóa làm mã 6 số hết dùng được (chỉ còn mã khôi phục hoặc cờ thoát
  hiểm): tắt 2FA trước, thay khóa, redeploy, rồi bật lại 2FA. Nếu biến
  đã có sẵn và hợp lệ mà sao lưu vẫn lỗi thì nguyên nhân không phải
  thiếu khóa AUTH — xem "lần thử gần nhất" ở `/admin/settings/backup`
  và kết quả `curl -i`.
- Kiểm: ba biến đều có scope Production (không chỉ Preview/Development).

## Bước 3 — Redeploy

- Deployments → deployment mới nhất → ⋯ → **Redeploy** (hoặc đẩy một
  commit bất kỳ lên main).
- Đợi deployment mới chạy xong (trạng thái Ready).

## Bước 4 — 3 lệnh kiểm (chạy ở máy Henry, hoặc nhờ Pi Em chạy)

**Giờ cron đúng:** cron `0 19 * * *` trong `vercel.json` là giờ **UTC**,
tức khoảng **02:00–02:59 giờ VN** mỗi đêm — KHÔNG phải 19:00 giờ VN.
Gói Hobby chỉ bảo đảm cron chạy trong khung một giờ đó, nên lần sao lưu
đầu tiên có thể rơi vào bất kỳ lúc nào trong khung 02:00–02:59 giờ VN.

**Mã trả về đúng:**

- `GET /api/cron/daily` **không kèm secret** → **401** sau khi đã cấu
  hình đúng (chứng tỏ secret đã đặt, route cron đang sống) — không bao
  giờ trả 200 khi không có secret.
- `GET /api/cron/daily` **kèm đúng secret** → **200** với
  `backup.status` là `"ok"` (xem bảng dưới).
- **503** nghĩa là thiếu biến môi trường — xem mã lỗi trong thân trả
  về: `missing-secret-env` = thiếu `CRON_SECRET`,
  `missing-backup-key` = thiếu `BACKUP_ENCRYPTION_KEY`,
  `missing-blob-token` = thiếu `BLOB_READ_WRITE_TOKEN`. Kiểm lại
  Bước 2 rồi redeploy. (Thiếu/sai `AUTH_ENCRYPTION_KEY` không ra
  503 — nó làm lần sao lưu lỗi giữa chừng, xem dòng 500 dưới.)

```bash
# 1. Cron sao lưu không còn 503 (401 là ĐÚNG khi không kèm secret — nghĩa là secret đã đặt):
curl -s -o /dev/null -w "cron %{http_code}\n" https://flowershop-steel.vercel.app/api/cron/daily
# 2. Sức khỏe sao lưu phải trả {"ok":true} (sau lần chạy cron thành công đầu tiên — lần đầu có thể đợi tới khung 02:00–02:59 giờ VN đêm sau redeploy):
curl -s https://flowershop-steel.vercel.app/api/health/backup
# 3. Kiểm trong trang quản trị: /admin → mục sao lưu phải hiện "lần sao lưu gần nhất" (không còn cảnh báo "chưa từng sao lưu thành công").
```

- Nếu cron vẫn 503 sau redeploy: kiểm lại biến `CRON_SECRET` có đúng
  scope Production không, rồi redeploy lại một lần nữa.

**Chạy tay ngay, không chờ tới 02:00 giờ VN:** sau khi redeploy xong,
Henry có thể kích hoạt một lần sao lưu ngay bằng lệnh dưới đây trên máy
của mình. Lệnh hỏi secret rồi mới chạy (`read -rs` ẩn ký tự gõ vào —
**không dán secret vào chat**, chỉ gõ khi lệnh đang chờ nhập):

```bash
read -rs CRON_SECRET
curl -i -H "Authorization: Bearer $CRON_SECRET" https://flowershop-steel.vercel.app/api/cron/daily
```

**Bảng kết quả lệnh chạy tay** (đọc mã HTTP + thân trả về):

| Kết quả | Ý nghĩa |
|---|---|
| **200**, `backup.status` là `"ok"` | **Đạt.** Kiểm tiếp `/api/health/backup` — phải trả `{"ok":true}`. |
| **500**, `backup-failed` | Sao lưu lỗi. Xem log Vercel, dòng `[cron:daily] Sao lưu lỗi:` — kiểm khóa (`BACKUP_ENCRYPTION_KEY` / `AUTH_ENCRYPTION_KEY` có đúng, khác nhau, đủ 32 byte base64 không — thiếu/sai khóa AUTH cũng ra lỗi này, không ra 503) và Blob store (`BLOB_READ_WRITE_TOKEN` có đúng không). |
| **503**, `missing-backup-key` hoặc `missing-blob-token` | Thiếu biến tương ứng trên Production (`BACKUP_ENCRYPTION_KEY` / `BLOB_READ_WRITE_TOKEN`) — kiểm lại Bước 2 rồi redeploy. (Thiếu/sai `AUTH_ENCRYPTION_KEY` không ra 503 — nó làm lần sao lưu lỗi giữa chừng, xem dòng 500 trên.) |
| **401** | Secret gõ vào không khớp với `CRON_SECRET` trên server, hoặc chưa redeploy sau khi đặt biến. |

Kết quả cần thấy là `200` với `backup.status` là `"ok"`, sau đó
`/api/health/backup` cũng trả `{"ok":true}`.

## Bước 5 — Diễn tập khôi phục (Pi Em làm, sau khi Bước 4 đạt)

- Henry tải **một** bản sao lưu đầu tiên từ trang quản trị
  (`/admin` → mục sao lưu → "Tải bản sao lưu") và gửi file cho Pi Em
  (hoặc để Pi Em tự tải bằng tài khoản quản trị).
- **Lúc tải, Henry đọc ba số live và báo cho Pi Em cùng file** — Pi Em
  truyền các số này vào script để đối chiếu (`--expect-*`). **Trang
  Sao lưu không hiện ba số này**, lấy ở:
  - Số sản phẩm: `/admin/products` (xem tổng số dòng, không bật bộ lọc).
  - Số danh mục: `/admin/categories` (xem tổng số dòng, không bật bộ lọc).
  - Số đơn: `/admin/orders`, tab **"Tất cả"** (không bật bộ lọc).
  - **Không sửa dữ liệu** (thêm/xóa/sửa sản phẩm, đơn, danh mục) giữa
    lúc đọc số và lúc tải bản sao lưu — số đọc và số trong bản sao lưu
    phải là cùng một thời điểm, nếu không diễn tập sẽ FAIL oan.
- **Diễn tập chạy ở máy nào (chốt Ngày 51):** script cần repo, Postgres
  và sudo nên **chạy trên máy ảo (VM) của Pi Em**, không chạy trên máy
  của Henry. Vì vậy Henry phải **đồng ý rõ** việc đưa khóa và dữ liệu
  khách (bản sao lưu live) lên VM của Pi Em cho đúng lần diễn tập này.
  Khóa chỉ đi qua **biến môi trường nhập bằng `read -rs`** trong phiên
  chạy diễn tập — **không qua chat, file hay email**. Xong diễn tập thì
  **xóa file bản sao lưu đã tải và DB tạm** trên VM.
- Pi Em chạy diễn tập khôi phục bằng script (đã sửa Ngày 50). Diễn tập
  cần **cả hai khóa Production** trong biến môi trường (vì hàm
  `getBackupKey()` từ chối chạy nếu thiếu/sai `AUTH_ENCRYPTION_KEY`
  hoặc nếu nó trùng khóa sao lưu):

```bash
# Hai khóa nhập bằng read -rs trong phiên chạy (không dán vào chat/file/email):
read -rs BACKUP_ENCRYPTION_KEY
read -rs AUTH_ENCRYPTION_KEY
BACKUP_ENCRYPTION_KEY="$BACKUP_ENCRYPTION_KEY" AUTH_ENCRYPTION_KEY="$AUTH_ENCRYPTION_KEY" bash scripts/restore-drill.sh <file-ban-sao-luu-live.bin> \
  --expect-products <số SP live lúc tải> --expect-orders <số đơn live lúc tải> --expect-categories <số danh mục live lúc tải>
```

- Script khôi phục vào DB trống riêng (không đụng DB chính), đối chiếu
  số sản phẩm / đơn / danh mục với **header của chính bản sao lưu** và
  với **số live Henry đọc lúc tải**, in PASS/FAIL. Xong thì xóa DB tạm
  và file đã tải.
- **Cách đưa khóa an toàn cho người diễn tập:** khóa chỉ đi qua biến
  môi trường nhập bằng `read -rs` trong đúng phiên chạy diễn tập (như
  mẫu trên) — không dán khóa vào chat, file, hay email. Khóa chỉ sống
  trong biến môi trường của đúng phiên chạy đó, và file + DB tạm bị xóa
  sau khi diễn tập xong.
- **Đính chính (Ngày 50):** câu "script đã sẵn từ Ngày 37" trong các
  báo cáo cũ là **sai** — script trước Ngày 50 ghi cứng kỳ vọng
  21 sản phẩm / 3 đơn / 4 danh mục, nên với bản live có số khác nó sẽ
  báo FAIL dù khôi phục đúng (hoặc PASS giả nếu trùng số). Script chỉ
  sẵn sàng cho bản live **sau khi sửa ở Ngày 50** (đối chiếu header +
  số live truyền qua tham số).
- Khi diễn tập đạt, mục A mới được ghi ĐÃ KIỂM — lúc đó mới được
  quyết định go-live, bật lập chỉ mục và bật chuyển khoản.
