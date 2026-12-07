# Báo cáo Ngày 68 — Chuẩn hóa SHA cho checker + xác nhận TBD Ngày 67 đã điền + theo dõi flake (ngày nhẹ)

Repo: dinhhuong105/flowershop. Ngày 68 xong, đề xuất GIỮ tag v1.0-rc25 (không gắn rc26). Không đổi code production — chỉ đổi scripts + test + tài liệu. P1 checker chấp nhận SHA rút gọn; P2 xác nhận §7/§10 báo cáo Ngày 67 đã điền đủ; P3 flake "Connection closed" không tái hiện (0/40 lần liên tiếp) nhưng ghi nhận 1 lần rớt check sticky bar mobile ở lần 5/10 (lỗi timing hiếm đã biết, xem §4); P4 mục A vòng 31.

## §0. Điều kiện đóng Ngày 67 + giá trị TBD của báo cáo Ngày 67
- Verdict Claude (chat 3dea04f4, ~11:37 07/12/2026): **Ngày 67 ĐÓNG, giữ v1.0-rc25, không gắn rc26.** Không có điểm nào chặn đóng. Ngày 68 là ngày nhẹ theo đúng gợi ý của Claude: điền TBD, sửa nhỏ checker, rồi dừng trước các mục cần Henry.
- Giá trị TBD của báo cáo Ngày 67 (điền ở đây theo quy tắc mới): đẩy Ngày 67 → `0ab142a` (askpass #248); KHÔNG tag mới, giữ v1.0-rc25. SHA map Ngày 67 (day67-work → main, theo THỨ TỰ ĐẨY): 2416b7b→f7b9f86, 5e00f8b→a16f633, 8a2df98→70a50e8, d45e279→deee6de, 2c77b8d→09d8ff4, 3febd3e→a1e48e7, c5ac71d→0ab142a. Diff vs 80087f7: 6 file, +109/−13. Local main = remote main = `0ab142a` (lúc đẩy); branch day67-work/day67-push đã xóa.
- Kiểm live sau đẩy Ngày 67 ~11:33: smoke-live PASS 22/22 FAIL 0; `/api/health` commit `0ab142a`; `/tra-cuu-don-hang` 200; `/api/health/backup` ok.
- Báo cáo Ngày 67 tại `0ab142a`: 69 dòng, sha256 `a6db3cb36b07d2854b0fdb36a90ccfbc276952f027eea24b2f3d5edcde7f7eb8`.
- §10 Ngày 67 (Pi Em): đọc trực tiếp log battery team lần 1b + lần 2 (EXIT=0, unit 880, test-db 366, e2e 258, og 18, 418=0; HEAD đầu = HEAD cuối mỗi lần; checker mới PASS cả 2 lần; bước test-battery-head PASS 10/10 trong cả 2 lần) + battery Pi Em độc lập EXIT=0 cùng số (11:12–11:28, HEAD lúc kết thúc = c5ac71d = đúng cây sẽ đẩy; bước test-battery-head trong battery Pi Em cũng PASS 10/10) + test:head 6+2 EXIT=0.
- **Đính chính sau đẩy Ngày 67 (Pi Em đã làm ngay, không đợi Ngày 68):** commit `2936ae9` (askpass #249) điền §7 + §10 của `docs/reports/ngay-67.md` (1 file, 5+/5−); hash mới của file sau khi điền: `aa05c859929878217d79265d3a4ce36fda7d23498c0568204a2d9097e3c6c183`; local main = remote main = `2936ae9`.

## §1. P0 — Xác minh đóng Ngày 67: ĐÃ XÁC MINH
- `v1.0-rc25^{commit}` = `19827c1`, HEAD lúc bắt đầu = `2936ae9`, live `/api/health` trả `2936ae9` (commit đính chính đã lên live).
- DB local baseline nguyên vẹn: 21 SP / 3 đơn / 4 danh mục (kiểm bằng script Prisma trước khi làm việc; VM có uptime 1:02 lúc bắt đầu ca nhưng Postgres online và dữ liệu đủ, không cần rebuild).

## §2. P1 — Chuẩn hóa SHA cho checker: ĐẠT
- `scripts/check-battery-head.sh` nay tự chuẩn hóa SHA đích bằng `git rev-parse --verify "<sha>^{commit}"` (chạy trong thư mục repo của script): chấp nhận SHA đầy đủ 40 ký tự lẫn rút gọn (≥7 ký tự, chỉ hex). SHA không tồn tại / mơ hồ / không phải hex → FAIL với thông báo rõ.
- Red-first: suite checker trước khi sửa 10/10 PASS (baseline); demo tay SHA rút gọn `2936ae9` làm TARGET → FAIL đúng (log `~/workspace/day68-shots/pi-p1-red-short-sha.log`); thêm 3 ca kiểm mới (SHA rút gọn đúng, SHA rút gọn sai, SHA đầy đủ đúng) rồi chạy lại → **12/13, rớt đúng ca "SHA rút gọn đúng"** (log `~/workspace/day68-shots/pi-p1-checker-red.log`).
- Sau khi sửa checker: **13/13 PASS** (log `~/workspace/day68-shots/pi-p1-checker-green2.log`); `npm run test:battery-head` EXIT=0 cùng số.
- Chi tiết test: 2 ca cũ dùng SHA giả `aaaa…` làm TARGET đã rớt sau khi sửa (rev-parse không giải quyết được SHA không có trong lịch sử) — đây là lỗi test, không phải lỗi checker: đã đổi sang commit thật trong repo (`2936ae9…` làm SHA đúng, `19827c1…` làm SHA sai) kèm comment giải thích; chạy lại → 13/13.
- Kiểm tay thêm: SHA rút gọn `2936ae9` trên log battery thật → PASS; SHA không tồn tại `deadbee` → FAIL đúng.
- Cập nhật comment đầu script + ghi chú cách dùng: bỏ ghi chú cũ "phải truyền SHA đầy đủ", thay bằng "chấp nhận cả SHA đầy đủ 40 ký tự lẫn rút gọn (≥7 ký tự)".

## §3. P2 — Xác nhận TBD báo cáo Ngày 67 đã điền: ĐẠT
- Từ commit `2936ae9`: `docs/reports/ngay-67.md` 69 dòng, sha256 `aa05c859929878217d79265d3a4ce36fda7d23498c0568204a2d9097e3c6c183` (khớp §0 đặc tả Ngày 68). §7 đã điền đủ giá trị thật (đẩy `0ab142a`, SHA map theo thứ tự đẩy, kiểm live, hash báo cáo); §10 đã điền đủ (battery team + battery Pi Em + test:head). **0 giá trị placeholder còn lại trong §7/§10.**
- Ghi rõ TRUNG THỰC: `grep -c TBD` trên toàn file = **8** (dòng 1, 3, 5, 7, 9, 15, 17, 57) — đó là cách dùng mô tả ("Điền TBD báo cáo Ngày 66" ở tiêu đề, §0 về Ngày 66, §2, đoạn quy trình "Cách xử lý TBD" ở dòng 57 trong §7), không phải placeholder. Đếm riêng theo phạm vi: §7 có 1 lần xuất hiện chữ "TBD" (dòng 57, mô tả quy trình — không phải giá trị còn trống), §10 có 0 lần. Không sửa file ngay-67.md, không viết lại lịch sử.
- Bản sao file tại 2936ae9 lưu ở `~/workspace/day68-shots/pi-p2-ngay67-2936ae9.md` để đối chiếu.

## §4. P3 — Theo dõi flake "Connection closed" của shop: ĐẠT cho flake được theo dõi; ghi nhận 1 lỗi khác
- Suite shop chạy 10 lần liên tiếp (E2E_SKIP_BUILD=1; build từ battery Pi Em Ngày 67, cây c5ac71d — chỉ khác docs/scripts so với cây hiện tại, không đổi code production nên SKIP_BUILD hợp lệ): **9/10 lần 32/32 PASS; lần 5/10 đạt 31/32 (1 FAIL)**. **0 lần xuất hiện "Connection closed" trong cả 10 lần** (log `~/workspace/day68-shots/pi-p3-shop10x68.log`, 07/12 11:40:27–11:48:37 giờ VN, mỗi lần 44–57s).
- Tổng cộng flake "Connection closed" chưa tái hiện trong **40 lần chạy shop liên tiếp** (10 lần Ngày 65 + 10 lần Ngày 65 đính chính + 10 lần Ngày 66 + 10 lần Ngày 68; Ngày 67 không chạy lại shop 10×, ghi rõ).
- Lỗi ở lần 5/10 KHÔNG phải flake được theo dõi: check `390: thanh mua mobile (sticky buy bar) hiện khi cuộn` rớt với lý do `hidden` (log shot `e2e/shots/e2e-2026-12-07T04-43-44.log`, dòng 44; bản sao lưu ở `~/workspace/day68-shots/pi-p3-run5-flake-sticky-bar.log` + output chạy ở `pi-p3-run5-out.log`). Cơ chế check: sau khi cuộn xuống cuối trang SP ở viewport 390×844, poll tối đa 10 lần × 500ms chờ bar hiện qua IntersectionObserver + transition; lần này sau đủ 5s poll bar vẫn `hidden`. Comment trong code (`e2e/shop.e2e.mjs` dòng 205–207) đã ghi check này "từng rớt 1 lần ở full run do đo quá sớm" — tức đây là lỗi timing hiếm đã biết, tái hiện lần 2 (1/10 lần chạy này, 9/10 lần còn lại PASS, kể cả lần chạy ngay sau).
- Không sửa code theo đặc tả P3 (P3 chỉ theo dõi flake "Connection closed"; lỗi sticky bar ghi nhận để Claude quyết ngày sau). Giữ nguyên allowlist, không nới rộng. Đường allowlist trong-cửa-sổ vẫn chỉ có unit test bao phủ, chưa từng bị lỗi thật kích hoạt — ghi rõ trạng thái này.

## §5. P4 — Trang chờ Henry: ĐẠT
- `docs/cho-henry-quyet-dinh.md` cập nhật ngày Ngày 68, mục A thành **vòng 31** (Ngày 35–68), ghi rõ "hoãn ≠ bỏ", vẫn chặn go-live, lập chỉ mục, chuyển khoản.
- Không thêm mục mới. CI thật vẫn bị chặn do token thiếu scope workflow — mục đã mở từ trước, vẫn chờ Henry hoặc đổi token; ghi rõ ở đây, không nhắc riêng.

## §6. Battery + số test
- Battery lần 1: 11:50:29–12:07:15 giờ VN 07/12, **EXIT=0**, log `~/workspace/day68-shots/pi-battery68-run1.log`, per-step `run-2026-12-07_11-50-29`. HEAD lúc bắt đầu = HEAD lúc kết thúc = `2e67794` (commit báo cáo); cây chỉ bẩn `.github/workflows/` chưa commit (ngoại lệ đứng ci.yml). Đối chiếu bằng `scripts/check-battery-head.sh` → **PASS** (kiểm cả SHA rút gọn `2e67794` lẫn SHA đầy đủ — đều PASS, lần đầu dùng đường chuẩn hóa mới của P1).
- Battery lần 2: 12:08:56–12:22:44 giờ VN 07/12, **EXIT=0**, log `~/workspace/day68-shots/pi-battery68-run2.log`, per-step `run-2026-12-07_12-08-56`. HEAD lúc bắt đầu = HEAD lúc kết thúc = `2f3d797` (commit điền số liệu lần 1); cây chỉ bẩn `.github/workflows/` chưa commit. Đối chiếu bằng `scripts/check-battery-head.sh` (SHA rút gọn `2f3d797`) → **PASS**.
- Số test (cả 2 lần battery giống nhau): **unit 880/880** (fail 0); **test-db 366/366** ("✖ failing tests:" = 0); **e2e 258/258** (shop 32, checkout 16, day58 19, day59voucher 9, day60ratelimit 15, day61edengift 14, day62reviewqueue 32, admin 54, totp 13, quality 54); **og-image 18/18**; **test-security 23 PASS, 0 FAIL**; **418/Hydration 0**; bước **test-battery-head PASS** trong cả 2 lần battery. test:head: **6 PASS + 2 SKIP, EXIT=0** (log `~/workspace/day68-shots/pi-test-head68.log`, chạy riêng trên cây cuối sau battery 2).
- VM không bị thay trong ca làm việc của team Ngày 68 (11:37–12:24, uptime lúc bắt đầu 1:02, Postgres online suốt) nên không cần rebuild trong ca team. [Đính chính theo verdict Ngày 68: VM BỊ thay sau đó, trong ca kiểm độc lập của Pi Em (~12:32, uptime 0 phút, Postgres chưa cài) — Pi Em dựng lại NGAY và chạy lại battery từ đầu; xem §10.]

## §6b. Cây battery vs cây sẽ đẩy (rào chắn P3(a) Ngày 66, ghi rõ — không để chênh lệch âm thầm)
- Battery 1 chạy trên `2e67794` (commit báo cáo Ngày 68, chứa toàn bộ P0–P4 + bản nháp báo cáo). Đối chiếu bằng checker mới → PASS (HEAD đầu = HEAD cuối, chỉ bẩn `.github/workflows/`; kiểm cả SHA rút gọn `2e67794` lẫn SHA đầy đủ).
- Battery 2 chạy trên `2f3d797` (commit điền số liệu lần 1 — chỉ sửa `docs/reports/ngay-68.md`). Đối chiếu bằng checker → PASS.
- Cây sẽ đẩy = `2f3d797` + commit điền số liệu lần 2 này (chỉ `docs/reports/ngay-68.md`, diff xác minh dưới đây chỉ có 1 file tài liệu). Chênh lệch duy nhất là điền số liệu tài liệu; Pi Em chạy battery độc lập TRƯỚC khi đẩy, trên đúng cây sẽ đẩy `826de24` (12:35–12:51), để bao phủ đúng cây đã đẩy. [Đính chính theo verdict Ngày 68: câu cũ viết "Pi Em chạy battery độc lập trên main sau khi đẩy" là sai thời điểm — Pi Em chạy trước khi đẩy, không phải sau.]

## §7. Đẩy + kiểm live
- Đẩy → `c3d8d51` (askpass #250); KHÔNG tag mới, giữ v1.0-rc25. SHA map Ngày 68 (day68-work → main, liệt kê theo THỨ TỰ ĐẨY): 64386b9→3e8d9bb, 04bf79d→9e049fe, 2e67794→eef4dbe, 2f3d797→266c1ef, 826de24→c3d8d51. Diff vs 2936ae9: 4 file, +103/−5. Local main = remote main = `c3d8d51`; branch day68-work/day68-push đã xóa.
- Kiểm live sau đẩy ~12:55: smoke-live PASS 22/22 FAIL 0; `/api/health` commit `c3d8d51`; `/tra-cuu-don-hang` 200; `/api/health/backup` ok.
- Báo cáo này: `docs/reports/ngay-68.md` tại `c3d8d51`, 65 dòng, sha256 `0b00287abe28855afb9a275edd1cf4d8da2b956043da9fdca6e502c2cba64ff0` (tính từ `git show c3d8d51:docs/reports/ngay-68.md` rồi `sha256sum` — file không chứa hash của chính nó).
- Cách xử lý TBD (quy tắc mới từ verdict Ngày 66, áp dụng cho chính báo cáo này): sau khi đẩy, Pi Em điền các giá trị thật (§7 + §10) bằng một commit đính chính chỉ gồm tài liệu — giống P1 Ngày 67 đã làm cho báo cáo Ngày 66 — và ghi các giá trị đó ở §0 báo cáo Ngày 69. File báo cáo tại commit đẩy vẫn còn TBD là đúng quy trình (file không thể chứa SHA của chính commit nó nằm trong), miễn là TBD được điền ngay sau đó và §0 ngày sau có đủ giá trị.

## §8. Điều kiện tag Ngày 68
- Giữ v1.0-rc25 vì không đổi code production — chỉ đổi scripts + test + tài liệu.

## §9. Ghi chú khác
- Mục A vẫn chặn go-live / lập chỉ mục / chuyển khoản; "hoãn ≠ bỏ" — không ngày nào diễn đạt như thể go-live đã gần.
- Kiểm TBD đúng phạm vi (quy tắc mới từ đặc tả Ngày 68): `grep -c TBD` chỉ có nghĩa khi áp cho §7/§10 (nơi chứa giá trị placeholder); từ "TBD" dùng mô tả ở chỗ khác trong file không tính. Báo cáo này ghi rõ phạm vi kiểm và con số thực đo được (§3), không ép con số về 0 bằng cách viết lại lịch sử.

## §10. Pi Em kiểm độc lập (điền sau khi đẩy — commit đính chính chỉ gồm tài liệu)

- Đã đọc trực tiếp log battery team lần 1 + lần 2 (EXIT=0, unit 880, test-db 366, e2e 258, og 18, 418=0; HEAD đầu = HEAD cuối mỗi lần; checker mới PASS cả 2 lần, kiểm cả SHA rút gọn lẫn đầy đủ; bước test-battery-head PASS trong cả 2 lần) + log P3 (đọc trực tiếp: 10 dòng đếm theo lần đều ghi "0 lan" cho "Connection closed"; lần 5/10 rớt check sticky bar mobile với lý do `hidden`, đã đối chiếu log shot dòng 44 và comment code e2e/shop.e2e.mjs dòng 205–207 ghi check này từng rớt 1 lần ở full run do đo quá sớm — đúng là lỗi timing hiếm đã biết, khác với flake đang theo dõi) + chạy battery Pi Em độc lập EXIT=0 cùng số (12:35–12:51, log pi-verify-full68-main2.log; HEAD lúc kết thúc = 826de24 = đúng cây sẽ đẩy; bước test-battery-head trong battery Pi Em PASS 13/13) + test:head 6+2 EXIT=0 (log pi-test-head68.log). Xác nhận giữ tag v1.0-rc25 (không đổi code production).
- Lưu ý về VM trong ca kiểm độc lập của Pi Em: battery Pi Em lần đầu bị VM thay giết giữa chừng (~12:32, uptime 0 phút, Postgres chưa cài) — Pi Em dựng lại NGAY (lần rebuild đầu FAIL vì tiến trình apt-get update của runtime replay giữ khóa; đã giết CHỈ tiến trình update đó theo quy tắc đứng, không giết shell replay cha; rebuild lần 2 PASS, log pi-rebuild-vm68b.log, baseline đúng) rồi chạy lại battery từ đầu — log lần chạy bị giết giữ nguyên (pi-verify-full68-main.log, dở dang ở suite day62reviewqueue).
