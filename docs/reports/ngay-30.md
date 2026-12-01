# Báo cáo Ngày 30 — Xác nhận không mở toang cửa

- Tag đích: `v1.0-rc7` (chưa đẩy — Pi Em kiểm độc lập trước, theo quy tắc không-đẩy-trước-khi-kiểm).
- Thứ tự: A → B → C → D → E → G; F không làm (Henry chưa xong Phần F — live vẫn chưa có env).
- Không migration, không dependency mới; lập chỉ mục và chuyển khoản vẫn TẮT.
- Base: remote main e520564 (= local 0cc9301 cùng cây, chỉ khác ci.yml local-only).

## Verdict Ngày 29 của Claude (01/12 ~17:02, chat mới 77069b99…)

**ĐÓNG Ngày 29, nhận v1.0-rc6**, kèm 1 lỗi phải sửa đầu Ngày 30: sau khi xác nhận, lần sao lưu kế tiếp không được bảo vệ — mốc chỉ tính bản tải lên sau lúc xác nhận nên bản mới tự làm mốc cho mình. Claude chạy thử bằng hàm thật: 20 bản tốt o100-p100, xác nhận 100/40, rồi mất dữ liệu về 0/0 → ngay lần đó held=false, mốc 0/0, xóa 7 bản; đến ngày 35 còn 3 bản tốt, ngày 120 còn 0. Không cần mở lại ngày (live chưa có env nên chưa thể phát sinh trạng thái giữ). Henry làm Phần F được, nhưng đừng bấm nút xác nhận trước rc7.

Cổng kiểm F: Claude KHÔNG áp dụng đề xuất trích metadata toàn tài liệu (làm cổng yếu đi) — dùng cách hẹp hơn: `head-snapshot.ts` gửi User-Agent Twitterbot (nằm trong htmlLimitedBots nên Next render chặn, metadata đủ trong `<head>`), giữ nguyên cách trích và so sánh; đồng ý cập nhật cart.html.

## A. Mốc sau xác nhận (bắt buộc) — XONG, test đỏ trước

- Khi xác nhận, lưu `{at, orders, products}` lấy từ số mới của trạng thái giữ (`backup.countsConfirmedAt` giờ là JSON, không còn là chuỗi thời điểm thô).
- Mốc = max từng chỉ số của (số đã xác nhận, các bản tải lên sau at) — số đã xác nhận là mốc sàn.
- Bản ghi thiếu, hỏng hoặc định dạng cũ (chỉ có thời điểm, như Ngày 29) → đọc ra null → mốc tính từ mọi bản, tức quay về giữ (phía an toàn).
- Form gửi kèm `hold.at`; trạng thái giữ đã đổi từ lúc admin mở trang → từ chối (`hold-changed`, route trả 409 + yêu cầu tải lại trang).
- Test: xác nhận 100/40 → bản kế 0/0 phải giữ, 0 xóa; bản kế 100/40 → dọn bình thường; xác nhận khi trạng thái đã đổi → 409 (kiểm ở tầng `confirmBackupCountsDrop`; route trả 409 theo đúng mã lý do — chưa kiểm qua HTTP vì cần mật khẩu quản trị thật để qua bước xác thực lại).
- Log đỏ: `~/workspace/day30-shots/red-retention30.log` (2 test unit đỏ) + `red-cron-db30.log` (file test DB lỗi import do hàm mới chưa có); xanh sau khi cài đặt (xem Battery).

## B. Không xóa cảnh báo giữ khi chưa xét được — XONG, test đỏ trước

- Trước đây `list()` lỗi thì `held=false` và `clearBackupHold()` vẫn chạy (xóa nhầm cảnh báo).
- Nay `uploadBackupToBlob` trả thêm `decided` (false khi `list()` lỗi); cron chỉ xóa trạng thái giữ khi đã có quyết định và quyết định là không giữ.
- Test: `list()` lỗi → backup vẫn ok (có `pruneWarning`), trạng thái giữ còn nguyên; `list()` ok + không giữ → trạng thái giữ bị xóa.

