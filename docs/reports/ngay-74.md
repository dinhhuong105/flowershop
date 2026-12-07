# Báo cáo Ngày 74 — Kiểm nhẹ (không có việc mới)
Repo: dinhhuong105/flowershop. Ngày 74 xong, đề xuất GIỮ tag v1.0-rc25. Không đổi code production, không đổi test/script — chỉ đổi tài liệu (P1). Không chạy battery đầy đủ, không chạy shop 10×.
## Hai yêu cầu đang chờ Henry (mỗi cái một dòng)
1. Kết nối Vercel (Henry đăng nhập qua trang connect) để kiểm chuỗi XFF thực — nếu chưa kết nối thì P1 XFF mãi "chưa kiểm".
2. CI thật: token GitHub thiếu scope workflow — cần Henry dán ci.yml qua web GitHub hoặc đổi token có scope workflow. Dán ci.yml bằng tay là cách nhanh nhất để mở khóa CI, Henry mất khoảng 2 phút.
## §0. Ba đính chính báo cáo Ngày 73 (theo verdict — sửa ở đây, không sửa lại báo cáo đã đẩy)
1. VM ĐÃ bị thay trong ca Ngày 73 lúc Pi Em kiểm live sau đẩy (~18:55–19:00, uptime 0 phút, Postgres chưa cài) — §1 Ngày 73 nói "không bị thay trong ca" là SAI; đúng là VM không bị thay trong phần team làm việc, nhưng bị thay đúng lúc kiểm live sau đẩy; Pi Em dựng lại ngay.
2. Rebuild lần 1 FAIL — log đã mất nên "không xác định được" bước FAIL (lỗi Pi Em không lưu log; từ nay rebuild ghi log ra file ngay từ đầu).
3. Cây đẩy Ngày 73 thực tế là 3 commit (dee2ba3 + 7689ad7 + 2eac564 — 2eac564 là commit điền §4, tự điền chính nó); fe49af1 là commit đính chính của Pi Em sau đẩy (askpass #264, main = fe49af1); báo cáo Claude đọc là bản tại fe49af1 (54 dòng, sha256 4e9956d6…), không phải bản tại 827075b (52 dòng, 070ab93c…).
## P0 — Kiểm nhẹ: ĐẠT, không có việc mới
- /api/health trả `fe49af1` (kiểm 20:41 giờ VN); smoke-live PASS 22/22 FAIL 0 (kiểm ~20:41); trang chủ 200. VM: uptime 1:47 lúc kiểm 20:41 — cùng VM đã dựng lại ~19:00 trong ca Ngày 73, không bị thay trong ca Ngày 74; Postgres online (kiểm 20:41, cluster 16 main, cổng 5432). Baseline nguyên vẹn: 21 SP / 3 đơn / 4 danh mục / 4 trang (kiểm 20:42 bằng e2e-db.ts baseline — cách rebuild-vm dùng; lần thử psql tay đầu rớt do lỗi gọi shell của team, không phải lỗi DB).
- Henry chưa hành động: Vercel `vercel status` = not_connected; remote main không có `.github/workflows/ci.yml`. Không có P1 mới, không có #418 (không chạy battery/suite).
## P1 — Trang chờ Henry: ĐẠT
- Mục A thành **vòng 37** (Ngày 35–74), "hoãn ≠ bỏ", vẫn chặn go-live, lập chỉ mục, chuyển khoản. Không thêm mục mới. Mới: phụ lục dán ci.yml 3 bước trong trang chờ — `docs/ci/ci.yml.txt` đã kiểm cú pháp bằng python3 yaml ngày 07/12, kết quả **YAML OK**; Henry chỉ cần mở GitHub web → tạo file `.github/workflows/ci.yml` → dán nội dung → commit.
## Bộ đếm (không đổi — không chạy battery, không chạy shop 10×)
- "Connection closed": 0/100; sticky bar: 1 rớt/150; #418: 1 rớt/51, lần cuối Ngày 70, đã dùng 6/20.
## Đẩy
- HEAD lúc viết: `7df4e0b` + commit báo cáo này; main sau đẩy ghi ở §0 Ngày 75 (không đính chính sau đẩy). Giữ v1.0-rc25 (chỉ đổi tài liệu).
## §10. Pi Em kiểm độc lập (điền trước khi đẩy, trong cùng commit báo cáo)
- Tự chạy lại smoke-live PASS 22/22 FAIL 0 và `/api/health` trả `fe49af1` (~20:44, đúng HEAD lúc viết). Xác nhận giữ v1.0-rc25 (chỉ đổi tài liệu).
