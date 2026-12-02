# Báo cáo Ngày 34 — quy tắc vận hành + ca test biên guard localhost e2e-db

- Tag đích: `v1.0-rc11` (có đổi code — mục 2 sửa guard).
- Thứ tự: Nhánh 2 (Phần F chưa xong) — mục 1 → mục 2 → mục 4; mục 3 không làm (không bắt buộc, xem dưới).
- Không migration, không dependency mới; lập chỉ mục và chuyển khoản vẫn TẮT.
- Base: remote main caa9e11 (= local 76f24f2 cùng cây, chỉ khác ci.yml local-only).
- Cách đếm file đổi trong báo cáo này (theo đúng yêu cầu đặc tả, mục 4): MỘT cách duy nhất — mọi file đổi so với remote main caa9e11, KHÔNG tính `.github/workflows/ci.yml` (chỉ có ở local, không đẩy). Mốc đếm: tại commit `0806725` (trước báo cáo này) = **3 file code, +67/−1**; cộng file báo cáo này thành **4 file** (tại commit báo cáo, xem mục "Commit local").
- SHA đang deploy trên live: **`caa9e11`** — lần đẩy cuối lên main (02/12 ~11:5x); commit này chỉ đổi `docs/reports/ngay-33.md` so với tag `bb24518`, code app giống hệt tag v1.0-rc10. Không ghi mơ hồ "bản deploy mới".

## Verdict Ngày 33 của Claude (02/12 ~11:42, chat mới c3e082f0-7fc8-4166-ad0d-ba31fbcd6b6e)

**Ngày 33 ĐÓNG trên v1.0-rc10 (tag bb24518).** Claude nghiệm thu trên nội dung báo cáo (không chạy lại battery, không đọc repo). 5 ghi nhận cần chốt, không chặn đóng: (1) quy tắc "đọc log sau N phút, không chỉ chờ handoff" → Ngày 34 mục 1; (2) sau VM thay chỉ chạy lại unit/test-db là chấp nhận được nhưng báo cáo phải ghi rõ hai lần chạy khác nhau; (3) live-check phải ghi SHA đang deploy → Ngày 34 mục 4; (4) npm audit nhiều ngày chưa chạy được — chuyển sang người có mạng (việc của Henry); (5) đếm file phải ghi rõ mốc đếm → Ngày 34 mục 4.

## Nhánh 1 — kiểm điều kiện trước (02/12 ~12:2x giờ VN)

- `GET /api/cron/daily` trên live → **503**, `/api/health/backup` → `{"ok":false}`, trang chủ 200. Henry chưa xong Phần F → điều kiện Nhánh 1 chưa đạt → đi **Nhánh 2**, diễn tập khôi phục từ bản live (C) giữ **CHƯA KIỂM**, không giả lập, không chặn đóng ngày.

## 1. Quy trình — ghi 2 quy tắc vào tài liệu vận hành — XONG

- Thêm mục mới `## 8. Quy tắc làm việc của team kỹ thuật (Ngày 34)` vào `docs/van-hanh.md` (+26 dòng):
  - **§8.1 — Đọc log sau 5 phút, không chỉ chờ tín hiệu hoàn thành:** khi chờ một job nền dài (battery `verify:full`, `build`, suite e2e), sau **5 phút** không có tín hiệu hoàn thành thì đọc log trực tiếp (file log + exit code), không chờ thêm handoff. Handoff có thể bị mất — đã xảy ra Ngày 28 và Ngày 33 (battery xong 08:39 nhưng tới 11:31 Henry hỏi mới phát hiện). Cách kiểm: đọc đuôi file log, `pgrep` xem tiến trình còn chạy không, rồi mới kết luận. **N = 5 phút** (đã chọn và ghi rõ trong doc).
  - **§8.2 — Đẩy/tag GitHub: token chỉ đi qua `env`, không bao giờ ghi đè `GH_TOKEN`:** token chỉ truyền qua tham số `env` của lệnh chạy + askpass script tạm; không bao giờ gán `GH_TOKEN=$(...)` trong cùng lệnh đẩy — Ngày 33 đã xảy ra (ghi đè bằng lệnh placeholder không tồn tại → token rỗng → "Invalid username or token"); xóa askpass script sau khi đẩy xong.
- Thêm **1 dòng** vào `~/AGENTS.md` (bổ sung vào bullet "Đẩy GitHub bằng token" đã có): không bao giờ gán `GH_TOKEN=$(...)` trong lệnh đẩy. File này nằm ngoài repo nên không tính trong diff vs remote main (xem mục "Commit local").

