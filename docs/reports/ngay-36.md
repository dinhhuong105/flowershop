# Báo cáo Ngày 36 — khép điều kiện còn mở của rc12, không thêm tính năng

- Base: v1.0-rc12 (tag `bc75058`), remote main `99b88cb`, local main `f84ac97` (cùng cây với remote + ci.yml local-only).
- Tag đích: **GIỮ v1.0-rc12 — KHÔNG tag mới** (Ngày 36 chỉ thêm 2 script + 1 ghi chú trong file test, không đổi code sản xuất).
- Không migration, không dependency mới, không bật lập chỉ mục, không bật chuyển khoản.
- Đếm file Ngày 36 (MỘT cách duy nhất, so với remote main `99b88cb`, bỏ ci.yml): xem §7.
- **Số cuối chốt (theo điều kiện verdict Claude, tính lại bằng `git diff --stat 99b88cb..538d834`): 4 file, +521/−0** — `scripts/run-battery.sh` 44, `scripts/rebuild-vm.sh` 184, `src/lib/settings.db.test.ts` +9, `docs/reports/ngay-36.md` 284 (144 lúc đầu + §10 125 dòng + §10.10 15 dòng). Số +381 ở §7 là số trước khi thêm §10 và §10.10.

## ĐÃ KIỂM (có bằng chứng)

### B. Biện pháp cứng chống lỗi chờ tín hiệu §8.1 — ĐÃ KIỂM

- Script mới `scripts/run-battery.sh` (44 dòng): chạy `npm run verify:full`,
  ghi toàn bộ output vào log trong thư mục bền vững `~/workspace/day36-shots/`
  (ngoài /tmp — VM thay là mất), cuối log có dòng `EXIT=<mã>` + timestamp.
  Script còn copy các log từng bước của `verify.sh` (`/tmp/verify-*.log`) sang
  cùng thư mục bền vững khi battery xong, vì chính `verify.sh` vẫn ghi ra /tmp.
- Chứng minh bằng battery thật qua script mới này:
  - Log: `~/workspace/day36-shots/verify-full36.log` (bắt đầu 15:03:03 giờ VN;
    kết thúc 15:20:32 giờ VN — sửa theo điều kiện verdict Claude: trước đây
    ghi lẫn "08:20:32 UTC". Từ nay mọi mốc giờ trong báo cáo và log dùng
    MỘT múi giờ, luôn ghi nhãn giờ VN).
  - typecheck PASS (6s), lint PASS (17s), unit **754/754** (fail 0),
    test-db **304/304** (fail 0), build PASS (116s), test-security PASS
    (TẤT CẢ ĐẠT, trong đó có test:head), e2e **164/164** (shop 31, checkout 16,
    admin 50, totp 13, quality 54; 703s), DB đường chuẩn: ĐÚNG.
  - Log từng bước đã copy sang thư mục bền vững: `verify-typecheck.log`,
    `verify-lint.log`, `verify-unit.log`, `verify-test-db.log`,
    `verify-build.log`, `verify-test-security.log`.
- Các mốc đọc log thực tế (giờ VN, theo §8.1 — đọc trực tiếp, không chờ tín hiệu):
  - **Mốc #1 — 15:08:08:** typecheck PASS (6s), lint PASS (17s), unit PASS (35s),
    test-db PASS (119s), build PASS (116s), đang ở test-security. Battery đang chạy.
  - **Mốc #2 — 15:13:11:** đã qua verify.sh, đang ở e2e suite totp, toàn PASS.
    Battery đang chạy.
  - **Mốc #3 — 15:18:13:** e2e suite quality, toàn PASS (axe 0 critical/serious,
    không tràn ngang @1024/@1440). Battery đang chạy, chưa có dòng EXIT=.
  - **Mốc #4 — 15:23:15:** e2e TÓM TẮT 164/164, DB đường chuẩn ĐÚNG,
    `EXIT=0`. Battery đã dừng.
