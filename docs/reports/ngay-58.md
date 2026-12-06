# Báo cáo Ngày 58 — sửa 3 lỗi P1 voucher + test tranh lượt + sao lưu có voucher + E2E 3 luồng mới — (Pi Em quyết định tag sau kiểm độc lập)

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ hai mươi ba liên tiếp (Henry)

- **Mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM** vì Henry quyết định 05/12 ~10:22 giờ VN: **"bỏ qua phần này đi, tập trung phát triển các chức năng của dự án"** — bỏ qua xoay khóa (P1 verdict Ngày 52) + diễn tập khôi phục + kiểm cron đêm 05→06/12, tập trung làm chức năng. Mục A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Việc xoay khóa do Pi Em + Henry làm trực tiếp trong ngày 05/12 (ngoài phạm vi team Ngày 58) — không ảnh hưởng trạng thái mục A (diễn tập vẫn chưa chạy).

## §0. Khảo sát (06/12 ~10:40–11:35 giờ VN)

- Nguồn: verdict Claude chat `9d863d8f-c43d-426c-9b7e-5fe1a58113e7`, ~09:59 giờ VN 06/12/2026; đặc tả `~/workspace/ngay-58-dac-ta.md`.
- Ngày 57 ĐÓNG CÓ ĐIỀU KIỆN, giữ tag v1.0-rc19. Điều kiện của Claude: **chưa tạo hoặc phát mã giảm giá nào trên live cho đến khi sửa xong 3 lỗi P1** dưới đây. Ngày 58 sửa đúng 3 lỗi đó (P1.1, P1.2, P1.3) + thêm test tranh lượt (P2.1), test sao lưu có voucher (P2.2), E2E 3 luồng mới (P3).
- Branch làm việc `day58-work`, HEAD team `94cfceb` (6 commit). Base so sánh: `367269a` (tag v1.0-rc19).
- **VM bị thay 1 lần trong ca** (~10:51 giờ VN, uptime 2 phút lúc kiểm, Postgres DOWN) — dựng lại NGAY theo quy tắc đứng: `bash scripts/rebuild-vm.sh`, log `~/workspace/day58-shots/pi-rebuild-vm58.log`: **PASS lần 1** (baseline 21/3/4, tự kiểm 9/9), không cần chạy lần 2. Battery run 1 (bắt đầu 10:40:09) bị VM thay giết giữa chừng khi đang chạy suite quality (sau totp 13/13), log `pi-battery58-run1.log` dở dang, **KHÔNG có dòng EXIT=**, không được tính — đã chạy lại từ đầu 2 lần (run1b + run2b, xem §6).
- Điều kiện tag rc20 (đề xuất, Pi Em quyết ở §10): có đổi code + mọi cổng xanh + unit ≥ 809, test-db ≥ 328, e2e ≥ 164 cộng test mới, og-image 18, test:head 6+2. V1 LIVE chưa kiểm (chờ Henry) không chặn tag.
- Quy tắc giữ nguyên: không ghi thử vào DB live hay Blob Production; 2FA và email vẫn TẮT; số test không giảm ở cổng nào; chỉ gắn tag mới khi có đổi code và mọi cổng xanh; mọi kết luận test-db đọc CẢ phần "✖ failing tests:" VÀ exit code; mỗi lần chạy dùng tên log DUY NHẤT trong `~/workspace/day58-shots/`, không ghi đè. Quy ước tên (verdict Ngày 57 mục 6): diễn tập khôi phục gọi là "mục A (diễn tập)", chức năng tra cứu đơn gọi là "tra cứu đơn".

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Tét Tơ kiểm độc lập; log đọc trực tiếp, không tin miệng)

### P1.1. Dòng giảm giá ở mọi nơi hiện tiền đơn có mã — ĐẠT

