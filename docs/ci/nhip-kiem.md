# Nhịp kiểm nhẹ CI — quy tắc giãn nhịp (ĐÃ CHỐT, Henry đồng ý 11/12)

## Nhịp hiện tại
- Kiểm nhẹ mỗi 3 ngày từ Day 83 (13/12): nightly 11/12 + 12/12 đều success nên đã giãn nhịp theo quy tắc đã chốt; cron đã đổi sang 72h, lượt sau Day 86 (16/12 13:00 VN). Trước đó cách ngày: Day 79, 81, 83 (verdict Claude Ngày 77).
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

## Đếm nightly xanh liên tiếp (cập nhật 13/12, Day 83)
- Nightly xanh liên tiếp: **4** — 48225100879 (09/12, 2c94bc0, 12m18s) + 48500945047 (10/12, 1e9b55f, 11m56s) + 48755408812 (11/12, 977bd0e, 12m20s, chạy 16:34 VN) + 48960730220 (12/12, 977bd0e, 12m14s, chạy 17:00 VN); cả 4 đều success, 7/7 job xanh, nightly audit `found 0 vulnerabilities`.
- Đã qua ngưỡng 3 nightly xanh và đủ điều kiện giãn nhịp (nightly 11/12 + 12/12 success) → chuyển mỗi 3 ngày từ Day 83, lượt sau Day 86 (16/12).
- Lưu ý: nightly vẫn về muộn nhiều tiếng so lịch 02:00 VN (GitHub schedule delay); thời gian chạy ổn định ~12 phút. Run push f12a8aa (48665392561) failure ở e2e shop console 1 FAIL, run push 977bd0e success toàn bộ — theo dõi flake.
- Lưu ý cũ: workflow CI chỉ tạo 08/12 18:56 nên không có run schedule nào trước 09/12.

## Checklist Day 81 (11/12) — kiểm nhẹ
- Health trả đúng commit head lúc kiểm.
- Smoke-live 22/22.
- Run mới nhất trên main còn xanh; nightly gần nhất (10/12 và 11/12) — đếm lại số nightly xanh liên tiếp, cập nhật con số ở trên.
- Audit fail-closed: script không đổi; xem nightly có báo CVE mới không.
- Workflow live vẫn khớp docs/ci/ci.yml.txt (2 chỗ comment không ảnh hưởng đã biết).
- Baseline 21/3/4 (nếu kiểm).

## XFF — CHƯA KIỂM (Vercel đã connected 13/12)
- Day 83: `vercel status` = connected (trước đó not_connected, Henry bỏ qua tạm thời 09/12). Đã kiểm ngay trong lượt: project flowershop, production READY ở 977bd0e, có preview READY (dependabot), nhưng runtime logs không lộ header/IP và app không có route chẩn đoán → chuỗi XFF thực vẫn chưa quan sát được. Không đánh dấu xanh, không gộp vào kết quả xanh.
- Cần Claude chốt cách kiểm tiếp (route chẩn đoán an toàn hay thăm dò trên preview); không gửi XFF giả lên live.
