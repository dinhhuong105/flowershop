# Báo cáo Ngày 32 — e2e chạy đúng code + dọn trạng thái sao lưu chắc chắn

- Tag đích: `v1.0-rc9` (chưa đẩy — Pi Em kiểm độc lập trước, theo quy tắc không-đẩy-trước-khi-kiểm).
- Thứ tự: A → B → C → D; C không làm (Henry chưa xong Phần F — live vẫn chưa có env).
- Không migration, không dependency mới; lập chỉ mục và chuyển khoản vẫn TẮT.
- Base: remote main c3f3a74 (= local dfb2240 cùng cây, chỉ khác ci.yml local-only).

## Verdict Ngày 31 của Claude (01/12 ~21:58, cùng chat e4263225 — Retry sau reset Free 21:50)

**Ngày 31 ĐÓNG trên v1.0-rc8 (tag 8a09663, main c3f3a74).** Claude tự kiểm diff f46a63c..rc8, chạy thử cron.ts thật (mọi holdAt sai đều bị từ chối hold-changed, trạng thái giữ còn nguyên; phần B 409/409/200 đúng thứ tự); không chạy lại battery/e2e/diễn tập/live-check (số theo báo cáo). 5 ghi nhận mức thấp, không mở lại ngày: (1) e2e có thể chạy build cũ → Ngày 32 A; (2) dọn dữ liệu e2e chưa chắc chắn (clear-backup-hold không trong finally) → Ngày 32 B; (3) GitHub không có CI (ci.yml chỉ ở local) → Ngày 32 D, phần việc của Henry; (4) báo cáo Ngày 31 sai 2 chỗ → Ngày 32 D; (5) race khi xác nhận (không bắt buộc sửa) — không làm trong ngày này.

## A. e2e luôn chạy đúng code hiện tại — XONG