- test:head chạy riêng sau battery (khởi động lại server bằng
  `bash scripts/start-standalone.sh 3000`, home 200): **TẤT CẢ ĐẠT**
  (6 PASS + 2 SKIP volatile), log `~/workspace/day36-shots/test-head36.log`.

### C. Hạ tầng VM dựng lại bằng một lệnh — ĐÃ KIỂM

- Script mới `scripts/rebuild-vm.sh` (184 dòng, idempotent): gói công thức đã
  dùng tay nhiều lần — (1) gỡ mirror apt cogentco nếu còn, (2) kiểm tra
  postgresql-16 + Chrome đúng bản 158.0.8127.107 (chỉ cài khi thiếu; Chrome
  thiếu thì tải gói stable của Google, ghi CẢNH BÁO nếu bản mới khác bản mong
  muốn thay vì ép hạ cấp), (3) khởi động PostgreSQL 16, (4) tạo role + DB
  (`~/workspace/rebuild-flower-db.mjs`, IF NOT EXISTS), (5) `prisma migrate
  deploy`, (6) `npm run db:seed` (upsert), (7) `scripts/recreate-test-data.ts`
  (bỏ qua dữ liệu đã có), (8) đặt `seo.allowIndexing=false` bằng
  `prisma db execute` (UPDATE + INSERT có điều kiện), (9) tự kiểm cuối:
  baseline phải 21 SP / 3 đơn / 4 danh mục, allowIndexing=false, hai khóa sao
  lưu không tồn tại — in PASS/FAIL từng mục + `TỰ KIỂM: PASS/FAIL`, exit 0
  chỉ khi mọi bước + tự kiểm đều đạt.
- Kiểm chứng — chạy 2 lần liên tiếp trên VM hiện tại:
  - Lần 1: exit 0, `TỰ KIỂM: PASS` (6/6 mục PASS),
    log `~/workspace/day36-shots/rebuild-vm-1.log`.
  - Lần 2: exit 0, `TỰ KIỂM: PASS` (6/6 mục PASS),
    log `~/workspace/day36-shots/rebuild-vm-2.log`.
  - Hai lần cho output giống hệt nhau (diff hai log: không khác biệt) — lần 2
    chứng minh idempotent khi mọi thứ đã có sẵn.
- Bước 8 chứng minh riêng (không chỉ dựa vào tự kiểm): lật thử
  `allowIndexing=true` rồi chạy đúng lệnh SQL của script qua
  `prisma db execute` → về `false`, baseline vẫn 21/3/4.
- Hạn chế ghi rõ (xem CHƯA KIỂM): trong phiên này VM không bị thay nên nhánh
  cài mới (apt-get update/install, tải Chrome, `pg_ctlcluster start`) chưa
  được chạy thật — chỉ nhánh "đã có sẵn, bỏ qua" được chứng minh.

### E. Dọn kỹ thuật nhỏ — ĐÃ KIỂM

- Thêm ghi chú ngay trên `cleanupSettings()` trong
  `src/lib/settings.db.test.ts` (+9 dòng, chỉ comment, không đổi code):
  `settingsAudit.deleteMany({})` xóa toàn bộ bảng audit mỗi lần chạy
  before()/after() là hành vi có từ trước của suite (cố tình dọn sạch để ca
  "bảng trống → đọc được mặc định" luôn đúng), không phải bug; test nào đếm
  số dòng audit (như ca race Ngày 35) phải đếm trước/sau trong chính lần
  chạy của mình. Không đổi code sản xuất.

### Sửa điểm đếm file của Ngày 35 (theo verdict Claude)

- Số cuối đúng trên `bc75058` so với `29853b5` (bỏ ci.yml), tính lại bằng
  `git diff --stat 29853b5..bc75058`: **4 file, +248/−32** — trong đó
  3 file code **+131/−32** (`src/lib/backup/cron.ts`,
  `src/lib/backup/cron.db.test.ts`, `e2e/lib/e2e-db.db.test.ts`) và file báo
  cáo `docs/reports/ngay-35.md` **+117**. Số "3 file code, +131/−32" ở mốc
  trung gian `6f080d4` trong báo cáo Ngày 35 là đúng ở mốc đó nhưng không
  phải số cuối trên tag — số cuối là 4 file +248/−32 như trên.