## 2. Guard localhost của e2e-db — ca test biên + sửa lỗi thật — XONG, test đỏ trước

- **Đọc code guard hiện tại trước khi làm (`e2e/lib/e2e-db.ts`, hàm `dbHostIsLocalhost`):** so khớp chính xác (`===`) với `"localhost" | "127.0.0.1" | "::1"` trên `new URL(DATABASE_URL).hostname` — không dùng `endsWith`/`includes`, nên `localhost.evil.example` đã bị từ chối đúng ngay từ đầu.
- **Lỗi thật tìm được khi viết test (không phải lỗi giả định):** WHATWG URL trả hostname `"[::1]"` **có ngoặc vuông** cho IPv6, nên so sánh `host === "::1"` luôn sai → guard **chặn nhầm `::1`** (kiểm chứng trực tiếp bằng CLI: `DATABASE_URL` trỏ `[::1]` → "Từ chối chạy", exit 1, trong khi Postgres có nghe trên `::1` và `pg_hba` cho phép `::1/128` scram-sha-256).
- **Test mới** (thêm 1 ca `it` vào `e2e/lib/e2e-db.db.test.ts`, +36 dòng): xây URL biến thể từ `DATABASE_URL` thật (giữ user/pass/db) để ca chấp nhận nối được tới DB local thật:
  - `127.0.0.1:5432` → nối DB thật, baseline trả JSON, exit 0.
  - `[::1]:5432` → nối DB thật, baseline trả JSON, exit 0.
  - `localhost:5433` (không có DB nghe) → guard phải CHẤP NHẬN: exit ≠ 0 nhưng KHÔNG in "Từ chối chạy", lỗi là "Can't reach database server".
  - `localhost.evil.example` → guard phải TỪ CHỐI (exit ≠ 0, in "Từ chối chạy"), không nối ra ngoài.
- **Test đỏ trước** (log `~/workspace/day34-shots/red-guard34.log`, 2 pass / 1 fail): ca mới đỏ đúng thiết kế — `v6.status` là 1 thay vì 0 (dòng assert `[::1]`, exit 1). Hai ca cũ vẫn xanh.
- **Sửa guard** (`e2e/lib/e2e-db.ts`, +5/−1): chuẩn hóa hostname trước khi so — bỏ ngoặc vuông ngoài cùng nếu có (`"[::1]"` → `"::1"`), rồi so khớp chính xác như cũ. Không đổi sang `endsWith` — `localhost.evil.example` vẫn bị từ chối.
- **Xanh sau khi sửa** (log `~/workspace/day34-shots/green-guard34.log`, **3/3 pass**, 0 fail): cả 4 biến thể trong ca mới đều đúng (127.0.0.1, [::1], localhost:5433 không bị từ chối, localhost.evil.example bị từ chối). DB sau test về đường chuẩn (baseline kiểm trực tiếp: 21/3/4, `allowIndexing=false`, hai khóa sao lưu không tồn tại).

## 3. Ghi nhận race khi xác nhận (mức thấp số 5 của Ngày 31) — KHÔNG LÀM

- Không làm trong ngày này. Lý do: sửa đúng cần transaction/khóa dòng trong `confirmBackupCountsDrop` (đọc hold → so holdAt → ghi xác nhận phải nguyên tử) + test đỏ với 2 yêu cầu xác nhận đồng thời — là một việc riêng có rủi ro, không phải việc nhỏ "còn thời gian". Claude đã ghi "chỉ làm nếu còn thời gian, không bắt buộc". Ghi rõ ở đây để ngày sau (nếu Claude yêu cầu) làm thành một mục riêng có đặc tả.

## 4. SHA deploy + mốc đếm file — XONG (ghi ở đầu báo cáo này)

- SHA live: `caa9e11` (xem đầu báo cáo). Mốc đếm: tại commit `0806725` = 3 file code +67/−1; cộng báo cáo này = 4 file.

## C. Diễn tập khôi phục từ bản live đầu tiên — CHƯA KIỂM

- Điều kiện chưa đạt (kiểm 02/12 ~12:2x: cron 503, health/backup `{"ok":false}`). Henry chưa xong Phần F → giữ **CHƯA KIỂM**, không giả lập, không chặn đóng ngày.

## D. CI trên GitHub + npm audit — việc của Henry, ghi lại

