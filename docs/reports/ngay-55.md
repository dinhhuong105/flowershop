# Báo cáo Ngày 55 — sửa các điểm verdict Ngày 54: P1 dọn dẹp harness V1 + P2 khớp phạm vi V1/test quyền + P3 ghi đủ trạng thái xoay khóa — (Pi Em quyết định tag sau kiểm độc lập)

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ hai mươi mốt liên tiếp (Henry) — "đã hoãn theo quyết định của Henry 10:22 05/12"

- **A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM** vì Henry quyết định 05/12 ~10:22 giờ VN: **"bỏ qua phần này đi, tập trung phát triển các chức năng của dự án"** — bỏ qua xoay khóa (P1 verdict Ngày 52) + diễn tập khôi phục + kiểm cron đêm 05→06/12, tập trung làm chức năng. A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Việc xoay khóa do Pi Em + Henry làm trực tiếp trong ngày 05/12 (ngoài phạm vi team Ngày 55) — xem P3 dưới đây; không ảnh hưởng trạng thái A (diễn tập vẫn chưa chạy).

## §0. Khảo sát (06/12 ~00:13 giờ VN)

- Nguồn: verdict Claude chat `6011e81a-043d-4dc6-8097-4ddba2420a95`, 23:59 giờ VN 05/12/2026; đặc tả `~/workspace/ngay-55-dac-ta.md`.
- Branch làm việc `day55-work`, HEAD team `fc9dafc` (2 commit team: `a1476e3` P2 test quyền + `fc9dafc` P1+P2 harness). Base so sánh: main sau đẩy vòng 2 Ngày 54 = `2f076ec`.
- VM lúc bắt đầu: uptime 1:38, Postgres 16 online. **VM bị thay giữa chừng** (~00:37 giờ VN, uptime về 0 phút) làm gián đoạn battery lần 2 — xem §6.
- Điều kiện tag (giữ như Ngày 54): có đổi code + mọi cổng xanh + số test không giảm (unit ≥ 766, test-db ≥ 315, e2e ≥ 164, og-image 18, test:head 6+2). V1 chưa kiểm (chờ Henry) không chặn tag.
- Quy tắc giữ nguyên: không migration, không sửa code sao lưu/khôi phục/xác thực (trừ bước gỡ tạm `requireAdmin` để chứng minh ở P2, không commit bản đã gỡ); không ghi thử vào DB live hay Blob Production; 2FA và email vẫn TẮT; mọi kết luận test-db đọc CẢ phần "✖ failing tests:" VÀ exit code.

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Tét Tơ kiểm độc lập; log đọc trực tiếp, không tin miệng)

### P1. Dọn dẹp harness V1: theo dõi và xóa CẢ cặp -d/-t — ĐẠT (mock + dry-run; V1 LIVE chưa chạy, xem giới hạn)

- Red-first có thật, đọc trực tiếp `~/workspace/day55-shots/blob-cleanup-red-01.log`: **tests 9, pass 5, fail 4, EXIT=1**. 4 fail đúng lỗi gốc: mở rộng URL chỉ trả `-d` (thiếu `-t`); xóa theo `product.images` xong còn `uploads/abcdef123456-t.webp` (1 ≠ 0); dọn trong finally vẫn còn 1 file; best-effort xóa lỗi vẫn còn `-t` chưa xóa. 5 test đã pass ngay từ đỏ (hành vi cũ ghi nhận lỗi, guard trống/có file, phân trang, snapshot uploads/).
- Xanh sau sửa, đọc trực tiếp `~/workspace/day55-shots/blob-cleanup-green-01.log` và `blob-cleanup-green-02.log`: **9/9 pass, fail 0, EXIT=0** cả hai lần. Gồm: mở rộng URL hiển thị thành cả cặp `-d`/`-t` (cả hai chiều); xóa theo URL `product.images` (chỉ bản `-d`) thì cuối còn 0 file; dọn dẹp trong `finally` (test fail giữa chừng vẫn xóa hết cặp); xóa best-effort (một URL lỗi vẫn xóa URL còn lại, không ném); guard store có sẵn 1 file → từ chối, không xóa gì; guard store trống → cho chạy; guard + liệt kê đi hết phân trang (file ở trang sau vẫn bị phát hiện); snapshot `uploads/` trước/sau không đổi khi không có upload mới.
- Unit sau sửa, đọc trực tiếp `~/workspace/day55-shots/blob-unit-after-01.log`: **tests 775, pass 775, fail 0** (baseline trước sửa `blob-unit-baseline-01.log`: 766/766 — tăng đúng 9 test mới của `blob-cleanup.test.ts`, không test nào mất).
- Cuối bài kiểm mock: `uploads/` và `e2e-d53/` đều còn 0 file (assert trong test dọn `finally` + snapshot; xem giới hạn về đĩa local dưới đây).

