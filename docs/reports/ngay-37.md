# Báo cáo Ngày 37 — đóng lỗi "chờ tín hiệu", chẩn đoán flake server e2e, chuẩn bị cho A

- Base: v1.0-rc12 (tag `bc75058`), remote main `ae306bf`, local main `107bdcb` (cùng cây với remote + ci.yml local-only).
- Tag đích: **GIỮ v1.0-rc12 — KHÔNG tag mới** (Ngày 37 chỉ thêm script + docs + code harness e2e, không đổi code sản xuất; chỉ tag rc13 nếu npm audit ra high/critical và phải sửa code — không xảy ra trong ngày này).
- Không migration, không dependency mới, không bật lập chỉ mục, không bật chuyển khoản.
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM ngày thứ ba liên tiếp vì Henry chưa xong Phần F; production hiện chưa có bản sao lưu nào chạy được. Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team + Pi Em kiểm độc lập)

### 1. Đóng lỗi quy trình "chờ tín hiệu" (ưu tiên cao nhất) — ĐÃ KIỂM

- Script mới `scripts/battery-status.sh` (đọc log battery trong thư mục bền
  vững, in một trong ba trạng thái):
  - `RUNNING` — kèm bước hiện tại + thời gian log không đổi.
  - `DONE EXIT=n` — kèm giờ bắt đầu/kết thúc.
  - `STALLED` — log đứng yên quá 10 phút mà chưa có dòng `EXIT=`.
  - Mã thoát: 0 = DONE EXIT=0; 1 = RUNNING/STALLED/DONE EXIT≠0; 2 = không có log.
- Chứng minh script đúng (6 ca kiểm, log ở phiên làm việc):
  - Log team Ngày 36 → `DONE EXIT=0`, exit 0.
  - Log Pi Em Ngày 36 lần 1 (rớt e2e) → `DONE EXIT=1`, exit 1.
  - Log giả mới ghi → `RUNNING` (bước hiện tại đúng, log đứng 0s).
  - Log giả đứng 11 phút → `STALLED`, exit 1.
  - Không có file log → `NO LOG`, exit 2.
  - Không đối số → tự lấy file `verify-full*.log` mới nhất trong `~/workspace/day*-shots/`.
- `scripts/run-battery.sh` sửa 2 điểm: mọi mốc giờ trong log dùng giờ VN
  (cộng tay 7 giờ từ UTC — VM không có zoneinfo Asia/Saigon); sau khi
  battery xong, copy thêm log server e2e từng suite + log e2e đầy đủ
  (`e2e/shots/server-*.log`, `e2e/shots/e2e-*.log`) sang thư mục bền vững.
- Quy tắc poll: sau khi khởi động battery, poll trong cùng lượt làm việc
  bằng `battery-status.sh`, mỗi ~5 phút, ghi kết quả vào bảng dưới. Các
  mốc poll thực tế của Ngày 37 (giờ VN):

