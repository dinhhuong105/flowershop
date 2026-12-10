# Nhịp kiểm nhẹ CI — đề xuất ngưỡng chuyển nhịp (chưa chốt)

## Nhịp hiện tại
- Kiểm nhẹ cách ngày: Day 79, 81, 83, … (verdict Claude Ngày 77).
- Mỗi lần kiểm: health đúng head, smoke-live 22/22, run mới nhất trên main còn xanh, nightly (nếu đã chạy), audit fail-closed, workflow live khớp `docs/ci/ci.yml.txt`.
- Thoát nhịp cách ngày ngay trong ngày nếu: Henry kết nối Vercel, health SHA đổi, smoke-live rớt, baseline đổi (verdict Ngày 77).

## Ngưỡng chuyển nhịp — ĐỀ XUẤT, chưa phải quy tắc (verdict Claude Ngày 79)
- Sau 3 nightly liên tiếp xanh (khoảng Day 83–85) thì giãn xuống mỗi 3 ngày, hoặc chỉ kiểm khi có push mới hay khi nightly đỏ.
- Hiện có 2 nightly xanh liên tiếp (09/12 + 10/12) — chưa đủ mẫu để chốt. Quyết sau khi đủ 3 nightly xanh, khoảng Day 83.
- Câu hỏi của Claude trong verdict Ngày 79 ("ghi ngưỡng vào docs/ci luôn hay chờ thêm dữ liệu") — Pi Em quyết: ghi vào đây dưới dạng đề xuất, chờ đủ 3 nightly xanh mới chốt thành quy tắc.

## Day 81 (11/12) — kiểm sâu hơn
- Lần đầu có 2 nightly để so sánh: xem nightly có báo CVE mới không, run schedule có giữ thời gian chạy ổn định không (7/7 job xanh).

## Mục A (restore rehearsal) — đề xuất của Claude, chưa chốt
- Claude (verdict Ngày 79) cho rằng hoãn tới vòng 41 là quá dài, nghiêng về xếp vào ngày cố định (ví dụ ngay sau 3 nightly xanh).
- Chỉ thị của Henry (05/12) vẫn đứng: hoãn rehearsal để tập trung tính năng. Đề xuất của Claude không tự ghi đè — chờ Henry quyết (đưa lại vào Day 81).

## Đếm nightly xanh liên tiếp (cập nhật 11/12)
- Nightly xanh liên tiếp: **2** — run schedule 48225100879 (09/12, head 2c94bc0, success, 12m18s) + 48500945047 (10/12, head 1e9b55f, success, 7/7 job xanh, nightly audit `found 0 vulnerabilities`, 11m56s). Link: https://github.com/dinhhuong105/flowershop/actions/runs/48225100879 và https://github.com/dinhhuong105/flowershop/actions/runs/48500945047
- Còn cách ngưỡng "3 nightly xanh": 1 (cần thêm nightly 11/12 xanh).
- Lưu ý: nightly 10/12 về muộn 13 tiếng (lịch 02:00 VN, chạy 15:02 VN) — GitHub schedule delay; nightly 11/12 chưa chạy lúc kiểm Day 81 (~05:30 VN 11/12), có thể về muộn trong ngày. Thời gian chạy 2 nightly ổn định (~12 phút).
- Lưu ý cũ: workflow CI chỉ tạo 08/12 18:56 nên không có run schedule nào trước 09/12.

## Checklist Day 81 (11/12) — kiểm nhẹ
- Health trả đúng commit head lúc kiểm.
- Smoke-live 22/22.
- Run mới nhất trên main còn xanh; nightly gần nhất (10/12 và 11/12) — đếm lại số nightly xanh liên tiếp, cập nhật con số ở trên.
- Audit fail-closed: script không đổi; xem nightly có báo CVE mới không.
- Workflow live vẫn khớp docs/ci/ci.yml.txt (2 chỗ comment không ảnh hưởng đã biết).
- Baseline 21/3/4 (nếu kiểm).

## XFF — CHƯA KIỂM
- Chưa kiểm live, Vercel not_connected, Henry quyết bỏ qua tạm thời (09/12). Không đánh dấu xanh, không gộp vào kết quả xanh.
- Khi Henry kết nối Vercel thì kiểm XFF ngay trong lượt đó, không đợi lịch cách ngày (verdict Ngày 78).