### P1. Chặn chạy nhầm store — ĐẠT (mock)

- Guard chứng minh bằng test trong cùng bộ 9 test trên (xanh 9/9): store có sẵn 1 file → harness từ chối chạy, không xóa gì; liệt kê đi hết phân trang nên file ở trang sau vẫn bị phát hiện. Cách này cũng chặn trường hợp đặt nhầm token Production đang có dữ liệu.

### P2. V1.1 mở trang sản phẩm thật — ĐẠT (dry-run; V1 LIVE chưa chạy)

- Đọc trực tiếp `~/workspace/day55-shots/blob-v11page-dryrun-01.log`, EXIT=0: SP tạo ở trạng thái import (`isActive=false, needsReview=true`); standalone lên `http://127.0.0.1:46251`; GET trang khi SP chưa duyệt: **404**; GET trang sau khi duyệt: **200, HTML chứa URL ảnh Blob, `<img>` tìm thấy**; kết luận log: `DRY-RUN V1.1-PAGE: TẤT CẢ ĐẠT`. Không còn chỉ GET URL Blob như trước.

### P2. V1.2–V1.5 đi qua import wizard — ĐẠT (dry-run; V1 LIVE chưa chạy)

- Đọc trực tiếp `~/workspace/day55-shots/blob-wizard-dryrun-02.log`, EXIT=0: adapter disk; V1.2-wizard `created=5 errors=5 done=true`, `uploads/` không đổi; V1.3 `created=1 errors=1` OK; V1.4 `created=1 errors=1` OK; V1.5 `created=2 errors=2` OK; V1.6-mix `created=2 errors=1`, ảnh dòng tốt `["http://localhost:3000/uploads/814212b382b8-d.webp"]`, file mới trên đĩa `[]`, "cặp -d/-t đều tồn tại, file mới đã xóa sạch"; kết luận log: `DRY-RUN WIZARD: TẤT CẢ ĐẠT`.
- Lưu ý trung thực: lần dry-run wizard đầu (`blob-wizard-dryrun-01.log`) **EXIT=1** — V1.6-mix fail `dòng tốt phải ghi cặp -d/-t xuống đĩa`, file mới trên đĩa chỉ `["814212b382b8-d.webp"]` (thiếu `-t` mới vì bản `-t` cùng tên đã tồn tại sẵn trên đĩa từ 30/11, xem giới hạn). Lần 02 chạy lại sau đó xanh toàn bộ.

### P2. Test quyền chạy trên build mới — ĐẠT

- Thứ tự mới trong `scripts/verify.sh` (commit `a1476e3`): **build chạy TRƯỚC test-db** (dòng 131–132; trước đây test-db trước build). Battery Ngày 55 là lần kiểm đầu tiên của thứ tự mới — cả hai battery xanh đều chạy build trước test-db (xem §6, dòng log `== verify: build ==` đứng trước `== verify: test-db ==`).
- Thiếu build thì FAIL thay vì skip: đọc trực tiếp `~/workspace/day55-shots/p2-auth-test-nobuild-01.log` — test `khối HTTP cần build mới — FAIL nếu chưa có .next/standalone/server.js`, fail 1, kèm dòng `[bulk-toggle-auth.db.test] Bỏ qua khối HTTP: chưa có .next/standalone/server.js — chạy npm run build trước để kiểm route.`
- Chứng minh gỡ tạm `requireAdmin` (không commit): đọc trực tiếp `~/workspace/day55-shots/p2-auth-test-red-noguard-01.log` — **tests 4, pass 3, fail 1, có `✖ failing tests:`**; fail duy nhất: `replay không cookie phải 303 về /login, nhận 200` (200 !== 303). Hai đối chứng vẫn pass (replay CÓ cookie → DB đổi, `updated:1`; POST form thường CÓ cookie, không `Next-Action` → DB giữ nguyên).
- Khôi phục xong xanh: đọc trực tiếp `~/workspace/day55-shots/p2-auth-test-green-restored-01.log` — **tests 4, pass 4, fail 0** (`p2-auth-test-green-02.log` cũng 4/4). `git diff 2f076ec..HEAD -- src/app/actions/admin.ts` = **0 dòng — SẠCH**, bản gỡ tạm đã khôi phục, không commit.
- **Lệch đã đo thật so với đặc tả:** đặc tả yêu cầu "assert đúng 303 về `/login` (không cookie → 303 redirect về trang đăng nhập)". Đo trực tiếp bằng probe replay (`~/workspace/day55-shots/p2-probe-replay-01.log`): replay không cookie trả **status 303**, nhưng Next.js server action **KHÔNG đặt header `Location`** (header `Location` không có trong danh sách header trả về) mà dùng **`x-action-redirect: /login;push`** (kèm `content-type: text/x-component`, body chứa route `/login`). Bằng chứng tiền sửa: `p2-auth-test-green-01.log` đỏ 3/4 vì assert cũ đòi `Location` — lỗi `replay không cookie phải redirect về /login, Location nhận: (không có)`. Assert cuối (`src/lib/admin/bulk-toggle-auth.db.test.ts:321–335`) dùng **303 + `x-action-redirect: /login;push`** — tương đương hành vi redirect về `/login` (trình duyệt đi theo header này), không phải `Location`. Code test có comment ghi rõ lệch này.