## C. Dấu vết bị ngắt không bị ghi đè mất — XONG, test đỏ trước

- Lần chạy mới đọc `lastAttempt` ngay đầu `runDailyJobs`: nếu lần trước `running` quá 10 phút thì lưu vào `backup.lastInterrupted` TRƯỚC khi bất kỳ lần ghi `lastAttempt` nào (skipped/running/ok/error) ghi đè.
- Trang Sao lưu hiện mục "Lần sao lưu bị ngắt gần nhất" (thời điểm, giờ VN) khi có `lastInterrupted`, kể cả khi lần chạy sau đã xong.
- Test: lần trước running 11 phút → chạy xong, `lastInterrupted` giữ đúng lần đó; running 5 phút hoặc lần trước ok → không ghi.

## D. Cổng `<head>` làm theo mục 2 của Claude — XONG

- `scripts/head-snapshot.ts` gửi `User-Agent: Twitterbot/1.0`; cách trích `<head>` và so sánh giữ nguyên.
- So sánh với UA bot TRƯỚC khi `--update`: chỉ `/cart` khác (đúng dự kiến); các trang khác PASS. Log: `~/workspace/day30-shots/test-head-bot-compare30.log`.
- Cập nhật baseline: chỉ `docs/baselines/head/cart.html` (+11 dòng: `<title>Giỏ hàng | Hoa Tươi Demo</title>`, `robots noindex`, og/twitter, icon). Lưu ý: lần `--update` đầu ghi đè cả 2 baseline volatile (`category-child.html`, `news-detail.html`) thành marker ABSENT vì trang 404 khi không có fixture — đã hoàn lại bằng `git checkout` ngay trong phiên, diff cuối chỉ còn cart.html.
- Đạt tiêu chí: **10 lần server ấm + 3 lần cold-start sạch đều PASS, không retry** (log `~/workspace/day30-shots/test-head-d30-runs.log`).

## E. Rà htmlLimitedBots — XONG

- Đối chiếu với mặc định của Next 15.5.29 (`node_modules/next/dist/shared/lib/router/utils/html-bots.js`): repo thiếu mẫu generic `[\w-]+-Google` (AdsBot-Google, Storebot-Google, …), `Google-[\w-]+` (Google-PageRenderer, Google-InspectionTool, …), `Yeti`, `googleweblight`. Đã bổ sung đủ (dùng đúng mẫu generic của mặc định, không rút gọn về tên cụ thể), giữ `Chrome-Lighthouse` (thêm chủ ý).
- Test mới `src/lib/html-limited-bots.test.ts` (đã thêm vào script `npm test`): đối chiếu trực tiếp với regex mặc định của Next trên 33 UA mẫu (bot phải khớp, trình duyệt thường + Googlebot phải không khớp) + kiểm giữ mẫu generic. Đã kiểm: regex cũ trượt 5/5 mẫu thiếu (AdsBot-Google, Google-PageRenderer, Storebot-Google, Yeti, googleweblight) nên test này bắt được lỗi thật.

## F. Diễn tập khôi phục từ bản live đầu tiên — CHƯA KIỂM

- Live vẫn chưa có env: `GET /api/cron/daily` → 503, `/api/health/backup` → `{"ok":false}` (kiểm 01/12 ~17:1x). Không chặn đóng ngày.

## G. Việc nhỏ — XONG

- Đầu báo cáo Ngày 29 thêm một dòng trỏ tới §10.7 (đã đẩy + tag v1.0-rc6 + live-check đạt).

## Diễn tập bắt buộc — "xác nhận rồi mất dữ liệu": ĐẠT

Script `~/workspace/day30-shots/rehearsal-confirm-data-loss30.log` (chạy `runDailyJobs` thật với DB scratch + Blob giả, 20 bản tốt o100-p100):

- Ngày 1 (100 đơn/40 SP — giảm hợp lệ từ 100 SP): held=true, xóa 0; admin xác nhận 100/40 (kèm hold.at).
- Ngày 2 (mất dữ liệu, 0 đơn/0 SP): **held=true, xóa 0** — 0 bản tốt bị xóa; trạng thái giữ mới ghi mốc 100 đơn/40 SP (số đã xác nhận).
- Ngày 3 (hồi 100 đơn/40 SP): held=false, xóa 9 — việc dọn chạy lại bình thường.

