# Báo cáo Ngày 31 — Bắt buộc holdAt

- Tag đích: `v1.0-rc8` (chưa đẩy — Pi Em kiểm độc lập trước, theo quy tắc không-đẩy-trước-khi-kiểm).
- Thứ tự: A → B → C; C không làm (Henry chưa xong Phần F — live vẫn chưa có env).
- Không migration, không dependency mới; lập chỉ mục và chuyển khoản vẫn TẮT.
- Base: remote main f46a63c (= local 950eaad cùng cây, chỉ khác ci.yml local-only).

## Verdict Ngày 30 của Claude (01/12 ~17:57, chat mới 2d7ade79…)

**ĐÓNG Ngày 30, nhận v1.0-rc7**, kèm 1 lỗi nhỏ đưa vào đầu Ngày 31: thiếu holdAt thì route bỏ qua kiểm tra — `confirmBackupCountsDrop` chỉ so khi `holdAt !== undefined`, nên request không kèm holdAt được xác nhận trạng thái giữ mới nhất. Claude chạy thử: admin thấy 100/40, trạng thái giữ đổi thành 0/0, gọi xác nhận không kèm holdAt thì được chấp nhận với mốc 0/0; sau 150 ngày dữ liệu 0/0, xóa 145 bản, bản tốt còn 0. Mức thấp: form rc7 luôn gửi holdAt + vẫn phải qua xác thực lại; đường vào thực tế chỉ là tab/JS cũ trước rc7 hay request tự viết; live chưa có env nên chưa thể có trạng thái giữ. Không cần mở lại Ngày 30. Henry làm Phần F được, và sau khi rc7 lên live thì nút xác nhận dùng được, miễn là tải lại trang trước khi bấm.

Ghi nhận không bắt buộc sửa (đã ghi lại, không làm trong ngày này): gọi lại cron 6 phút sau một lần running thì dấu vết bị ghi đè (đúng ngưỡng 10 phút, lịch hằng ngày không gặp); cổng `<head>` nay chỉ kiểm bản render cho bot, không kiểm đường stream của trình duyệt thường (đánh đổi đã chọn ở Ngày 29).

## A. Bắt buộc holdAt — XONG, test đỏ trước

- `confirmBackupCountsDrop(holdAt: string)` — không còn tham số tùy chọn. holdAt thiếu, rỗng, sai kiểu hoặc lệch `hold.at` → `hold-changed`, route trả 409 kèm yêu cầu tải lại trang.
- Khi bị từ chối: trạng thái giữ còn nguyên, không ghi `backup.countsConfirmedAt`, không ghi audit "đã xác nhận" (test đếm audit trước/sau).
- Route: holdAt thiếu/sai kiểu → `""` để hàm từ chối (hold-changed) → 409; không còn đường bỏ qua kiểm tra.
- Sửa 2 test cũ gọi `confirmBackupCountsDrop()` không tham số: ca "3 ngày liên tiếp" nay lấy `hold.at` hiện tại mà gửi; ca "không có trạng thái giữ" gửi một chuỗi bất kỳ, vẫn trả lỗi (no-hold — trạng thái giữ được kiểm trước holdAt).
- Test mới (4 ca, describe "Ngày 31 A"): thiếu holdAt (undefined) → hold-changed; holdAt rỗng `''` → hold-changed; holdAt sai kiểu (số) → hold-changed; giữ → gọi thiếu holdAt → bị từ chối → lần 0/0 kế tiếp vẫn giữ, xóa 0 (mốc 100/100 từ mọi bản vì không có mốc xác nhận).
- Log đỏ: `~/workspace/day31-shots/red-holdat31.log` — 2/4 ca mới đỏ (thiếu holdAt + lần 0/0 kế tiếp; ca rỗng và sai kiểu đã bị từ chối sẵn từ Ngày 30 vì `!== hold.at`). Xanh sau khi cài đặt: `green-cron-db31.log` — **38/38** trong `cron.db.test.ts`.

## B. Kiểm 409 qua HTTP — XONG (đóng mục "Chưa kiểm" số 2 của Ngày 30)