- Code đọc trực tiếp: `src/components/order/OrderDetails.tsx` thêm dòng "Giảm giá (mã X): −N" khi đơn có mã, các dòng cộng đúng bằng tổng (dùng ở trang đơn khách `/order/:code`); trang chi tiết đơn admin (`src/app/admin/orders/[code]/page.tsx` + `src/lib/admin/orders.ts`); tin Telegram (`src/lib/telegram.ts`, `buildTelegramMessage`); email chủ shop + email khách (`src/lib/email.ts`).
- Red-first có thật: `p11-red-unit.log` — **tests 36, pass 31, fail 5**. Xanh sau sửa: `p11-green-unit.log` — **36/36**. Test mới: **6 unit** (OrderDetails 2 + email 2 + Telegram 2).
- **Tét Tơ chạy lại bằng tay, độc lập:** `pi-p11-p12-unit58.log` — **49 pass, 0 fail** (chạy chung các file unit chạm bởi P1.1 + P1.2: OrderDetails, email, telegram, voucher).

### P1.2. Giới hạn tốc độ xem trước mã + gộp lỗi cho khách — ĐẠT

- Code đọc trực tiếp: `previewVoucherAction` giới hạn **10 lần/phút/IP** bằng module rate-limit chung (`VOUCHER_PREVIEW_RATE_LIMIT = 10`, `VOUCHER_PREVIEW_RATE_WINDOW_MS = 60_000`, `src/lib/voucher.ts:98-99`), **fail-closed** (bộ đếm DB lỗi thì đóng, trả "Hệ thống đang bận"). `placeOrder` khi có mã cũng chịu cùng giới hạn (10 lần/phút/IP) để không dò mã bằng cách gửi đơn liên tục (`src/app/actions/order.ts:201`).
- Lỗi trả cho khách gộp thành **MỘT câu chung** `VOUCHER_GENERIC_ERROR = "Mã giảm giá không hợp lệ hoặc đã hết hạn."` cho các trường hợp mã không tồn tại / đã tắt / hết hạn — không phân biệt mã nào có thật. `validateVoucher` nội bộ vẫn phân biệt (để `placeOrder` map đúng), chỉ lỗi trả cho khách mới gộp.
- Red-first có thật: `p12-red-unit.log` — **tests 13, pass 9, fail 4**. Xanh sau sửa: `p12-green-unit.log` — **13/13** (unit); `p12-green-ratelimit-db.log` — **10/10** (db). Test mới: **4 unit + 1 db**.
- **Tét Tơ chạy lại bằng tay, độc lập:** unit `pi-p11-p12-unit58.log` — **49 pass, 0 fail**; db `pi-p12-p21-db58.log` — **17 pass, 0 fail** (rate-limit + voucher db, gồm cả test P2.1).

### P1.3. Ngày hết hạn của mã theo giờ VN — ĐẠT

- Code đọc trực tiếp: `src/lib/vn-datetime.ts` — `parseVnDateTimeLocal` (đọc giá trị admin nhập là giờ VN, trừ 7h sang UTC) + `formatVnDateTimeLocal` (đổ ngược ra form sửa theo giờ VN). `validateVoucherForm` (`src/lib/admin/vouchers.ts:62-66`) dùng `parseVnDateTimeLocal` cả khi lưu mới và khi sửa; form sửa đổ ngược bằng giờ VN (`src/components/admin/VoucherForm.tsx`, `src/app/admin/vouchers/[id]/page.tsx`).
- Test chạy với **TZ=UTC**: nhập `2099-12-31T23:59` giờ VN → lưu thành 16:59Z (`Date.UTC(2099, 11, 31, 16, 59)`), mở form sửa đổ ngược ra đúng `2099-12-31T23:59` — không còn lỗi hết hạn lúc 06:59 ngày 01/01 giờ VN.
- Red-first có thật: `p13-red-unit.log` — **tests 8, pass 5, fail 3**. Xanh sau sửa: `p13-green-unit.log` — **8/8**. Test mới: **3 unit**.
- **Tét Tơ chạy lại bằng tay, độc lập:** `pi-p13-unit58.log` — **8 pass, 0 fail**.

### P2.1. Test tranh lượt cuối (2 đơn song song) — ĐẠT