### P3. Trạng thái xoay khóa + live vòng 2 Ngày 54 — ĐÃ GHI ĐỦ

- **Xoay khóa (làm riêng tối 05/12, ngoài phạm vi team):** cả 3 khóa — `AUTH_ENCRYPTION_KEY`, `BACKUP_ENCRYPTION_KEY`, `CRON_SECRET` — đã xoay tối 05/12 và xác minh live: AUTH 19:51, BACKUP + CRON 22:15 giờ VN. Kiểm chứng: cron không secret **401**, khóa CRON cũ **401**, khóa CRON mới chạy tay **200**, health/backup ok. **Cả 3 khóa đã đi qua chat nên vẫn tính là đã lộ** theo chuẩn Claude; trước go-live xoay lại một lần nữa, Henry tự đặt, không dán giá trị vào chat. Bản sao lưu cũ (mã hóa bằng khóa cũ) **chưa xóa** — chỉ xóa sau khi diễn tập khôi phục xác minh được bản mã hóa bằng khóa mới.
- **Live vòng 2 Ngày 54 ở commit `2f076ec` (23:54 giờ VN, đọc trực tiếp `~/workspace/day54-pi-shots/pi-live-after-push54-round2.log`, 16:54:38 UTC):** `/api/health` commit `2f076ec`; smoke **22/22**; go-live script **6/7** — chỉ FAIL `home-og-image` đã biết (og:image sai domain, chờ Henry xác nhận Blob host); security **24/24**; cron không secret **401**; `/api/health/backup` `{"ok":true}`.

### Giới hạn của worker A (ghi rõ, không nói quá phạm vi kiểm)

- **Nhánh LIVE V1 chưa chạy:** không có token Blob thật — `.env` local có **0 dòng BLOB** (`grep -c BLOB` = 0); `~/workspace/day55-shots/blob-v1-skip-01.log` ghi `SKIP: chưa có BLOB_READ_WRITE_TOKEN trong môi trường (.env local có 0 dòng BLOB). V1 GIỮ NGUYÊN CHƯA KIỂM — chờ Henry đồng ý dùng store riêng + tự đặt token vào .env local.` Mọi "ĐẠT" của harness P1/P2 ở trên là **mock + dry-run**; snapshot `uploads/` chỉ kiểm bằng mock.
- **V1.1 cần `npm run build` lại trước khi chạy LIVE** (khối HTTP của harness kiểm bản build mới; build hiện tại là bản team build ngày 05/12, đã qua 2 lần rebuild VM + 2 battery).
- **File mồ côi trên đĩa local vẫn còn:** `public/uploads/814212b382b8-t.webp` (84 bytes, 30/11 06:24) vẫn tồn tại khi kiểm (05/12 ~17:10 và 06/12). Cùng mốc 30/11 06:24 còn 2 file `-t` khác: `04fd04b816ec-t.webp`, `a044e4486414-t.webp`. Đây là các bản `-t` sót lại từ trước ngày 55 — đúng lỗi gốc P1 mô tả; việc xóa chúng trên đĩa local không thuộc phạm vi đặc tả Ngày 55 (harness chỉ dọn store Blob trong lúc chạy test).
- Runtime ghi nhận **2 lần exec của worker A lỗi exit 2 và 1 lần process.kill SIGTERM**, worker không giải thích trong báo cáo. Tét Tơ không điều tra sâu theo chỉ đạo; kết quả cuối vẫn đứng vững bằng log xanh đọc trực tiếp ở trên + battery độc lập §6 (2 lần EXIT=0).

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### P1.3 (Ngày 54). SĐT trong CSV — CHƯA KIỂM (Henry)

