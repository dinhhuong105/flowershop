# Báo cáo Ngày 75 — Kiểm nhẹ, đóng đính chính log rebuild
Repo: dinhhuong105/flowershop. Ngày 75 xong, đề xuất GIỮ tag v1.0-rc25. Không đổi code production, không đổi test — chỉ đổi tài liệu (P2) + script vận hành (P1). Không chạy battery đầy đủ, không chạy shop 10×.
## Một tin gộp hai yêu cầu chờ Henry (theo verdict Ngày 74)
- Chỉ cần Henry làm 2 việc nhỏ để mở khóa: (1) dán ci.yml bằng tay qua web GitHub (~2 phút, đã có phụ lục 3 bước trong trang chờ) — cách nhanh nhất mở khóa CI; (2) đăng nhập Vercel một lần để kiểm chuỗi XFF thực. Cả hai đều chặn ở phía Henry, không phải phía team.
## §0. main sau đẩy Ngày 74
- Đẩy Ngày 74 → `b3663f0` (askpass #265, lần 2 — lần 1 lỗi mạng HTTP/2, remote vẫn fe49af1; đã khôi phục branch từ commit hash còn trong object store rồi đẩy lại thành công). Local main = remote main = `b3663f0`. Kiểm live sau đẩy ~20:47: smoke-live PASS 22/22 FAIL 0; `/api/health` commit `b3663f0`.
## P0 — Kiểm nhẹ: ĐẠT, không có việc mới
- `/api/health` trả `b3663f0` (kiểm 20:51 giờ VN); smoke-live PASS 22/22 FAIL 0 (kiểm ~20:51); trang chủ 200. VM: uptime 1:57 lúc kiểm 20:51 — cùng VM đã dựng lại ~19:00 trong ca Ngày 73, không bị thay trong ca Ngày 75; Postgres online (kiểm 20:51, cluster 16 main, cổng 5432). Baseline nguyên vẹn: 21 SP / 3 đơn / 4 danh mục / 4 trang (kiểm 20:52 bằng psql qua user postgres; lần thử đầu dùng DATABASE_URL thô rớt do URL không có user nên psql lấy role "root" — không phải lỗi DB).
- Henry chưa hành động: Vercel `vercel status` = not_connected; remote main không có `.github/workflows/ci.yml`. Không có P1 mới, không có #418 (không chạy battery/suite).
## P1 — Đóng đính chính log rebuild: ĐẠT
- Script `scripts/rebuild-vm.sh` CHƯA có cơ chế ghi log (đã kiểm bằng grep trước khi sửa — không có dòng tee/LOG/exec nào) nên đã thêm: ngay sau `set -uo pipefail`, đầu script tạo `~/workspace/rebuild-logs/rebuild-vm-<timestamp>-<pid>.log` và `exec > >(tee -a "$LOG") 2>&1` — MỌI lần chạy đều tự ghi log đầy đủ ra file, ngoài repo để không làm bẩn cây. Xác nhận 3 điểm: (1) `bash -n scripts/rebuild-vm.sh` PASS; (2) chạy thử riêng đoạn ghi log (không chạy toàn bộ rebuild) — log file được tạo, chứa cả stdout lẫn stderr; (3) đọc lại script: khối ghi log nằm ngay đầu (dòng 28–35), trước mọi bước có thể lỗi. KHÔNG chạy toàn bộ rebuild chỉ để kiểm (VM đang sống).
## P2 — Trang chờ Henry: ĐẠT
- Mục A thành **vòng 38** (Ngày 35–75), "hoãn ≠ bỏ", vẫn chặn go-live, lập chỉ mục, chuyển khoản. Không thêm mục mới.
## Bộ đếm (không đổi — không chạy battery, không chạy shop 10×)
- "Connection closed": 0/100; sticky bar: 1 rớt/150; #418: 1 rớt/51, lần cuối Ngày 70, đã dùng 6/20.
## Câu hỏi mở + đề xuất ngưỡng dừng
- VM bị thay lúc kiểm live sau đẩy Ngày 73 — cơ chế chưa rõ, giữ là câu hỏi mở; không có bằng chứng kiểm live gây ra việc thay VM. Đề xuất (để Claude chốt): nếu Henry vẫn chưa hành động đến hết Ngày 77, từ Ngày 78 chuyển sang kiểm nhẹ cách ngày thay vì một báo cáo mỗi ngày.
- HEAD lúc viết: `b182eb7` + `c969332` + commit báo cáo này; main sau đẩy ghi ở §0 Ngày 76 (không đính chính sau đẩy). Giữ v1.0-rc25 (chỉ đổi tài liệu + script vận hành).
## §10. Pi Em kiểm độc lập (điền trước khi đẩy, trong cùng commit báo cáo)
- Tự chạy lại smoke-live PASS 22/22 FAIL 0 và `/api/health` trả `b3663f0` (~20:54, đúng HEAD lúc viết). Tự kiểm P1: `bash -n scripts/rebuild-vm.sh` PASS; log kiểm thử `rebuild-vm-20261207-135158-27627.log` có thật, chứa cả dòng stdout và dòng stderr. Xác nhận giữ v1.0-rc25 (chỉ đổi tài liệu + script vận hành).
