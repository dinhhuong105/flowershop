# Báo cáo Ngày 72 — Theo dõi thụ động, thu hẹp (ngày nhẹ)

Repo: dinhhuong105/flowershop. Ngày 72 xong, đề xuất GIỮ tag v1.0-rc25 (không gắn rc26). Không đổi code production — chỉ đổi test/script (P1 tùy chọn) + tài liệu. P1: precheck DB nay in thêm dòng chẩn đoán khi không tới được DB (red-first 0/5 → 5/5, thử end-to-end bằng cách dừng Postgres thật → EXIT=3 + đúng dòng "Postgres chưa chạy"); P2 theo dõi thụ động thu hẹp theo verdict (DỪNG routine shop 10×, không chạy battery chỉ để lấp bộ đếm); P3 mục A vòng 35.

## Hai yêu cầu đang chờ Henry (đưa lại ở đầu báo cáo, mỗi cái một dòng — theo verdict Ngày 71)
1. Kết nối Vercel (Henry đăng nhập qua trang connect) để kiểm chuỗi XFF thực — nếu chưa kết nối thì P1 XFF mãi "chưa kiểm".
2. CI thật: token GitHub thiếu scope workflow — cần Henry dán ci.yml qua web GitHub hoặc đổi token có scope workflow.

## §0. Điều kiện đóng Ngày 71 + giá trị TBD của báo cáo Ngày 71
- Verdict Claude (chat 780c4a95, ~17:42 giờ VN 07/12/2026): **Ngày 71 ĐÓNG, giữ v1.0-rc25, không gắn rc26.** Phạm vi đúng việc Claude giao (test-only, red-first 1/5 → 5/5, probe CDP thật đủ URL/viewport/thời điểm, không đụng code production); hai lần chạy đầu rớt (TS7006, VM bị thay) ghi trung thực và chạy lại toàn bộ, đạt yêu cầu. Ba chỗ cần sửa trong commit đính chính: (1) mẫu số #418 1/45 → 1/48, đã dùng 3/20; (2) mẫu số sticky bar 1/140 → 1/150 kèm cơ sở đếm; (3) mốc giờ P2 — là lỗi ở BẢN DÁN Pi Em gửi Claude, không phải ở file báo cáo (xem dưới).
- Giá trị TBD của báo cáo Ngày 71 (điền ở đây theo quy tắc mới): đẩy Ngày 71 → `646c0de` (askpass #257); KHÔNG tag mới, giữ v1.0-rc25. SHA map Ngày 71 (day71-work → main, theo THỨ TỰ ĐẨY): 56d8988→1e46d57, 793120c→e10382f, f91b79a→460eb05, 9eb50f2→34b0ad4, 07cd9a8→2af7737, 6648c16→646c0de. Diff vs 8c40210: 6 file, +216/−7. Local main = remote main = `646c0de` (lúc đẩy); branch day71-work/day71-push đã xóa.
- Kiểm live sau đẩy Ngày 71 ~17:40: smoke-live PASS 22/22 FAIL 0; `/api/health` commit `646c0de`; `/tra-cuu-don-hang` 200; `/api/health/backup` ok.
- Báo cáo Ngày 71 tại `646c0de`: 67 dòng, sha256 `1a1cd2699ea6821054e1298ce72aa820167f238e767faa96dd7c53115c0cd84f`.
- **Đính chính sau đẩy Ngày 71 lần 1 (Pi Em):** commit `e77b5d7` (askpass #258) điền §6 (cây sẽ đẩy = 07cd9a8 + 6648c16) + §7 + §10 (1 file, 7+/6−; §7 còn 1 lần chữ "TBD" ở đoạn mô tả quy trình, §10 có 0 lần — đúng phạm vi kiểm); hash mới của file: `12e3a6f9f67135da330ea30ebfafa1f727d46bd7d040174e19d14f3568d0b417`.
- **Đính chính sau đẩy Ngày 71 lần 2 (Pi Em, theo verdict Claude):** commit `d4c2dda` (askpass #259) sửa 3 điểm verdict nêu (1 file, 4+/4−): (1) mẫu số #418 1/45 → **1/48** (Ngày 71 thêm 3 battery chạy tới e2e: team run1b, team run2b, Pi Em; 2 lần chạy đầu rớt typecheck/EXIT=3 không chạy e2e nên không tính; ngưỡng nâng cấp đã dùng **3/20**); (2) mẫu số sticky bar 1/140 → **1/150** kèm cơ sở đếm đầy đủ (suite Ngày 68 (10) + chẩn đoán độc lập Ngày 69 (40) + suite thụ động Ngày 69 (10) + suite có chẩn đoán Ngày 70 (30) + biến thể Ngày 70 (40) + suite P2 Ngày 70 (10) + suite P2 Ngày 71 (10) = 150); (3) P2: ghi rõ 11 dòng đếm "0 lan" (= 10 lần chạy + 1 dòng tổng kết) + giờ UTC trong log. **LƯU Ý QUAN TRỌNG (lỗi của Pi Em, đã nhận): điểm 3 của verdict (mốc giờ P2 "09:28:40–09:35:?? giờ VN" + build 6648c16) là lỗi ở BẢN DÁN Pi Em gửi Claude, KHÔNG phải ở file báo cáo — file §3 từ đầu đã ghi đúng 16:28:40–16:35:55 giờ VN và build từ battery Pi Em Ngày 70 cây 2aba22d (đã đối chiếu trực tiếp log pi-p2-shop10x71.log: "Bat dau: 2026-12-07 09:28:40 UTC", "Build: .next hien co (tu battery Pi Em Ngay 70, cay 2aba22d)"). Bài học: báo cáo gửi Claude phải đọc từ file đã commit, KHÔNG gõ lại từ trí nhớ — Pi Em đã vi phạm chính quy tắc này khi soạn tin nhắn gửi.** Hash mới của file sau đính chính lần 2: `2346a4863078c10354738cc96402fcd5976e5198f722e34d062481dda92358e6`; local main = remote main = `d4c2dda`.
- **Tần suất tích lũy hiện nay (ghi dạng này trong mọi báo cáo từ nay):** "Connection closed" 0/100 lần chạy shop; sticky bar 1 rớt/150 lần kiểm tra; #418 1 rớt/48 lần chạy battery, lần cuối Ngày 70, đã dùng 3/20 battery của ngưỡng nâng cấp.

## §1. P0 — Xác minh đóng Ngày 71: ĐÃ XÁC MINH
- `v1.0-rc25^{commit}` = `19827c1`, HEAD lúc bắt đầu = `d4c2dda`, live `/api/health` trả `d4c2dda` (kiểm lại sau ~3,5 phút chờ deploy, 17:47 giờ VN), trang chủ 200.
- DB local baseline nguyên vẹn: 21 SP / 3 đơn / 4 danh mục / 4 trang (kiểm trực tiếp bằng psql trên DB `hoa_shop`; VM uptime 50 phút lúc bắt đầu ca — là VM đã thay ~16:54 trong ca Ngày 71 và đã được dựng lại trong ca đó — Postgres online và dữ liệu đủ, không cần rebuild).
- Lưu ý: trong ca có một phen hú vía do chính team gây ra (xem §2): probe đếm baseline tự viết dùng sai tên bảng (`"Product"` thay vì `products` — bảng DB là dạng số nhiều snake_case) nên báo "relation does not exist"; kiểm lại đúng tên bảng thì baseline đủ 21/3/4. DB không hề mất dữ liệu.

## §2. P1 — Precheck DB in dòng chẩn đoán khi không tới được DB: ĐẠT (test-only, tùy chọn — đã làm)
- Vấn đề (verdict Ngày 71 gợi ý): VM bị thay hai lần (Ngày 68 và Ngày 71), lần này precheck DB chỉ dừng với EXIT=3 — log không nói rõ có phải VM mới không, dễ nhầm với lỗi test.
- Sửa (chỉ phía test/script, không sửa code sản phẩm):
  - Script mới `scripts/db-failure-hint.sh` — nhận lý do DB (`$1`) + đầu ra `pg_lsclusters` (`$2`, bỏ trống thì đọc thật): probe báo "Can't reach database server" VÀ không còn cluster nào → in `== VM mới (không còn cluster Postgres) — cần rebuild baseline: bash scripts/rebuild-vm.sh ==`; cluster còn nhưng down → in `== Postgres chưa chạy — thử: pg_ctlcluster 16 main start; nếu VM vừa bị thay thì chạy bash scripts/rebuild-vm.sh ==`; cluster đang online mà probe không tới được → gợi ý kiểm tra DATABASE_URL (host/port), KHÔNG kết luận VM mới; lý do khác (vd: sai mật khẩu) hoặc lý do rỗng → không in gì thêm (dòng "DB không kết nối được: <lý do>" của run-battery.sh đã đủ). Helper thoát 0 luôn, chỉ in gợi ý.
  - `scripts/run-battery.sh` — nhánh precheck rớt gọi helper ngay sau dòng "battery dừng sớm, không chạy verify:full" (chỉ thêm 1 dòng log khi DB rớt; đường chạy bình thường không đổi).
  - `scripts/verify.sh` — thêm bước `run_step "test-db-failure-hint"` ngay sau `test-battery-head` (cùng lý do như Ngày 67: file `.test.sh` nằm ngoài phạm vi quét của `test:registration`, phải chạy trực tiếp ở đây); `package.json` thêm script `test:db-failure-hint`.
- Red-first: file test mới `scripts/db-failure-hint.test.sh` (5 ca: VM mới / Postgres down / cluster online / sai mật khẩu / lý do rỗng). Trước khi viết script: **0 pass / 5 fail** (script chưa tồn tại — log `~/workspace/day72-shots/pi-p1-test-red.log`). Sau khi viết: **5/5 pass** (log `~/workspace/day72-shots/pi-p1-test-green.log`).
- Chứng minh end-to-end bằng Postgres thật: dừng cluster (`pg_ctlcluster 16 main stop`), chạy `run-battery.sh` → **EXIT=3**, log `~/workspace/day72-shots/pi-p1-precheck-down.log` ghi đúng `== DB không kết nối được: Can't reach database server at \`localhost:5432\` ==` + `== Postgres chưa chạy — thử: pg_ctlcluster 16 main start; nếu VM vừa bị thay thì chạy bash scripts/rebuild-vm.sh ==` — và KHÔNG kết luận sai "VM mới" (đúng, vì cluster vẫn còn, chỉ down). Khởi động lại Postgres ngay sau đó (`pg_ctlcluster 16 main start` → online), kiểm baseline đủ 21/3/4 như §1. Nhánh "VM mới" không thử được bằng Postgres thật (muốn thử phải gỡ Postgres) — đã bao phủ bằng ca test giả lập `$2` rỗng (5/5 ở trên).
- Giới hạn ghi rõ: helper chỉ phân biệt được 3 trường hợp trên từ lý do probe + `pg_lsclusters`; nếu VM bị thay nhưng Postgres đã được cài lại tay trước khi chạy battery thì helper sẽ báo "Postgres chưa chạy" thay vì "VM mới" — vẫn đúng hướng xử lý (khởi động lại hoặc rebuild).

## §3. P2 — Theo dõi thụ động, thu hẹp: ĐẠT
- **DỪNG routine "shop 10×"** theo verdict Ngày 71 (đã 100/100 lần không có "Connection closed"; thêm lần chạy chỉ tốn thời gian). Không chạy shop 10× trong ngày này. Giữ allowlist; suite shop trong battery tự bắt flake; nếu flake quay lại thì mới mở lại routine.
- **Không chạy battery chỉ để lấp bộ đếm:** Ngày 72 có đổi test/script (P1) nên vẫn chạy theo quy trình hiện hành (2 lần battery team + Pi Em độc lập) — xem §5.
- Giữ bộ đếm 418 và log 3 trường (URL, viewport, thời điểm — đã làm Ngày 71). Tần suất tích lũy sau Ngày 72: xem §9 (mẫu số tăng theo số battery chạy tới e2e trong ngày).
- Không điều tra #418 trước khi nó tái hiện; không sửa code production vì #418.

## §4. P3 — Trang chờ Henry: ĐẠT
- `docs/cho-henry-quyet-dinh.md` cập nhật ngày Ngày 72, mục A thành **vòng 35** (Ngày 35–72), ghi rõ "hoãn ≠ bỏ", vẫn chặn go-live, lập chỉ mục, chuyển khoản.
- Không thêm mục mới. XFF vẫn "chưa kiểm" — mục 6 trang chờ; CI thật vẫn bị chặn do token thiếu scope workflow — mục đã mở, chờ Henry hoặc đổi token; hai yêu cầu này đã đưa lại ở đầu báo cáo theo verdict.

## §5. Battery + số test
- Battery lần 1: 17:48:39–18:04:48 giờ VN 07/12, **EXIT=0**, log `~/workspace/day72-shots/pi-battery72-run1.log`, per-step `run-2026-12-07_17-48-39`. HEAD lúc bắt đầu = HEAD lúc kết thúc = `c7df077` (commit báo cáo Ngày 72); cây chỉ bẩn `.github/workflows/` chưa commit (ngoại lệ đứng ci.yml). Đối chiếu bằng `scripts/check-battery-head.sh` → **PASS** (kiểm cả SHA rút gọn `c7df077` lẫn SHA đầy đủ — đều PASS).
- Số test (battery lần 1): **unit 885/885** (fail 0); **test-db 366/366** ("✖ failing tests:" = 0); **e2e 258/258** (shop 32, checkout 16, day58 19, day59voucher 9, day60ratelimit 15, day61edengift 14, day62reviewqueue 32, admin 54, totp 13, quality 54); **og-image 18/18**; **test-security 23 PASS, 0 FAIL**; **418/Hydration 0**; bước **test-battery-head 13/13 PASS**; bước mới **test-db-failure-hint PASS** (0s — 5/5 ca trong battery). Shop trong battery: 32/32, 0 lần "Connection closed" (không có dòng nào nhắc cụm này trong log e2e).
- Battery lần 2: TBD (điền sau battery lần 2).

## §6. Cây battery vs cây sẽ đẩy (rào chắn P3(a) Ngày 66, ghi rõ — không để chênh lệch âm thầm)
- Cây sẽ đẩy = TBD (điền lần 2) — nêu cả hai dạng như trên (commit điền lần 2 chính là HEAD của branch, không phải một cây khác). Chênh lệch duy nhất là điền số liệu tài liệu; Pi Em chạy battery độc lập TRƯỚC khi đẩy trên đúng cây sẽ đẩy để bao phủ đúng cây đã đẩy.

## §7. Đẩy + kiểm live
- Đẩy → `TBD` (askpass #TBD); KHÔNG tag mới, giữ v1.0-rc25. SHA map Ngày 72 (day72-work → main, liệt kê theo THỨ TỰ ĐẨY): TBD. Diff vs d4c2dda: TBD file, +TBD/−TBD. Local main = remote main = TBD; branch day72-work/day72-push đã xóa.
- Kiểm live sau đẩy: TBD.
- Báo cáo này: `docs/reports/ngay-72.md` tại TBD, TBD dòng, sha256 TBD (tính từ `git show <sha>:docs/reports/ngay-72.md` rồi `sha256sum` — file không chứa hash của chính nó).
- Cách xử lý TBD (quy tắc mới từ verdict Ngày 66, áp dụng cho chính báo cáo này): sau khi đẩy, Pi Em điền các giá trị thật (§7 + §10) bằng một commit đính chính chỉ gồm tài liệu — giống các ngày 67/68/69/70/71 đã làm — và ghi các giá trị đó ở §0 báo cáo Ngày 73. File báo cáo tại commit đẩy vẫn còn TBD là đúng quy trình (file không thể chứa SHA của chính commit nó nằm trong), miễn là TBD được điền ngay sau đó và §0 ngày sau có đủ giá trị.

## §8. Điều kiện tag Ngày 72
- Giữ v1.0-rc25 vì không đổi code production — chỉ đổi test/script (P1: helper chẩn đoán + test + bước verify) + tài liệu (P3 chỉ đổi tài liệu).

## §9. Ghi chú khác
- Mục A vẫn chặn go-live / lập chỉ mục / chuyển khoản; "hoãn ≠ bỏ" — không ngày nào diễn đạt như thể go-live đã gần.
- Tần suất tích lũy (cập nhật sau battery — mẫu số #418 tăng theo số battery chạy tới e2e trong ngày; sticky bar và "Connection closed" không đổi vì đã dừng shop 10× và không có lần kiểm tra sticky bar mới ngoài suite shop trong battery): "Connection closed" 0/100 lần chạy shop (không có lần chạy mới ngoài battery — suite shop trong battery được đếm ở §5); sticky bar 1 rớt/150 lần kiểm tra (cơ sở đếm ở §3 báo cáo Ngày 71); #418 1 rớt/48+ lần chạy battery, lần cuối Ngày 70, đã dùng 3/20+ battery của ngưỡng nâng cấp. Ngưỡng nâng cấp #418: lần tái hiện thứ 2 trong 20 battery tiếp theo (tính từ battery lần 2 Ngày 70) → thành mục điều tra riêng.

## §10. Pi Em kiểm độc lập (để trống — Pi Em điền trước khi đẩy)
- (Pi Em điền: đọc trực tiếp log battery team lần 1 + lần 2 + log P1 + chạy battery Pi Em + test:head, đối chiếu số, xác nhận tag.)