**Kiểm phân biệt (để chắc diễn tập bắt được lỗi thật):** chạy cùng kịch bản với `retention.ts` cũ (Ngày 29, lấy từ 0cc9301) → ngày 2 held=false, **xóa 8 bản** — đúng lỗi Claude mô tả (Claude đếm 7 vì kịch bản của ông khác 1 bản; bản chất giống nhau). Khôi phục code mới xong chạy lại: ĐẠT. Log cũ: `~/workspace/day30-shots/rehearsal-old-code30.log`.

**Lỗi script diễn tập, đã sửa và ghi lại:** bản nháp đầu của mock Blob ghi `uploadedAt: new Date()` lúc `list()` thay vì lúc `put()` — bản ngày 1 hiện như vừa tải ngày 2 nên mốc tính sai và che mất lỗi (diễn tập xanh giả). Đã sửa mock ghi thời điểm tải lên thật lúc `put()` rồi chạy lại cả hai chiều (mới/xanh, cũ/đỏ) như trên. Bài học (như Ngày 29 của Pi Em): khi diễn tập xanh, kiểm mock có trung thực với thời gian thật không.

## Battery — ĐẠT (verify:full exit 0)

- `verify:full` exit 0 (chạy 01/12 ~17:1x–17:3x, ~15 phút, log `~/workspace/day30-shots/verify-full30.log`): typecheck PASS, lint PASS, **unit 754/754** (749 cũ + 5 mới: retention 3 + html-limited-bots 2), **test-db 295/295** (286 cũ + 9 mới: A 4 + B 2 + C 3), build PASS, **test-security PASS (TẤT CẢ ĐẠT, gồm test:head với UA bot)**, **test:e2e 160/160** (shop 31, checkout 16, admin 46, totp 13, quality 54 — hydration #418 không tái hiện).
- DB sau battery về đường chuẩn: 21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`. Log e2e: `e2e/shots/e2e-2026-12-01T10-18-54.log`.
- Lưu ý: battery chạy trên cây cuối phần code (trước commit báo cáo này); commit báo cáo chỉ đổi file `.md` nên cây code được kiểm là đúng cây sẽ đẩy. Pi Em kiểm độc lập sẽ chạy lại battery trên cây cuối trước khi đẩy.

## Chưa kiểm (tổng hợp)

1. **F — diễn tập khôi phục từ bản live đầu tiên** (chờ Phần F của Henry).
2. **409 qua HTTP** (chỉ kiểm ở tầng hàm + rà code route; cần mật khẩu quản trị thật để qua bước xác thực lại — Pi Em kiểm độc lập có thể rà thêm).
3. `npm audit` (proxy chặn 403, ghi nguyên trạng — không đổi dependency).
4. Hydration #418: không tái hiện trong đợt này (e2e quality — xem battery).

## Commit local (chưa đẩy)

- `bf0b0b1` Ngày 30 A+B+C: mốc sau xác nhận lưu số (mốc sàn), không xóa cảnh báo khi chưa xét được, lưu lần bị ngắt trước khi ghi đè
- `379dbc9` Ngày 30 D: cổng `<head>` gửi User-Agent Twitterbot, giữ nguyên cách trích và so sánh
- `6b526ee` Ngày 30 E: rà htmlLimitedBots theo mặc định Next 15.5.29 (mẫu generic Google + Yeti + googleweblight), thêm test chống lệch
- `843f7d8` Ngày 30 D: cập nhật baseline cart.html (bot UA thấy đủ metadata: title + robots noindex)
- `236e4ea` Ngày 30 G: đầu báo cáo Ngày 29 thêm dòng trỏ tới §10.7 (đã đẩy + tag v1.0-rc6)

Thứ tự commit E trước D-baseline là do D cần build mới (config E) mới chạy kiểm được — code D (script UA) vẫn commit trước E, đúng thứ tự đặc tả.

## Hạ tầng (VM thay trong phiên)

- VM bị thay trước khi bắt đầu: Postgres + Chrome mất. Đã dựng lại theo công thức AGENTS.md (xóa mirror cogentco, `apt-get update` 20s, cài postgresql-16 + Chrome 158.0.8127.88, `pg_ctlcluster 16 main start`, `rebuild-flower-db.mjs`, migrate deploy + seed + recreate-test-data, `allowIndexing=false`, `start-standalone.sh 3000`). DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục.

## §10. Kiểm độc lập của Pi Em (01/12 ~17:29–17:53, trên cây cuối 3f0d039)

- **Rà code — đọc trực tiếp diff e520564..3f0d039, tất cả khớp đặc tả:**
  - A: `computeBaseline` gieo mốc từ `confirmedCounts` (số đã xác nhận làm mốc sàn) rồi mới max với các bản sau `at`; `getBackupCountsConfirmation()` trả null khi thiếu/hỏng/định dạng cũ (chuỗi ISO thô) → mốc tính từ mọi bản (quay về giữ); `confirmBackupCountsDrop(holdAt)` so `hold.at`, lệch → `hold-changed`, route trả 409 + yêu cầu tải lại trang; form gửi kèm `holdAt`.
  - B: `uploadBackupToBlob` trả thêm `decided` (false khi `list()` lỗi); cron chỉ `clearBackupHold()` khi `uploaded.decided` và không giữ — dòng `} else if (uploaded.decided) {` đúng vị trí.
  - C: đầu `runDailyJobs` đọc `lastAttempt` trước mọi lần ghi — `running` quá 10 phút thì lưu vào `backup.lastInterrupted` trước; trang Sao lưu hiện mục "Lần sao lưu bị ngắt gần nhất" (`data-testid="backup-last-interrupted"`, giờ VN).
  - D: `head-snapshot.ts` gửi `User-Agent: Twitterbot/1.0`; cách trích `<head>` và so sánh giữ nguyên; baseline chỉ đổi `cart.html` (+11 dòng: title, robots noindex, og/twitter, icon) — đúng yêu cầu của Claude.
  - E: `next.config.ts` bổ sung mẫu generic `[\w-]+-Google`, `Google-[\w-]+`, `Yeti`, `googleweblight`, giữ đủ danh sách cũ (Mediapartners-Google nằm trong `[\w-]+-Google`) + `Chrome-Lighthouse`; test đối chiếu regex mặc định Next 15.5.29.
  - G: đầu báo cáo Ngày 29 đã có dòng trỏ tới §10.7.
- **Kiểm claim team theo log gốc — ĐÚNG:** `verify-full30.log` (typecheck/lint/unit/test-db/build/test-security PASS, e2e 160/160); `rehearsal-confirm-data-loss30.log` (ngày 2 held=true, xóa 0); `rehearsal-old-code30.log` (ngày 2 held=false, xóa 8, assertion fail đúng thiết kế — chứng tỏ diễn tập bắt được lỗi); `red-retention30.log` (2 test A đỏ) + `red-cron-db30.log` (file test DB lỗi import); `test-head-d30-runs.log` (10 ấm + 3 lạnh đều PASS); `test-head-bot-compare30.log` (chỉ /cart khác, đúng dự kiến).
- **Battery riêng trên cây cuối — VERIFY_FULL_EXIT=0** (log `~/workspace/day30-pi-shots/pi-verify-full30.log`, ~15 phút): typecheck PASS, lint PASS, **unit 754/754**, **test-db 295/295**, build PASS, test-security PASS, **e2e 160/160** (shop 31, checkout 16, admin 46, totp 13, quality 54). DB về đường chuẩn sau battery.
- **test:head riêng — TẤT CẢ ĐẠT** (log `pi-test-head30.log`, server khởi lại bằng `start-standalone.sh 3000`): 6/6 PASS + 2 SKIP volatile; `/cart` nay PASS với UA bot (trước đây cổng mù metadata của /cart).
- **Diễn tập riêng — ĐẠT** (log `pi-rehearsal30.log`, kịch bản khác team: mốc 60/50, xác nhận 60/24, DB scratch + Blob giả, `runDailyJobs` thật): ngày 1 (60 đơn/24 SP) held=true, xóa 0; kiểm 409: xác nhận với `hold.at` cũ → `hold-changed`, với `hold.at` đúng → ok, bản ghi xác nhận {60, 24}; bản ghi xác nhận định dạng cũ (chuỗi ISO thô) và hỏng (JSON sai) → `getBackupCountsConfirmation()` = null, mốc tính từ mọi bản; ngày 2 (0/0 sau xác nhận) **held=true, xóa 0**, trạng thái giữ mới ghi mốc 60/24, `lastInterrupted` giữ đúng lần running 11 phút trước, `lastAttempt` là lần mới ok; ngày 3 (hồi 60/24) held=false, xóa 1 — dọn chạy lại; Phần B: `list()` lỗi → backup ok, trạng thái giữ còn nguyên; hồi 60/50 chạy ngày thường → không giữ, trạng thái giữ bị xóa.
- **Probe CDP trang Sao lưu — ĐẠT** (log `pi-probe30.log`, ảnh `pi-backup-page30.png`): mục "Lần sao lưu bị ngắt gần nhất" hiện đúng ("01/12/2026 17:35 (giờ VN) — lần sao lưu bắt đầu lúc đó mà quá 10 phút vẫn chưa xong…"), mục giữ + form xác nhận đều hiện. Dọn sạch sau probe: 0 dòng settings còn lại, 0 phiên admin.
- **Tên file sao lưu — ĐÚNG** (log `pi-filename30.log`): `backup-20261201-104619-o3-p21-6d9688e1c8922b89411f412b46d0ba4c.bin`, khớp mẫu `backup-<stamp>-o<orders>-p<products>-<32 hex>.bin`, rowCounts 3 đơn / 21 SP (DB app đường chuẩn).
- **Lỗi script của Pi Em, đã sửa, không phải lỗi app:** (1) `seedData` dùng `Category.isActive` — trường này không tồn tại trong schema (chỉ `name`/`slug`); (2) chạy script `.mts` bằng `node` thường → `ERR_MODULE_NOT_FOUND` (cần `tsx` để giải alias `@/`). Cả hai đã sửa rồi chạy lại: ĐẠT.
- **Chưa kiểm (giữ nguyên từ báo cáo team):** F (diễn tập khôi phục từ bản live đầu tiên — chờ Phần F); **409 qua HTTP** (chỉ kiểm ở tầng hàm + rà code route; cần mật khẩu quản trị thật để qua bước xác thực lại — Pi Em cũng không qua được bước này); `npm audit` (proxy chặn 403); hydration #418 (không tái hiện).
- **Kết luận:** Ngày 30 đạt — lỗ "xác nhận rồi mất dữ liệu" đã đóng (diễn tập độc lập với số khác team cũng giữ), B và C đã kiểm cả dữ liệu lẫn giao diện, D đạt tiêu chí 10 ấm + 3 lạnh. Đủ điều kiện đẩy + tag v1.0-rc7.

## §10.7. Đẩy + tag + live-check (01/12 ~18:0x)

- Đã đẩy: remote main `88c0705`, **tag `v1.0-rc7` trên `88c0705`** (ls-remote đã xác minh); local main `fc57acf` (cùng cây + ci.yml local-only). Askpass #178 đã xóa. Lưu ý: lần đẩy đầu lệnh `git branch -D rc7-push` lỗi vì đang đứng trên nhánh đó — lệnh dừng ngay sau khi đẩy main thành công, tag chưa tạo; đã checkout main rồi xóa nhánh + tạo/đẩy tag sau, không ảnh hưởng gì.
- Live-check trên deployment mới: **smoke 22/22**, **go-live 6/6**, **security 24/24** (log `~/workspace/day30-pi-shots/pi-smoke-live30.log`, `pi-golive-live30.log`, `pi-security-live30.log`); cron live 503, health/backup live `{"ok":false}` (chưa có env — đúng kỳ vọng); indexing vẫn TẮT (robots.txt Disallow: /).