### Ghi chú phiên làm việc

- Lúc đầu phiên, `seo.allowIndexing` trong DB local đang là `"true"` (test-db
  của battery Ngày 35 lật lên, bẫy đã biết) — đã đặt lại `false` trước khi
  làm việc và xác nhận `false` ở cuối phiên (baseline sau 2 lần rebuild-vm).
- Battery dừng server standalone cũ (PID 7530) theo thiết kế của `verify.sh`;
  đã khởi động lại bằng `bash scripts/start-standalone.sh 3000` trước
  test:head, home local 200.

## CHƯA KIỂM (có lý do + người chịu trách nhiệm)

### A. Diễn tập khôi phục từ bản live (mục C) — CHƯA KIỂM, ngày thứ hai trì hoãn

- Kiểm lại trong phiên 02/12 ~15:0x giờ VN: live `GET /api/cron/daily` → **503**
  (2,2s), `/api/health/backup` → `{"ok":false}`, home 200. Henry vẫn chưa
  xong Phần F (chưa đặt `CRON_SECRET` + `BACKUP_ENCRYPTION_KEY` trên Vercel
  Production + redeploy). Đây là **ngày thứ hai liên tiếp** mục này trì hoãn
  (Ngày 35 cũng CHƯA KIỂM vì cùng lý do).
- Không giả lập, không chặn đóng ngày (theo đặc tả). Người chịu trách nhiệm:
  **Henry** (Phần F). Sau khi Henry xong Phần F: kiểm lại cron không còn 503
  + health/backup `{"ok":true}`, rồi diễn tập khôi phục từ bản sao lưu live
  đầu tiên vào DB trống riêng.

### D. Việc của Henry — CHƯA KIỂM

- Chạy `npm audit` ở máy có mạng, gửi kết quả (VM bị proxy chặn 403 từ nhiều
  ngày nay). Nếu có lỗ hổng high/critical thì đưa vào Ngày 37 như mục riêng.
  Người chịu trách nhiệm: **Henry**.
- Xác nhận CI trên GitHub xanh cho `bc75058` (hoặc `99b88cb`) — ci.yml vẫn
  chỉ có local (token không có quyền workflow). Người chịu trách nhiệm:
  **Henry** (dán ci.yml qua GitHub web hoặc token có quyền workflow).
- Quyết định có xoay (rotate) mật khẩu DB local không — mật khẩu từng hiện ra
  stdout của một phiên Ngày 35 (không ghi vào file/log/báo cáo, nhưng nếu
  phiên đó có lưu transcript thì coi như lộ ở mức nhẹ). Người chịu trách
  nhiệm: **Henry** quyết định; Claude nêu trong verdict Ngày 35.

### Các mục khác chưa kiểm

- Hydration #418: không tái hiện trong battery Ngày 36 (e2e quality 54/54,
  0 console error) — vẫn theo dõi, không phải lỗi chặn.
- Nhánh cài mới của `scripts/rebuild-vm.sh` — **ĐÃ KIỂM bởi Pi Em, 2 lần,
  nhánh cài mới thật** (xem §10.3: VM bị thay 2 lần trong phiên kiểm độc
  lập, mỗi lần script chạy thật nhánh cài mới và đều TỰ KIỂM: PASS). Sửa
  theo điều kiện verdict Claude — phần team ghi CHƯA KIỂM ở trên là chưa
  cập nhật. Lưu ý `sudo -n` (xem §10.1) vẫn giữ nguyên.

## §7. Đếm file Ngày 36 + kết luận

