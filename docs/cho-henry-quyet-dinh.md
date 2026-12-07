# Việc đang chờ Henry quyết định (Ngày 75 — 07/12/2026)

> Trang tổng hợp do team chuẩn bị. Pi Em trình Henry khi Ngày 64 xong.
> **Chưa có mục nào được code/thực hiện trước khi Henry trả lời.**
> Shop vẫn ở trạng thái: 2FA và email TẮT, chuyển khoản TẮT, indexing TẮT.

## 1. Quyền dùng ảnh EdenGift — CHẶN GO-LIVE

**Câu hỏi:** 179 sản phẩm nhập từ EdenGift dùng ảnh của họ theo cách nào —
tự chụp lại, xin phép EdenGift, hay chỉ dùng ảnh đã được phép?

**Hậu quả nếu chưa quyết:**
- Hàng rào kỹ thuật (Ngày 63 P1) vẫn khóa MỌI kích hoạt sản phẩm import:
  không hiện bán được bất kỳ sản phẩm EdenGift nào, dù duyệt lẻ hay hàng loạt.
- Không nhập thêm lô EdenGift nào lên live được cho tới khi quyết xong.
- Go-live bị chặn ở điều kiện thứ hai (mọi ảnh + tên import phải được Henry
  duyệt từng cái hoặc thay bằng nội dung của shop).

## 2. Giá khuyến mãi −5% đồng loạt — CHẶN DUYỆT HÀNG LOẠT

**Câu hỏi:** Giá bán của 179 sản phẩm EdenGift đang thấp hơn giá gốc 5%
đồng loạt — giữ nguyên như vậy hay chỉnh lại trước khi duyệt hàng loạt?

**Hậu quả nếu chưa quyết:**
- Hàng rào kỹ thuật vẫn chặn duyệt HÀNG LOẠT (duyệt lẻ từng sản phẩm vẫn
  được, nhưng sản phẩm vẫn ẩn cho tới khi mục 1 quyết xong).
- Nếu giá sai mà duyệt hàng loạt sau này, phải sửa tay từng sản phẩm
  (không có sửa giá hàng loạt).

## 3. Mục A — diễn tập khôi phục — VÒNG 30 NẾU KHÔNG LÀM

**Câu hỏi:** Khi nào diễn tập khôi phục từ bản sao lưu mã hóa khóa MỚI
(tạo sau migration P4 lên live)? Cần Henry: tải bản sao lưu MỚI từ
`/admin` + đọc 3 số live cùng thời điểm + đồng ý rõ chạy trên VM của Pi Em.

**Hậu quả nếu chưa làm:**
- Quy trình khôi phục chưa từng được chứng minh trên bản sao lưu mã hóa
  khóa mới — nếu live gặp sự cố, chưa biết chắc khôi phục có chạy được không.
- Bản sao lưu cũ trên Blob (mã hóa khóa CŨ, đã lộ qua chat) chưa xóa được —
  chỉ xóa sau khi diễn tập xác minh bản mã hóa khóa mới.
- Đây là vòng hoãn thứ 38 liên tiếp (Ngày 35–75). **Hoãn ≠ bỏ:** mục A vẫn chặn go-live, vẫn chặn bật lập chỉ mục, vẫn chặn bật chuyển khoản (theo verdict Ngày 36, nhắc lại ở verdict Ngày 64, Ngày 65, Ngày 65 đính chính và Ngày 66).

## 4. CSV Ngày 54 — CHẶN 2 VIỆC

**Câu hỏi:** Mở file `~/workspace/day54-shots/pi-phone-sample54.csv` bằng
đúng phần mềm shop dùng để mở CSV, rồi trả lời 3 ý trong
`pi-phone-check54.md`: (a) có thấy dấu `'` ở đầu ô SĐT không; (b) số 0
đầu của dòng 4 (`0900000054`) còn không hay đã mất thành `900000054`;
(c) ô `=2+5+cmd` có hiện nguyên văn bản không, hay đã chạy thành công
thức (ra số 7 / báo lỗi).

