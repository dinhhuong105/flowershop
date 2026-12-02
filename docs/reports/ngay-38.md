# Báo cáo Ngày 38 — sửa 2 flake test-db, chống ghi đè log battery, bước kiểm "failing tests" tự động

- Base: v1.0-rc12 (tag `bc75058`), remote main `fbc33e7`, local main `02b2496` (cộng các file Ngày 38 chưa commit).
- Tag đích: **GIỮ v1.0-rc12 — KHÔNG tag mới** (Ngày 38 chỉ sửa test + script, không đổi code sản xuất; không migration, không dependency mới, không bật lập chỉ mục, không bật chuyển khoản).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM ngày thứ tư liên tiếp vì Henry chưa xong Phần F; production hiện chưa có bản sao lưu nào chạy được. Theo đặc tả Ngày 38, hạn chót đề xuất cho A là trước khi kết thúc Ngày 38 — đã qua hạn mà chưa xong, báo cáo này ghi rõ đây là **rủi ro nghiêm trọng** (xem mục A). Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### 1. Sửa flake 1 (allowIndexing, ưu tiên cao nhất) — ĐÃ KIỂM

- Red-first (chứng minh lỗi tái hiện trước khi sửa): đặt `allowIndexing="true"`,
  chạy test-db đầy đủ → log `~/workspace/day38-shots/red-flake1-true.log`:
  tóm tắt "tests 304 / pass 304 / fail 0" nhưng có mục "✖ failing tests:"
  (`e2e/lib/e2e-db.db.test.ts:62:1`, `'true' !== 'false'` ở dòng 96);
  allowIndexing sau lần chạy vẫn `"true"`. Đúng cơ chế Ngày 37 đã tìm ra
  (node:test chạy file không theo thứ tự đối số — `e2e-db.db.test.ts`
  chạy trước, `settings.db.test.ts` chạy sau và seed lại mặc định `true`).
- Sửa (phòng thủ 2 lớp, assert dòng 96 GIỮ NGUYÊN):
  - `e2e/lib/e2e-db.db.test.ts` — `before()` lưu trạng thái `seo.allowIndexing`
    (có/không + giá trị) rồi upsert `"false"`; `after()` trả lại giá trị đã
    lưu trong `try/finally` quanh các assert baseline.
  - `src/lib/settings.db.test.ts` — thêm `saveInitialSettings()` /
    `restoreInitialSettings()` (lưu toàn bộ hàng `siteSetting` theo key;
    trả lại = deleteMany + createMany nếu có hàng); cả 2 describe gọi save
    trong `before()` và cleanup + restore trong `after()`, thay cho
    `seedDefaultSettings()` (bảng audit vẫn bị xóa theo hành vi Ngày 36 E).
- Kiểm tra bắt buộc (rủi ro production — quan trọng hơn bản thân flake):
  `DEFAULT_SETTINGS.allowIndexing=true` chỉ được dùng qua
  `seedDefaultSettings()` (`settings.ts:636`), mà hàm này chỉ tạo khi
  `siteSetting.count() == 0` (khác 0 thì trả 0, không ghi đè);
  `prisma/seed.ts:102` chỉ gọi nó khi bảng trống và không bao giờ ghi đè
  dữ liệu của Henry; không migration nào chạm `seo.allowIndexing`;
  `SiteSetting` có trong danh sách backup EXPORTED (`src/lib/backup/index.ts:127`)
  nhưng restore chỉ ghi vào DB trống đã migrate; `cron.ts` chỉ chạm các
  khóa backup (`BACKUP_HOLD_KEY`, `BACKUP_COUNTS_CONFIRMED_AT_KEY`);
  đường ghi duy nhất ngoài test là form admin —
  `saveSettingsToDb("seo", …)` (`src/app/admin/settings/actions.ts:243`)
  qua `formDataBoolean`, với `validateSeo` mặc định `input.allowIndexing ?? true`
  (`settings.ts:473`) chỉ áp dụng khi admin submit form thiếu trường đó;
  build Vercel là `next build` thuần (không seed trong bước build); DB live
  đã có hàng `"false"` nên seed (nếu chạy) trả 0.
  **Kết luận: không có đường code sản xuất nào tự bật lập chỉ mục trên live;
  giá trị mặc định "true" chỉ cắn DB trống/mới hoặc test suite.**
- Chứng minh 6 lần test-db (3 bắt đầu "true", 3 bắt đầu "false") — vòng
  chứng minh thứ hai (sau cả 2 sửa thêm ở dưới), script
  `~/workspace/day38-shots/proof-loop38.sh`, log `proof-T*.log` /
  `proof-F*.log` + `proof-summary.log`:

| Lần | Bắt đầu | Exit | failing sections | Kết thúc | Số đếm |
|-----|---------|------|------------------|----------|--------|
| T1 | true | 0 | 0 | true | 304/304 |
| T2 | true | 0 | 0 | true | 304/304 |
| T3 | true | 0 | 0 | true | 304/304 |
| F1 | false | 0 | 0 | false | 304/304 |
| F2 | false | 0 | 0 | false | 304/304 |
| F3 | false | 0 | 0 | false | 304/304 |

  **6/6 EXIT=0, không mục "failing tests", trạng thái cuối = trạng thái đầu.**
  Mỗi lần đọc cả mục "failing tests" lẫn mã thoát, không chỉ tóm tắt
  (theo quy tắc bắt buộc mới từ verdict Ngày 37).
- Sửa thêm phát hiện TRONG LÚC chứng minh (cùng họ lỗi phụ thuộc thứ tự
  chạy — vòng proof đầu chỉ đạt T1, T2/T3 rớt cùng một lỗi khác):
  - `src/lib/backup/restore.db.test.ts:252` ghi cứng `SiteSetting (28 hàng)`,
    nhưng `src/lib/email.db.test.ts` xóa 3 khóa notify trong `after()` của
    nó, nên từ lần chạy test-db thứ hai trở đi DB chỉ còn 25 hàng cài đặt
    (thông báo thật: `SiteSetting (25 hàng)`). Sửa: test đọc số hàng thực tế
    lúc chạy (`db.siteSetting.count()`) rồi assert thông báo chứa đúng số
    đó — ý nghĩa kiểm giữ nguyên (thông báo liệt kê đúng số hàng thật).
  - `src/lib/email.db.test.ts` — `before()` lưu 3 khóa notify
    (`saveNotify()`), `after()` trả lại chúng (`restoreNotify()`) thay vì
    xóa hẳn (`clearNotify()` vẫn dùng trong các test cần trạng thái "không
    có khóa notify").
- Kiểm sanity sau sửa: `npm run typecheck` exit 0; `npm run lint` exit 0
  (4 warnings, 0 errors); `e2e-db.db.test.ts` chạy riêng exit 0 (4/4);
  `settings.db.test.ts` chạy riêng exit 0 (10/10); allowIndexing sau 2 lần
  chạy riêng = `"true"` (trả đúng trạng thái đầu vào lúc đó — đúng với
  cách sửa).

### 2. Sửa flake 2 (restore 42501) — ĐÃ KIỂM (sửa phòng ngừa, chưa xác nhận nguyên nhân)

- Cố tái hiện: chạy khối "1.200 sản phẩm" (`restore.db.test.ts:507`) lặp
  20 lần liên tiếp, log `~/workspace/day38-shots/repro2-run-1..20.log` +
  `repro2-summary.log`: **cả 20 lần exit 0, 0 lần "42501"**. Đồng thời
  sampler `.pi-tmp-sampler38.mts` (đã xóa sau khi dùng) poll
  `pg_stat_activity` cho DB test mỗi 500ms trong 420s, log
  `repro2-activity.log` / `repro2-sampler.out`: 17 hàng ghi được, **toàn bộ
  `backend_type=client backend`, `usename=hoa`, 0 hàng non-client**.
- Sửa `dropTestDbIfExists` (`src/lib/backup/restore.db.test.ts` ~:86):
  câu lệnh dừng backend giờ lọc `backend_type = 'client backend' AND
  usename = current_user` và chỉ của đúng DB test; gặp 42501 thì warn +
  retry 1 lần sau 300ms rồi để lỗi nổi lên; lỗi khác rethrow (không nuốt).
- Kết luận đúng chữ đặc tả: **"sửa phòng ngừa theo giả thuyết, chưa xác nhận
  nguyên nhân"** — giả thuyết autovacuum của Ngày 37 vẫn chưa xác nhận
  (20 lần lặp không tái hiện, sampler không bắt được backend non-client
  nào). Theo dõi tiếp các lần chạy sau.

### 3. Battery không ghi đè log — ĐÃ KIỂM

- `scripts/run-battery.sh`: mỗi lần chạy dùng thư mục con riêng
  `RUN_DIR="$LOGDIR/run-<YYYY-MM-DD_HH-MM-SS>"` (giờ VN); log từng bước
  (`/tmp/verify-*.log`) + log server e2e từng suite copy vào `RUN_DIR`,
  không ghi đè; cuối log in thư mục lần chạy.
- Sửa thêm trong ngày (sau battery lần 1): lần 1 copy cả lịch sử
  `e2e/shots/e2e-*.log` tích lũy trong repo (~70 file) vào thư mục lần
  chạy — ghi rõ đây là điểm xấu của thư mục lần 1; đã sửa thành chỉ lấy
  file `e2e-*.log` MỚI NHẤT. Thư mục lần 2 kiểm chứng đúng: chỉ có đúng
  1 file e2e, chính là log của lần 2 (`e2e-2026-12-02T19-18-51.log`,
  khớp dòng "e2e: log đầy đủ" trong log chính).
- `scripts/verify.sh`: in trạng thái allowIndexing trước/sau mỗi bước
  test-db vào log chính (qua `allow_indexing_value()` dùng baseline
  `e2e-db.ts`); cả 2 battery đều ghi `trước: false` / `sau: false`.
- 2 battery liên tiếp EXIT=0 qua `scripts/run-battery.sh`, log
  `~/workspace/day38-shots/verify-full38-run1.log` (01:54:57→02:09:50)
  và `verify-full38-run2.log` (02:14:14→02:30:33), poll bằng
  `scripts/battery-status.sh` mỗi ~5 phút trong cùng lượt làm việc:

| # | Giờ VN | Battery | Kết quả poll |
|---|--------|---------|--------------|
| 1 | 01:55:09 | run 1 | RUNNING — bước verify: lint, log đứng 7s |
| 2 | 01:59:52 | run 1 | RUNNING — bước e2e: suite shop, log đứng 2s |
| 3 | 02:04:38 | run 1 | RUNNING — bước e2e: suite totp, log đứng 4s |
| 4 | 02:09:20 | run 1 | RUNNING — bước e2e: suite quality, log đứng 73s |
| 5 | ~02:14 | run 1 | **DONE EXIT=0** — bắt đầu 01:54:57, kết thúc 02:09:50 giờ VN |
| 6 | 02:14:26 | run 2 | RUNNING — bước verify: lint, log đứng 6s |
| 7 | 02:19:07 | run 2 | RUNNING — bước e2e: suite shop, log đứng 0s |
| 8 | 02:23:49 | run 2 | RUNNING — bước e2e: suite totp, log đứng 35s |
| 9 | 02:28:31 | run 2 | RUNNING — bước e2e: suite quality, log đứng 44s |
| 10 | ~02:33 | run 2 | **DONE EXIT=0** — bắt đầu 02:14:14, kết thúc 02:30:33 giờ VN |
| **Tổng** | | | **10 lần poll** (run 1: #1–#5, run 2: #6–#10), không lần nào STALLED, không lần nào phải chờ tín hiệu ngoài. |

- Số đếm kiểm được từ thư mục con riêng của từng lần (không ghi đè):

| Bước | Lần 1 | Lần 2 |
|------|-------|-------|
| typecheck | PASS (5s) | PASS (6s) |
| lint | PASS (15s) | PASS (13s) |
| unit | 754/754 | 754/754 |
| test-db | 304/304, failing sections 0 | 304/304, failing sections 0 |
| build | PASS (78s) | PASS (70s) |
| test-security | PASS (35s) | PASS (32s) |
| e2e | 164/164 (31+16+50+13+54) | 164/164 (31+16+50+13+54) |
| 418/Hydration | 0 | 0 |
| SERVER DIED | 0 (server sống qua cả 5 suite, health log đủ 5) | 0 (server sống qua cả 5 suite, health log đủ 5) |
| Baseline sau chạy | ĐÚNG (21 SP / 3 đơn / 4 danh mục, allowIndexing=false) | ĐÚNG (21 SP / 3 đơn / 4 danh mục, allowIndexing=false) |

### 4. Bước kiểm tự động "failing tests" — ĐÃ KIỂM

- Script mới `scripts/check-test-db-log.sh`: exit 0 nếu log sạch, exit 1
  nếu chứa "✖ failing tests:", exit 2 nếu thiếu file log.
- `scripts/verify.sh`: sau bước test-db — dù bước exit 0 — vẫn chạy
  guard; nếu log chứa "failing tests" thì bước FAIL (comment cập nhật:
  test-db không còn để lại allowIndexing=true).
- Thử nghiệm ca cố ý rớt (đúng yêu cầu đặc tả): test hook-fail tạm
  (`.pi-tmp-hookfail38.test.mts`, đã xóa sau khi dùng) — tsx exit 1,
  tóm tắt "tests 1 / pass 1 / fail 0" nhưng có mục "failing tests";
  guard trả exit 1 — **bắt đúng lỗi mà tóm tắt che giấu**
  (log `~/workspace/day38-shots/guard-e2e-hookfail.log`).
- Guard trên log red Ngày 38 (`red-flake1-true.log`) → exit 1 (bắt đúng);
  trên log pass Ngày 37 (`pi-test-db-start-false37.log`) → exit 0;
  file thiếu → exit 2.
- Trong 2 battery + 6 lần proof, guard không kích hoạt sai (mọi lần đều
  0 failing sections).

### 5. Kiểm sau cùng — ĐÃ KIỂM

- `npm run test:head` exit 0 — **TẤT CẢ ĐẠT** (server PID 72793, cổng
  3000; 5 PASS + 2 SKIP volatile 404: category-child, news-detail —
  giống Ngày 37). Log `~/workspace/day38-shots/test-head38.log`.
- Live (deployment `bcx2z-1796235598528`, code Ngày 37 — chưa đẩy Ngày 38):
  smoke 22/22, go-live 6/6, security 24/24; lập chỉ mục TẮT
  (robots.txt chặn toàn bộ); chuyển khoản TẮT. Log
  `smoke-live38.log`, `golive-live38.log`, `security-live38.log`.

## CHƯA KIỂM (có lý do + người chịu trách nhiệm)

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, ngày thứ tư trì hoãn (Henry)

- Kiểm điều kiện đầu phiên 03/12 ~01:54 giờ VN: live `GET /api/cron/daily`
  → **503**, `/api/health/backup` → `{"ok":false}`, home 200. Henry vẫn
  chưa xong Phần F (chưa đặt `CRON_SECRET` + `BACKUP_ENCRYPTION_KEY` trên
  Vercel Production + redeploy).
- Kiểm lại cuối phiên 03/12 ~02:36 giờ VN: live `GET /api/cron/daily`
  → **503**, `/api/health/backup` → `{"ok":false}`, home 200.
- Đây là **ngày thứ tư liên tiếp** mục này trì hoãn (Ngày 35, 36, 37, 38).
  Đặc tả Ngày 38 đề xuất hạn chót trước khi kết thúc Ngày 38 — đã qua hạn
  mà chưa xong, nên báo cáo này ghi rõ: **rủi ro nghiêm trọng — production
  không có bản sao lưu nào chạy được, chưa từng diễn tập khôi phục từ bản
  live**. **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không
  chặn đóng Ngày 38. Người chịu trách nhiệm: **Henry** (Phần F, xem
  `docs/phan-f-checklist.md`).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 +
  health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live
  đầu tiên (script đã sẵn từ Ngày 37).

### D. Việc của Henry — CHƯA KIỂM

- Chạy `npm audit --omit=dev` ở máy có mạng và dán kết quả (VM bị proxy
  chặn 403). Nếu có high/critical thì thành mục riêng (báo lại Pi Em để
  quyết định có cần sửa code/tag rc13 không). Người chịu trách nhiệm:
  **Henry**.
- Dán `docs/ci/ci.yml.txt` qua GitHub web vào `.github/workflows/ci.yml`
  rồi xem CI lần đầu xanh hay đỏ (hướng dẫn 3 bước ở đầu file). Người chịu
  trách nhiệm: **Henry**.
- Xác nhận mật khẩu DB local "không dùng lại ở Vercel hay nơi khác" hoặc
  quyết định xoay (verdict Ngày 36). Người chịu trách nhiệm: **Henry**.

### Các mục khác chưa kiểm

- Flake "server e2e chết giữa suite": vẫn mở (2 battery Ngày 38 đều không
  SERVER DIED, server sống qua cả 5 suite mỗi lần — theo dõi tiếp bằng
  harness chẩn đoán, không retry ngầm).
- Hydration #418: đếm trong log e2e 2 battery + 6 lần proof — đều 0; tiếp
  tục đếm, chưa phải lỗi chặn.
- Flake 2 (restore 42501): nguyên nhân chưa xác nhận (sửa phòng ngừa theo
  giả thuyết) — theo dõi các lần chạy test-db sau; nếu tái hiện thì ghi
  `pg_stat_activity` lúc dọn dẹp để đối chiếu giả thuyết autovacuum.
- CI trên remote chưa từng xanh (cần Henry dán ci.yml) — rủi ro đứng.

## §7. Đếm file Ngày 38 + kết luận

- Đếm file (MỘT cách duy nhất, so với remote main `fbc33e7`, bỏ ci.yml):
  **8 file, +421/−27** — `e2e/lib/e2e-db.db.test.ts` (+37/−6: save/restore
  allowIndexing ở before/after), `src/lib/settings.db.test.ts` (+26/−5:
  save/restore toàn bộ cài đặt), `src/lib/backup/restore.db.test.ts`
  (+24/−4: số hàng SiteSetting động + lọc client backend + xử lý 42501),
  `src/lib/email.db.test.ts` (+20/−1: lưu/trả 3 khóa notify),
  `scripts/verify.sh` (+30/−3: in allowIndexing trước/sau test-db + guard
  "failing tests"), `scripts/run-battery.sh` (+21/−8: thư mục con theo
  từng lần chạy + chỉ lấy file e2e mới nhất),
  `scripts/check-test-db-log.sh` (mới, 24 dòng: guard "failing tests"),
  `docs/reports/ngay-38.md` (mới, 239 dòng: báo cáo này, chưa kể §10 của
  Pi Em — §10 sẽ làm số đếm tăng thêm khi Pi Em kiểm độc lập xong).
- Không đổi code sản xuất → **GIỮ v1.0-rc12, KHÔNG tag mới**.
- Kết luận: 2 flake test-db đã sửa (flake 1 chứng minh 6/6; flake 2 sửa
  phòng ngừa, nguyên nhân chưa xác nhận); log battery giữ riêng từng lần
  và kiểm được số đếm cả 2 lần; guard "failing tests" đã thử bằng ca cố ý
  rớt; 2 battery liên tiếp EXIT=0; test:head ĐẠT; live 22/22 + 6/6 +
  24/24; A và D vẫn CHƯA KIỂM (Henry), A là rủi ro nghiêm trọng ngày thứ tư.

## §10. Kiểm độc lập của Pi Em (03/12 ~02:37–03:23 giờ VN)

### 10.1. Đọc code — ĐẠT

- `e2e/lib/e2e-db.db.test.ts`: `before()` lưu trạng thái
  `seo.allowIndexing` (có/không + giá trị) rồi upsert `"false"`;
  `after()` bọc các assert baseline (dòng 96 GIỮ NGUYÊN) trong
  `try/finally` và trả lại đúng trạng thái đã lưu (kể cả khi assert
  rớt). Đúng hướng spec ưu tiên (test tự cô lập, không đặt lại ở
  verify.sh/run-battery.sh).
- `src/lib/settings.db.test.ts`: `saveInitialSettings()` /
  `restoreInitialSettings()` ở cả 2 describe (lưu toàn bộ hàng
  `siteSetting` theo key, trả lại bằng deleteMany + createMany);
  bảng audit vẫn xóa hẳn theo hành vi Ngày 36 E. Hai describe dùng
  chung biến `savedSettings` ở cấp module nhưng chạy tuần tự và
  describe sau lưu lại đúng trạng thái describe trước đã trả — không
  rò trạng thái.
- `src/lib/backup/restore.db.test.ts`: câu lệnh dừng backend giờ lọc
  `backend_type = 'client backend' AND usename = current_user` và
  chỉ của đúng DB test; gặp 42501 thì warn + retry 1 lần sau 300ms
  rồi để lỗi nổi; lỗi khác rethrow (không nuốt). `sleep` đã định
  nghĩa sẵn ở dòng 39. Số hàng SiteSetting đọc thực tế lúc chạy
  (`db.siteSetting.count()`) thay vì ghi cứng 28 — ý nghĩa kiểm giữ
  nguyên.
- `src/lib/email.db.test.ts`: `saveNotify()` / `restoreNotify()` lưu
  và trả 3 khóa notify ở before/after thay vì xóa hẳn; `clearNotify()`
  vẫn dùng trong các test cần trạng thái "không có khóa notify".
- `scripts/verify.sh`: in `allowIndexing` trước/sau test-db qua CLI
  baseline (hàm `allow_indexing_value`, pipefail bật nên đọc không
  được thì in "(không đọc được)" thay vì làm rớt bước); guard
  "failing tests" chạy trong nhánh thành công của bước test-db — nếu
  log có mục failing thì bước FAIL và verify dừng ngay (exit 1).
- `scripts/run-battery.sh`: thư mục con `run-<YYYY-MM-DD_HH-MM-SS>`
  (giờ VN) theo từng lần chạy; log từng bước + log server e2e từng
  suite copy vào đó; log e2e đầy đủ chỉ lấy file MỚI NHẤT
  (`ls -t … | head -1`, có `|| true` chống lỗi khi không có file).
- `scripts/check-test-db-log.sh`: exit 0 sạch, exit 1 khi có
  "✖ failing tests:", exit 2 khi thiếu file — đúng đặc tả.

### 10.2. Kiểm log của team — ĐẠT

- 2 battery của team (`~/workspace/day38-shots/`,
  verify-full38-run1.log 01:54:57→02:09:50,
  verify-full38-run2.log 02:14:14→02:30:33): cả 2 EXIT=0; kiểm
  từng bước từ thư mục con riêng của từng lần (không ghi đè):
  unit 754/754, test-db 304/304 (0 failing sections), e2e 164/164,
  418/Hydration 0, SERVER DIED 0, server SỐNG 5/5 suite mỗi lần;
  `allowIndexing` trước/sau test-db đều `false`/`false`; baseline
  sau chạy ĐÚNG 21/3/4. Guard chạy trong cả 2 lần (mỗi log có 1
  dòng "check-test-db-log: OK").
- Thư mục lần 1 chứa ~70 file `e2e-*.log` cũ (lỗi copy glob — team
  đã khai thật trong báo cáo và đã sửa trước lần 2); thư mục lần 2
  chỉ có đúng 1 file e2e (`e2e-2026-12-02T19-18-51.log`, khớp dòng
  "e2e: log đầy đủ" trong log chính) — bản sửa có tác dụng.
- 6 lần proof (`proof-T1..T3`, `proof-F1..F3` + `proof-summary.log`):
  mỗi lần 304/304, 0 failing sections; T1–T3 bắt đầu "true" kết
  thúc "true", F1–F3 bắt đầu "false" kết thúc "false" — đúng bảng
  trong báo cáo. Script `proof-loop38.sh` đặt trạng thái đầu bằng
  `.pi-tmp-allowset38.mts` (đã xóa sau khi dùng) rồi đọc lại trạng
  thái cuối cùng bằng script đó.
- Thử tái hiện flake 2 (`repro2-run-1..20.log` +
  `repro2-summary.log`): 20/20 exit 0, 0 lần "42501".
  `repro2-activity.log`: 17 hàng, toàn bộ `client backend` /
  `hoa`, 0 hàng non-client — khớp báo cáo.
- Guard thử nghiệm: Pi Em tự chạy lại cả 4 ca (trong repo, không
  phải từ thư mục shots): log hook-fail → exit 1 (bắt đúng);
  `proof-T1.log` → exit 0; log red `red-flake1-true.log` → exit 1
  (bắt đúng); file thiếu → exit 2. Lần đầu Pi Em chạy sai thư mục
  nên nhận exit 127 "No such file" — lỗi của Pi Em, không phải của
  script; chạy lại đúng thư mục thì kết quả như trên.
- Log red-first (`red-flake1-true.log`): tóm tắt "tests 304 /
  pass 304 / fail 0" nhưng có mục "✖ failing tests:"
  (`e2e-db.db.test.ts:62:1`, `'true' !== 'false'` ở dòng 96) — đúng
  là ca tóm tắt che lỗi mà guard mới phải bắt.
- test:head của team (`test-head38.log`): TẤT CẢ ĐẠT (5 PASS + 2
  SKIP volatile: category-child, news-detail). Live-check của team:
  smoke 22/22, go-live 6/6, security 24/24; lập chỉ mục TẮT;
  chuyển khoản TẮT.
- Khoảng trống bằng chứng (team đã khai thật, không chặn đóng
  ngày): vòng proof đầu (T1 ĐẠT, T2/T3 rớt cùng lỗi restore 28 vs
  25) — log `proof-T2/T3.log` của vòng đó đã bị vòng hai ghi đè
  (cùng tên file); chỉ còn bằng chứng gián tiếp là log red +
  kết quả grep trong phiên làm việc, đã ghi trong báo cáo. Vòng
  hai (6/6) có đủ log. Từ Ngày 38 mục 3, việc ghi đè này không
  còn xảy ra với battery (run-<timestamp>/), nhưng vòng proof
  vẫn dùng tên file cố định — lần sau nên đặt tên theo vòng.

### 10.3. VM thay giữa chừng + dựng lại — ĐÃ KIỂM

- ~02:52 giờ VN 03/12, runtime restart (handoff "Background exec
  session … no confirmed final result after a runtime restart"):
  battery #1 của Pi Em (`pi-verify-full38.log`, bắt đầu 02:38:38)
  chết giữa suite quality (log dừng ở các PASS axe @1024, không
  có dòng EXIT, thư mục con `run-2026-12-03_02-38-38` trống vì
  chưa tới bước copy cuối battery); không còn tiến trình node /
  npm / verify nào; dmesg trống (không OOM) — chết do restart,
  không phải do test rớt. Poll 02:52:34 còn thấy RUNNING (log
  đứng 57s), poll 02:56:36 thấy log đứng 299s — chưa tới ngưỡng
  STALLED 10 phút của battery-status.sh nên script vẫn báo RUNNING
  trong khi tiến trình đã chết. Ghi nhận: ngưỡng STALLED chỉ phát
  hiện log đứng, không phát hiện tiến trình chết — lần sau nên
  kiểm thêm tiến trình còn sống khi log đứng quá ~5 phút.
- PostgreSQL biến mất hoàn toàn sau restart
  (`/usr/lib/postgresql/`, `/var/lib/postgresql/`,
  `/etc/postgresql/` đều không còn; `pg_ctlcluster` không có trên
  PATH; baseline CLI báo "Can't reach database server at
  localhost:5432"). Battery #2 của Pi Em (bắt đầu 02:57:00) đã
  dừng bằng tay sau bước lint PASS vì không có DB để chạy tiếp.
- Pi Em chạy `bash scripts/rebuild-vm.sh` → PASS, TỰ KIỂM 6/6
  (21/3/4, allowIndexing=false, không khóa giữ) — log
  `~/workspace/day38-pi-shots/pi-rebuild-vm38.log`. Đây là lần
  thứ tư Pi Em chứng minh nhánh cài mới thật của rebuild-vm.sh
  (sau 2 lần Ngày 36 + 1 lần Ngày 37). Baseline kiểm lại bằng
  CLI: `{"products":21,"orders":3,"categories":4,
  "allowIndexing":"false","backupHold":false,
  "backupCountsConfirmedAt":false}`.

### 10.4. Battery riêng của Pi Em — #3 EXIT=0 đầy đủ

- `pi-verify-full38c.log` (03:04:38→03:19:23 giờ VN), poll bằng
  battery-status.sh trong cùng lượt làm việc, 5 lần: #1 03:04:58
  RUNNING (lint), #2 03:09:44 RUNNING (e2e shop), #3 03:14:28
  RUNNING (e2e quality), #4 03:19:13 RUNNING (e2e quality, log
  đứng 86s), #5 ~03:23 DONE EXIT=0 (kết thúc thật 03:19:23).
- Typecheck PASS (6s), lint PASS (16s), unit 754/754, test-db
  304/304 (0 failing sections), build PASS (75s), test-security
  PASS (36s); e2e 164/164 (shop 31, checkout 16, admin 50, totp
  13, quality 54); đếm 418/Hydration = 0; SERVER DIED 0; server
  SỐNG cả 5 suite (health log quality: free 130 MB, available
  893 MB); guard "check-test-db-log: OK" chạy 1 lần;
  `allowIndexing` trước/sau test-db: false/false; thư mục con
  `run-2026-12-03_03-04-38` có đúng 1 file e2e + log server từng
  suite + 5 health log; baseline sau chạy 21/3/4,
  allowIndexing=false, không khóa giữ.

### 10.5. test:head của riêng Pi Em — ĐẠT

- Server standalone khởi động lại bằng `scripts/start-standalone.sh
  3000` (PID 15578, trang chủ 200, chunk JS 200); `npm run
  test:head` → TẤT CẢ ĐẠT (log
  `~/workspace/day38-pi-shots/pi-test-head38.log`, 5 PASS + 2 SKIP
  volatile category-child + news-detail 404 — giống team).

### 10.6. Kiểm tra bắt buộc về rủi ro production — ĐÃ KIỂM ĐỘC LẬP

- `seedDefaultSettings()` chỉ được gọi từ `prisma/seed.ts:102`,
  và chỉ tạo khi `siteSetting.count() == 0` (khác 0 trả 0, không
  ghi đè); DB live đã có hàng `"false"` nên seed (nếu chạy) trả 0.
  Build override trên Vercel có `prisma db seed` mỗi lần deploy,
  nhưng cùng cơ chế chặn trên nên không tự bật.
- Không migration nào chạm `seo.allowIndexing` (grep
  `prisma/migrations/` = 0 kết quả).
- `cron.ts` chỉ chạm 5 khóa backup (`backup.hold`,
  `backup.countsConfirmedAt`, `backup.lastInterrupted`,
  `backup.lastAttempt`, `backup.lastAutoSuccessAt`) — không khóa
  seo nào.
- `SiteSetting` có trong danh sách EXPORTED của backup, nhưng
  restore chỉ ghi vào DB trống đã migrate; bản live (khi có) chứa
  allowIndexing="false" nên restore không lật thành "true".
- Đường ghi duy nhất ngoài test là form admin
  (`saveSettingsToDb("seo", …)` qua `formDataBoolean`) — hành động
  có chủ đích của admin, không tự động.
- Ghi nhận (không chặn đóng ngày, để Claude quyết có thành mục
  Ngày 39 không): `validateSeo` (`settings.ts:473`) mặc định
  `input.allowIndexing ?? true` — nếu form SEO admin từng submit
  thiếu trường này thì giá trị đã validate là "true" và
  `saveSettingsToDb` (chỉ ghi khóa đã đổi) sẽ ghi "true" lên live.
  Đây là hành động admin, không phải đường tự động, nhưng là một
  chân vấp tiềm ẩn: giá trị mặc định an toàn cho lập chỉ mục nên
  là `false`, không phải `true`.

### 10.7. A kiểm lại — vẫn CHƯA KIỂM (ngày thứ tư)

- Kiểm lại sau battery #3 (~03:23 giờ VN 03/12): live GET
  `/api/cron/daily` → 503, `/api/health/backup` →
  `{"ok":false}`, home 200. Henry vẫn chưa xong Phần F. Đây là
  ngày thứ tư liên tiếp; hạn chót đề xuất trong đặc tả Ngày 38
  (trước khi kết thúc Ngày 38) đã qua — **rủi ro nghiêm trọng:
  production không có bản sao lưu nào chạy được, chưa từng diễn
  tập khôi phục từ bản live** (dòng đầu báo cáo vẫn đúng).
  go-live vẫn bị chặn bởi A.

### 10.8. Chưa kiểm / chưa xác minh

- Số đếm unit/test-db của vòng proof đầu T2/T3 (log bị ghi đè —
  xem 10.2).
- Cơ chế autovacuum của flake restore 42501 (20 lần lặp không tái
  hiện, sampler không bắt được backend non-client nào) — sửa
  phòng ngừa, chưa xác nhận nguyên nhân.
- `validateSeo` mặc định `?? true` (xem 10.6) — chưa quyết có
  sửa không.
- npm audit --omit=dev (của Henry, VM vẫn bị proxy chặn 403).

### 10.9. Kết luận kiểm độc lập

- Code Ngày 38 đúng đặc tả (test tự cô lập, không đặt lại ở
  script; assert dòng 96 giữ nguyên; guard "failing tests" chạy
  trong verify.sh và đã thử 4 ca); log team đúng; battery #3 của
  Pi Em EXIT=0 đầy đủ (754/754 + 304/304 + 164/164) trên DB vừa
  dựng lại sau VM thay; test:head ĐẠT.
- Flake 1 đã sửa xong với bằng chứng 6/6; flake 2 sửa phòng ngừa,
  nguyên nhân chưa xác nhận — theo dõi tiếp.
- A vẫn CHƯA KIỂM ngày thứ tư; go-live bị chặn bởi A (dòng đầu
  báo cáo vẫn đúng).
- Đếm file cuối (so với remote main fbc33e7, bỏ ci.yml): **8 file,
  +643/−27** — báo cáo này 461 dòng (trong đó §10 thêm 222 dòng so
  với 239 dòng lúc viết §7); không đổi code sản xuất → giữ tag
  v1.0-rc12, không tag mới.

### 10.10. Đếm file cuối (sau §10)

- Đếm file (MỘT cách duy nhất, so với remote main fbc33e7, bỏ
  ci.yml): **8 file, +643/−27** — `docs/reports/ngay-38.md`
  (+461/−0: báo cáo này, 461 dòng, §10 thêm 222 dòng so với 239
  dòng lúc viết §7), `e2e/lib/e2e-db.db.test.ts` (+37/−6),
  `src/lib/settings.db.test.ts` (+26/−5),
  `src/lib/backup/restore.db.test.ts` (+24/−4),
  `src/lib/email.db.test.ts` (+20/−1), `scripts/verify.sh`
  (+30/−3), `scripts/run-battery.sh` (+21/−8),
  `scripts/check-test-db-log.sh` (mới, +24/−0).
- Không đổi code sản xuất → **GIỮ v1.0-rc12, KHÔNG tag mới**.