- Chờ Henry mở CSV mẫu `~/workspace/day54-shots/pi-phone-sample54.csv` bằng đúng phần mềm shop dùng và trả lời 3 ý theo `pi-phone-check54.md`.

### P2 (Ngày 54). V1 ảnh URL → Blob thật — CHƯA KIỂM (Henry + team)

- Chờ Henry đồng ý dùng store Blob riêng và tự đặt token vào `.env` local. **Chỉ chạy V1 với token thật sau khi hai mục P1 của Ngày 55 đã xong** (điều kiện đã đủ từ phía team — P1 dọn dẹp + guard đều ĐẠT ở trên; còn chờ Henry đặt token).

### B. Các mục khác chưa kiểm

- **A (diễn tập khôi phục): vẫn CHƯA KIỂM, vòng 21** — chặn go-live, lập chỉ mục và chuyển khoản. Khi diễn tập, dùng một bản sao lưu mã hóa bằng khóa mới, và giữ bản cũ cho đến khi bản mới được xác minh.
- **Khóa:** trước go-live xoay lại một lần nữa, Henry tự đặt, không dán giá trị vào chat.
- **V1.1 LIVE + V1.2–V1.5 LIVE** với token thật: chưa chạy (xem giới hạn worker A ở trên).

## §6. Mức kiểm tối thiểu — battery đầy đủ (Tét Tơ kiểm độc lập, 06/12)

