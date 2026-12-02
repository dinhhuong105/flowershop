# Checklist Phần F — bật sao lưu tự động trên live (Henry làm)

> Sao lưu live (mục A) đang CHƯA KIỂM ngày thứ ba — production hiện chưa có
> bản sao lưu nào chạy được. Xong checklist này thì báo Pi Em để chạy diễn
> tập khôi phục từ bản live đầu tiên trong một phiên.
>
> **Không dán khóa/mật khẩu vào chat hay file.** `BACKUP_ENCRYPTION_KEY`
> chỉ đi qua biến môi trường / password manager.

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

```bash
# 1. Cron sao lưu phải hết 503 (200 khi chạy thật, hoặc 401 nếu sai secret — đều không còn là 503):
curl -s -o /dev/null -w "cron %{http_code}\n" https://flowershop-steel.vercel.app/api/cron/daily
# 2. Sức khỏe sao lưu phải trả {"ok":true} (sau lần chạy cron thành công đầu tiên, có thể đợi tới 19:00 giờ VN — giờ chạy cron hằng ngày):
curl -s https://flowershop-steel.vercel.app/api/health/backup
# 3. Kiểm trong trang quản trị: /admin → mục sao lưu phải hiện "lần sao lưu gần nhất" (không còn cảnh báo "chưa từng sao lưu thành công").
```

- Nếu cron vẫn 503 sau redeploy: kiểm lại biến `CRON_SECRET` có đúng
  scope Production không, rồi redeploy lại một lần nữa.

## Bước 5 — Diễn tập khôi phục (Pi Em làm, sau khi Bước 4 đạt)

- Henry tải **một** bản sao lưu đầu tiên từ trang quản trị
  (`/admin` → mục sao lưu → "Tải bản sao lưu") và gửi file cho Pi Em
  (hoặc để Pi Em tự tải bằng tài khoản quản trị).
- Pi Em chạy diễn tập khôi phục bằng script có sẵn:

```bash
# BACKUP_ENCRYPTION_KEY lấy từ password manager của Henry, chỉ đi qua biến môi trường:
BACKUP_ENCRYPTION_KEY='<khóa ở Bước 1>' bash scripts/restore-drill.sh <file-ban-sao-luu-live.bin>
```

- Script khôi phục vào DB trống riêng (không đụng DB chính), đối chiếu
  số sản phẩm / đơn / danh mục với bản live, in PASS/FAIL. Xong thì
  xóa DB tạm và file đã tải.
- Khi diễn tập đạt, mục A mới được ghi ĐÃ KIỂM — lúc đó mới được
  quyết định go-live, bật lập chỉ mục và bật chuyển khoản.
