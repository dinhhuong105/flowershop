# Báo cáo Ngày 83 — Kiểm nhẹ, chốt giãn nhịp mỗi 3 ngày
Repo: dinhhuong105/flowershop. Ngày 83 xong, đề xuất GIỮ tag v1.0-rc25. Không đổi code production, không đổi test — chỉ đổi tài liệu (báo cáo này + cập nhật docs/ci/nhip-kiem.md: đếm nightly, nhịp mới, XFF). Không chạy battery đầy đủ, không chạy shop 10×.
## Việc cần Henry / Claude quyết
1. Vercel nay đã **connected** (`vercel status` = connected, khác mọi lượt trước). Đã kiểm XFF ngay trong lượt này theo quy trình: project `flowershop`, deployment production mới nhất READY ở `977bd0e`, có preview READY (branch dependabot nodemailer), nhưng runtime logs không lộ header/IP và app không có route chẩn đoán — nên chuỗi XFF thực vẫn CHƯA KIỂM được bằng quan sát thụ động. Cần Claude chốt cách kiểm tiếp (route chẩn đoán an toàn hay cách thăm dò trên preview); không gửi XFF giả lên live, không tự tạo deployment.
2. Mục A (restore rehearsal) giữ 16/12 (Day 86) như đã chốt. Vercel đã connected nên key backup ở Vercel Production có thể lấy được qua connector (đọc secret cần phê duyệt) — Day 86 kiểm việc này trước, không tự bịa key.
## P0 — Kiểm nhẹ: ĐẠT, đủ điều kiện giãn nhịp
- `/api/health` trả `977bd0e` (kiểm ~13:00 giờ VN, khớp HEAD local + remote main; commit follow-up sau `f12a8aa`, cả hai chỉ đổi tài liệu); smoke-live PASS 22/22 FAIL 0.
- Run mới nhất trên main: 48960730220 (schedule, nightly 12/12, chạy 17:00 VN), head 977bd0e, success 12m14s — 7/7 job xanh (lint, typecheck, unit, test:db, test:security, test:e2e, nightly audit), push audit skip đúng thiết kế.
- Nightly 11/12: 48755408812, success 12m20s, 7/7 job xanh (chạy 16:34 VN, trễ ~14,5 tiếng so lịch 02:00 — GitHub schedule delay như các lượt trước). Nightly 12/12 success như trên. Cả hai đều success → **đủ điều kiện giãn nhịp đã chốt**: cron đã đổi sang mỗi 72h, lượt sau Day 86 Wed 16/12 13:00 VN (đã kiểm next_run sau khi đổi).
- Nightly xanh liên tiếp: **4** (09, 10, 11, 12/12), thời gian chạy ổn định ~12 phút. Quay lại cách ngày nếu nightly đỏ / CVE mới / push đổi code production.
- Run push của `f12a8aa`: 48665392561 **failure** — chỉ job test:e2e đỏ (suite shop 31 PASS 1 FAIL: "không lỗi console/exception"), 6 job còn lại xanh. Run push kế tiếp `977bd0e` (48666008009) success toàn bộ kể cả e2e + push audit; cả hai commit chỉ đổi docs/ci/nhip-kiem.md nên giống flake console, nhưng chưa chứng minh nguyên nhân — ghi nhận theo dõi.
- Audit fail-closed: script không đổi từ Ngày 78 (`7831500`); nightly audit 11/12 và 12/12 đều báo `found 0 vulnerabilities` (sau miễn trừ GHSA đã biết; bước npm ci có ghi 1 low severity — không CVE High/Critical mới).
- Workflow live vẫn khớp docs/ci/ci.yml.txt trừ 2 chỗ comment không ảnh hưởng (dòng 6, dòng 152) — như Ngày 78/81.
- VM mới (uptime 1:21 lúc bắt đầu, Postgres chưa chạy) → rebuild-vm.sh 1 lần, PASS 0 FAIL (log rebuild-vm-20261213-055613-15798.log), baseline 21/3/4 đúng. Cảnh báo phụ: Chrome mới cài là 159.0.8154.58 (script muốn 158.0.8127.107) — Google đã đẩy stable mới hơn, chưa ảnh hưởng kiểm nhẹ.
## Bộ đếm (không đổi — không chạy battery, không chạy shop 10×)
- "Connection closed": 0/100; sticky bar: 1 rớt/150; #418: 1 rớt/51, lần cuối Ngày 70, đã dùng 6/20.
- HEAD lúc viết: `977bd0e` + commit báo cáo này; main sau đẩy ghi ở §0 Ngày 86 (không đính chính sau đẩy). Giữ v1.0-rc25 (chỉ đổi tài liệu). Lượt sau Day 86 (16/12): restore rehearsal trước, rồi kiểm nhẹ thường kỳ.
