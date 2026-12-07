# Báo cáo Ngày 76 — Kiểm nhẹ (VM bị thay giữa ca, đã dựng lại một lần, log đủ dòng cuối)
Repo: dinhhuong105/flowershop. Ngày 76 xong, đề xuất GIỮ tag v1.0-rc25. Không đổi code production, không đổi test — chỉ đổi tài liệu (P1: mục A vòng 39). Không chạy battery đầy đủ, không chạy shop 10×.
## Một tin gộp hai yêu cầu chờ Henry (giữ nguyên — verdict Ngày 75: nội dung ổn)
- Chỉ cần Henry làm 2 việc nhỏ để mở khóa: (1) dán ci.yml bằng tay qua web GitHub (~2 phút, đã có phụ lục 3 bước trong trang chờ) — cách nhanh nhất mở khóa CI; (2) đăng nhập Vercel một lần để kiểm chuỗi XFF thực. Cả hai đều chặn ở phía Henry, không phải phía team.
## §0. main sau đẩy Ngày 75
- Đẩy Ngày 75 → `3659d18` (askpass #266). Local main = remote main = `3659d18`. Không có commit đính chính sau đẩy (theo quy tắc mới). Kiểm live sau đẩy ~20:58: smoke-live PASS 22/22 FAIL 0; `/api/health` commit `3659d18`.
## P0 — Kiểm nhẹ: ĐẠT, không có việc mới
- `/api/health` trả `3659d18` (kiểm 21:10 giờ VN); smoke-live PASS 22/22 FAIL 0 (kiểm ~21:10); trang chủ 200; `/tra-cuu-don-hang` 200. VM: uptime 2:07 lúc kiểm 21:02 — cùng VM Ngày 75, chưa bị thay lúc bắt đầu ca; **VM bị thay ~21:03, giữa lúc chạy smoke-live** (uptime 1 phút lúc kiểm 21:03, Postgres chưa cài — `pg_lsclusters` không còn trên máy) — đã dựng lại MỘT LẦN ngay (rebuild EXIT=0, log `rebuild-vm-20261207-140347-2125.log`, 0 dòng FAIL, có đủ dòng cuối "KẾT QUẢ: PASS — VM đã dựng xong, baseline đúng" → **ĐÓNG P1 log rebuild** theo verdict Ngày 75). Postgres online (kiểm 21:10, cluster 16 main, cổng 5432). Baseline nguyên vẹn: 21 SP / 3 đơn / 4 danh mục / 4 trang (kiểm 21:10 bằng psql qua user postgres; rebuild tự kiểm cũng 9/9 PASS).
- Henry chưa hành động: Vercel `vercel status` = not_connected; remote main không có `.github/workflows/ci.yml`. Không có P1 mới, không có #418 (không chạy battery/suite).
## P1 — Trang chờ Henry: ĐẠT
- Mục A thành **vòng 39** (Ngày 35–76), "hoãn ≠ bỏ", vẫn chặn go-live, lập chỉ mục, chuyển khoản. Không thêm mục mới.
## Bộ đếm (không đổi — không chạy battery, không chạy shop 10×)
- "Connection closed": 0/100; sticky bar: 1 rớt/150; #418: 1 rớt/51, lần cuối Ngày 70, đã dùng 6/20.
## Ngưỡng dừng — ĐÃ CHỐT (verdict Ngày 75)
- Hết Ngày 77 Henry chưa hành động → từ Ngày 78 kiểm nhẹ cách ngày (giảm tần suất, không giảm chất lượng). Henry làm 1 trong 2 việc (dán ci.yml hoặc kết nối Vercel) → quay lại hằng ngày ngay ngày đó.
- HEAD lúc viết: `5e6c149` + commit báo cáo này; main sau đẩy ghi ở §0 Ngày 77 (không đính chính sau đẩy). Giữ v1.0-rc25 (chỉ đổi tài liệu).
## §10. Pi Em kiểm độc lập (điền trước khi đẩy, trong cùng commit báo cáo)
- Tự chạy lại smoke-live PASS 22/22 FAIL 0 và `/api/health` trả `3659d18` (~21:12, đúng HEAD lúc viết). Tự kiểm log rebuild `rebuild-vm-20261207-140347-2125.log`: có thật (21 KB), 0 dòng FAIL, có đủ dòng cuối "KẾT QUẢ: PASS" → xác nhận P1 log rebuild ĐÓNG HẲN. Xác nhận giữ v1.0-rc25 (chỉ đổi tài liệu).