- Test mới (`src/lib/voucher.db.test.ts:233`): hai `createOrder` song song với cùng mã 1 lượt → **đúng 1 đơn thành công, `usedCount = 1`, đúng 1 redemption** — chạm tới cơ chế `updateMany` có điều kiện (test Ngày 57 chỉ đặt tuần tự nên đơn thứ hai đã bị `validateVoucher` chặn trước).
- Log Cốt Đơ: `p21-voucher-db.log` — **7/7** (cả file voucher.db.test.ts). Test mới: **1 db**.
- **Tét Tơ chạy lại bằng tay, độc lập:** `pi-p12-p21-db58.log` — **17 pass, 0 fail**, trong đó có test "tranh lượt cuối" ✔.

### P2.2. Sao lưu và khôi phục có voucher — ĐẠT

- Test mới (`src/lib/backup/restore.db.test.ts`): vòng đủ có dữ liệu `Voucher` + `VoucherRedemption` — mã + đơn dùng mã + redemption khôi phục đúng, **sequence hai bảng nối tiếp** đúng.
- Quy trình cho bản sao lưu cũ ghi vào `src/lib/backup/FORMAT.md` (mục "Bản sao lưu cũ (tạo trước migration mới) — Ngày 58 P2.2"): khôi phục bằng code cũ rồi `migrate deploy` lên (giữ được dữ liệu cũ), hoặc dùng bản sao lưu mới tạo sau deploy. Luật từ chối khi migration khác nhau không đổi.
- Log Cốt Đơ: `p22-restore-db.log` — **1/1** (chỉ test mới). Test mới: **1 db**.
- **Tét Tơ chạy lại bằng tay, độc lập:** `pi-p22-restore58.log` — **22 pass, 0 fail** (cả file restore.db.test.ts).

### P3. E2E cho 3 luồng mới — ĐẠT

- Suite mới `e2e/day58.e2e.mjs` — **19 check**: (a) tra cứu sai SĐT → báo không tìm thấy, không hiện kết quả, không lộ tên người đặt; (b) áp mã E2E10 ở checkout rồi đặt đơn thành công, trang cảm ơn hiện dòng giảm giá, tổng tiền sau giảm đúng (tiền hàng + ship − giảm = tổng: 801.000 + 25.000 − 80.100 = 745.900); (c) đổi khoảng ngày ở `/admin/revenue` → số liệu đổi đúng (doanh thu hôm nay 745.900, 01/2025 = 0).
- Cốt Đơ chạy 2 lần: run 1 `p3-e2e-day58-run1.log` — **16 PASS, 3 FAIL** (3 check doanh thu trả null); run 2 `p3-e2e-day58-run2.log` — **19 PASS, 0 FAIL**. Nguyên nhân 3 null ở run 1 **không xác định được từ log** — chỉ ghi nhận, không khẳng định là flake.
- **Tét Tơ chạy lại bằng tay, độc lập:** `pi-p3-e2e58.log` — **19 PASS, 0 FAIL, đếm 418/Hydration = 0**, DB về đường chuẩn ĐÚNG.
- Ghi chú nhỏ (verdict Ngày 57 mục 6): trang `/admin/revenue` đã ghi rõ "Top sản phẩm tính theo giá dòng, chưa trừ giảm giá, không gồm phí ship." (`src/app/admin/revenue/page.tsx:140`).

### Ghi chú nhỏ — run 4 Ngày 57 "Connection closed"

- Run 4 Ngày 57 "Connection closed": **CHƯA RÕ nguyên nhân**, không tái hiện ở run 6/7 — bằng chứng hiện có chưa đủ để khẳng định là flake. (Đính chính cách ghi ở báo cáo Ngày 57, nơi đã ghi là "flake do đóng trình duyệt/cuộn suite".)

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### P1.3 (Ngày 54). SĐT trong CSV — CHƯA KIỂM (Henry)

- Chờ Henry mở CSV mẫu `~/workspace/day54-shots/pi-phone-sample54.csv` bằng đúng phần mềm shop dùng và trả lời 3 ý theo `pi-phone-check54.md`.