- Không cần mật khẩu thật: e2e dùng mật khẩu quản trị tạm của `e2e/run.mjs` + cookie admin như ca tải bản sao lưu.
- Helper DB mới `e2e/lib/e2e-db.ts`: lệnh `seed-backup-hold` (gieo `backup.hold` 100/40, in JSON `{seeded, at}`; xóa mốc xác nhận cũ trước) và `clear-backup-hold` (xóa trạng thái giữ + mốc xác nhận sau test; audit để nguyên vì là nhật ký).
- Ca e2e mới trong `admin.e2e.mjs` (ngay sau ca tải bản sao lưu, đã đăng nhập): gieo giữ → POST confirm-counts thiếu holdAt → **409**; holdAt cũ → **409**; holdAt đúng → **200**; dọn settings sau test. Thứ tự thiếu → cũ → đúng (ca đúng mở khóa + xóa trạng thái giữ nên chạy cuối).
- **Lỗi script e2e, đã sửa và ghi lại:** bản đầu parse `seedHold.out` bằng `slice(lastIndexOf("{"))` — out gộp stdout+stderr nên cảnh báo UNDICI ở stderr nằm sau JSON, `JSON.parse` ném `SyntaxError ... position 48` làm rớt cả suite (43 PASS, 1 FAIL). Đã sửa: chỉ lấy dòng bắt đầu bằng `{"seeded"` rồi parse; thêm check riêng cho bước gieo.
- **Lỗi hạ tầng e2e, đã sửa và ghi lại:** lần chạy đầu (sau khi sửa parse) vẫn FAIL 3 ca vì server e2e chạy build cũ — `ensureBuild` dùng lại `.next/standalone` nếu đã có, không tự build lại sau khi sửa code; lần đó thiếu holdAt trả 200 (đúng lỗi Ngày 30 trên code cũ) rồi 2 ca sau trả 400 vì trạng thái giữ đã bị ca đầu mở khóa mất. Đã chạy `npm run build` rồi chạy lại suite: **50/50 PASS** (log `~/workspace/day31-shots/e2e-admin31c.log`). Bài học: sau khi sửa code server, build lại trước khi chạy e2e (không tin build cũ). Lần chạy lỗi để lại 1 dòng audit "đã xác nhận" (ca 200 trên code cũ) — audit là nhật ký nên để nguyên; settings đã dọn sạch.
- Không gặp vướng 2FA (tắt trong suite admin) hay giới hạn tốc độ (3 lần POST đều dùng mật khẩu đúng, không ghi lần sai).

## C. Diễn tập khôi phục từ bản live đầu tiên — CHƯA KIỂM

- Live vẫn chưa có env: `GET /api/cron/daily` → 503, `/api/health/backup` → `{"ok":false}` (kiểm 01/12 ~18:0x, giờ VN). Không chặn đóng ngày.

## Battery — ĐẠT (verify:full exit 0)

