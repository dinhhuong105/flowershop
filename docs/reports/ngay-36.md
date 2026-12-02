# Báo cáo Ngày 36 — khép điều kiện còn mở của rc12, không thêm tính năng

- Base: v1.0-rc12 (tag `bc75058`), remote main `99b88cb`, local main `f84ac97` (cùng cây với remote + ci.yml local-only).
- Tag đích: **GIỮ v1.0-rc12 — KHÔNG tag mới** (Ngày 36 chỉ thêm 2 script + 1 ghi chú trong file test, không đổi code sản xuất).
- Không migration, không dependency mới, không bật lập chỉ mục, không bật chuyển khoản.
- Đếm file Ngày 36 (MỘT cách duy nhất, so với remote main `99b88cb`, bỏ ci.yml): xem §7.

## ĐÃ KIỂM (có bằng chứng)

### B. Biện pháp cứng chống lỗi chờ tín hiệu §8.1 — ĐÃ KIỂM

- Script mới `scripts/run-battery.sh` (44 dòng): chạy `npm run verify:full`,
  ghi toàn bộ output vào log trong thư mục bền vững `~/workspace/day36-shots/`
  (ngoài /tmp — VM thay là mất), cuối log có dòng `EXIT=<mã>` + timestamp.
  Script còn copy các log từng bước của `verify.sh` (`/tmp/verify-*.log`) sang
  cùng thư mục bền vững khi battery xong, vì chính `verify.sh` vẫn ghi ra /tmp.
- Chứng minh bằng battery thật qua script mới này:
  - Log: `~/workspace/day36-shots/verify-full36.log` (bắt đầu 2026-12-02
    08:03:03 UTC = 15:03:03 giờ VN; kết thúc 08:20:32 UTC; dòng cuối `EXIT=0`).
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
- Nhánh cài mới của `scripts/rebuild-vm.sh` (apt-get update/install, tải
  Chrome, khởi động PostgreSQL từ trạng thái chưa có) chưa được chạy thật vì
  VM không bị thay trong phiên Ngày 36 — chỉ chứng minh được nhánh "đã có
  sẵn". Lần VM thay tiếp theo sẽ là kiểm chứng thật; nếu nhánh cài mới lỗi
  thì sửa script ngay lúc đó.

## §7. Đếm file Ngày 36 + kết luận

- Đếm file (MỘT cách duy nhất, so với remote main `99b88cb`, bỏ ci.yml):
  **4 file, +381/−0** — `scripts/run-battery.sh` (mới, 44 dòng),
  `scripts/rebuild-vm.sh` (mới, 184 dòng), `src/lib/settings.db.test.ts` (+9 dòng ghi
  chú), `docs/reports/ngay-36.md` (báo cáo này, 144 dòng).
- Không đổi code sản xuất → **giữ tag v1.0-rc12, không tag mới**.
- Kết luận: B và C có bằng chứng chạy được, E xong, A ghi CHƯA KIỂM ngày thứ
  hai có lý do rõ ràng, battery xanh (EXIT=0, unit 754/754, test-db 304/304,
  e2e 164/164, test:head TẤT CẢ ĐẠT). Ngày 36 đủ điều kiện đóng theo tiêu chí
  trong đặc tả — chờ Pi Em kiểm độc lập rồi mới đẩy (không tự đẩy/tag).