- **Battery lần 1: EXIT=1** (00:13:30–00:14:24 giờ VN, log `~/workspace/day55-shots/pi-battery55-run1.log`). typecheck PASS (4s), lint PASS (13s), unit PASS (31s), og-image PASS (5s), rồi **FAIL ở bước build**: `verify: FAIL — cổng 3443 đang bị tiến trình khác giữ (PID 40013, file PID ghi: (không có)) — KHÔNG tự tắt server của người khác. Dừng tay tiến trình đó rồi chạy lại.` Xác minh trực tiếp: PID 40013 là `next-server (v15.5.29)`, PPID 1, chạy 28:47, cwd `/home/hatch/workspace/hoa-tuoi-demo/.next/standalone (deleted)` — server standalone sót lại từ lần chạy của worker, thư mục build đã bị xóa. Đã dừng bằng PID chính xác (`kill 40013`), cổng 3443 trống (server seecarauto PID 6086 trên cổng 3000 không chạm tới). Không sửa code.
- **Battery lần 1 (chạy lại): EXIT=0** (00:14:44–00:29:56 giờ VN, log `~/workspace/day55-shots/pi-battery55-run1-retry.log` + `run-2026-12-06_00-14-44/`). verify:full, **thứ tự mới build trước test-db**: typecheck PASS (5s), lint PASS (13s, 4 warning cũ, 0 lỗi), unit **775/775 PASS** (32s), og-image **18/18** (5s), build PASS (82s), test-db **315/315 PASS** (128s), test-security PASS (36s; unit 251/251, security-live-check 74 PASS, security-scan-live 23 PASS). e2e **164/164 PASS** (shop 31, checkout 16, admin 50, totp 13, quality 54; 608s), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false. Không có dòng `✖ failing tests:` nào (chỉ dòng `check-test-db-log: OK — không có mục 'failing tests'.`).
- **Battery lần 2: KHÔNG HOÀN THÀNH — VM bị thay giữa chừng** (bắt đầu 00:30:00 giờ VN, log `~/workspace/day55-shots/pi-battery55-run2.log` + `run-2026-12-06_00-30-00/`). Phần verify đã xong toàn bộ và **TẤT CẢ PASS**: typecheck PASS (6s), lint PASS (15s), unit PASS (33s), og-image PASS (6s), build PASS (82s), test-db PASS (127s), test-security PASS (39s), không có `failing tests`. Sau đó e2e chạy tới giữa suite admin thì VM bị thay (uptime về 0 phút, `pg_lsclusters` không còn lệnh) — tiến trình battery chết, log không có dòng EXIT. Phần verify của lần 2 được giữ làm bằng chứng phụ; e2e phải chạy lại.
- **Rebuild VM sau khi máy thay** (theo quy tắc đứng: dựng lại ngay, không chờ): lần 1 log `~/workspace/day55-shots/pi-rebuild-vm55.log` **EXIT=1** — chỉ 2 bước fail: cài Chrome thất bại + `apt-get update/install` thất bại vì dpkg lock bị tiến trình apt-get của runtime replay giữ (PID 4743); các bước 3–9 đều PASS (Postgres khởi động, role+DB, 26 migrations, seed, recreate-test-data, allowIndexing=false, tự kiểm baseline 21/3/4 PASS). Chờ replay apt rảnh rồi chạy lại lần 2 log `~/workspace/day55-shots/pi-rebuild-vm55b.log` **EXIT=0, TỰ KIỂM PASS**, Chrome `158.0.8127.107` đã có.
- **Battery lần 2 (chạy lại đầy đủ): EXIT=0** (00:45:54–01:01:20 giờ VN, log `~/workspace/day55-shots/pi-battery55-run2b.log` + `run-2026-12-06_00-45-54/`). verify:full: typecheck PASS (6s), lint PASS (17s, 4 warning cũ, 0 lỗi), unit **775/775 PASS** (40s), og-image **18/18** (5s), build PASS (75s), test-db **315/315 PASS** (132s), test-security PASS (39s; unit 251/251, security-scan-live 23 PASS). e2e **164/164 PASS** (shop 31, checkout 16, admin 50, totp 13, quality 54; 610s), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false. Không có dòng `✖ failing tests:` nào.
- test:head (chạy riêng sau khi khởi server standalone bằng `bash scripts/start-standalone.sh 3443` — PID 17279, home 200, log `~/workspace/day55-shots/pi-start-standalone55.log`): **6 PASS + 2 SKIP, exit 0**, log `~/workspace/day55-shots/pi-test-head55.log` (2 SKIP là trang volatile 404 — cần fixture trong DB, giống mốc Ngày 54).
- So với mốc §0 (unit ≥ 766, test-db ≥ 315, e2e ≥ 164, og-image 18, test:head 6+2): unit 775 (+9 so với Ngày 54), test-db 315 (=), e2e 164 (=), og-image 18 (=), test:head 6+2 (=) — **số test không giảm ở cổng nào**, đủ điều kiện tag theo §0 (quyết định tag ở §10).

## §8. Đếm file Ngày 55 + kết luận

- Diff so với main sau đẩy vòng 2 Ngày 54 `2f076ec` (2 commit team `a1476e3` + `fc9dafc`): **6 file, +696/−39** (code sản xuất đổi: `scripts/verify.sh` đổi thứ tự build trước test-db; test đổi/thêm: `blob-cleanup.ts` + `blob-cleanup.test.ts` mới, `blob-v1.db.test.ts`, `bulk-toggle-auth.db.test.ts`; `package.json` chỉ thêm `blob-cleanup.test.ts` vào script `test`; 1 báo cáo này).
- Báo cáo này: 92 dòng, sha256 `b086128d587372d7bc2392eedb5be0ba579b089da7b605192c62e105408bcd0c` (tại commit `6678183`; commit §8 này chỉ thay placeholder sha256, số dòng không đổi).
- Kết luận: P1 dọn dẹp cặp -d/-t ĐẠT (mock + dry-run), P1 guard store trống ĐẠT (mock), P2 V1.1 trang thật ĐẠT (dry-run), P2 V1.2–V1.5 qua wizard ĐẠT (dry-run), P2 test quyền trên build mới ĐẠT (đỏ khi gỡ guard, xanh khi khôi phục, assert 303 + `x-action-redirect`), P3 đã ghi đủ trạng thái xoay khóa + live vòng 2 Ngày 54; P1.3 CHƯA KIỂM (chờ Henry mở CSV), P2 LIVE CHƯA KIỂM (chờ Henry đồng ý store + đặt token); A vẫn CHƯA KIỂM (vòng 21, đã hoãn theo quyết định Henry 10:22 05/12); battery 2 lần EXIT=0 (1 lần chạy lại sau lỗi cổng, 1 lần chạy lại sau VM thay), số test không giảm; tag theo §0 do Pi Em quyết định ở §10.