**Hậu quả nếu chưa trả lời:**
- Chặn (a) CSV thêm 2 cột "Mã giảm giá" + "Giảm giá" (đặc tả đã sẵn).
- Chặn (b) P1.3 chính thức (kiểm CSV trên điện thoại của Henry).

## 5. Xoay khóa trước go-live — CHẶN GO-LIVE AN TOÀN

**Câu hỏi:** Xoay lại cả 3 khóa (`CRON_SECRET`, `BACKUP_ENCRYPTION_KEY`,
`AUTH_ENCRYPTION_KEY`) — Henry tự đặt, không dán vào chat.

**Hậu quả nếu chưa xoay:**
- Cả 3 khóa đã xoay tối 05/12 nhưng đều đi qua chat nên vẫn tính là
  ĐÃ LỘ — khóa đang dùng cho sao lưu/cron/auth live có thể đã lộ.
- Không xoay lại trước go-live thì bản sao lưu live và phiên đăng nhập
  admin vẫn dựa trên khóa đã lộ.
- Sau khi xoay: phải làm lại bản sao lưu mới (khóa mới) và diễn tập
  khôi phục (mục 3) trước khi xóa bản cũ.

## 6. Kết nối Vercel — XFF THỰC TRÊN LIVE MÃI "CHƯA KIỂM" NẾU KHÔNG KẾT NỐI

**Câu hỏi:** Henry đăng nhập Vercel qua trang connect để Muse liệt kê
preview deployment và quan sát chuỗi X-Forwarded-For thực trên live?

**Hậu quả nếu chưa kết nối:**
- Không có cách nào liệt kê preview deployment (Vercel connector trên VM
  báo `not_connected`, không có `~/.vercel`, không có `VERCEL_TOKEN`);
  không có preview thì không quan sát được chuỗi XFF thực mà không đụng live.
- Cấu hình rate-limit `TRUSTED_PROXY_HOPS=1` mãi ở trạng thái "có nguồn"
  (tài liệu Vercel + test đơn vị mô phỏng 1 hop/2 hop từ Ngày 65 đính chính),
  chứ không phải "đã kiểm thực tế".
- Không gửi XFF giả lên live để kiểm (cấm theo đặc tả) — nên chỉ có 2 cách
  kiểm: preview deployment hoặc route chẩn đoán an toàn, cả hai đều cần
  kết nối Vercel.

---

## Chuẩn bị sẵn: dán ci.yml qua web GitHub để mở khóa CI (3 bước — Henry chỉ cần mở và dán)

Thuộc yêu cầu CI (số 2 ở đầu báo cáo Ngày 74): token GitHub hiện thiếu scope
workflow nên không commit được `.github/workflows/ci.yml`; dán tay qua web là
cách nhanh nhất để mở khóa CI, Henry mất khoảng 2 phút.

- **File đã kiểm cú pháp sẵn (Ngày 74):** nội dung cần dán là
  `docs/ci/ci.yml.txt` trong repo — đã kiểm bằng `python3 -c "import yaml;
  yaml.safe_load(...)"` ngày 07/12/2026, kết quả **YAML OK** (không lỗi cú pháp).
- **Bước 1:** Mở GitHub web → repo `dinhhuong105/flowershop` → bấm **Add file →
  Create new file**.
- **Bước 2:** Đặt tên file `.github/workflows/ci.yml`, dán toàn bộ nội dung
  file `docs/ci/ci.yml.txt` (mở file này trong repo, bấm Raw rồi copy).
- **Bước 3:** Bấm **Commit changes** (commit trực tiếp lên `main`).

Xong 3 bước thì CI thật chạy lần đầu ở lần push tiếp theo; team sẽ kiểm kết
quả chạy CI và báo lại. Nếu Henry đổi token có scope workflow thay vì dán tay
thì cũng được — báo team biết để commit file ci.yml qua git.

---

*Các mục 1–2 do Claude nêu 23:43 06/12 (chặn go-live, không chặn Ngày 62–64).
Mục 3–5 tồn đọng từ các ngày trước. Mục 6 do Claude nêu ở verdict Ngày 66
(cần Henry đăng nhập để kết nối Vercel). Không mục nào được team tự quyết thay Henry.*