- Đếm file (MỘT cách duy nhất, so với remote main `99b88cb`, bỏ ci.yml):
  **4 file, +381/−0** — `scripts/run-battery.sh` (mới, 44 dòng),
  `scripts/rebuild-vm.sh` (mới, 184 dòng), `src/lib/settings.db.test.ts` (+9 dòng ghi
  chú), `docs/reports/ngay-36.md` (báo cáo này, 144 dòng). **Số cuối chốt
  sau khi thêm §10 + §10.10: 4 file, +521/−0 trên remote main 538d834**
  (báo cáo này 284 dòng) — xem dòng số cuối ở đầu báo cáo.
- Không đổi code sản xuất → **giữ tag v1.0-rc12, không tag mới**.
- Kết luận: B và C có bằng chứng chạy được, E xong, A ghi CHƯA KIỂM ngày thứ
  hai có lý do rõ ràng, battery xanh (EXIT=0, unit 754/754, test-db 304/304,
  e2e 164/164, test:head TẤT CẢ ĐẠT). Ngày 36 đủ điều kiện đóng theo tiêu chí
  trong đặc tả — chờ Pi Em kiểm độc lập rồi mới đẩy (không tự đẩy/tag).

## §10. Kiểm độc lập của Pi Em — ĐẠT, sẵn sàng đẩy (không tag mới)

### §10.1. Rà code — khớp đặc tả

- **`scripts/run-battery.sh`** (B): đúng — chạy `npm run verify:full`, log
  vào thư mục bền vững ngoài /tmp (mặc định
  `~/workspace/day36-shots/verify-full36.log`, nhận đường dẫn khác qua $1),
  cuối log có `EXIT=<mã>` + timestamp, copy các log từng bước
  `/tmp/verify-*.log` sang cùng thư mục khi xong (có guard `[ -f ]` nên
  không lỗi khi glob không khớp). Không in DATABASE_URL.
- **`scripts/rebuild-vm.sh`** (C): đã đọc hết 184 dòng — đúng công thức:
  gỡ cogentco nếu còn; kiểm tra postgresql-16 + Chrome 158.0.8127.107
  (thiếu mới cài, sai bản chỉ cảnh báo, không ép hạ cấp); khởi động
  PostgreSQL 16 qua `pg_lsclusters`; tạo role + DB bằng
  `rebuild-flower-db.mjs`; migrate deploy; seed (upsert); recreate-test-data;
  đặt `allowIndexing=false` bằng `prisma db execute --stdin`; tự kiểm cuối
  6 mục (21/3/4, allowIndexing=false, 2 khóa sao lưu vắng) + `TỰ KIỂM:
  PASS/FAIL`, exit 0 chỉ khi mọi bước + tự kiểm đạt. Không dùng
  `node -e` đọc .env thô. Một lưu ý nhỏ: nhánh cài mới (apt update/install,
  tải Chrome) dùng `sudo -n` — trên VM này chạy với quyền root nên không
  vướng; nếu chạy ở máy khác cần sudo không mật khẩu.
- **E**: đúng — chỉ +9 dòng comment trên `cleanupSettings()` trong
  `src/lib/settings.db.test.ts`, giải thích `deleteMany({})` xóa bảng audit
  là hành vi có từ trước của suite và test đếm audit phải đếm trước/sau
  trong chính lần chạy. Không đổi code sản xuất.

### §10.2. Log của team — đã đối chiếu file gốc

- `verify-full36.log`: bắt đầu 15:03:03 VN, kết thúc 08:20:32 UTC,
  `EXIT=0`; typecheck PASS (6s), lint PASS (17s), unit PASS, test-db PASS,
  build PASS (116s), test-security PASS, e2e 164/164, DB đường chuẩn ĐÚNG.
  Số chính xác lấy từ các log từng bước đã copy sang thư mục bền vững:
  **unit 754/754** (fail 0), **test-db 304/304** (fail 0).
- 4 mốc đọc log của team (15:08:08, 15:13:11, 15:18:13, 15:23:15 VN) khớp
  tiến trình trong log (test-security → totp → quality → EXIT=0).
- `test-head36.log`: TẤT CẢ ĐẠT (6 PASS + 2 SKIP volatile).
- `rebuild-vm-1.log` và `rebuild-vm-2.log`: diff **giống hệt nhau**, cả hai
  `TỰ KIỂM: PASS` (6/6).