### P2 (Ngày 54). V1 ảnh URL → Blob thật — CHƯA KIỂM (Henry + team)

- Chờ Henry đồng ý dùng store Blob riêng và tự đặt token vào `.env` local. V1 LIVE chờ Henry đồng ý + đặt token. Khi chạy LIVE: mở trang nhìn tận mắt ảnh hiển thị, hoặc kiểm `naturalWidth > 0` bằng Playwright.

### B. Các mục khác chưa kiểm

- **Mục A (diễn tập khôi phục): vẫn CHƯA KIỂM, vòng 23** — chặn go-live, lập chỉ mục và chuyển khoản. Khi diễn tập, dùng một bản sao lưu mã hóa bằng khóa mới, và giữ bản cũ cho đến khi bản mới được xác minh.
- **Khóa:** trước go-live xoay lại một lần nữa, Henry tự đặt, không dán giá trị vào chat. (Cả 3 khóa đã xoay tối 05/12 nhưng đã đi qua chat nên vẫn tính là đã lộ theo chuẩn Claude.)
- **V1.1 LIVE + V1.2–V1.9 LIVE** với token thật: chưa chạy.
- **2 câu hỏi của Claude (verdict Ngày 57 mục 6) — team Ngày 58 KHÔNG tự quyết, chờ Henry:**
  1. Hủy đơn có trả lại lượt mã giảm giá không? (hiện tại: KHÔNG trả lại)
  2. CSV xuất đơn có thêm cột "Giảm giá" không? (hiện tại: giữ 11 cột, không thêm — với đơn có mã, tiền hàng + phí ship ≠ tổng tiền)
- **Giới hạn kiểm Ngày 58:** 3 lỗi P1 được kiểm bằng unit/db test + đọc code + e2e suite day58; chưa bấm thử bằng tay trên trình duyệt các luồng: nhập ngày hết hạn mã ở form admin với TZ khác, dò mã quá 10 lần/phút, áp voucher ở checkout thật ngoài e2e. E2E suite day58 phủ 3 luồng mới nhưng không phủ form admin voucher.

## §6. Mức kiểm tối thiểu — battery đầy đủ (Tét Tơ kiểm độc lập, 06/12)

- **Battery run 1 (10:40:09–~10:51 giờ VN, KHÔNG HOÀN THÀNH):** bị **VM thay giết giữa chừng** (đang chạy suite quality, sau totp 13/13 — log `~/workspace/day58-shots/pi-battery58-run1.log` dở dang, **KHÔNG có dòng EXIT=**). Lúc đó mọi cổng verify đã PASS (typecheck, lint, unit, og, build, test-db, test-security) và e2e shop/checkout/day58/admin/totp đều PASS. Không tính là pass hay fail — dựng lại VM rồi chạy lại từ đầu 2 lần.
- **Battery run 1b: EXIT=0** (10:55:21–11:11:39 giờ VN, log `~/workspace/day58-shots/pi-battery58-run1b.log` + `run-2026-12-06_10-55-21/`; HEAD `94cfceb`). verify: typecheck PASS (6s), lint PASS (16s), unit **822/822 PASS** (45s), og-image **18/18** (5s), build PASS (81s), test-db **331/331 PASS** (145s), test-security PASS (45s), không có dòng `✖ failing tests:`. e2e **183/183 PASS** (shop 31, checkout 16, day58 19, admin 50, totp 13, quality 54), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false.
- **Battery run 2b: EXIT=0** (11:13:28–11:30:19 giờ VN, log `~/workspace/day58-shots/pi-battery58-run2b.log` + `run-2026-12-06_11-13-28/`; HEAD `94cfceb`). verify: typecheck PASS (5s), lint PASS (14s), unit **822/822 PASS** (33s), og-image **18/18** (5s), build PASS (82s), test-db **331/331 PASS** (155s), test-security PASS (38s), không có dòng `✖ failing tests:`. e2e **183/183 PASS** (shop 31, checkout 16, day58 19, admin 50, totp 13, quality 54), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false.
- test:head (chạy riêng sau khi khởi server standalone bằng `bash scripts/start-standalone.sh 3443` — PID 26825, home 200, log `~/workspace/day58-shots/pi-start-standalone58.log`): **6 PASS + 2 SKIP, exit 0**, log `~/workspace/day58-shots/pi-test-head58.log` (2 SKIP là trang volatile 404 — cần fixture trong DB, giống mốc Ngày 54/55/56/57).
- So với mốc rc20 (unit ≥ 809, test-db ≥ 328, e2e ≥ 164 + test mới, og-image 18, test:head 6+2): unit 822 (+13 so với mốc, +13 so với Ngày 57), test-db 331 (+3 so với mốc, +3 so với Ngày 57), e2e 183 (+19 so với Ngày 57, đúng bằng suite day58 mới), og-image 18 (=), test:head 6+2 (=) — **số test không giảm ở cổng nào**, đủ điều kiện tag theo §0 (quyết định tag ở §10).
- Ghi chú đếm test mới: unit (script `test`) tăng 809 → 822 = **+13** (P1.1 6 + P1.2 4 + P1.3 3); test-db tăng 328 → 331 = **+3** (P1.2 1 + P2.1 1 + P2.2 1); e2e tăng 164 → 183 = **+19** (suite day58). Tổng test mới của Ngày 58 = **35** (6 P1.1 + 5 P1.2 + 3 P1.3 + 1 P2.1 + 1 P2.2 + 19 P3).
- Không sửa code để chạy battery (không có commit fix nào sau battery — cả 2 lần battery xanh ngay ở HEAD `94cfceb`). Không bị thay VM trong 2 lần battery đạt liên tiếp (run 1b + run 2b).