| # | Giờ VN | Battery | Kết quả poll |
|---|--------|---------|--------------|
| 1 | 23:12:35 | run 1 | RUNNING — bước verify: lint, log đứng 8s |
| 2 | 23:13:01 | run 1 | RUNNING — bước verify: unit, log đứng 19s (poll sớm, chưa đủ 5 phút — ghi rõ) |
| 3 | 23:17:46 | run 1 | RUNNING — bước e2e: suite shop, log đứng 2s |
| 4 | 23:22:30 | run 1 | RUNNING — bước e2e: suite totp, log đứng 46s |
| 5 | 23:27:14 | run 1 | RUNNING — bước e2e: suite quality, log đứng 57s |
| 6 | 23:32:0x | run 1 | **DONE EXIT=0** — bắt đầu 23:12:21, kết thúc 23:28:24 giờ VN |
| 7 | 23:32:09 | run 2 | RUNNING — bước verify: typecheck, log đứng 5s (run 2 bắt đầu 23:32:04) |
| 8 | 23:36:58 | run 2 | RUNNING — bước e2e: suite shop, log đứng 1s |
| 9 | 23:41:41 | run 2 | RUNNING — bước e2e: suite quality, log đứng 1s |
| 10 | 23:46:25 | run 2 | RUNNING — bước e2e: suite quality, log đứng 68s |
| 11 | 23:51:2x | run 2 | **DONE EXIT=0** — bắt đầu 23:32:04, kết thúc 23:46:35 giờ VN |
| 12 | 23:51:18 | run 3 | RUNNING — bước verify: typecheck, log đứng 5s (run 3 bắt đầu 23:51:13) |
| 13 | 23:56:10 | run 3 | RUNNING — bước e2e: suite shop, log đứng 0s |
| 14 | 00:00:53 | run 3 | RUNNING — bước e2e: suite quality, log đứng 2s (đã sang ngày 03/12 giờ VN) |
| 15 | 00:05:36 | run 3 | RUNNING — bước e2e: suite quality, log đứng 80s |
| 16 | 00:10:3x | run 3 | **DONE EXIT=0** — bắt đầu 23:51:13, kết thúc 00:05:45 giờ VN |
| **Tổng** | | | **16 lần poll** (run 1: #1–#6, run 2: #7–#11, run 3: #12–#16), không lần nào STALLED, không lần nào phải chờ tín hiệu ngoài. |

### 2. Chẩn đoán flake "server e2e chết giữa suite" — ĐÃ KIỂM (chẩn đoán, vẫn mở)

- Thay đổi harness e2e (`e2e/run.mjs`, `e2e/lib/server.mjs`):
  - `startStandalone` trả thêm đường dẫn file log server.
  - Trước mỗi suite: kiểm server còn sống (tiến trình chưa thoát + `GET /`
    trả 200); chết thì log ghi rõ `SERVER DIED trước suite X — <lý do>`.
  - Sau mỗi suite: cắt đúng đoạn log server của suite đó ra file
    `e2e/shots/server-<suite>.log`; ghi snapshot `e2e/shots/server-health-<suite>.log`
    gồm trạng thái server (SỐNG/CHẾT), `free -m`, `dmesg tail -20`.
  - Cuối lần chạy: in dòng `e2e: đếm 418/Hydration trong log: N`.
  - Không tự retry ngầm: server chết thì để các suite sau rớt tự nhiên.
- Kiểm chứng harness trước 3 lần battery: chạy `test:e2e --only shop` →
  31/31 PASS, DB đường chuẩn ĐÚNG; file `server-health-shop.log` ghi
  `server: SỐNG` + snapshot `free -m` (Mem tổng 7934 MB, còn trống
  1607 MB lúc chạy — bộ nhớ khá căng, xem giả thuyết dưới); dòng đếm
  `418/Hydration: 0`; không có dòng `SERVER DIED`.
- Chạy battery liên tiếp 3 lần (qua `run-battery.sh`, log bền vững
  `~/workspace/day37-shots/`):

| Lần | Log | EXIT | unit | test-db | e2e | SERVER DIED? | 418/Hydration |
|-----|-----|------|------|---------|-----|--------------|---------------|
| 1 | verify-full37-run1.log | 0 | 754/754 | 304/304 | 164/164 | Không (5/5 suite server SỐNG) | 0 |
| 2 | verify-full37-run2.log | 0 | 754/754 | 304/304 | 164/164 | Không (5/5 suite server SỐNG) | 0 |
| 3 | verify-full37-run3.log | 0 | 754/754 | 304/304 | 164/164 | Không (5/5 suite server SỐNG) | 0 |

- Chi tiết lần 3 (23:51:13 → 00:05:45 giờ VN, ~14,5 phút): typecheck PASS
  (6s), lint PASS (16s), unit 754/754, test-db 304/304, build PASS (71s),
  test-security PASS (33s), e2e 164/164 (shop 31, checkout 16, admin 50,
  totp 13, quality 54). Không có dòng `SERVER DIED`; server SỐNG cả 5
  suite; RAM trống shop 1457 MB, checkout 1170 MB, admin 1244 MB, totp
  1864 MB, quality 1012 MB; dmesg không có OOM. Đếm 418/Hydration = 0.

- Chi tiết lần 1 (23:12:21 → 23:28:24 giờ VN, ~16 phút): typecheck PASS
  (6s), lint PASS (15s), unit 754/754, test-db 304/304, build PASS (89s),
  test-security PASS (35s), e2e 164/164 (shop 31, checkout 16, admin 50,
  totp 13, quality 54). Log server từng suite đều 0 byte (server im lặng
  khi chạy tốt — không có output lỗi); snapshot sức khỏe sau mỗi suite:
  server SỐNG cả 5 lần; RAM trống (available) shop 1509 MB, checkout
  1342 MB, admin 1066 MB, totp 961 MB, quality 1335 MB (tổng 7934 MB);
  dmesg không có dòng OOM nào. Đếm 418/Hydration = 0.
- Chi tiết lần 2 (23:32:04 → 23:46:35 giờ VN, ~14,5 phút): unit 754/754,
  test-db 304/304, e2e 164/164 (shop 31, checkout 16, admin 50, totp 13,
  quality 54). Không có dòng `SERVER DIED`; server SỐNG cả 5 suite; RAM
  trống shop 1533 MB, checkout 1346 MB, admin 1003 MB, totp 1008 MB,
  quality 1079 MB; dmesg không có OOM. Đếm 418/Hydration = 0.

- Kết luận flake: **chưa tái hiện, vẫn mở.** 3/3 lần battery Ngày 37 đều
  đạt, không lần nào có dòng `SERVER DIED`, server SỐNG cả 15 lượt
  suite, không OOM. Cộng với lần chạy lại EXIT=0 của Pi Em ở Ngày 36
  và lần smoke `--only shop` 31/31 của Ngày 37, flake Ngày 36 (server
  chết giữa suite admin, 1/2 lần chạy của Pi Em) chưa tái hiện trong
  4 lần chạy đầy đủ liên tiếp sau đó. Giữ là mục mở, không ghi là đã
  khép (theo điều kiện verdict Ngày 36). RAM trống thấp nhất ghi được
  trong 3 lần chạy: 961 MB (lần 1, suite totp) — áp lực bộ nhớ vẫn là
  giả thuyết hàng đầu nhưng chưa có bằng chứng OOM (dmesg trống cả 3 lần).
- Giả thuyết ghi nhận (chưa kết luận): lúc chạy e2e, RAM trống chỉ ~1,6 GB
  trên tổng ~7,9 GB (Chrome + server Next + Postgres cùng lúc) — có thể
  là áp lực bộ nhớ; các snapshot `free -m` sau mỗi suite trong 3 lần
  chạy sẽ cho số liệu.

### 3. Chuẩn bị sẵn cho A — ĐÃ KIỂM (mô phỏng cục bộ, KHÔNG thay thế A)

- Script mới `scripts/restore-drill.sh` (+ engine `scripts/restore-drill.mts`):
  lấy `BACKUP_ENCRYPTION_KEY` từ biến môi trường (không in khóa), từ chối
  khi `DATABASE_URL` không phải localhost; tạo DB trống riêng
  (mặc định `hoa_shop_drill`, không đụng DB chính) → `prisma migrate deploy`
  → `backup:restore --confirm --clear-migration-rows` → đối chiếu baseline
  21 SP / 3 đơn / 4 danh mục → in PASS/FAIL → xóa DB tạm kể cả khi rớt.
- Thử bằng bản sao lưu tạo cục bộ qua đúng đường code của cron
  (`npm run backup:create` → `createBackup`, khóa thử ngẫu nhiên chỉ tồn
  tại trong một lệnh shell, không ghi ra file): bản 6474 byte, 69 hàng;
  khôi phục vào DB tạm — cả 17 bảng đều `khớp` header, tổng 69 hàng;
  baseline DB tạm 21/3/4, `allowIndexing=false`, hai khóa sao lưu vắng;
  **KẾT QUẢ: PASS**, DB tạm đã xóa, DB chính không đổi (kiểm lại
  21/3/4 sau drill).
- Checklist Phần F từng bước cho Henry: `docs/phan-f-checklist.md`
  (tạo khóa + đặt `CRON_SECRET`/`BACKUP_ENCRYPTION_KEY` ở Production +
  redeploy + 3 lệnh kiểm + lệnh chạy drill với bản live).
- **Ghi rõ: đây là mô phỏng cục bộ để chuẩn bị, không thay thế A —
  A vẫn CHƯA KIỂM đến khi có bản live thật.**

### 4. Giảm việc cho Henry ở D — ĐÃ KIỂM

- Bản sao nội dung `ci.yml` vào `docs/ci/ci.yml.txt` (262 dòng) kèm hướng
  dẫn dán 3 bước qua GitHub web (mở link tạo file → dán toàn bộ → Commit
  changes → xem tab Actions). Đã kiểm file không chứa mật khẩu thật
  (chỉ có `ci-test-password`, mật khẩu giả dùng một lần cho Postgres
  trong runner). Token thiếu quyền workflow chỉ chặn đường dẫn
  `.github/workflows`, không chặn `docs/`.
- `npm audit --omit=dev`: thử chạy ở VM → vẫn bị proxy chặn 403
  (`policy_denied`, như các ngày trước). Việc chạy và dán kết quả là
  của Henry ở máy có mạng — ghi ở CHƯA KIỂM, không chặn đóng ngày.

### 5. Kiểm sau cùng — ĐÃ KIỂM

- Battery lần 3 qua `run-battery.sh` với **EXIT=0** đối chiếu từ file log
  (`~/workspace/day37-shots/verify-full37-run3.log`, 23:51:13 → 00:05:45
  giờ VN): unit 754/754, test-db 304/304, e2e 164/164.
- test:head: **TẤT CẢ ĐẠT** (server khởi động lại bằng
  `scripts/start-standalone.sh 3000`, PID 30911; log
  `~/workspace/day37-shots/test-head37.log`): 6 PASS + 2 SKIP volatile.
- Live-check (deployment hiện tại, code v1.0-rc12): home 200; smoke
  **22/22** (log `smoke-live37.log`), go-live **6/6** (log
  `golive-live37.log`), security **24/24** (log `security-live37.log`).
- Lập chỉ mục vẫn TẮT trên live: `robots.txt` có `Disallow: /` + meta
  `noindex, nofollow` (go-live-check ghi `INFO`, không phải PASS/FAIL).
- Chuyển khoản vẫn TẮT: trang checkout live chỉ nhắc COD ("Thanh toán
  khi nhận hàng"), không có chữ "chuyển khoản"/ngân hàng; cài đặt
  `bank.enabled` tắt từ 27/11 và không có deploy nào từ đó tới nay đụng
  tới nó (không đổi code cài đặt ngân hàng trong Ngày 28–37).
- DB local cuối phiên về đường chuẩn: 21 SP / 3 đơn / 4 danh mục,
  `allowIndexing=false`, hai khóa sao lưu vắng.

## CHƯA KIỂM (có lý do + người chịu trách nhiệm)

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, ngày thứ ba trì hoãn (Henry)

- Kiểm điều kiện đầu phiên 02/12 ~23:06 giờ VN: live `GET /api/cron/daily`
  → **503**, `/api/health/backup` → `{"ok":false}`, home 200. Henry vẫn
  chưa xong Phần F (chưa đặt `CRON_SECRET` + `BACKUP_ENCRYPTION_KEY` trên
  Vercel Production + redeploy).
- Kiểm lại cuối phiên 03/12 ~00:10 giờ VN: live `GET /api/cron/daily`
  → **503**, `/api/health/backup` → `{"ok":false}`, home 200. Henry vẫn
  chưa xong Phần F.
- Đây là **ngày thứ ba liên tiếp** mục này trì hoãn (Ngày 35, 36, 37).
  **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn
  đóng Ngày 37. Người chịu trách nhiệm: **Henry** (Phần F, xem
  `docs/phan-f-checklist.md`).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 +
  health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live
  đầu tiên (script đã sẵn, đã thử bằng bản cục bộ — mục 3).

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

- Hydration #418: đếm trong log e2e 3 lần battery (xem bảng mục 2) —
  vẫn theo dõi, chưa phải lỗi chặn.
- Nhánh cài mới của `scripts/rebuild-vm.sh` đã được Pi Em kiểm thật
  2 lần (Ngày 36 §10.3) — không còn là mục chưa kiểm.

## §7. Đếm file Ngày 37 + kết luận

- Đếm file (MỘT cách duy nhất, so với remote main `ae306bf`, bỏ ci.yml):
  **9 file, +910/−4** — `scripts/battery-status.sh` (mới, 60),
  `scripts/run-battery.sh` (+14/−2: giờ VN + copy log server e2e),
  `e2e/run.mjs` (+76/−1: log server từng suite + snapshot + đếm 418),
  `e2e/lib/server.mjs` (+1/−1: trả thêm `logFile`),
  `scripts/restore-drill.sh` (mới, 27),
  `scripts/restore-drill.mts` (mới, 181),
  `docs/phan-f-checklist.md` (mới, 64),
  `docs/ci/ci.yml.txt` (mới, 262),
  `docs/reports/ngay-37.md` (báo cáo này, 225 dòng).
- Không đổi code sản xuất → **giữ tag v1.0-rc12, không tag mới**.
- Kết luận: mục 1 có script + 16 lần poll thực tế ghi mốc giờ; mục 2 có
  harness chẩn đoán + 3/3 battery đạt, flake chưa tái hiện nhưng vẫn mở;
  mục 3 có drill PASS bằng bản cục bộ + checklist Phần F; mục 4 có bản
  sao ci.yml + hướng dẫn dán; mục 5 battery cuối EXIT=0, test:head đạt,
  live-check đạt, lập chỉ mục + chuyển khoản vẫn TẮT. A ghi CHƯA KIỂM
  ngày thứ ba có lý do rõ ràng, **go-live bị chặn bởi A**. Ngày 37 đủ
  điều kiện đóng theo tiêu chí trong đặc tả — chờ Pi Em kiểm độc lập
  rồi mới đẩy (không tự đẩy/tag).