### §10.3. Chạy lại script dựng VM của riêng Pi Em — PASS cả 3 lần

- **Lần 1** (~15:2x, VM đã dựng sẵn): exit 0, `TỰ KIỂM: PASS` (6/6),
  log `pi-rebuild-vm36.log` — nhánh "đã có sẵn, bỏ qua".
- **Lần 2** (~18:4x, sau khi VM bị thay: Chrome mất, Postgres cluster mới):
  exit 0, `TỰ KIỂM: PASS` (6/6), log `pi-rebuild-vm36b.log` — nhánh cài
  mới chạy thật: Chrome chưa có → tải + cài 158.0.8127.107, apt update +
  postgresql-16, role + DB dựng lại.
- **Lần 3** (~22:5x, sau khi VM bị thay lần nữa: `pg_isready` +
  `google-chrome` không còn): exit 0, `TỰ KIỂM: PASS` (6/6), log
  `pi-rebuild-vm36c.log` — nhánh cài mới chạy thật lần thứ hai.
- Kết luận: nhánh cài mới của C — mục team ghi CHƯA KIỂM trong báo cáo —
  **nay đã được chứng minh thật 2 lần bởi Pi Em** (lần 2 và lần 3), không
  còn là chưa kiểm.

### §10.4. Battery riêng của Pi Em qua script B — lần 1 rớt (hạ tầng), lần 2 đạt

- **Lần 1** (15:25–15:36 VN, log `pi-verify-full36.log`): **EXIT=1**.
  typecheck/lint/unit/test-db/build/test-security đều PASS; shop 31/31,
  checkout 16/16 PASS; admin 30 PASS + 1 FAIL (timeout "về danh sách
  trang"); totp 0 PASS + 1 FAIL sau 1s ("không thấy #login-username");
  quality 0 PASS + 10 FAIL ("tắt JS: … len=0" + "fetch failed") — server
  e2e (cổng 3321, PID 33424) chết giữa suite admin, các suite sau không
  gọi được server. DB vẫn sống (phần cleanup cuối suite admin chạy được,
  in đủ số đếm). Không có bằng chứng OOM trong dmesg; log server không ghi
  lý do chết. **Nguyên nhân chưa xác định được từ log.**
- **Lần 2** (18:48–19:05 VN, log `pi-verify-full36b.log`): **EXIT=0**.
  typecheck PASS (6s), lint PASS (18s), unit PASS (48s), test-db PASS
  (146s), build PASS (83s), test-security PASS (48s), **e2e 164/164**
  (shop 31, checkout 16, admin 50, totp 13, quality 54), DB đường chuẩn
  ĐÚNG. Số chính xác từ log từng bước đã copy: **unit 754/754**,
  **test-db 304/304** (cả hai fail 0).
- Kết luận (sửa theo điều kiện verdict Claude — không ghi là đã khép):
  lần 1 rớt rồi lần 2 đạt chỉ chứng minh có một flake chưa rõ nguồn.
  Ghi thành **mục mở: "server e2e (cổng 3321) chết giữa suite admin,
  chưa rõ nguyên nhân — 1/2 lần chạy của Pi Em"**, chuyển sang Ngày 37
  chẩn đoán (mục 2 đặc tả Ngày 37), không ghi là "không phải lỗi code".

### §10.5. Lỗi quy trình của Pi Em — lần thứ tư, nhận lỗi

- Battery lần 2 kết thúc 19:05 VN nhưng tín hiệu báo xong không tới, và
  mình **không đọc log theo mốc 5 phút như đã hứa với Henry lúc 18:49** —
  chỉ phát hiện khi Henry hỏi lúc 22:54 "sao rồi bạn, tiến độ thế nào rồi".
  Đây là lần thứ tư lỗi chờ tín hiệu lặp lại (Ngày 28, 33, 35, 36).
- Điểm khác lần này: nhờ script B, log nằm ở thư mục bền vững nên bằng
  chứng không mất — mình đối chiếu được ngay kết quả lần 2 (EXIT=0) từ
  file log, không phải chạy lại. Nhưng cơ chế vẫn phụ thuộc vào việc mình
  nhớ kiểm tra; biện pháp cứng thật sự (hẹn giờ kiểm tra tự động) vẫn chưa
  có — cần đưa vào Ngày 37 nếu Claude yêu cầu.
- Trong phiên kiểm độc lập, VM bị thay **2 lần** (khoảng 18:40 và 22:48),
  mỗi lần đều dựng lại bằng `scripts/rebuild-vm.sh` (xem §10.3).

### §10.6. test:head riêng — TẤT CẢ ĐẠT

- Server khởi động lại bằng `scripts/start-standalone.sh 3000` (PID 5932,
  home 200): 6 PASS (home, category-parent, product, news-list, static-faq,
  cart) + 2 SKIP volatile (category-child, news-detail — 404 vì thiếu
  fixture, như mọi ngày). Log `pi-test-head36.log`.

### §10.7. Kiểm lại mục A — vẫn CHƯA KIỂM (ngày thứ hai)

- Kiểm lại lúc ~22:58 VN: live `GET /api/cron/daily` → **503**,
  `/api/health/backup` → `{"ok":false}`. Henry vẫn chưa xong Phần F →
  A giữ CHƯA KIỂM, ngày thứ hai liên tiếp, không giả lập, không chặn đóng
  ngày (theo đặc tả).

### §10.8. Chưa kiểm (Pi Em xác nhận lại)

1. **A** — diễn tập khôi phục từ bản live đầu tiên (chờ Phần F của Henry).
2. **D** — npm audit (Henry chạy ở máy có mạng); CI GitHub xanh cho
   bc75058/99b88cb (Henry dán ci.yml / token có quyền workflow); quyết định
   xoay mật khẩu DB local (Henry quyết).
3. Hydration #418 — không tái hiện trong battery lần 2 (quality 54/54,
   0 console error).