- `verify:full` exit 0 (chạy 01/12 ~18:08–18:24, giờ VN, ~16 phút, log `~/workspace/day31-shots/verify-full31.log`): typecheck PASS, lint PASS, **unit 754/754**, **test-db 299/299** (295 cũ + 4 mới: Ngày 31 A), build PASS, **test-security PASS**, **test:e2e 164/164** (shop 31, checkout 16, admin 50 — 46 cũ + 4 mới: gieo giữ + thiếu/cũ/đúng, totp 13, quality 54 — hydration #418 không tái hiện).
- DB sau battery về đường chuẩn: 21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`. Log e2e: `e2e/shots/e2e-2026-12-01T11-12-33.log`.
- Lưu ý: battery chạy trên cây cuối phần code (trước commit báo cáo này); commit báo cáo chỉ đổi file `.md` nên cây code được kiểm là đúng cây sẽ đẩy. Pi Em kiểm độc lập sẽ chạy lại battery trên cây cuối trước khi đẩy.

## Chưa kiểm (tổng hợp)

1. **C — diễn tập khôi phục từ bản live đầu tiên** (chờ Phần F của Henry).
2. `npm audit` (proxy chặn 403, ghi nguyên trạng — không đổi dependency).
3. Hydration #418: không tái hiện trong đợt này (e2e quality — xem battery).

## Commit local (chưa đẩy)

- `d4a491f` Ngày 31 A: bắt buộc holdAt khi xác nhận số liệu giảm (test đỏ trước, 38/38)
- `cb1ea35` Ngày 31 B: kiểm 409 qua HTTP bằng e2e (gieo backup.hold, thiếu/cũ → 409, đúng → 200)

Diff vs remote main: 5 file code (+ ci.yml local-only, không đẩy), không migration, không dependency mới, package-lock không đổi.

## §10. Kiểm độc lập của Pi Em (01/12 ~18:2x–19:5x)

### §10.1 Đọc đặc tả, báo cáo, rà code trực tiếp

- Đã đọc đặc tả Ngày 31 (`~/workspace/ngay-31-dac-ta.md`) nguyên văn và báo cáo này toàn văn trước khi kiểm.
- **A — đúng đặc tả.** `src/lib/backup/cron.ts`: chữ ký `confirmBackupCountsDrop(holdAt: string)` (không còn tham số tùy chọn); guard `typeof holdAt !== "string" || holdAt.length === 0 || holdAt !== hold.at` → `{ ok: false, reason: "hold-changed" }`; kiểm `getBackupHold()` null vẫn đứng trước (không có trạng thái giữ → no-hold, không phải hold-changed). Route `src/app/api/admin/backup/confirm-counts/route.ts`: `const holdAt = typeof body.holdAt === "string" ? body.holdAt : ""` — holdAt thiếu/sai kiểu thành `""` rồi bị hàm từ chối → 409; không còn đường bỏ qua kiểm tra. Grep toàn repo: mọi nơi gọi hàm đều truyền chuỗi (route + test); typecheck PASS xác nhận không còn lời gọi không tham số.
- **B — đúng đặc tả.** `e2e/lib/e2e-db.ts`: `seed-backup-hold` gieo `backup.hold` 100/40 với `at` cố định, xóa mốc xác nhận cũ trước, in JSON `{"seeded", at}`; `clear-backup-hold` xóa trạng thái giữ + mốc xác nhận sau test (audit để nguyên vì là nhật ký). `e2e/admin.e2e.mjs`: thứ tự thiếu → cũ → đúng (ca đúng mở khóa nên chạy cuối), parse lấy đúng dòng bắt đầu bằng `{"seeded"` thay vì `slice(lastIndexOf("{"))` — đúng bài học lỗi UNDICI mà team ghi lại.
- **Test mới đọc trực tiếp** (`cron.db.test.ts`, 4 ca describe "Ngày 31 A"): thiếu holdAt (undefined), rỗng `''`, sai kiểu (số 123) → đều hold-changed, trạng thái giữ còn nguyên, không ghi mốc xác nhận, không ghi audit (đếm audit trước/sau); ca kịch bản: giữ 100/40 → giữ đổi thành 0/0 → gọi thiếu holdAt bị từ chối → lần 0/0 kế tiếp vẫn giữ, xóa 0, mốc 100/100 (từ mọi bản vì không có mốc xác nhận) — đúng tình huống Claude chạy thử ở Ngày 30.
- **Log của team đã kiểm đối chiếu file gốc:** `verify-full31.log` (mọi bước PASS, e2e 164/164), `red-holdat31.log` (2 ca đỏ: thiếu holdAt + lần 0/0 kế tiếp; ca rỗng và sai kiểu đã bị từ chối từ Ngày 30 nên không đỏ thêm), `green-cron-db31.log` (38/38), `e2e-admin31c.log` (admin 50 PASS, 0 FAIL, DB đường chuẩn ĐÚNG).

### §10.2 Battery riêng trên cây cuối — ĐẠT (VERIFY_FULL_EXIT=0)

- **Lần chạy đầu bị VM thay giữa chừng:** battery chạy tới e2e quality thì VM bị thay (Postgres + Chrome mất), handoff không về. Log `pi-verify-full31.log` ghi lại phần đã qua: typecheck PASS, lint PASS, unit PASS, test-db PASS, build PASS, test-security PASS, e2e shop 31/31, checkout 16/16, **admin 50/50** (đã gồm 3 ca 409 mới của B), totp đang chạy dở. Không dùng phần chưa chạy xong làm bằng chứng.
- **Dựng lại hạ tầng theo AGENTS.md:** xóa mirror cogentco khỏi `ubuntu.sources`; `apt-get update` của runtime replay (PID 834) kẹt — lists đứng yên ở 3 file, 0 kết nối mạng trong khi `curl azure.archive` trả 200 trong 0,9s — chỉ kill tiến trình update đó (không kill shell replay cha); apt update của mình xong trong 25s, 35,9 MB, 41 list files. Cài postgresql-16 + Chrome 158.0.8127.88; `pg_ctlcluster 16 main start`; rebuild DB (`rebuild-flower-db.mjs` → migrate deploy → db:seed → recreate-test-data); reset `seo.allowIndexing=false`; DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục.
- **Lần chạy lại trên cây cuối `c742fd5` — VERIFY_FULL_EXIT=0** (log `~/workspace/day31-pi-shots/pi-verify-full31b.log`, ~16 phút): typecheck PASS, lint PASS, **unit 754/754** (0 fail), **test-db 299/299** (0 fail), build PASS, test-security PASS, **e2e 164/164** — shop 31, checkout 16, admin 50 (46 cũ + 4 mới: gieo giữ + thiếu/cũ/đúng — log ghi rõ `xác nhận số liệu giảm thiếu holdAt → 409`, `holdAt cũ → 409`, `holdAt đúng → 200`), totp 13, quality 54 (hydration #418 không tái hiện). DB sau battery về đường chuẩn: ĐÚNG. Log e2e: `e2e/shots/e2e-2026-12-01T11-43-21.log`.

### §10.3 test:head riêng — ĐẠT

- Server khởi động lại bằng `bash scripts/start-standalone.sh 3000` (PID 12034, trang chủ 200 + chunk JS 200) vì server cũ chạy build cũ trên inode đã xóa sau lần build giữa phiên của team. `npm run test:head` → **TẤT CẢ ĐẠT** (6/6 + 2 SKIP volatile; log `pi-test-head31.log`).

### §10.4 Diễn tập riêng — ĐẠT (số khác team)

Kịch bản khác team (mốc 80/80, xác nhận 80/30), chạy qua `runDailyJobs` thật với Blob giả + DB scratch (log `~/workspace/day31-pi-shots/pi-rehearsal31.log`, script `.pi-tmp/pi31-rehearsal.mts` + `pi31-run-day.mts`, đã xóa `.pi-tmp/` sau khi chạy):

- **Ngày 1:** DB 80 đơn/30 SP, Blob giả 12 bản tốt o80-p80 → `held=true`, `backup=ok`, xóa 0; trạng thái giữ mốc 80/80, mới 80/30.
- **Thử xác nhận:** thiếu holdAt (undefined), rỗng `''`, sai kiểu (số 123) → cả 3 đều bị từ chối `hold-changed`; trạng thái giữ còn nguyên, không có mốc xác nhận, không ghi audit "đã xác nhận" — **ĐẠT**.
- **Xác nhận đúng `hold.at`** → ok; mốc xác nhận {80 đơn, 30 SP}; trạng thái giữ hết — **ĐẠT**.
- **Ngày 2 (mất dữ liệu sau xác nhận, 0/0):** `held=true`, xóa 0; trạng thái giữ mới mốc 80/30 (số đã xác nhận, không phải 0/0) — **ĐẠT**. Đây đúng là lỗ mà Claude chỉ ra ở Ngày 30: không có fix Ngày 31, một request thiếu holdAt ở ngày 1 đã mở khóa với mốc 0/0 và ngày 2 sẽ xóa bản tốt.
- **Ngày 3 (hồi 80/30):** `held=false`, xóa 1 — dọn chạy lại — **ĐẠT**.
- DB scratch đã xóa sau diễn tập; DB app không bị chạm (kiểm lại: 21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`).

### §10.5 Lỗi script của Pi Em (không phải lỗi app)

- Lần chạy diễn tập đầu thất bại vì launcher `.pi-tmp/pi31-launch.mjs` đọc `process.env.DATABASE_URL` mà shell không có (thiếu `--env-file=.env`) → `TypeError: Invalid URL`. Sửa: chạy bằng `node --env-file=.env .pi-tmp/pi31-launch.mjs` rồi chạy lại, đạt. Lỗi của script kiểm, không phải của app.

### §10.6 Chưa kiểm (giữ nguyên từ team)

1. **C — diễn tập khôi phục từ bản live đầu tiên** (chờ Phần F của Henry).
2. `npm audit` (proxy chặn 403, ghi nguyên trạng — không đổi dependency).
3. Hydration #418: không tái hiện trong đợt này.

### §10.7 Kết luận kiểm độc lập

Code A + B đúng đặc tả Ngày 31; battery riêng trên đúng cây sẽ đẩy (`c742fd5`) exit 0 (unit 754/754, test-db 299/299, e2e 164/164); test:head riêng đạt; diễn tập riêng với số khác team đạt cả 3 lớp (từ chối holdAt thiếu/rỗng/sai kiểu, xác nhận đúng, ngày 0/0 sau xác nhận vẫn giữ xóa 0). **Sẵn sàng đẩy + tag v1.0-rc8.**

### §10.8 Đẩy + tag + live-check (01/12 ~19:5x)

- Đẩy theo quy tắc nhánh + cherry-pick (token qua env + askpass #180, đã xóa sau khi đẩy): nhánh `rc8-push` từ remote main `f46a63c`, cherry-pick 4 commit (`d4a491f`, `cb1ea35`, `c742fd5`, `ec083b3`) → `8a09663`; diff cây nhánh vs local main = **chỉ ci.yml** (local-only, token không có quyền workflow nên không đẩy — đúng quy tắc). **Remote main `8a09663`, tag `v1.0-rc8` trên `8a09663`** (ls-remote xác nhận). Không vi phạm quy tắc không-đẩy-trước-khi-kiểm: đẩy sau khi battery riêng + diễn tập riêng đạt trên đúng cây được đẩy.
- Live-check trên deployment mới (id `8bdv9-1796126243474`): smoke **22/22**, go-live **6/6**, security-scan-live **24/24**; trang chủ 200; cron live 503, health/backup live `{"ok":false}` (code Ngày 31 đã lên live, chưa có env — chờ Phần F của Henry); lập chỉ mục vẫn TẮT (noindex + robots Disallow: /).
- §10.8 này là commit follow-up sau tag (remote main sẽ hơn tag 1 commit, như các ngày 29/30).