## §10. Kiểm độc lập của Pi Em (01:03–01:20 giờ VN, 06/12/2026)

- VM lúc kiểm: boot ~00:37 giờ VN sau lần thay máy (uptime 27 phút lúc 01:03), Postgres online; team đã rebuild PASS trước đó (`pi-rebuild-vm55b.log`). Branch làm việc `day55-work`, HEAD `1b47436`; local main vẫn `2f076ec`.

### §10.1. Diff đọc trực tiếp — khớp báo cáo

- `git diff 2f076ec..1b47436 --stat`: **7 file, +788/−39** — khớp §8 nếu tính cả báo cáo (số "6 file, +696/−39" ở §8 là diff không tính file báo cáo; báo cáo +92 dòng). `package.json` chỉ thêm `blob-cleanup.test.ts` vào script `test`. Không có diff ở `backup/`, auth (totp), `prisma/`, cron, migrations. `git diff 2f076ec..1b47436 -- src/app/actions/admin.ts` = **0 dòng — SẠCH** (bản gỡ tạm `requireAdmin` đã khôi phục, không commit). `.github/workflows/` vẫn untracked, không chạm.

### §10.2. Code đọc trực tiếp — đúng đặc tả

- `scripts/verify.sh`: `build` chạy TRƯỚC `test-db` (dòng 131–132) + comment giải thích lý do (Ngày 55 P2).
- `src/lib/admin/blob-cleanup.ts` (mới): `expandImageUrls` suy cặp `-d`/`-t` qua `thumbUrl()`/`displayUrl()`; `listAllBlobs` đi hết phân trang; `assertBlobStoreEmpty`; `deleteBlobUrls` best-effort (mở rộng cặp trước khi xóa).
- `src/lib/admin/blob-v1.db.test.ts`: `before()` gọi `assertBlobStoreEmpty` đầu tiên; `after()` xóa URL đã track rồi quét lại cả `uploads/` lẫn `e2e-d53/`; V1.9 bắt buộc cả hai tiền tố còn 0 file; V1.2–V1.5 đi qua import wizard (`runImportCsv`) + snapshot `uploads/` trước/sau.
- `src/lib/admin/bulk-toggle-auth.db.test.ts`: khối HTTP bỏ qua khi chưa build được thay bằng test FAIL rõ ràng (`HAS_BUILD` + test "khối HTTP cần build mới — FAIL nếu chưa có .next/standalone/server.js"); assert không cookie = **303 + `x-action-redirect` startsWith `/login`**, kèm comment ghi rõ lệch so với đặc tả (xem §10.3).

### §10.3. Log đỏ/xanh đọc trực tiếp — red-first có thật

- Dọn dẹp: đỏ `blob-cleanup-red-01.log` (tests 9, pass 5, fail 4, EXIT=1 — đúng lỗi gốc: thiếu `-t`, còn `uploads/abcdef123456-t.webp`); xanh `blob-cleanup-green-01.log` + `blob-cleanup-green-02.log` (9/9, EXIT=0 cả hai lần).
- Thiếu build: `p2-auth-test-nobuild-01.log` (tests 1, fail 1 — test FAIL rõ ràng, khối HTTP skip).
- Chứng minh gỡ guard: đỏ `p2-auth-test-red-noguard-01.log` (fail duy nhất `replay không cookie phải 303 về /login, nhận 200` — 200 !== 303; chứng minh test bắt được lỗi quyền); xanh sau khôi phục `p2-auth-test-green-restored-01.log` (4/4).
- Lệch assert 303 đã đo thật: `p2-probe-replay-01.log` — replay không cookie trả status **303**, header **`x-action-redirect: /login;push`**, KHÔNG có header `Location`. Assert cuối dùng 303 + `x-action-redirect` là đúng cơ chế thật của Next.js server action; giữ nguyên chữ `Location` thì test đỏ vĩnh viễn.
- V1.1 dry-run: `blob-v11page-dryrun-01.log` EXIT=0 (trang 404 khi SP chưa duyệt → 200 + `<img>` thật sau duyệt). Wizard dry-run: `blob-wizard-dryrun-02.log` EXIT=0 (V1.2 created=5 errors=5, uploads/ không đổi; V1.3 1/1; V1.4 1/1; V1.5 2/2; V1.6-mix 2/1). V1 skip: `blob-v1-skip-01.log` 1/1 SKIP, EXIT=0.
- Lưu ý: dry-run wizard lần 01 từng EXIT=1 (V1.6-mix thiếu `-t` mới vì bản `-t` cùng tên đã tồn tại sẵn trên đĩa từ 30/11) — lần 02 xanh; team đã ghi rõ trong báo cáo.

