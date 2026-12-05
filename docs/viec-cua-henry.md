# Việc của Henry — danh sách việc còn lại để mở bán

> Trang này (Ngày 50) **thay bảng sẵn sàng dữ liệu cũ từ 29/11/2026**
> trong `docs/go-live-checklist.md` — bảng đó đã lỗi thời, đừng dùng nữa.
>
> **Nguồn trạng thái mới nhất là trang `/admin/readiness` trên live**
> (đăng nhập admin → "Sẵn sàng chạy thật"): trang đó đọc đúng dữ liệu
> live hiện tại, không hiện giá trị bí mật. Bảng dưới đây chỉ là ảnh
> chụp trạng thái mới nhất mà team biết, kèm ngày + nguồn cho từng dòng
> — nếu số trên trang `/admin/readiness` khác bảng này thì tin trang đó.
>
> Thứ tự làm theo số thứ tự. Mục A (Phần F) chặn go-live, bật lập chỉ
> mục và bật chuyển khoản.

## 1. Phần F — bật sao lưu tự động (chặn go-live)

| Hạng mục | Trạng thái mới nhất đã biết |
|---|---|
| Mục `/admin/readiness` | `auto-backup` — "Sao lưu tự động" |
| Trạng thái | **CHƯA** — live `GET /api/cron/daily` → 401 (`bad-secret`, secret đã đặt — kiểm 07:45 05/12/2026, Ngày 50 §10.12), `/api/health/backup` → 503 (chưa có bản sao lưu nào). **Thiếu `AUTH_ENCRYPTION_KEY`**: sao lưu không chạy được nếu Production chỉ có `CRON_SECRET` + `BACKUP_ENCRYPTION_KEY` (verdict Ngày 50 của Claude — hàm `getBackupKey()` bắt buộc có khóa AUTH hợp lệ và khác khóa sao lưu). Henry đang xoay lại cả ba khóa (làm mất 2 khóa tạo 04/12 — xoay lúc này không mất gì vì chưa có bản sao lưu nào). |
| Làm gì | Xem `docs/phan-f-checklist.md`: tạo `CRON_SECRET` + `BACKUP_ENCRYPTION_KEY` + **`AUTH_ENCRYPTION_KEY` (bắt buộc cho cả sao lưu, không chỉ 2FA — phải khác khóa sao lưu)**, đặt Production trên Vercel, redeploy, chạy tay hoặc chờ khung cron **02:00–02:59 giờ VN**, tải 1 bản, báo Pi Em chạy diễn tập khôi phục |
| Hỏi Henry | **"Tôi làm Phần F vào ngày ___ lúc ___ giờ."** (Claude hỏi, Ngày 49) |

## 2. Tạo snapshot Neon trước khi nhập thêm dữ liệu thật

| Hạng mục | Trạng thái mới nhất đã biết |
|---|---|
| Mục `/admin/readiness` | Không có mục riêng (xem A3 trong `docs/go-live-checklist.md`) |
| Trạng thái | **Chưa thấy làm** (không có bằng chứng đã tạo nhánh snapshot) |
| Làm gì | Kích hoạt email Neon + tạo nhánh snapshot trước khi nhập dữ liệu thật hàng loạt hoặc xóa dữ liệu production |

## 3. Quyết định gói Vercel

| Hạng mục | Trạng thái mới nhất đã biết |
|---|---|
| Mục `/admin/readiness` | Không có mục riêng (go-live bước 10) |
| Trạng thái | **Chưa quyết định** — gói Hobby chỉ cho dùng phi thương mại; bán hàng thật nhiều khả năng cần Pro hoặc host khác |
| Làm gì | Đọc toàn bộ Điều khoản Vercel (§3 + §4), quyết giữ Hobby / nâng Pro / chuyển host, ghi quyết định vào sổ vận hành |

## 4. Tên miền, SITE_URL, kiểm biến môi trường

| Hạng mục | Trạng thái mới nhất đã biết |
|---|---|
| Mục `/admin/readiness` | `domain` — "Tên miền" |
| Trạng thái | **Chưa có tên miền thật** — live vẫn chạy ở `flowershop-steel.vercel.app`; `SITE_URL` chưa đặt Production; `CRON_SECRET`, `BACKUP_ENCRYPTION_KEY`, `AUTH_ENCRYPTION_KEY` chưa đặt (xem go-live bước 3) |
| Làm gì | Trỏ tên miền thật vào Vercel, đặt `SITE_URL=https://<tên-miền-chính>` Production + redeploy, kiểm đủ 7 biến Production (go-live bước 1–3) |

## 5. Dữ liệu thật

| Hạng mục | Trạng thái mới nhất đã biết |
|---|---|
| Mục `/admin/readiness` | `site-name`, `contact`, `zones`, `products`, `policy-pages`, `fixed-pages`, `seo`, `logo-favicon` |
| Trạng thái | **Chưa xong** — tên shop vẫn "Hoa Tươi Demo" (mặc định, 29/11); hotline/Zalo/địa chỉ vẫn giá trị mẫu (29/11); 4 khu vực mẫu 25k/35k/50k/70k (29/11); sản phẩm 0/20 ảnh thật (29/11); 3 trang chính sách chưa xuất bản (29/11); 3 trang cố định `/about`, `/faq`, `/policy` chưa xác nhận (29/11); SEO: mô tả mặc định, **ảnh OG Henry đã đổi 03/12 (khung 12:11–13:41)** |
| Làm gì | Nhập tên shop, liên hệ, khu vực + phí thật; sản phẩm + ảnh thật; viết + xuất bản 3 trang chính sách; đọc/xác nhận 3 trang cố định; đặt mô tả SEO thật (go-live bước 5) |

