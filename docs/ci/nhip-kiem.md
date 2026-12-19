# Nhịp kiểm nhẹ CI — quy tắc giãn nhịp (ĐÃ CHỐT, Henry đồng ý 11/12)

## Nhịp hiện tại
- Kiểm nhẹ mỗi 3 ngày từ Day 83 (13/12): nightly 11/12 + 12/12 đều success nên đã giãn nhịp theo quy tắc đã chốt; cron 72h. Day 86 (16/12) đã kiểm: 7 nightly xanh liên tiếp. Day 89 (19/12) đã kiểm: 11 nightly xanh liên tiếp, giữ nhịp 3 ngày, lượt sau Day 92 (22/12). Trước đó cách ngày: Day 79, 81, 83 (verdict Claude Ngày 77).
- Mỗi lần kiểm: health đúng head, smoke-live 22/22, run mới nhất trên main còn xanh, nightly (nếu đã chạy), audit fail-closed, workflow live khớp `docs/ci/ci.yml.txt`.
- Thoát nhịp cách ngày ngay trong ngày nếu: Henry kết nối Vercel, health SHA đổi, smoke-live rớt, baseline đổi (verdict Ngày 77).

## Quy tắc giãn nhịp — ĐÃ CHỐT (Henry đồng ý 11/12, theo đề xuất verdict Claude Ngày 81)
- Day 83 (13/12): nếu nightly 11/12 và 12/12 đều success thì chuyển sang mỗi 3 ngày, lượt sau là Day 86 (16/12).
- Không cần thêm một lượt kiểm chỉ để xem nightly 11/12.
- Nightly trễ thì chờ. Nightly bị bỏ hẳn thì không tính là xanh.
- Quay lại cách ngày nếu có nightly đỏ, CVE mới hoặc push đổi code production.
- Day 83 đối chiếu health với f12a8aa (commit ghi quyết định 11/12, chỉ đổi tài liệu — không kích hoạt quay lại cách ngày) và xem run push của commit này.

## Day 81 (11/12) — kiểm sâu hơn
- Lần đầu có 2 nightly để so sánh: xem nightly có báo CVE mới không, run schedule có giữ thời gian chạy ổn định không (7/7 job xanh).

## Mục A (restore rehearsal) — ĐÃ XẾP NGÀY 16/12 (Henry quyết 11/12)
- Làm diễn tập khôi phục vào Day 86 (16/12), trùng lượt kiểm nhẹ sau khi giãn nhịp. Tới lúc đó đã biết ngưỡng 3 nightly xanh có đạt không.
- Không còn đếm vòng hoãn nữa (dừng ở vòng 42, Ngày 81). Nếu tới 16/12 chưa làm được (ví dụ thiếu key backup hiện tại — key nằm ở Vercel Production, Vercel chưa kết nối) thì báo rõ vướng mắc, không tự bịa key, không ghi là đã làm.
- Claude đề nghị (follow-up 11/12): nếu Day 83 không đạt điều kiện giãn nhịp thì mục A vẫn giữ 16/12, trừ khi nguyên nhân không đạt là nightly đỏ liên quan đến database hoặc migration.
- Chuẩn bị trước 16/12: chốt bản backup sẽ dùng, restore vào database riêng (không đụng production); tiêu chí đạt: restore không lỗi, schema khớp, số dòng các bảng chính khớp mốc lúc backup, app chạy smoke được trên bản restore.