### §10.4. P1.3/P2/A CHƯA KIỂM — xác nhận độc lập

- `.env` local: `grep -c BLOB` = **0** — không có token Blob nào. Nhánh LIVE V1 (V1.1–V1.9 trên Blob thật) chưa chạy; mọi "ĐẠT" của harness là mock + dry-run.
- File mồ côi trên đĩa local từ 30/11 06:24 vẫn tồn tại (đã kiểm trực tiếp): `public/uploads/814212b382b8-t.webp` (84 bytes), `04fd04b816ec-t.webp` (328 bytes), `a044e4486414-t.webp` (94 bytes) — không SP nào tham chiếu, không phải do team tạo; team không đụng tới, đúng phạm vi đặc tả.
- P1.3 chờ Henry mở CSV; P2 chờ Henry đồng ý store riêng + tự đặt token (chỉ chạy sau khi 2 mục P1 Ngày 55 xong — điều kiện team đã đủ).

### §10.5. Battery độc lập của Pi Em — EXIT=0

- Log `~/workspace/day55-pi-shots/pi-verify-full55-main.log` + `run-2026-12-06_01-04-11/`, **01:04:11→01:19:16 giờ VN, EXIT=0**: typecheck PASS, lint PASS, unit **775/775**, og-image **18/18**, build PASS (76s, chạy TRƯỚC test-db theo thứ tự mới), test-db **315/315**, test-security **251/251**, e2e **164/164** (31+16+50+13+54), đếm 418/Hydration = **0**, baseline 21/3/4, **0 dòng `✖ failing tests:`**.
- test:head: server 3443 khởi bằng `start-standalone.sh` (PID 25853, home 200), **6 PASS + 2 SKIP, exit 0** (log `pi-test-head55.log`).

### §10.6. A kiểm lại (live, 01:04 giờ VN)

- Cron không secret **401**; `/api/health/backup` `{"ok":true}` **200**; home **200**; `/api/health` commit `2f076ec`. A vẫn **CHƯA KIỂM** (vòng 21).

### §10.7. Kết luận tag: v1.0-rc17

- Đủ điều kiện tag **v1.0-rc17**: có đổi code sản xuất, mọi cổng xanh, số test không giảm (unit 775 ≥ 766, test-db 315, e2e 164, og-image 18, test:head 6+2). V1 LIVE chưa kiểm không chặn tag (theo đặc tả).

### §10.8. Đẩy + live sau đẩy

- **Đẩy vòng 1 (askpass #227):** `2f076ec` → **`8ca5a0e`**. SHA map: `a1476e3`→`def0d88`, `fc9dafc`→`15f1529`, `6678183`→`d0d4dfa`, `1b47436`→`40a5e6b`, `5a65926`→`8ca5a0e`. Diff `day55-work` vs branch đẩy = rỗng (chỉ `.github/workflows/` untracked, không commit).
- **Live tại commit trước đẩy `2f076ec` (§10.6, 01:04 giờ VN):** `/api/health` commit `2f076ec`; cron không secret 401; `/api/health/backup` `{"ok":true}`; home 200.
- **Live sau đẩy vòng 1 (bắt đầu 01:22 giờ VN, log `~/workspace/day55-pi-shots/pi-live-after-push55.log`):** `/api/health` commit `8ca5a0e`; smoke **22/22**; go-live script **6/7** — chỉ FAIL `home-og-image` đã biết (og:image sai domain, chờ Henry xác nhận Blob host); security **24/24**; cron không secret **401**; `/api/health/backup` `{"ok":true}`.
- **Đẩy vòng 2:** commit §10.8 này → main (askpass #228). Sau đẩy vòng 2, kiểm live lại ở commit cuối (health commit, smoke, go-live, security, cron, health/backup), ghi kết quả vào log `pi-live-after-push55-round2.log` và nêu trong tin nhắn gửi Claude; tag **v1.0-rc17** đặt trên commit sau đẩy vòng 2.