## 6. Bật 2FA, sau đó mới bật chuyển khoản

| Hạng mục | Trạng thái mới nhất đã biết |
|---|---|
| Mục `/admin/readiness` | `totp` — "Bảo mật 2 lớp (2FA)"; `bank` — "Ngân hàng & chuyển khoản" |
| Trạng thái | **2FA chưa bật** (không có bằng chứng đã bật); **chuyển khoản đang TẮT** (kiểm live Ngày 49) — đúng chủ đích hiện tại, chỉ bật sau 2FA |
| Làm gì | Đặt `AUTH_ENCRYPTION_KEY` Production (khác local), quét mã QR ở `/admin/security`, lưu 10 mã khôi phục; kiểm `ADMIN_TOTP_DISABLE` không còn đặt trên Vercel; rồi mới bật công tắc chuyển khoản (go-live bước 6) |

## 7. Đặt 1 đơn COD thử trên tên miền thật, duyệt việc dọn

| Hạng mục | Trạng thái mới nhất đã biết |
|---|---|
| Mục `/admin/readiness` | `test-data` — "Dữ liệu thử còn sót" |
| Trạng thái | **Chưa làm** — cần tên miền thật trước (bước 4) |
| Làm gì | Đặt đơn COD `[TEST]` trên tên miền thật, kiểm đơn hiện trong admin, rồi duyệt agent dọn bằng `scripts/clean-production.ts` (dry-run trước, `--confirm` sau; bắt buộc có snapshot Neon trước khi xóa — go-live bước 9) |

## 8. Bật lập chỉ mục, gửi sitemap lên Search Console (CUỐI CÙNG)

| Hạng mục | Trạng thái mới nhất đã biết |
|---|---|
| Mục `/admin/readiness` | `indexing` — "Lập chỉ mục (SEO)" |
| Trạng thái | **Đang TẮT** (kiểm live Ngày 49: `robots.txt` `Disallow: /`, meta `noindex, nofollow`) — đúng chủ đích hiện tại, chỉ bật cuối cùng |
| Làm gì | Chỉ làm khi bước 1–7 đều đạt: bật "Cho phép công cụ tìm kiếm lập chỉ mục", gửi sitemap lên Search Console (go-live bước 7–8) |

## Nên làm sớm (không phải bước đánh số trong checklist)

| Việc | Trạng thái mới nhất đã biết |
|---|---|
| Chuyển repo sang riêng tư | Repo đang **PUBLIC** (Claude clone ẩn danh xác nhận nhiều ngày); Claude khuyên chuyển riêng tư sau khi kiểm không ảnh hưởng deploy Vercel |
| Xác nhận host Blob | Chưa xác nhận `sv2gh55kprjxi3pk.public.blob.vercel-storage.com` có phải store của project không (go-live 6/7 vì mục `home-og-image` FAIL) |
| Chạy `npm audit --omit=dev` | Chưa chạy (VM proxy chặn 403) — chạy trên máy có mạng rồi dán kết quả |
| Dán ci.yml | Chưa dán — file đầy đủ ở `docs/ci/ci.yml.txt` (262 dòng, 6 dòng đầu là hướng dẫn); remote main hiện chưa có `.github/workflows/ci.yml` |
| Trả lời về mật khẩu DB local | Chưa trả lời (chỉ cần xác nhận "không dùng lại" ở Vercel/nơi khác, hoặc quyết định xoay) |
| 10 trường nội bộ trước rc14 | Chưa trả lời (báo tên trường + có/không có giá trị thật trước rc14) |

## Mốc đề xuất (ước lượng của Claude, Ngày 49 — chưa ai cam kết)

| Mốc | Ngày | Điều kiện |
|---|---|---|
| Có sao lưu và diễn tập đạt (đóng A) | Chủ nhật 06/12 | Henry làm Phần F trong thứ Bảy 05/12, team sửa script kịp (đã xong Ngày 50) |
| Đủ dữ liệu thật, tên miền, gói host | 13/12 | Henry có sẵn ảnh, giá, nội dung |
| Đơn thử đạt, mở bán, bật lập chỉ mục | 14–18/12 | Các mốc trên đúng hạn |

Google có thể mất thêm vài ngày mới hiện trang. Nếu ảnh và nội dung
chưa có, hai mốc sau sẽ lùi. **Thêm vòng kiểm thử không làm ngày đó
gần hơn** — phần lớn việc còn lại nằm ở Henry, và Henry chưa hẹn ngày
(Claude, Ngày 49).

> Lưu ý quy trình (Claude, Ngày 49): **xong Ngày 50 mà Henry chưa làm
> gì thì nên tạm dừng các vòng.**
