# Báo cáo Ngày 33 — test hồi quy dọn trạng thái sao lưu e2e + dọn hồ sơ

- Tag đích: `v1.0-rc10` (chưa đẩy — Pi Em kiểm độc lập trước, theo quy tắc không-đẩy-trước-khi-kiểm).
- Thứ tự: A → B → C → D; C không làm (Henry chưa xong Phần F — live vẫn chưa có env).
- Không migration, không dependency mới; lập chỉ mục và chuyển khoản vẫn TẮT.
- Base: remote main 7339655 (= local c2b2361 cùng cây, chỉ khác ci.yml local-only).
- Cách đếm file đổi trong báo cáo này (theo đúng yêu cầu đặc tả B): MỘT cách duy nhất — mọi file đổi so với remote main, KHÔNG tính `.github/workflows/ci.yml` (chỉ có ở local, không đẩy). Tổng **4 file: 3 file code + 1 file báo cáo** (xem mục "Commit local").

## Verdict Ngày 32 của Claude (02/12 ~07:22, chat mới 5db548df-01ba-4525-89f1-cb3c78f9fa59)

**Ngày 32 ĐÓNG trên v1.0-rc9 (tag 4bb6aff).** Claude clone repo, kiểm diff c3f3a74..rc9 (7 file, 5 commit; src/prisma/package-lock không đổi, 2 chuỗi thử đã về nguyên văn); A/B/D đúng; mối lo xóa nhầm DB thật đã loại (e2e-db.ts từ chối khi NODE_ENV=production hoặc DATABASE_URL không localhost). 4 ghi nhận mức thấp, không mở lại ngày: (1) B chưa có test hồi quy được commit → Ngày 33 A; (2) hai log A đếm chuỗi thử khác nhau (team 1 lần, Pi Em 3 lần) chưa giải thích → Ngày 33 B; (3) chú thích đầu e2e-db.ts cũ → Ngày 33 B; (4) báo cáo đếm file không nhất quán ("6 file code" ở phần commit local, "7 file" ở §10.1; số 7 đúng) → Ngày 33 B.

## A. Test hồi quy cho dọn trạng thái sao lưu của e2e — XONG, test đỏ trước

