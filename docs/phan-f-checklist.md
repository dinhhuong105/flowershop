# Checklist Phần F — bật sao lưu tự động trên live (Henry làm)

> Sao lưu live (mục A) đang CHƯA KIỂM vòng làm việc thứ mười sáu liên
> tiếp (tính đến Ngày 50, 04/12/2026) — production hiện chưa có bản
> sao lưu nào chạy được. Xong checklist này thì báo Pi Em để chạy diễn
> tập khôi phục từ bản live đầu tiên trong một phiên.
>
> **Không dán khóa/mật khẩu vào chat hay file.** `BACKUP_ENCRYPTION_KEY`
> và `CRON_SECRET` chỉ đi qua biến môi trường / password manager.

## Bước 1 — Tạo khóa sao lưu (máy của Henry)

- Mở password manager, tạo một mục mới tên `flowershop BACKUP_ENCRYPTION_KEY`.
- Tạo khóa: 32 byte ngẫu nhiên, dạng base64 (ví dụ bằng trình tạo mật khẩu
  của password manager, hoặc trên máy có Node: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`).
- **Lưu khóa vào password manager ngay.** Mất khóa = mất mọi bản sao lưu
  (không khôi phục được bản nào, kể cả bản đã tải về).
- Tạo thêm một chuỗi ngẫu nhiên dài khác làm `CRON_SECRET` (bất kỳ chuỗi
  khó đoán nào, lưu vào password manager luôn).

## Bước 2 — Đặt 2 biến môi trường trên Vercel (Production)

- Mở Vercel Dashboard → project `flowershop-steel` → Settings →
  Environment Variables.
- Thêm `CRON_SECRET` = chuỗi ở Bước 1, chọn môi trường **Production**.
- Thêm `BACKUP_ENCRYPTION_KEY` = khóa ở Bước 1, chọn môi trường
  **Production**.
- Kiểm: hai biến đều có scope Production (không chỉ Preview/Development).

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
- `GET /api/cron/daily` **kèm đúng secret** → **200** `{"ok":true}`.
- **503** nghĩa là `CRON_SECRET` chưa đặt trên server (thiếu biến môi
  trường) — kiểm lại Bước 2 rồi redeploy.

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
curl -H "Authorization: Bearer $CRON_SECRET" https://flowershop-steel.vercel.app/api/cron/daily
```

Kết quả cần thấy là `{"ok":true}`, sau đó `/api/health/backup` cũng
trả `{"ok":true}`.

## Bước 5 — Diễn tập khôi phục (Pi Em làm, sau khi Bước 4 đạt)

- Henry tải **một** bản sao lưu đầu tiên từ trang quản trị
  (`/admin` → mục sao lưu → "Tải bản sao lưu") và gửi file cho Pi Em
  (hoặc để Pi Em tự tải bằng tài khoản quản trị).
- **Lúc tải, Henry đọc số live hiện trên trang quản trị** (số sản phẩm /
  số đơn / số danh mục) và báo cho Pi Em cùng file — Pi Em truyền các
  số này vào script để đối chiếu.
- Pi Em chạy diễn tập khôi phục bằng script (đã sửa Ngày 50):

```bash
# BACKUP_ENCRYPTION_KEY lấy từ password manager của Henry, chỉ đi qua biến môi trường:
BACKUP_ENCRYPTION_KEY='<khóa ở Bước 1>' bash scripts/restore-drill.sh <file-ban-sao-luu-live.bin> \
  --expect-products <số SP live lúc tải> --expect-orders <số đơn live lúc tải> --expect-categories <số danh mục live lúc tải>
```

- Script khôi phục vào DB trống riêng (không đụng DB chính), đối chiếu
  số sản phẩm / đơn / danh mục với **header của chính bản sao lưu** và
  với **số live Henry đọc lúc tải**, in PASS/FAIL. Xong thì xóa DB tạm
  và file đã tải.
- **Cách đưa khóa an toàn cho người diễn tập:** Henry mở password
  manager, copy khóa và dán **trực tiếp vào lệnh đang chạy trên máy của
  mình** (như mẫu trên) hoặc đọc cho Pi Em qua kênh riêng — không dán
  khóa vào chat, file, hay email. Khóa chỉ sống trong biến môi trường
  của đúng phiên chạy đó.
- **Đính chính (Ngày 50):** câu "script đã sẵn từ Ngày 37" trong các
  báo cáo cũ là **sai** — script trước Ngày 50 ghi cứng kỳ vọng
  21 sản phẩm / 3 đơn / 4 danh mục, nên với bản live có số khác nó sẽ
  báo FAIL dù khôi phục đúng (hoặc PASS giả nếu trùng số). Script chỉ
  sẵn sàng cho bản live **sau khi sửa ở Ngày 50** (đối chiếu header +
  số live truyền qua tham số).
- Khi diễn tập đạt, mục A mới được ghi ĐÃ KIỂM — lúc đó mới được
  quyết định go-live, bật lập chỉ mục và bật chuyển khoản.
