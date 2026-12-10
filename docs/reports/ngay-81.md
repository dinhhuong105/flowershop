# Báo cáo Ngày 81 — Kiểm nhẹ cách ngày, kiểm sâu hơn (so sánh 2 nightly)
Repo: dinhhuong105/flowershop. Ngày 81 xong, đề xuất GIỮ tag v1.0-rc25. Không đổi code production, không đổi test — chỉ đổi tài liệu (P1: mục A vòng 42; đếm nightly 1→2 trong docs/ci/nhip-kiem.md). Không chạy battery đầy đủ, không chạy shop 10×.
## Việc cần Henry
1. Kết nối Vercel một lần để kiểm chuỗi XFF thực (mục duy nhất còn lại trong 2 mục đã giao 08/12). 09/12 Henry quyết bỏ qua vụ extension chặn trang kết nối tạm thời → Vercel vẫn not_connected, XFF vẫn chưa kiểm live được. Khi nào Henry kết nối thì kiểm XFF ngay, không đợi lịch.
2. Mục A (restore rehearsal): Claude (verdict Ngày 79) cho rằng hoãn tới vòng 41 là quá dài, đề xuất xếp vào ngày cố định (ví dụ ngay sau 3 nightly xanh). Chỉ thị của Henry (05/12) vẫn đứng: hoãn rehearsal để tập trung tính năng. Henry quyết: giữ hoãn hay xếp ngày cố định?
## P0 — Kiểm nhẹ: ĐẠT, không có việc mới
- `/api/health` trả `1e9b55f` (kiểm ~05:30 giờ VN); smoke-live PASS 22/22 FAIL 0.
- Run mới nhất trên main: 48500945047 (schedule, nightly 10/12), head 1e9b55f, success — 7/7 job xanh (lint, typecheck, unit, test:db, test:security, test:e2e, nightly audit report-only). Push audit skip trên run schedule (đúng thiết kế).
- Nightly xanh liên tiếp: **2** (09/12 + 10/12). So sánh 2 nightly: thời gian chạy ổn định (~12 phút: 09/12 12m18s, 10/12 11m56s); nightly audit 10/12 báo `found 0 vulnerabilities`, không CVE mới. Lưu ý: nightly 10/12 về muộn 13 tiếng (lịch 02:00 VN, chạy 15:02 VN) — GitHub schedule delay; nightly 11/12 (lịch 02:00 VN hôm nay) chưa chạy lúc kiểm, có thể về muộn trong ngày.
- Audit fail-closed: script không đổi từ Ngày 78; job audit push skip trên run schedule (đúng thiết kế).
- Workflow live vẫn khớp docs/ci/ci.yml.txt trừ 2 chỗ comment không ảnh hưởng (dòng 6, dòng 152) — như Ngày 78.
- VM bị thay trong đêm (uptime 1:16 lúc bắt đầu ~05:21, Postgres chưa chạy) → dựng lại 1 lần, PASS (log rebuild-vm-20261210-222207-12780.log, 0 FAIL), baseline 21/3/4 đúng.
- Quan sát thêm (không chặn): log nightly audit có cảnh báo GitHub "Node.js 20 is deprecated" cho actions/checkout@v4 và setup-node@v4 (đang chạy ép trên Node 24) — chưa ảnh hưởng, ghi nhận để theo dõi khi GitHub bỏ Node 20.
- Henry chưa hành động: Vercel `vercel status` = not_connected (kiểm ~05:30). Không có việc mới, không có #418 (không chạy battery/suite).
## P1 — Trang chờ Henry: ĐẠT
- Mục A thành **vòng 42** (Ngày 35–81), "hoãn ≠ bỏ", vẫn chặn go-live, lập chỉ mục, chuyển khoản. Không thêm mục mới.
## Bộ đếm (không đổi — không chạy battery, không chạy shop 10×)
- "Connection closed": 0/100; sticky bar: 1 rớt/150; #418: 1 rớt/51, lần cuối Ngày 70, đã dùng 6/20.
- HEAD lúc viết: `1e9b55f` + commit báo cáo này; main sau đẩy ghi ở §0 Ngày 83 (không đính chính sau đẩy). Giữ v1.0-rc25 (chỉ đổi tài liệu). Hết Ngày 81 Henry chưa kết nối Vercel → Day 83 kiểm nhẹ (13/12), trừ khi Henry kết nối Vercel thì kiểm XFF ngay.