## §8. Đếm file Ngày 58 + kết luận

- Diff so với `367269a` (6 commit team + báo cáo này): **27 file, +944/−19** (26 file team +845/−19; báo cáo này +99 dòng).
- Báo cáo này: 99 dòng, sha256 `1794e990b617813dee840df39bf5ce52732319d4073885850ae8c8b0a632aa3e` (tại commit `aa49b5b`; commit §8 này chỉ thay placeholder sha256, số dòng không đổi).
- Kết luận: P1.1 ĐẠT (dòng giảm giá ở trang đơn khách, chi tiết admin, Telegram, email — 6 test mới, Tét Tơ chạy lại 49/49 unit); P1.2 ĐẠT (giới hạn 10 lần/phút/IP fail-closed cho xem trước mã + đặt đơn có mã, lỗi gộp một câu chung — 4 unit + 1 db, Tét Tơ chạy lại 49/49 unit + 17/17 db); P1.3 ĐẠT (ngày hết hạn theo giờ VN, test TZ=UTC 31/12 23:59 VN → 16:59Z, đổ ngược đúng — 3 test mới, Tét Tơ chạy lại 8/8); P2.1 ĐẠT (2 đơn song song cùng mã 1 lượt → 1 thành công, usedCount = 1, 1 redemption — Tét Tơ chạy lại 17/17 db); P2.2 ĐẠT (vòng đủ Voucher + VoucherRedemption, sequence nối tiếp, quy trình bản cũ trong FORMAT.md — Tét Tơ chạy lại 22/22); P3 ĐẠT (e2e 19/19 — tra cứu sai SĐT, áp mã checkout, đổi khoảng ngày revenue — Tét Tơ chạy lại 19/19; run 1 của Cốt Đơ 16/19 với 3 null chưa rõ nguyên nhân); battery 2 lần liên tiếp EXIT=0 (run 1b + run 2b) + test:head 6+2, số test không giảm; run 4 Ngày 57 "Connection closed" đính chính thành CHƯA RÕ nguyên nhân; P1.3 (Ngày 54) CHƯA KIỂM (chờ Henry mở CSV), P2 LIVE CHƯA KIỂM (chờ Henry đồng ý store + đặt token), mục A (diễn tập) vẫn CHƯA KIỂM (vòng 23), 2 câu hỏi voucher chờ Henry; tag rc20 theo §0 do Pi Em quyết định ở §10.