- `ensureBuild` (`e2e/lib/server.mjs`) mặc định LUÔN build lại; chỉ bỏ qua khi đặt `E2E_SKIP_BUILD=1`, và log cảnh báo rõ: "CẢNH BÁO — E2E_SKIP_BUILD=1, BỎ QUA build và dùng build hiện có (có thể là code cũ — chỉ dùng khi vừa build xong, vd trong verify:full)". Nếu đặt biến mà chưa có build nào thì vẫn build (không có build thì không chạy được server).
- `verify:full` (`package.json`): `bash scripts/verify.sh && E2E_SKIP_BUILD=1 npm run test:e2e` — đặt biến chỉ ở bước e2e ngay sau verify.sh (vì verify.sh vừa build xong).
- Nghiệm thu (log `~/workspace/day32-shots/e2e-acceptance-a32.log`, tóm tắt `acceptance-a32.txt`): sửa một chuỗi phản hồi ở server — USP "Hỗ trợ tận tâm" trong `src/config/site.ts`: "Tư vấn chọn hoa theo dịp và ngân sách của bạn." → "… — KIỂM NGÀY 32." (chuỗi này không test/assert nào kiểm — grep 0 kết quả ngoài site.ts). Chạy riêng `npm run test:e2e`: log có dòng "e2e: build lại code hiện tại (mặc định luôn build — tránh chạy build cũ sau khi sửa code)..." + "e2e: build xong."; server e2e (http://localhost:3321) trả HTTP 200, trang chủ chứa chuỗi MỚI 1 lần, chuỗi CŨ 0 lần. Suite: **164/164 PASS** (shop 31, checkout 16, admin 50, totp 13, quality 54), DB đường chuẩn ĐÚNG. Sau đó hoàn nguyên chuỗi (git checkout site.ts) — diff cuối không còn chuỗi thử.

## B. Dọn trạng thái sao lưu của e2e — XONG, test đỏ trước

- Bọc ca confirm-counts trong `admin.e2e.mjs` bằng try/finally — `clear-backup-hold` luôn chạy kể cả khi một ca giữa chừng ném lỗi.
- `cleanup` trong `e2e/lib/e2e-db.ts` nay xóa cả `backup.hold` và `backup.countsConfirmedAt` (in số lượng đã xóa vào JSON), không chỉ dựa vào clear-backup-hold trong suite.
- `baseline` nay in thêm `backupHold` / `backupCountsConfirmedAt` (true/false); `e2e/run.mjs` coi baseline SAI nếu một trong hai khóa còn tồn tại.
- Test đỏ trước (log `~/workspace/day32-shots/red-baseline32.log`, exit 1, 3 FAIL): gieo giữ → baseline không báo 2 khóa (không nói được SAI); cleanup không xóa `backup.hold`; baseline sau cleanup vẫn không báo 2 khóa. Script nghiệm thu `.pi-tmp/rehearsal-baseline32.mts` (đã xóa cùng `.pi-tmp/` trước battery).
- Xanh sau khi cài đặt (log `~/workspace/day32-shots/green-baseline32.log`, exit 0, 7/7 PASS): gieo giữ → baseline `{"backupHold":true,"backupCountsConfirmedAt":false}` → SAI; cleanup xóa `backupHold:1` → baseline `{"backupHold":false,"backupCountsConfirmedAt":false}` → ĐÚNG.

## C. Diễn tập khôi phục từ bản live đầu tiên — CHƯA KIỂM

- Live vẫn chưa có env: `GET /api/cron/daily` → 503, `/api/health/backup` → `{"ok":false}`, trang chủ 200 (kiểm 01/12 ~22:1x, giờ VN). Không chặn đóng ngày.

## D. Báo cáo và CI — XONG (phần báo cáo; phần CI là việc của Henry)

- Sửa 2 chỗ sai trong `docs/reports/ngay-31.md` (theo ghi nhận mục 4 của Claude):
  1. §A: "ca rỗng và sai kiểu đã đỏ sẵn từ Ngày 30" → "đã bị từ chối sẵn từ Ngày 30" (đúng cơ chế: hai ca đó không đỏ, mà bị từ chối vì `!== hold.at`).
  2. Giờ sai ~1h: battery "chạy 01/12 ~19:1x–19:3x" → "~18:08–18:24, giờ VN" (bằng chứng: log e2e trong battery mang tên `e2e-2026-12-01T11-12-33.log` = 11:12 UTC = 18:12 VN; file `verify-full31.log` sửa lần cuối 11:24:02 UTC = 18:24 VN; battery ~16 phút → bắt đầu ~18:08 VN); kiểm live ở §C "~19:0x" → "~18:0x, giờ VN" (kiểm trước commit báo cáo c742fd5 lúc 11:24:18 UTC = 18:24 VN nên không thể là 19:0x). Cả hai chỗ nay ghi rõ múi giờ.
  - Đã rà thêm: hai chỗ "19:5x" còn lại trong §10/§10.8 là giờ làm việc của Pi Em sau commit báo cáo (không bị Claude nêu) nên để nguyên.
- Phần CI (Henry làm): thêm ci.yml qua giao diện web GitHub hoặc bằng token có quyền workflow; trước đó kiểm file không chứa secret. Chỉ ghi lại — không làm trong ngày này. (Đã kiểm: `.github/workflows/ci.yml` không chứa secret thật — giá trị giống mật khẩu duy nhất trong file là `ci-test-password`, mật khẩu giả cho Postgres dùng một lần của chính job CI (không có trong `.env`, không phải mật khẩu DB thật).)

## Battery — ĐẠT (verify:full exit 0)

- `verify:full` exit 0 (chạy lại toàn bộ sau khi VM thay giữa chừng — xem mục Hạ tầng; log `~/workspace/day32-shots/verify-full32b.log`, ~15 phút): typecheck PASS, lint PASS, **unit 754/754**, **test-db 299/299**, build PASS, **test-security PASS**, **test:e2e 164/164** (shop 31, checkout 16, admin 50, totp 13, quality 54 — hydration #418 không tái hiện). Log e2e: `e2e/shots/e2e-2026-12-01T15-39-39.log`.
- Dòng cảnh báo skip-build xuất hiện đúng một lần trong log battery: "e2e: CẢNH BÁO — E2E_SKIP_BUILD=1, BỎ QUA build…" (bước e2e của verify:full). Baseline cuối battery: `{"products":21,"orders":3,"categories":4,"allowIndexing":"false","backupHold":false,"backupCountsConfirmedAt":false}` → ĐÚNG.
- `test:head` riêng: **TẤT CẢ ĐẠT** (server khởi động lại bằng `scripts/start-standalone.sh 3000`, PID 11886; log `pi-test-head32.log`).
- DB sau battery về đường chuẩn: 21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`.

## Hạ tầng (VM thay 2 lần trong ngày)

- Lần 1 (đầu phiên, trước khi làm): VM mới không có PostgreSQL/Chrome, DB `hoa_shop` chưa tồn tại (chỉ còn `seecarauto_dev`/`seecarauto_test`) → dựng lại: xóa mirror cogentco, cài postgresql-16 + Chrome 158.0.8127.88, `pg_ctlcluster 16 main start`, rebuild DB (`rebuild-flower-db.mjs` → migrate deploy → db:seed → recreate-test-data), reset `seo.allowIndexing=false` → baseline 21/3/4.
- Lần 2 (giữa battery, ~15:3x UTC): VM lại bị thay khi battery đang ở suite quality cuối (đã qua typecheck/lint/unit/test-db/build/test-security + shop 31/checkout 16/admin 50/totp 13; log `verify-full32.log` giữ lại phần đã qua). Dựng lại hạ tầng lần nữa: xóa cogentco; `apt-get update` của runtime replay (PID 817) kẹt — lists đứng yên 3 file, 0 kết nối mạng trong khi curl azure trả 200 — chỉ kill tiến trình update đó (không kill shell replay cha PID 796); apt update của mình xong trong 26s, 35,9 MB, 41 list files; cài postgresql-16 + Chrome 158, rebuild DB về đường chuẩn, rồi chạy lại toàn bộ battery (log `verify-full32b.log` — số trên là của lần chạy lại đầy đủ).
- **Lỗi script của team, đã sửa và ghi lại:** (1) script reset-seo đầu phiên import `"./src/lib/db"` từ `.pi-tmp/` → `ERR_MODULE_NOT_FOUND` (đường dẫn tương đối từ `.pi-tmp/` phải là `../src/lib/db` — bài học cũ trong AGENTS.md); sửa rồi chạy lại, đạt. (2) script nghiệm thu B in chi tiết lỗi cả khi PASS (dòng PASS kèm chú thích sai) → sửa `check()` chỉ in chi tiết khi FAIL, chạy lại log xanh cho sạch.

## Chưa kiểm (tổng hợp)

1. **C — diễn tập khôi phục từ bản live đầu tiên** (chờ Phần F của Henry).
2. `npm audit` (không chạy lại trong phiên này; các ngày trước proxy chặn 403, ghi nguyên trạng — không đổi dependency).
3. Hydration #418: không tái hiện trong đợt này (e2e quality — xem battery).
4. Ghi nhận mức thấp số (5) của Claude (race khi xác nhận) — không bắt buộc sửa, không làm trong ngày này.

## Commit local (chưa đẩy)

- `ff9a619` Ngày 32 B: dọn trạng thái sao lưu của e2e chắc chắn (try/finally, cleanup xóa 2 khóa, baseline báo SAI nếu còn sót)
- `4213a17` Ngày 32 A: e2e luôn build lại code hiện tại (chỉ bỏ qua khi E2E_SKIP_BUILD=1, verify:full đặt biến này)
- `59d9122` Ngày 32 D: sửa 2 chỗ sai trong báo cáo Ngày 31 (từ chối sẵn thay cho đỏ sẵn; giờ battery + kiểm live 19:0x -> 18:0x giờ VN)

Diff vs remote main: 6 file code (+ ci.yml local-only, không đẩy), không migration, không dependency mới, package-lock không đổi.