## Đếm nightly xanh liên tiếp (cập nhật 19/12, Day 89)
- Nightly xanh liên tiếp: **11** — 09/12 (48225100879) + 10/12 (48500945047) + 11/12 (48755408812) + 12/12 (48960730220) + 13/12 (49083996032) + 14/12 (49244652326) + 15/12 (49564400135) + 16/12 15:53 VN (49757804766, 5d00c1b, 12m17s) + 17/12 07:43 VN (49944076914, 5d00c1b, 12m22s) + 18/12 05:39 VN (50175055181, 5d00c1b, 12m33s) + 19/12 05:37 VN (50403151933, 5d00c1b, 12m07s); cả 11 đều success, 7/7 job xanh, nightly audit mới nhất `found 0 vulnerabilities` (kiểm log 19/12).
- Giữ nhịp mỗi 3 ngày. Quay lại cách ngày nếu nightly đỏ / CVE mới / push đổi code production.
- Lưu ý: nightly vẫn về muộn nhiều tiếng so lịch 02:00 VN (GitHub schedule delay); thời gian chạy ổn định ~12 phút. Nightly 16/12 chưa chạy lúc kiểm Day 86 (~13:00 VN).
- Flake console e2e run push f12a8aa (48665392561): lỗi thật từ artifact e2e-shots là `[global-error] khong-co-ma` ở /hoa-tuoi @1440x1000 — không phải #418 (đếm 418/Hydration trong log: 0), không phải "Connection closed". Counter riêng "[global-error] shop (CI)": 1 lần. Harness đã in message+URL+viewport trong e2e.log; log job CI chỉ tail 120 dòng nên dòng FAIL không hiện ở đó.
- Deployment: HEAD 5d00c1b, live 977bd0e, lệch do chỉ đổi docs (đã xác nhận bằng diff 3 file), chưa rõ vì sao không deploy — Vercel không deploy 72a9bcb lẫn 5d00c1b; Henry kiểm tra Vercel Settings → Git / GitHub Vercel App connection. Run push 5d00c1b (49732088982) success toàn bộ.
- Lưu ý cũ: workflow CI chỉ tạo 08/12 18:56 nên không có run schedule nào trước 09/12.

## Checklist Day 81 (11/12) — kiểm nhẹ
- Health trả đúng commit head lúc kiểm.
- Smoke-live 22/22.
- Run mới nhất trên main còn xanh; nightly gần nhất (10/12 và 11/12) — đếm lại số nightly xanh liên tiếp, cập nhật con số ở trên.
- Audit fail-closed: script không đổi; xem nightly có báo CVE mới không.
- Workflow live vẫn khớp docs/ci/ci.yml.txt (2 chỗ comment không ảnh hưởng đã biết).
- Baseline 21/3/4 (nếu kiểm).

## XFF — CHƯA KIỂM (Claude đã duyệt route chẩn đoán trên preview, verdict Ngày 83)
- Day 83: `vercel status` = connected. Production READY ở 977bd0e, runtime logs không lộ header/IP, app không có route chẩn đoán → chuỗi XFF thực chưa quan sát được. Không đánh dấu xanh, không gộp vào kết quả xanh.
- Verdict Ngày 83 duyệt: nhánh riêng từ 977bd0e, không merge main, giữ Deployment Protection, route dùng đúng hàm lấy IP của app, chỉ trả dữ liệu dẫn xuất (không dump header, không log IP), thử 3 ca (không gửi / XFF giả 203.0.113.7 / XFF nhiều hop + x-real-ip giả), PASS khi giá trị giả không bao giờ thành IP app dùng, ghi "đo trên preview", xong xóa nhánh.
- Day 86: chưa làm trong lượt kiểm nhẹ (đẩy nhánh + preview vượt phạm vi kiểm nhẹ) — chờ Henry/Claude xếp lượt riêng. Nếu đẩy nhánh mà không thấy preview thì dừng và báo, không deploy tay (liên quan việc 72a9bcb không có deployment, nguyên nhân chưa rõ).

## Mục A Day 86 — CHƯA KIỂM (thiếu phê duyệt đọc key)
- Day 86 (16/12): chưa làm được vì đọc key backup ở Vercel Production cần Henry phê duyệt rõ ràng (verdict Ngày 83) và lượt tự động chưa có phê duyệt đó; workspace cũng không có file backup live hiện tại. Không tự đọc secret, không bịa key, không ghi là đã làm.
- Henry quyết 16/12 hoãn diễn tập ('Chưa làm diễn tập, để sau') — không nhắc lại; chỉ chạy khi Henry duyệt đọc key Production + chốt file backup live sẽ dùng, restore vào DB riêng theo scripts/restore-drill.sh.
