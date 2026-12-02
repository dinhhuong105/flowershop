# Báo cáo Ngày 32 — e2e chạy đúng code + dọn trạng thái sao lưu chắc chắn

- Tag đích: `v1.0-rc9` — ĐÃ ĐẨY + TAG 02/12 ~07:1x (xem §10.8); dòng "(chưa đẩy)" ban đầu chỉ đúng trước khi Pi Em kiểm xong.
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

## §10. Kiểm độc lập của Pi Em — ĐẠT, sẵn sàng đẩy (02/12 ~07:0x giờ VN)

### §10.1 Rà code trực tiếp — đúng đặc tả

Đọc diff `c3f3a74..3b4aec1` (7 file, +150/−38, không tính ci.yml local-only):

- **A — `e2e/lib/server.mjs`:** `ensureBuild` mặc định luôn `npm run build`; chỉ bỏ qua khi `E2E_SKIP_BUILD=1` và log cảnh báo rõ; nếu chưa có build standalone thì vẫn build dù có đặt biến. `package.json`: `verify:full` đặt `E2E_SKIP_BUILD=1` chỉ ở bước `test:e2e` ngay sau `verify.sh`. Đúng đặc tả.
- **B — `e2e/admin.e2e.mjs`, `e2e/lib/e2e-db.ts`, `e2e/run.mjs`:** ca confirm-counts bọc try/finally (cleanup trong finally); `cleanup` xóa cả `backup.hold` và `backup.countsConfirmedAt` (đếm số dòng xóa, in vào JSON); `baseline` in thêm `backupHold`/`backupCountsConfirmedAt` (boolean theo sự tồn tại của khóa); `run.mjs` coi baseline SAI nếu một trong hai khóa còn. Đúng đặc tả.
- **D — `docs/reports/ngay-31.md`:** "đã đỏ sẵn" → "đã bị từ chối sẵn"; giờ battery "19:1x–19:3x" → "~18:08–18:24, giờ VN"; kiểm live §C "~19:0x" → "~18:0x, giờ VN". Hai chỗ "19:5x" còn lại ở §10/§10.8 là giờ làm việc của Pi Em sau commit báo cáo, không bị Claude nêu — để nguyên là đúng.
- Không migration, không dependency mới, package-lock không đổi. Chuỗi thử nghiệm thu A đã hoàn nguyên (`src/config/site.ts` không còn trong diff).

### §10.2 Battery riêng trên cây cuối — VERIFY_FULL_EXIT=0