## §10. Kiểm độc lập của Pi Em (06/12 ~11:35–11:53 giờ VN)

- **VM:** uptime 45 phút lúc 11:35, Postgres online — không cần dựng lại. (VM đã bị thay 1 lần trong ca ~10:51; team dựng lại PASS, log `pi-rebuild-vm58.log`.)
- **Diff kiểm lại:** `git diff 367269a..3217e1f` = **27 file, +944/−19** — khớp §8. Báo cáo tại `aa49b5b`: **99 dòng, sha256 `1794e990b617813dee840df39bf5ce52732319d4073885850ae8c8b0a632aa3e`** — khớp §8. Không đụng `scripts/verify.sh`, không đụng code xác thực, không đụng blob-v1.
- **Log đọc trực tiếp (không tin miệng):** P1.1 red `p11-red-unit.log` 36 test / 31 pass / 5 fail → xanh 36/36; Tét Tơ chạy lại 49/49 (`pi-p11-p12-unit58.log`). P1.2 red 13/9/4 → xanh 13/13; rate-limit db 10/10; Tét Tơ db 17/17 (`pi-p12-p21-db58.log`). P1.3 red 8/5/3 → xanh 8/8; Tét Tơ 8/8 (`pi-p13-unit58.log`). P2.1 voucher db 7/7; P2.2 restore db 1/1; Tét Tơ restore 22/22 (`pi-p22-restore58.log`). P3: Tét Tơ chạy lại 19/19 (`pi-p3-e2e58.log`); Cốt Đơ run 1 16/19 (3 check doanh thu trả null, nguyên nhân không xác định được từ log — ghi nhận, không khẳng định là flake), run 2 19/19.
- **Chốt chặn P1.2 đọc code trực tiếp:** `src/lib/voucher.ts` có `VOUCHER_GENERIC_ERROR = "Mã giảm giá không hợp lệ hoặc đã hết hạn."` và `VOUCHER_PREVIEW_RATE_LIMIT = 10` — khớp báo cáo. (Giới hạn ở `placeOrder` chứng minh qua test module rate-limit chung + kiểm code, không có test gọi trực tiếp action — giới hạn đã ghi trong báo cáo.)
- **Battery của Pi Em:** `bash scripts/run-battery.sh ~/workspace/day58-pi-shots/pi-verify-full58-main.log` — **EXIT=0** (11:36–11:53 giờ VN). unit **822/822**, test-db **331/331** (0 dòng `✖ failing tests:`), og-image **18/18**, test-security PASS, build PASS, e2e **183/183** (shop 31, checkout 16, day58 19, admin 50, totp 13, quality 54), đếm 418/Hydration **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false.
- **test:head của Pi Em:** khởi server 3443 bằng `bash scripts/start-standalone.sh` (home 200), `npm run test:head` — **6 PASS + 2 SKIP, exit 0**, log `~/workspace/day58-pi-shots/pi-test-head58.log` (2 SKIP là trang volatile 404 — cần fixture trong DB, giống mốc Ngày 54–57).
- **Mục A kiểm lại trên live (11:36 giờ VN):** cron không secret → **401** (đúng); `/api/health/backup` → `{"ok":true}`; trang chủ 200; `/api/health` → `{"ok":true,"commit":"367269a"}`. Mục A vẫn **CHƯA KIỂM, vòng 23**.
- **Kết luận: Ngày 58 ĐÓNG, giữ tag mới v1.0-rc20** — có đổi code (27 file) và mọi cổng xanh: unit 822 (≥ 809), test-db 331 (≥ 328), e2e 183 (≥ 164 + test mới), og-image 18, test:head 6+2. Điều kiện của Claude (chưa tạo/phát mã trên live) đã được đáp ứng bằng việc sửa xong 3 lỗi P1; team không tạo/phát mã nào trên live trong Ngày 58. P1.3 (Ngày 54), P2 LIVE, mục A diễn tập (vòng 23) và 2 câu hỏi voucher vẫn chờ Henry.