- File mới `e2e/lib/e2e-db.db.test.ts` (151 dòng), đã nối vào script `test:db` trong `package.json` (thêm `e2e/lib/e2e-db.db.test.ts` vào cuối danh sách file test-db). Test gieo trực tiếp hai khóa `backup.hold` và `backup.countsConfirmedAt` vào DB localhost (không qua seed-helper).
- Test kỳ vọng: baseline báo `backupHold: true` và `backupCountsConfirmedAt: true` (SAI); sau cleanup, baseline báo cả hai `false` (ĐÚNG) và cleanup in `backupHold: 1`, `backupCountsConfirmedAt: 1`.
- Ca thứ hai: với `DATABASE_URL` trỏ host không phải localhost (`postgresql://...@db.example.invalid:5432/...` — host không tồn tại, chỉ để chứng minh lệnh bị từ chối trước khi chạm DB), cả baseline và cleanup đều bị từ chối (exit code ≠ 0, thông báo "Từ chối chạy"), DB vẫn không có hai khóa sau lệnh.
- Test tự dọn: hook `before`/`after` lưu và trả lại trạng thái hai khóa trước test; cuối test assert DB về đường chuẩn (21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`, hai khóa không tồn tại). Đầu file có chặn chạy khi `DATABASE_URL` không phải localhost.
- Test đỏ trước (log `~/workspace/day33-shots/red-e2e-db33.log`, 1 pass / 1 fail): khi tạm bỏ đoạn in hai khóa mới trong baseline, ca chính đỏ đúng thiết kế (`before.backupHold` là `undefined` thay vì `true`; hook `after` cũng đỏ vì baseline không còn báo hai khóa). Ca từ chối DATABASE_URL không localhost vẫn xanh ngay cả lúc đỏ.
- Xanh sau khi hoàn nguyên (log `~/workspace/day33-shots/green-e2e-db33.log`, 2/2 pass, 0 fail).

## B. Làm sạch hồ sơ và chú thích — XONG

- Chú thích đầu `e2e/lib/e2e-db.ts` đã sửa cho đúng đầu ra baseline hiện tại: `baseline — in JSON { products, orders, categories, allowIndexing, backupHold, backupCountsConfirmedAt }` + dòng giải thích hai khóa là `true` nếu khóa trạng thái giữ sao lưu còn tồn tại.
- Giải thích vụ đếm 1 lần vs 3 lần (số liệu thật, file `~/workspace/day33-shots/count-html-vs-rsc33.txt`, bản HTML đã đếm lưu ở `pi-home3323.html`): curl trang chủ server thử (build chứa chuỗi marker "KIỂM-PI33"), chuỗi marker xuất hiện **3 lần trong toàn bộ tài liệu — 1 lần trong HTML hiển thị (span USP "Hỗ trợ tận tâm"), 2 lần trong payload RSC (2 khối `self.__next_f.push` chứa cùng một đoạn JSON flight), 0 lần trong script khác; chuỗi cũ 0 lần**. Kết luận: team Ngày 32 đếm 1 lần = chỉ đếm HTML hiển thị; Pi Em đếm 3 lần = grep toàn bộ tài liệu (1 HTML + 2 RSC). Cả hai đều đúng với cách đếm của mình; điều cần chứng minh (chuỗi mới có, chuỗi cũ không) đều đạt.
- Đếm file đổi: theo MỘT cách duy nhất đã ghi ở đầu báo cáo này (mọi file đổi so với remote main, không tính ci.yml local-only): **4 file (3 file code + 1 file báo cáo)** — không còn hai cách đếm song song như báo cáo Ngày 32.
- Chuỗi thử "KIỂM-PI33" đã hoàn nguyên: grep trong `src/` và `e2e/` không còn chuỗi thử; câu USP đã về nguyên văn ("Tư vấn chọn hoa theo dịp và ngân sách của bạn."); working tree sạch trước battery.

## C. Diễn tập khôi phục từ bản live đầu tiên — CHƯA KIỂM

- Kiểm điều kiện trước (02/12 ~08:0x giờ VN): `GET /api/cron/daily` trên live → **503**, `/api/health/backup` → `{"ok":false}`, trang chủ 200. Henry chưa xong Phần F nên điều kiện chưa đạt → giữ **CHƯA KIỂM**, không giả lập bằng môi trường khác, không chặn đóng ngày.

## D. CI trên GitHub — việc của Henry, ghi lại

- Thêm `.github/workflows/ci.yml` qua giao diện web GitHub hoặc bằng token có quyền workflow; trước khi đẩy, kiểm file không chứa secret thật. Chỉ ghi lại — không làm trong ngày này. (Đã kiểm ở Ngày 32: file không chứa secret thật — giá trị giống mật khẩu duy nhất là `ci-test-password`, mật khẩu giả cho Postgres dùng một lần của chính job CI.)

## Battery — ĐẠT (verify:full exit 0)

- `verify:full` exit 0 (log `~/workspace/day33-shots/verify-full33.log`, ~17 phút): typecheck PASS (6s), lint PASS (15s), **unit 754/754** (fail 0), **test-db 301/301** (fail 0 — 299 cũ + 2 mới: Ngày 33 A), build PASS (72s), **test-security PASS** (34s), **test:e2e 164/164** (shop 31, checkout 16, admin 50, totp 13, quality 54 — hydration #418 không tái hiện). Log e2e: `e2e/shots/e2e-2026-12-02T01-04-53.log`.
- Dòng cảnh báo skip-build xuất hiện đúng một lần trong log battery (bước e2e của verify:full, `E2E_SKIP_BUILD=1`). Baseline cuối battery: `{"products":21,"orders":3,"categories":4,"allowIndexing":"false","backupHold":false,"backupCountsConfirmedAt":false}` → ĐÚNG.
- `test:head` riêng: **TẤT CẢ ĐẠT** (server khởi động lại bằng `scripts/start-standalone.sh 3000`, PID 39251; log `~/workspace/day33-shots/pi-test-head33.log`): PASS home, category-parent, product, news-list, static-faq, cart; 2 SKIP volatile (category-child, news-detail — 404 vì thiếu fixture, như mọi ngày).
- DB sau battery về đường chuẩn: 21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`, hai khóa sao lưu không tồn tại (kiểm lại sau battery, test-db có reseeds `allowIndexing=true` nên đã reset về `false` trước test:head).

## Hạ tầng / lỗi script

- Không có VM thay trong phiên này; battery chạy một mạch tới VERIFY_FULL_EXIT=0.
- Lỗi nhỏ trong lúc làm B (không ảnh hưởng kết quả): một lần thử khởi động lại server bằng `scripts/start-standalone.sh 3000` bị `EADDRINUSE` vì cổng 3000 đã có server đang chạy (PID 32259, đúng build chứa chuỗi marker) — nghiệm thu đếm dùng luôn server đang chạy đó. Không phải lỗi app.
- Coordinator đổi ca giữa chừng: phần code A+B xong trước, battery đang chạy thì bàn giao; báo cáo này viết sau khi battery xong (không chạy lại battery, không sửa code để ép xanh).

## Chưa kiểm (tổng hợp)

1. **C — diễn tập khôi phục từ bản live đầu tiên** (chờ Phần F của Henry; điều kiện kiểm 02/12 ~08:0x: cron 503, health/backup `{"ok":false}`).
2. `npm audit` (không chạy lại trong phiên này; các ngày trước proxy chặn 403, ghi nguyên trạng — không đổi dependency).
3. Hydration #418: không tái hiện trong đợt này (e2e quality — xem battery).
4. **D — CI trên GitHub** (việc của Henry, chưa xong).
5. Ghi nhận mức thấp số (5) của Claude (race khi xác nhận) — không bắt buộc sửa, không làm trong ngày này.

## Commit local (chưa đẩy)

- `26bd4b8` Ngày 33 A: test hồi quy dọn trạng thái sao lưu e2e (baseline/cleanup + chặn DATABASE_URL không localhost, test đỏ trước)
- `62440d6` Ngày 33 B: sửa chú thích đầu e2e-db.ts cho đúng đầu ra baseline (thêm backupHold, backupCountsConfirmedAt)

Diff vs remote main (không tính ci.yml local-only): **3 file code, +154/−2** — `e2e/lib/e2e-db.db.test.ts` (+151, mới), `e2e/lib/e2e-db.ts` (+2/−1, chú thích), `package.json` (+1/−1, nối test mới vào test:db). Cộng file báo cáo này (`docs/reports/ngay-33.md`, mới) thành **4 file** theo cách đếm duy nhất ở đầu báo cáo. Không migration, không dependency mới, package-lock không đổi.

## §10. Kiểm độc lập của Pi Em

### §10.1 Rà code — đúng đặc tả

- **A (`e2e/lib/e2e-db.db.test.ts`, 151 dòng, mới):** gieo trực tiếp hai khóa `backup.hold` + `backup.countsConfirmedAt` vào DB localhost (upsert, không qua seed-helper); kỳ vọng baseline cả hai `true` (SAI), cleanup in `backupHold: 1` + `backupCountsConfirmedAt: 1`, baseline sau đó cả hai `false` (ĐÚNG). Ca thứ hai: `DATABASE_URL` trỏ `db.example.invalid` (host không tồn tại) → cả baseline và cleanup bị từ chối (exit ≠ 0, "Từ chối chạy"), sau lệnh DB vẫn không có hai khóa. Hook `before`/`after` lưu + trả lại trạng thái hai khóa; cuối test assert DB về đường chuẩn (21/3/4, `allowIndexing=false`, hai khóa không tồn tại). Đầu file chặn chạy khi `DATABASE_URL` không phải localhost. Đọc trực tiếp — khớp đặc tả A.
- **Thực thi trong `e2e/lib/e2e-db.ts` (đọc trực tiếp, không chỉ tin test):** baseline đọc hai khóa và in boolean (dòng 35–46); cleanup `deleteMany` cả hai khóa và in số lượng đã xóa (dòng 78–97); guard từ chối khi không phải localhost (dòng 183, "Từ chối chạy"); hai khóa lấy từ hằng `BACKUP_HOLD_KEY` / `BACKUP_COUNTS_CONFIRMED_AT_KEY` import từ `src/lib/backup/cron.ts` (không hardcode, không lệch key).
- **B:** chú thích đầu `e2e-db.ts` nay ghi đúng đầu ra baseline (cả hai khóa + dòng giải thích) — khớp đặc tả B. `package.json` chỉ nối file test mới vào cuối script `test:db`, không đổi gì khác.
- **Diff vs remote main 7339655 (không tính ci.yml):** 3 file code +154/−2, cộng báo cáo này = **4 file** theo đúng cách đếm duy nhất đã ghi ở đầu báo cáo. Không migration, không dependency mới, package-lock không đổi. Chuỗi thử KIỂM-PI33 không còn trong `src/` + `e2e/` (grep trực tiếp).

### §10.2 Battery riêng — VERIFY_FULL_EXIT=0

- Battery riêng trên cây cuối `f30156d` (log `~/workspace/day33-pi-shots/pi-verify-full33.log`, chạy 08:21–08:39 giờ VN): typecheck PASS (5s), lint PASS (15s), unit PASS, test-db PASS, build PASS (79s), test-security PASS (45s), **e2e 164/164** (shop 31, checkout 16, admin 50, totp 13, quality 54), DB đường chuẩn ĐÚNG, **VERIFY_FULL_EXIT=0**.
- **Sự cố tín hiệu hoàn thành bị mất (ghi nhận, lỗi quy trình — không phải lỗi app):** battery xong lúc 08:39 nhưng handoff hoàn thành không tới; Pi Em không kiểm log mà chờ tín hiệu, tới 11:31 Henry hỏi "xong chưa?" mới phát hiện. Trong khoảng đó VM bị thay (Postgres + Chrome mất), Pi Em dựng lại hạ tầng theo recipe (xóa cogentco, apt update xong trong 21s không kẹt, cài postgresql-16 + Chrome 158.0.8127.107, rebuild DB + migrate + seed + recreate-test-data + reset `allowIndexing=false`) rồi chạy lại unit + test-db riêng để xác nhận số chính xác trên cùng cây (log /tmp của battery gốc đã mất theo VM):
  - **unit 754/754** (log `pi-unit33.log`, exit 0).
  - **test-db 301/301** (log `pi-test-db33.log`, exit 0 — 299 cũ + 2 mới Ngày 33 A).
- Bài học lặp lại (đã ghi Ngày 28): khi chờ một job nền dài, kiểm log trực tiếp thay vì chỉ chờ handoff.

### §10.3 test:head riêng — TẤT CẢ ĐẠT

- Server khởi động lại bằng `bash scripts/start-standalone.sh 3000` (PID 15211, home 200). Log `~/workspace/day33-pi-shots/pi-test-head33.log`: PASS home, category-parent, product, news-list, static-faq, cart; 2 SKIP volatile (category-child, news-detail — 404 vì thiếu fixture, như mọi ngày). **test:head: TẤT CẢ ĐẠT.**

### §10.4 Diễn tập riêng — ĐẠT

- **A — test mới chạy trực tiếp:** `./node_modules/.bin/tsx --test e2e/lib/e2e-db.db.test.ts` → **2/2 pass** (log `pi-e2e-db-green33.log`).
- **A — kiểm đỏ riêng ở phía XÓA (team chỉ đỏ phía IN):** tạm vô hiệu hai lệnh `deleteMany` trong cleanup của `e2e-db.ts` (thay bằng `{ count: 0 }`), chạy test → **đỏ 1/1** (`0 !== 1` ở `cleaned.backupHold`), đúng thiết kế; hoàn nguyên file bằng bản sao lưu, `git status` sạch, chạy lại → **xanh 2/2** (log `pi-e2e-db-red-delete33.log`, `pi-e2e-db-green33b.log`). Như vậy cả hai nửa của test (baseline in + cleanup xóa) đều đã được chứng minh là nhạy với code bị hỏng.
- **CLI trực tiếp:** `baseline` → `{"products":21,"orders":3,"categories":4,"allowIndexing":"false","backupHold":false,"backupCountsConfirmedAt":false}` (ĐÚNG); `cleanup` → toàn 0 (không còn gì để dọn).
- **B — đếm lại độc lập trên bản HTML team đã lưu (`pi-home3323.html`, script python riêng, không dùng lại con số của team):** tổng **3** = **1 trong HTML hiển thị** (ngoài mọi thẻ `<script>`) + **2 trong payload RSC** (`self.__next_f.push`) + **0 trong script khác**; chuỗi cũ 0 lần. Khớp đúng số liệu team ghi trong `count-html-vs-rsc33.txt`. Kết luận như báo cáo: team Ngày 32 đếm 1 = chỉ HTML hiển thị; Pi Em đếm 3 = grep toàn bộ tài liệu — cả hai đều đúng với cách đếm của mình.
- DB sau mọi việc: 21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`, hai khóa sao lưu không tồn tại. Không còn `.pi-tmp/`.

### §10.5 Chưa kiểm (giữ nguyên như báo cáo)

C (diễn tập live — chờ Phần F), npm audit (không chạy lại), hydration #418 (không tái hiện), D (CI — việc của Henry), ghi nhận race khi xác nhận (mức thấp số 5, không bắt buộc).

### §10.6 Kết luận

Ngày 33 sẵn sàng đẩy + tag **v1.0-rc10**.

### §10.8 Đẩy + tag + kiểm live

- Đẩy: branch `rc10-push` off remote main `7339655`, cherry-pick 4 commit (A, B, báo cáo, §10) → `bb24518`; two-dot diff vs local main = chỉ ci.yml (256 deletions — ci.yml chỉ có ở local, không đẩy). Remote main `bb24518`, tag **`v1.0-rc10` trên `bb24518`** (ls-remote xác nhận remote main = tag = bb24518). Askpass #186 (đẩy main) + #187 (đẩy tag) đã dùng và xóa.
- **Sự cố đẩy lần đầu (lỗi của Pi Em, không phải lỗi app):** lệnh đẩy đầu tiên tự ghi đè `GH_TOKEN` bằng kết quả của một lệnh placeholder không tồn tại → token rỗng → GitHub báo "Invalid username or token". Chạy lại với token lấy từ `muse.db` qua `env` (không ghi đè) thì đẩy thành công ngay. Bài học: không bao giờ gán `GH_TOKEN=$(...)` trong lệnh đẩy — token chỉ đi qua tham số `env`.
- Live-check trên bản deploy mới: home 200; smoke **22/22** (`pi-smoke-live33.log`), go-live **6/6** (`pi-golive-live33.log`), security **24/24** (`pi-security-live33.log`); cron live 503, health/backup `{"ok":false}` (chưa có env, như kỳ vọng); indexing OFF (robots Disallow: /).