Log `~/workspace/day32-pi-shots/pi-verify-full32.log` (chạy đêm 01/12, xong ~23:09 giờ VN): typecheck PASS (4s), lint PASS (12s), **unit 754/754** (fail 0), **test-db 299/299** (fail 0), build PASS (70s), **test-security PASS** (34s), **e2e 164/164** (shop 31, checkout 16, admin 50, totp 13, quality 54 — hydration #418 không tái hiện), DB đường chuẩn ĐÚNG (baseline cuối `backupHold:false`, `backupCountsConfirmedAt:false`).

Số đếm unit/test-db xác nhận lại sáng 02/12 bằng hai lần chạy riêng (log `pi-unit32.log`, `pi-test-db32.log`) vì các log `/tmp` của battery đêm qua mất theo lần VM thay: **unit exit 0, pass 754 fail 0; test-db exit 0, pass 299 fail 0**.

Log battery của team (`verify-full32b.log`) cũng đã đối chiếu: các bước PASS, e2e 164/164, baseline cuối ĐÚNG — khớp với kết quả của Pi Em. Log đỏ B của team (`red-baseline32.log`, 3 FAIL đúng như thiết kế) và log xanh (`green-baseline32.log`, 7/7 PASS) đã đọc trực tiếp — khớp với diễn tập riêng dưới đây.

### §10.3 test:head riêng — TẤT CẢ ĐẠT

Log `~/workspace/day32-pi-shots/pi-test-head32.log` (server khởi động lại bằng `bash scripts/start-standalone.sh 3000`, PID 23994): PASS home, category-parent, product, news-list, static-faq, cart; 2 SKIP volatile (category-child, news-detail — 404 vì thiếu fixture, như mọi ngày).

### §10.4 Diễn tập riêng — ĐẠT

**B (log `pi-rehearsal-b32.log`, script `.pi-tmp/pi32-b.mts` — đã xóa):** baseline đầu ĐÚNG; gieo giữ → baseline SAI (`backupHold:true`); cleanup xóa `backupHold:1` → baseline ĐÚNG; gieo trực tiếp khóa `backup.countsConfirmedAt` → baseline SAI; cleanup xóa `backupCountsConfirmedAt:1` → baseline ĐÚNG. 5/5 PASS — cả hai khóa đều được baseline bắt và cleanup dọn.

**A (log `pi-acceptance-a32.log`, server thử cổng 3322):** đổi chuỗi USP trong `src/config/site.ts` thành "… — KIỂM-PI32.", gọi trực tiếp `ensureBuild` (không đặt `E2E_SKIP_BUILD`) → log có đúng hai dòng "e2e: build lại code hiện tại (mặc định luôn build…)" + "e2e: build xong."; server standalone cổng 3322 trả trang chủ 200, chứa chuỗi MỚI 3 lần, chuỗi CŨ 0 lần. Sau đó hoàn nguyên chuỗi và build lại sạch (exit 0).

### §10.5 Lỗi script của Pi Em (không phải lỗi app) — đã sửa, ghi lại

Nghiệm thu A: lệnh chạy server thử dùng `&` nền cả chuỗi `cd … && PORT=3322 node …`, khiến các lệnh sau (sed hoàn nguyên, git status, npm run build) chạy ở `/home/hatch` thay vì repo — sed/git/npm đều lỗi, chuỗi thử CHƯA được hoàn nguyên lúc đó. Phát hiện ngay từ stderr trong cùng lượt, chạy lại lệnh hoàn nguyên + build sạch với `cd` riêng: chuỗi đã về nguyên văn, `git status` sạch (chỉ còn `.pi-tmp/`), rebuild exit 0. Bài học: không nền cả chuỗi có `cd` ở đầu — tách lệnh nền ra riêng hoặc dùng đường dẫn tuyệt đối.

### §10.6 Chưa kiểm

1. **C — diễn tập khôi phục từ bản live** (chờ Phần F của Henry; live kiểm lại 01/12 ~22:5x: cron 503, health/backup `{"ok":false}`, trang chủ 200).
2. `npm audit` — proxy chặn 403 các ngày trước, không đổi dependency, ghi nguyên trạng.
3. Hydration #418 — không tái hiện.
4. Ghi nhận mức thấp số (5) của Claude (race khi xác nhận) — không bắt buộc sửa, không làm.

### §10.7 Kết luận

Ngày 32 sẵn sàng đẩy + tag **v1.0-rc9**. DB sau mọi việc về đường chuẩn (21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`, kiểm lại sáng 02/12 sau khi dựng lại DB).

### §10.8 Đẩy + tag + live-check — XONG (02/12 ~07:1x giờ VN)

- Đẩy: nhánh `rc9-push` từ remote main `c3f3a74`, cherry-pick 5 commit (B, A, D, báo cáo, §10) → `4bb6aff`; diff hai chiều vs local main = CHỈ `.github/workflows/ci.yml` (256 dòng xóa — file chỉ có ở local, không lên remote). Đẩy nhánh lên main, checkout main trước rồi xóa nhánh. **Tag `v1.0-rc9` trên `4bb6aff`**, đã đẩy; ls-remote xác nhận remote main = tag = `4bb6aff`. Askpass #182 đã xóa.
- Live-check trên bản mới: home 200; cron 503, health/backup `{"ok":false}` (chưa có env — đúng như kỳ vọng, Phần C vẫn CHƯA KIỂM); **smoke 22/22, go-live 6/6, security 24/24** (log `pi-smoke-live32.log`, `pi-golive-live32.log`, `pi-security-live32.log`). Lập chỉ mục vẫn TẮT (robots Disallow: /, go-live check INFO).