4. Nhánh cài mới của `rebuild-vm.sh` — team ghi CHƯA KIỂM, nhưng Pi Em đã
   chứng minh thật 2 lần (xem §10.3), không còn là chưa kiểm.

### §10.9. Kết luận

Ngày 36 làm đúng đặc tả: B có script + battery thật EXIT=0 qua script đó
với 4 mốc đọc log thực tế, C có script idempotent + 2 lần chạy của team và
3 lần chạy của Pi Em (trong đó 2 lần nhánh cài mới thật), E xong, A ghi
CHƯA KIỂM ngày thứ hai có lý do rõ ràng, battery riêng của Pi Em lần 2
đạt (unit 754/754, test-db 304/304, e2e 164/164), test:head đạt.
**Sẵn sàng đẩy (chỉ docs, không tag mới, giữ v1.0-rc12).**

### §10.10. Đã đẩy + live-check đạt (02/12 ~23:0x giờ VN)

- Đẩy: branch `rc36-docs` từ remote main 99b88cb, cherry-pick 5 commit
  Ngày 36 (b2a3ed1, fe8a3b2, 38cfca2, 4e2b4e4, 22fa259) → **5f2b6fd**;
  diff hai điểm vs local main chỉ có ci.yml (local-only, không đẩy).
  **Remote main = 5f2b6fd; tag v1.0-rc12 giữ nguyên trên bc75058**
  (ls-remote xác nhận). Không tag mới vì không đổi code sản xuất.
  Askpass #194 đã xóa sau khi đẩy. (Sự cố lúc đẩy: lần cherry-pick đầu
  chỉ lấy commit §10 nên bị conflict vì file báo cáo chưa có trên remote
  main — đã abort và cherry-pick đủ 5 commit thì sạch.)
- Live-check trên deployment mới `kc99z-1796227235497`: home 200; smoke
  **22/22**, go-live **6/6**, security **24/24**; cron live 503,
  health/backup `{"ok":false}` (chưa có env Phần F, như dự kiến);
  lập chỉ mục vẫn TẮT.
