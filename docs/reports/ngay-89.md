# Báo cáo Ngày 89 — Kiểm nhẹ 3 ngày: ĐẠT, 11 nightly xanh liên tiếp
Repo: dinhhuong105/flowershop. Ngày 89 xong phần kiểm nhẹ, giữ tag v1.0-rc25. Không đổi code production, không đổi test — chỉ đổi tài liệu (báo cáo này + cập nhật docs/ci/nhip-kiem.md). Không chạy battery đầy đủ, không chạy shop 10×.
## Việc cần Henry / Claude quyết
1. **Mục A (restore rehearsal): vẫn CHƯA KIỂM, Henry đã quyết 16/12 hoãn ('Chưa làm diễn tập, để sau')** — không nhắc lại, chỉ chạy khi Henry duyệt đọc key backup + chốt file backup live hiện tại.
2. **XFF preview diagnostic: vẫn chưa làm** (Claude đã duyệt cách làm verdict Ngày 83; đẩy nhánh + preview vượt phạm vi kiểm nhẹ) — chờ Henry/Claude xếp lượt riêng. Nếu đẩy nhánh mà không thấy preview thì dừng và báo, không deploy tay.
3. **Vercel vẫn không deploy các commit chỉ đổi docs**: live vẫn 977bd0e trong khi HEAD/remote main là 5d00c1b (diff chỉ 3 file docs). Nguyên nhân chưa rõ — Henry kiểm tra Vercel Settings → Git / GitHub Vercel App connection khi tiện. Không đẩy commit rỗng, không deploy tay.
## P0 — Kiểm nhẹ: ĐẠT (Mục A + XFF ghi riêng chưa kiểm, theo quyết định hoãn của Henry)
- `/api/health` trả `977bd0e`; HEAD local + remote main là `5d00c1b`. Diff 977bd0e..5d00c1b chỉ đổi 3 file docs (docs/ci/nhip-kiem.md, docs/reports/ngay-83.md, docs/reports/ngay-86.md) nên live vẫn chạy đúng code; smoke-live PASS 22/22 FAIL 0 (kiểm trước khi viết báo cáo). Ghi đúng mẫu: "HEAD 5d00c1b, live 977bd0e, lệch do chỉ đổi docs (đã xác nhận bằng diff), chưa rõ vì sao không deploy".
- Run mới nhất trên main: 50403151933 (schedule, chạy 19/12 05:37 VN), head 5d00c1b, success 12m07s — 7/7 job xanh (npm audit push skip đúng thiết kế nightly). Các nightly từ lượt trước: 49757804766 (16/12 15:53 VN, 12m17s), 49944076914 (17/12 07:43 VN, 12m22s), 50175055181 (18/12 05:39 VN, 12m33s) — cả ba success 7/7 job xanh. Run push 5d00c1b: 49732088982 success toàn bộ kể cả e2e + push audit.
- Nightly xanh liên tiếp: **11** (09–19/12 theo giờ chạy VN). Giữ nhịp mỗi 3 ngày, lượt sau Day 92 (22/12); quay lại cách ngày nếu nightly đỏ / CVE mới / push đổi code production. Nightly vẫn trễ so lịch 02:00 VN nhưng thời gian chạy ổn định ~12 phút.
- Audit fail-closed: script không đổi từ Ngày 78 (`7831500`); nightly audit mới nhất (50403151933) báo `found 0 vulnerabilities` sau miễn trừ GHSA đã biết (bước npm ci ghi 1 low severity — không CVE High/Critical mới).
- Workflow live vẫn khớp docs/ci/ci.yml.txt trừ 2 chỗ comment không ảnh hưởng (dòng 6, dòng 152) — như các lượt trước.
- Vercel `vercel status` = connected.
- VM: Postgres down lúc bắt đầu (uptime 1:31) → rebuild-vm.sh 1 lần, PASS (log rebuild-vm-20261219-055820-14995.log), baseline 21 sản phẩm / 3 đơn / 4 danh mục đúng.
## Bộ đếm
- "Connection closed": 0/100; sticky bar: 1 rớt/150; #418: 1 rớt/51, lần cuối Ngày 70, đã dùng 6/20; "[global-error] shop (CI)": 1 lần — tất cả không đổi (không run đỏ mới từ Ngày 86).
- HEAD lúc viết: `5d00c1b` + commit báo cáo này; giữ v1.0-rc25 (chỉ đổi tài liệu). Lượt sau Day 92 (22/12) nếu giữ nhịp 3 ngày; Mục A chờ Henry duyệt key, XFF chờ xếp lượt riêng.