- Thêm `.github/workflows/ci.yml` qua giao diện web GitHub hoặc token có quyền workflow (chưa xong).
- `npm audit`: không chạy lại trong phiên này (proxy chặn 403 như các ngày trước); Claude đã nhờ Henry chạy ở máy có mạng và gửi kết quả. Không đổi dependency trong ngày này.

## Battery — ĐẠT (verify:full exit 0)

- `verify:full` exit 0 (log `~/workspace/day34-shots/verify-full34.log`, ~18 phút): typecheck PASS (6s), lint PASS (15s), **unit 754/754** (fail 0, per `/tmp/verify-unit.log`), **test-db 302/302** (fail 0, per `/tmp/verify-test-db.log` — 301 cũ + 1 ca mới Ngày 34 mục 2), build PASS (74s), **test-security PASS** (35s), **test:e2e 164/164** (shop 31, checkout 16, admin 50, totp 13, quality 54 — hydration #418 không tái hiện; log `e2e/shots/e2e-2026-12-02T05-21-*.log`), DB đường chuẩn ĐÚNG. Dòng cảnh báo skip-build xuất hiện đúng một lần (bước e2e của verify:full, `E2E_SKIP_BUILD=1`).
- `test:head` riêng: **TẤT CẢ ĐẠT** (server khởi động lại bằng `scripts/start-standalone.sh 3000`, PID 42178; log `~/workspace/day34-shots/pi-test-head34.log`): PASS home, category-parent, product, news-list, static-faq, cart; 2 SKIP volatile (category-child, news-detail — 404 vì thiếu fixture, như mọi ngày).
- DB sau battery về đường chuẩn: 21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`, hai khóa sao lưu không tồn tại (kiểm trực tiếp bằng script sau battery; `test:head` không đổi cài đặt).
- Tuân thủ quy tắc mới §8.1 trong chính phiên này: battery chạy nền ~18 phút; team không chờ handoff thụ động mà đọc log trực tiếp sau mỗi ~5 phút (kiểm bằng `tail` + `pgrep`) cho tới khi thấy `VERIFY_FULL_EXIT=0`. Không có VM thay trong phiên này; log `/tmp` còn nguyên nên số unit/test-db lấy đúng từ log của battery (không cần chạy lại riêng như Ngày 33).

## Hạ tầng / lỗi script

- Không có VM thay trong phiên này (Postgres + Chrome + server local còn nguyên từ phiên Ngày 33). Không cần dựng lại hạ tầng.
- Lỗi nhỏ của team (không ảnh hưởng kết quả): (1) lần đầu chạy test đỏ quên tạo thư mục `~/workspace/day34-shots/` nên redirect log lỗi "No such file or directory" — tạo thư mục rồi chạy lại; (2) một lệnh `node -e` đọc `process.env.DATABASE_URL` không qua `--env-file` nên URL là `undefined` → `TypeError: Invalid URL` (chỉ là lệnh kiểm phụ, không ảnh hưởng test — URL biến thể sau đó xây bằng `node -e` có truyền URL qua argv thì chạy đúng). Không phải lỗi app.
- Lưu ý: khi kiểm chứng `[::1]` bằng CLI, team đã echo URL chứa mật khẩu DB local ra stdout của lệnh (mật khẩu dev local trong `.env`). Không ghi mật khẩu đó vào file, log hay báo cáo nào; chỉ nêu ở đây để Pi Em biết mà tránh lặp lại.

## Chưa kiểm (tổng hợp)

1. **C — diễn tập khôi phục từ bản live đầu tiên** (chờ Phần F của Henry; điều kiện kiểm 02/12 ~12:2x: cron 503, health/backup `{"ok":false}`).
2. `npm audit` (không chạy lại; proxy chặn 403 — Claude nhờ Henry chạy ở máy có mạng).
3. Hydration #418: không tái hiện trong đợt này (e2e quality — xem battery).
4. **D — CI trên GitHub** (việc của Henry, chưa xong).
5. **Mục 3 — race khi xác nhận** (chưa làm, không bắt buộc — xem mục 3).

## Commit local (chưa đẩy)

- `974afbf` Ngày 34 mục 1: ghi 2 quy tắc vận hành (đọc log sau 5 phút; token chỉ qua env, không ghi đè GH_TOKEN) — `docs/van-hanh.md` +26
- `0806725` Ngày 34 mục 2: ca test biên guard localhost + sửa guard chuẩn hóa IPv6 có ngoặc — `e2e/lib/e2e-db.db.test.ts` +36, `e2e/lib/e2e-db.ts` +5/−1

Diff vs remote main caa9e11 (không tính ci.yml local-only), tại commit `0806725`: **3 file code, +67/−1**. Cộng file báo cáo này (`docs/reports/ngay-34.md`, mới) thành **4 file** theo cách đếm duy nhất ở đầu báo cáo. Không migration, không dependency mới, package-lock không đổi. Ngoài ra: 1 dòng bổ sung vào `~/AGENTS.md` (ngoài repo, không tính trong diff).

## 10. Kiểm độc lập của Pi Em — ĐẠT, sẵn sàng đẩy (02/12 ~12:3x–13:4x giờ VN)

### 10.1. Đọc code — đúng đặc tả

- **Mục 1:** `docs/van-hanh.md` §8 mới (+26 dòng): §8.1 ghi rõ N = **5 phút** (đọc log trực tiếp khi job nền dài không có tín hiệu hoàn thành, kèm 2 ví dụ Ngày 28/33) và §8.2 token chỉ qua `env`, không bao giờ gán `GH_TOKEN=$(...)` trong lệnh đẩy (kèm ví dụ lỗi Ngày 33). Dòng bổ sung vào `~/AGENTS.md` (bullet "Đẩy GitHub bằng token") đã xác nhận có trên đĩa.
- **Mục 2:** sửa guard đúng và tối thiểu — `dbHostIsLocalhost()` chuẩn hóa hostname bằng cách bỏ ngoặc vuông ngoài cùng nếu có (`"[::1]"` → `"::1"`), rồi so khớp chính xác như cũ (`localhost | 127.0.0.1 | ::1`); không đổi sang `endsWith` nên `localhost.evil.example` vẫn bị từ chối. Đọc trực tiếp code: WHATWG URL thật sự trả hostname `"[::1]"` có ngoặc cho IPv6 — lỗi chặn nhầm `::1` của guard cũ là lỗi thật, không phải giả định. Test mới (+36 dòng, 1 ca `it`) bao đủ 4 biến thể: 127.0.0.1 nối DB thật exit 0; `[::1]` nối DB thật exit 0; `localhost:5433` guard chấp nhận (exit ≠ 0 nhưng không "Từ chối chạy", lỗi "Can't reach database server"); `localhost.evil.example` bị từ chối trước khi chạm DB.
- **Mục 4:** đầu báo cáo ghi SHA live `caa9e11` + mốc đếm tại commit `0806725` (3 file code +67/−1), cộng báo cáo = 4 file — đúng một cách đếm duy nhất, không ghi mơ hồ "bản deploy mới".
- **Mục 3:** không làm, ghi rõ lý do trong báo cáo — khớp đặc tả ("chỉ làm nếu còn thời gian, không bắt buộc").

### 10.2. Battery độc lập trên cây cuối (commit `269be59`) — VERIFY_FULL_EXIT=0

Log `~/workspace/day34-pi-shots/pi-verify-full34.log` (bắt đầu ~12:41, xong ~12:59): typecheck PASS (10s), lint PASS (30s), unit PASS (65s), test-db PASS (141s), build PASS (78s), test-security PASS (38s), **e2e 164/164** (shop 31, checkout 16, admin 50, totp 13, quality 54; 742s; log `e2e/shots/e2e-2026-12-02T05-48-39.log`), DB đường chuẩn ĐÚNG. **Số unit/test-db xác nhận lại bằng 2 lần chạy riêng trên cùng cây cuối** (log của battery không in số đếm chi tiết; ghi rõ đây là 2 lần chạy khác nhau theo ghi nhận Ngày 33 của Claude): **unit 754/754** (fail 0), **test-db 302/302** (fail 0 — 301 cũ + 1 ca mới Ngày 34 mục 2). Lần chạy kiểm đếm này là lần chạy thứ hai, không phải battery — battery exit 0 đứng độc lập.
- **Tuân thủ quy tắc §8.1 trong chính lần kiểm này:** battery chạy nền; mình đọc log trực tiếp sau ~5 phút (12:47: lint PASS, unit PASS, test-db PASS, đang build) thay vì chờ handoff — không có handoff bị mất lần này.

### 10.3. test:head — TẤT CẢ ĐẠT

Log `~/workspace/day34-pi-shots/pi-test-head34.log` (server khởi động lại bằng `bash scripts/start-standalone.sh 3000`, PID 25126): PASS home, category-parent, product, news-list, static-faq, cart; 2 SKIP volatile (category-child, news-detail — 404 vì thiếu fixture, như mọi ngày).

### 10.4. Diễn tập guard của riêng Pi Em — đỏ/xanh đều đúng thiết kế

- **Xanh (log `pi-guard-green34c.log`):** chạy file test mới trực tiếp → **3/3 pass**.
- **Đỏ (log `pi-guard-red34b.log`):** tạm trả guard về dạng cũ (không chuẩn hóa ngoặc), chạy lại → **2 pass / 1 fail** — ca mới đỏ đúng thiết kế, fail tại assert `[::1]` (dòng 171, `1 !== 0`, `v6.status` là 1 thay vì 0). Khôi phục file từ bản sao, `git status` sạch, chạy lại → **xanh 3/3** (log `pi-guard-green34d.log`). Cả hai nửa của test (đỏ và xanh) đều đã được chứng minh nhạy với code hỏng.
- **VM thay giữa chừng (sự cố hạ tầng, không phải lỗi app):** lần thử đỏ đầu tiên (log `pi-guard-red34.log`) thất bại toàn bộ 3 ca vì Postgres chết — `Can't reach database server at localhost:5432` ở hook `before`; kiểm tra thì VM đã bị thay (postgresql-16 và Chrome biến mất, server local tắt). Dựng lại hạ tầng theo công thức: mirror cogentco đã không còn trong sources; `apt-get update` của replay (PID 830) chạy xong tự nó sau ~75s (41 list, lock rảnh — không cần kill); postgresql-16 đã được replay cài sẵn, chỉ cần `pg_ctlcluster 16 main start`; Chrome cài lại 158.0.8127.107; rebuild DB + migrate deploy + seed + recreate-test-data + reset `seo.allowIndexing=false` → đường chuẩn 21/3/4, `allowIndexing=false`, hai khóa sao lưu không tồn tại. Sau đó mới chạy lại đỏ/xanh ở trên.
- **Kiểm rò rỉ mật khẩu (team nêu ở mục "Hạ tầng / lỗi script"):** grep toàn bộ `~/workspace/day34-shots/` không thấy chuỗi `postgresql://` trong file/log nào — mật khẩu DB local chỉ xuất hiện trên stdout của lệnh kiểm phụ, không ghi vào file. Pi Em không lặp lại lỗi này (mọi URL biến thể trong lần diễn tập của mình đều xây trong test, không echo ra ngoài).

### 10.5. Chưa kiểm

1. **C — diễn tập khôi phục từ bản live đầu tiên** (chờ Phần F của Henry).
2. `npm audit` (proxy chặn 403 — Claude nhờ Henry chạy ở máy có mạng).
3. Hydration #418: không tái hiện (e2e quality 54/54).
4. **D — CI trên GitHub** (việc của Henry, chưa xong).
5. **Mục 3 — race khi xác nhận** (chưa làm, không bắt buộc).

### 10.6. Kết luận — sẵn sàng đẩy

Code đúng đặc tả; battery độc lập exit 0 trên cây cuối; test:head đạt; diễn tập guard đỏ/xanh của riêng Pi Em đều đúng thiết kế; DB về đường chuẩn. Đẩy + tag **v1.0-rc11**, live-check, rồi gửi Claude nghiệm thu.

### 10.7. Đẩy + tag + live-check (02/12 ~13:4x giờ VN)

- Đẩy: nhánh `rc11-push` từ remote main `caa9e11`, cherry-pick 4 commit (974afbf, 0806725, 269be59, b5ca9ff) → `39726de`; diff hai chấm nhánh vs local main = CHỈ `.github/workflows/ci.yml` (256 dòng xóa — file chỉ có ở local, không đẩy). Đẩy nhánh:main thành công; checkout main trước rồi mới xóa nhánh (không lặp lỗi Ngày 30 đứng trên nhánh rồi xóa).
- Tag **`v1.0-rc11` trên `39726de`**, đã đẩy; `git ls-remote` xác nhận remote main = tag = 39726de. Token truyền nguyên văn qua tham số `env` + askpass #189, không gán `GH_TOKEN=$(...)` trong lệnh (đúng quy tắc §8.2 mới); askpass đã xóa sau khi đẩy.
- Live-check trên bản deploy mới (deployment id `9k9hv-1796193670957`, đổi so với Ngày 33): smoke **22/22** (log `pi-smoke-live34.log`), go-live **6/6** (log `pi-golive-live34.log`), security-scan-live **24/24** (log `pi-security-live34.log`); trang chủ 200; cron live 503, health/backup live `{"ok":false}` (chưa có env Phần F, như dự kiến); lập chỉ mục vẫn TẮT.
