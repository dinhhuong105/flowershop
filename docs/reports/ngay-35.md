# Báo cáo Ngày 35 — race khi xác nhận (CAS) + 2 ca test biên guard localhost

- live = `29853b5`, tag = `39726de`, khác nhau chỉ ở docs/reports (xem mục "SHA deploy" dưới — đã xác minh, không đoán).
- Tag đích: `v1.0-rc12` (có đổi code — Nhánh 2 sửa `src/lib/backup/cron.ts`).
- Thứ tự: Nhánh 1 (kiểm điều kiện live) → Nhánh 2 (race) → Nhánh 3 (test guard, tùy chọn) → battery.
- Không migration, không dependency mới; lập chỉ mục và chuyển khoản vẫn TẮT.
- Base: remote main 29853b5 (= local 765c5f9 cùng cây, chỉ khác ci.yml local-only).
- Cách đếm file đổi trong báo cáo này (MỘT cách duy nhất): mọi file đổi so với remote main 29853b5, KHÔNG tính `.github/workflows/ci.yml` (chỉ có ở local, không đẩy). Mốc đếm: tại commit `6f080d4` (trước báo cáo này) = **3 file code, +131/−32**; cộng file báo cáo này thành **4 file** (tại commit báo cáo, xem mục "Commit local").

## Verdict Ngày 34 của Claude (02/12 ~13:43, chat mới 8b4481fb-2409-4f71-97ae-082a8a4e94a7)

**Ngày 34 ĐÓNG trên v1.0-rc11 (tag 39726de).** Claude nghiệm thu trên báo cáo và log (không truy cập repo, không chạy lại battery). Lý do đóng: mục 2 làm đúng quy trình (đọc code trước, test đỏ trước 2 pass / 1 fail đúng assert [::1], sửa tối thiểu, xanh 3/3; `localhost.evil.example` vẫn bị từ chối vì giữ so khớp chính xác); mục 1 đúng đặc tả (§8.1 áp dụng ngay trong phiên, §8.2 tuân thủ khi đẩy); battery exit 0, e2e 164/164, test:head đạt; live-check smoke 22/22, go-live 6/6, security 24/24; mục 3 từ chối làm là đúng (sửa race cần transaction/khóa dòng, nên là việc riêng). Hai điểm cần làm rõ trong báo cáo Ngày 35 (đã làm, xem dưới): (1) dòng cố định "live = X, tag = Y, khác nhau chỉ ở docs/reports" với SHA deploy thực tế; (2) đọc DATABASE_URL bằng lệnh che mật khẩu từ nay về sau.

## SHA deploy — live = 29853b5, tag = 39726de, khác nhau chỉ ở docs/reports

- Tag `39726de` commit lúc 06:40:06 UTC (13:40:06 VN); remote main `29853b5` commit lúc 06:41:18 UTC (13:41:18 VN). `git diff 39726de..29853b5` = **1 file, `docs/reports/ngay-34.md`, +6 dòng** (nội dung §10.7 đẩy + tag + live-check).
- Deployment `9k9hv-1796193670957` (live-check Ngày 34): timestamp trong id = 1796193670 = 06:41:10 UTC (13:41:10 VN) — 64 giây sau commit tag (06:40:06), 8 giây TRƯỚC khi commit 29853b5 tồn tại (06:41:18) → deployment này build từ `39726de` (tag).
- Deployment hiện tại trên live (đọc từ header `X-Vercel-Id` lúc 02/12 ~13:45 VN): `x6r68-1796193909418` — timestamp 1796193909 = 06:45:09 UTC (13:45:09 VN), ~4 phút sau lần đẩy 29853b5; giữa hai deployment chỉ có đúng một lần đẩy lên main (29853b5), và `git ls-remote` xác nhận remote main vẫn là 29853b5 → deployment hiện tại build từ `29853b5`.
- Kết luận: **live = 29853b5, tag = 39726de, khác nhau chỉ ở docs/reports** (1 file, +6 dòng). Cơ sở kết luận: thời điểm commit (git log), timestamp trong deployment id, diff tag..main, header X-Vercel-Id hiện tại — không đoán.
- Lưu ý về giờ: zoneinfo trên VM hỏng (`TZ='Asia/Saigon' date` không đổi sang +07) nên mọi đổi giờ trên đều cộng tay 7h từ UTC (theo quy tắc trong `~/AGENTS.md`).

## Nhánh 1 — kiểm điều kiện trước (02/12 ~13:44 giờ VN)

- `GET /api/cron/daily` trên live → lần đầu curl trả `000` (lỗi kết nối thoáng qua, không phải mã HTTP); kiểm lại ngay → **503** (2,5s). `/api/health/backup` → `{"ok":false}`. Trang chủ 200. Henry chưa xong Phần F → điều kiện Nhánh 1 chưa đạt → đi **Nhánh 2**, diễn tập khôi phục từ bản live (C) giữ **CHƯA KIỂM**, không giả lập, không chặn đóng ngày.
- Deployment id lúc kiểm: `x6r68-1796193909418` (xem mục SHA deploy trên).

## Nhánh 2 — race khi xác nhận — XONG, test đỏ trước, đỏ ổn định 20/20 → xanh 20/20

- **Đọc code trước khi làm (`src/lib/backup/cron.ts`, `confirmBackupCountsDrop`):** đọc trạng thái giữ → so `holdAt` → ghi mốc xác nhận (upsert) → xóa trạng thái giữ → ghi audit. Hai yêu cầu đồng thời đều đọc được trạng thái giữ trước khi bên nào xóa → cả hai đều ok:true, 2 dòng audit — đó chính là race (mức thấp số 5 của Ngày 31). Không cần SELECT … FOR UPDATE: dùng compare-and-set là đủ, thay đổi nhỏ hơn đúng như đặc tả ưu tiên.
- **Test đỏ trước** (thêm 1 ca `it` vào `src/lib/backup/cron.db.test.ts`, trong describe mới "Ngày 35 — race khi xác nhận"): gieo trực tiếp một trạng thái giữ (100/40), gọi `Promise.all([confirm(hold.at), confirm(hold.at)])`, khẳng định: đúng 1 ok:true; trạng thái giữ đã xóa; có mốc xác nhận 100/40; đúng 1 dòng audit "đã xác nhận" (đếm trước/sau trong chính ca test).
  - Lần chạy đầu: đỏ đúng thiết kế — `2 !== 1` (log `~/workspace/day35-shots/red-race35-first.log`, 0 pass / 1 fail).
  - **Đỏ ổn định: chạy lặp 20 lần → pass=0 fail=20, tất cả đều `2 !== 1`** (log tóm tắt `~/workspace/day35-shots/red-race35-20x.txt`; 20 log lẻ lưu tại `~/workspace/day35-shots/red-race35-20x/`). Race tái hiện tất định, không phải flake.
- **Sửa** (`src/lib/backup/cron.ts`): tách helper `parseBackupHold(value)` dùng chung cho `getBackupHold` và hàm xác nhận (không đổi hành vi đọc); viết lại `confirmBackupCountsDrop` thành một transaction nhỏ (3 câu lệnh): đọc lại trạng thái giữ trong transaction → kiểm tra holdAt như cũ → **compare-and-set: `deleteMany({ where: { key: BACKUP_HOLD_KEY, value: row.value } })`** — chỉ xóa khi giá trị vẫn đúng bản đã đọc; `count === 0` (bên kia đã xác nhận trước) → trả `hold-changed` (route trả 409, admin tải lại trang); xóa được mới ghi mốc xác nhận + audit. Hai yêu cầu đồng thời → chỉ một xóa được. Dùng đúng chuỗi `row.value` đã đọc làm điều kiện CAS (không stringify lại) nên không sợ lệch thứ tự khóa JSON. Trường hợp hỏng không thuộc race: trạng thái giữ hỏng → `no-hold` như cũ; mất mốc xác nhận → mốc tính từ mọi bản (quay về giữ, phía an toàn) như cũ.
  - Không dùng transaction lớn: toàn bộ việc xác nhận chỉ có 3 câu lệnh trong transaction này, và điều kiện xóa là CAS chứ không phải khóa toàn bảng.
- **Xanh sau khi sửa:** lần đầu exit 0 (log `~/workspace/day35-shots/green-race35-first.log`); **chạy lặp 20 lần → pass=20 fail=0** (log tóm tắt `~/workspace/day35-shots/green-race35-20x.txt`; 20 log lẻ lưu tại `~/workspace/day35-shots/green-race35-20x/`). Các ca test cũ về xác nhận (Ngày 30/31: holdAt thiếu/rỗng/sai kiểu/lệch → hold-changed; không giữ → no-hold) vẫn xanh trong battery đầy đủ dưới đây — không đổi hành vi đơn lẻ.

## Nhánh 3 — test guard 2 biến thể IPv6 — XONG (chỉ thêm test, không đổi code guard)

- Thêm 1 ca `it` vào `e2e/lib/e2e-db.db.test.ts` (describe "e2e-db: dọn trạng thái sao lưu", sau ca Ngày 34, +22 dòng):
  - `[0:0:0:0:0:0:0:1]` → WHATWG chuẩn hóa về `[::1]` → guard phải **chấp nhận**: nối DB thật, baseline trả JSON, exit 0.
  - `[::ffff:127.0.0.1]` → dạng IPv6 ánh xạ IPv4 — về mặt ngữ nghĩa là 127.0.0.1, nhưng guard **CỐ Ý từ chối** (bảo thủ: chỉ chấp nhận đúng 3 dạng localhost đã liệt kê, không suy diễn thêm); lệnh bị từ chối trước khi chạm DB.
- Xanh ngay lần đầu (log `~/workspace/day35-shots/green-guard35-first.log`, exit 0) — đúng như dự kiến vì code guard Ngày 34 đã chuẩn hóa ngoặc và giữ so khớp chính xác, không cần sửa.
- **Chứng minh test nhạy (đỏ trước theo nghĩa kiểm độ nhạy):** tạm trả guard về dạng cũ (chưa chuẩn hóa ngoặc) → ca mới đỏ `1 !== 0` ở assert `[0:0:0:0:0:0:0:1]` (log `~/workspace/day35-shots/red-guard35.log`, 0 pass / 1 fail); khôi phục guard → xanh lại (log `~/workspace/day35-shots/green-guard35.log`, exit 0). `git status` sạch sau khi khôi phục.
- Nhánh 3 không đẩy tag đi xa thêm: tag rc12 đã cần vì Nhánh 2 đổi code; Nhánh 3 chỉ thêm test.

## C. Diễn tập khôi phục từ bản live đầu tiên — CHƯA KIỂM

- Điều kiện chưa đạt (kiểm 02/12 ~13:44: cron 503, health/backup `{"ok":false}`). Henry chưa xong Phần F → giữ **CHƯA KIỂM**, không giả lập, không chặn đóng ngày.

## D. CI trên GitHub + npm audit — việc của Henry, ghi lại

- Thêm `.github/workflows/ci.yml` qua giao diện web GitHub hoặc token có quyền workflow (chưa xong).
- `npm audit`: không chạy lại trong phiên này (proxy chặn 403 như các ngày trước); Claude đã nhờ Henry chạy ở máy có mạng và gửi kết quả. Không đổi dependency trong ngày này.

## Battery — ĐẠT (verify:full exit 0)

- `verify:full` exit 0 (log `~/workspace/day35-shots/verify-full35.log`, ~18 phút): typecheck PASS (6s), lint PASS (13s), **unit 754/754** (fail 0, per `/tmp/verify-unit.log`), **test-db 304/304** (fail 0, per `/tmp/verify-test-db.log` — 302 cũ + 1 ca race Nhánh 2 + 1 ca guard Nhánh 3), build PASS (80s), **test-security PASS** (35s), **test:e2e 164/164** (shop 31, checkout 16, admin 50, totp 13, quality 54 — hydration #418 không tái hiện), DB đường chuẩn ĐÚNG. Dòng cảnh báo skip-build xuất hiện đúng một lần (bước e2e của verify:full, `E2E_SKIP_BUILD=1`).
- `test:head` riêng: **TẤT CẢ ĐẠT** (server khởi động lại bằng `scripts/start-standalone.sh 3000`, PID 39293; log `~/workspace/day35-shots/test-head35.log`): PASS home, category-parent, product, news-list, static-faq, cart; 2 SKIP volatile (category-child, news-detail — 404 vì thiếu fixture, như mọi ngày).
- DB sau battery về đường chuẩn: 21 SP / 3 đơn / 4 danh mục, `allowIndexing=false` (xem mục Hạ tầng: test-db lật thành true, đã đặt lại), hai khóa sao lưu không tồn tại.
- Tuân thủ quy tắc §8.1 trong chính phiên này: battery chạy nền ~18 phút; team không chờ handoff thụ động mà đọc log trực tiếp sau mỗi ~5 phút (kiểm bằng `tail` + `pgrep`) cho tới khi thấy `VERIFY_FULL_EXIT=0`. Không có VM thay trong phiên này; log `/tmp` còn nguyên nên số unit/test-db lấy đúng từ log của battery (không cần chạy lại riêng như Ngày 33).

## Hạ tầng / lỗi script

- Không có VM thay trong phiên này; hạ tầng (Postgres + Chrome 158.0.8127.107 + server local) còn nguyên từ phiên Ngày 34, không cần dựng lại.
- Đầu phiên, `seo.allowIndexing` trong DB local đang là `"true"` (test-db của phiên trước lật, chưa đặt lại) — đã đặt lại `"false"` bằng script Prisma trước khi làm việc và kiểm lại sau battery.
- **Mật khẩu DB local:** một lệnh kiểm phụ đọc `.env` bằng `node -e` đã lỗi `Invalid URL` (giá trị DATABASE_URL trong `.env` có dấu ngoặc kép bao quanh) và thông báo lỗi của Node có in URL nguyên văn ra stdout của lệnh. **Mật khẩu đó KHÔNG được ghi vào bất kỳ file, log hay báo cáo nào** — chỉ nêu sự việc ở đây để Pi Em biết. Từ đây về sau mọi lệnh đọc DATABASE_URL đều chỉ in host/port/tên DB đã che (theo yêu cầu của Claude ở verdict Ngày 34); trong phiên này các lệnh kiểm sau đó đều dùng script Prisma chỉ in số đếm, không in URL.
- **Số dòng audit cuối phiên:** `settingsAudit` tổng 111 dòng, trong đó 2 dòng khóa `backup:counts-confirmed` (1 dòng của battery lúc 13:56 VN + 1 dòng của một lần chạy kiểm chứng sau battery). Lý do số này nhỏ dù team đã chạy ca race ~40 lần trực tiếp: `src/lib/settings.db.test.ts:43` có `deleteMany({})` xóa TOÀN BỘ bảng audit — file này chạy trong `test:db` TRƯỚC `cron.db.test.ts`, nên mỗi lần battery chạy test-db là bảng audit bị xóa sạch rồi các ca test sau ghi lại. Đây là hành vi có sẵn của suite (không phải lỗi của Ngày 35, không sửa trong ngày này). Ca test race đếm audit trước/sau trong chính lần chạy nên không bị ảnh hưởng bởi việc xóa này; DB cuối phiên vẫn đúng đường chuẩn.

## Chưa kiểm (tổng hợp)

1. **C** — diễn tập khôi phục từ bản live đầu tiên (chờ Phần F của Henry).
2. `npm audit` — không chạy lại (proxy chặn 403; Claude nhờ Henry chạy ở máy có mạng).
3. Hydration #418 — không tái hiện.
4. **D** — CI trên GitHub (việc của Henry, chưa xong).

## Commit local (chưa đẩy)

- `58d7b04` — Ngày 35 Nhánh 2: chống race khi xác nhận bằng compare-and-set (test đỏ 20/20 → xanh 20/20).
- `6f080d4` — Ngày 35 Nhánh 3: test guard `[0:0:0:0:0:0:0:1]` chấp nhận, `[::ffff:127.0.0.1]` từ chối (chỉ thêm test, không đổi code guard).
- Diff vs remote main 29853b5 (không tính ci.yml): **3 file code, +131/−32** — `src/lib/backup/cron.ts`, `src/lib/backup/cron.db.test.ts`, `e2e/lib/e2e-db.db.test.ts`. Cộng file báo cáo này thành **4 file**. Không migration, không dependency mới, package-lock không đổi. Working tree sạch sau khi commit báo cáo, không còn `.pi-tmp/`.

## §10. Kiểm độc lập của Pi Em — ĐẠT, sẵn sàng đẩy

### §10.1. Rà code — khớp đặc tả

- Đọc trực tiếp diff 3 file code. **Nhánh 2:** `deleteMany({ where: { key: BACKUP_HOLD_KEY, value: row.value } })` là CAS đúng nghĩa — ở mức Read Committed, câu DELETE đơn lẻ là nguyên tử: hai yêu cầu đồng thời chỉ một bên xóa được (count 1), bên còn lại count 0 → `hold-changed` → route 409. Transaction chỉ gom 3 câu lệnh (đọc lại trạng thái giữ → CAS → ghi mốc xác nhận + audit) sau khi đã chiếm giữ thành công; không khóa bảng. Dùng đúng chuỗi `row.value` đã đọc làm điều kiện (không stringify lại) nên không lệch thứ tự khóa JSON. Trạng thái giữ hỏng → `no-hold` như cũ; mất mốc xác nhận → mốc tính từ mọi bản (quay về giữ, phía an toàn) như cũ. `clearBackupHold` (xóa vô điều kiện, dùng ở nơi khác) không đụng tới. Kiểu trả về không đổi.
- **Test race:** thiết kế đúng — gieo trạng thái giữ trực tiếp, `Promise.all` hai lần xác nhận cùng holdAt, khẳng định đúng 1 ok:true + trạng thái giữ đã xóa + mốc xác nhận {100,40} + audit tăng đúng 1.
- **Nhánh 3:** test đúng — `[0:0:0:0:0:0:0:1]` được WHATWG chuẩn hóa về `[::1]` nên guard chấp nhận; `[::ffff:127.0.0.1]` bị từ chối có chủ ý (bảo thủ), đã ghi chú trong test.

### §10.2. Battery riêng — VERIFY_FULL_EXIT=0 (nhưng tín hiệu báo xong bị mất + VM thay giữa chừng)

- Battery riêng chạy trên cây cuối `68490e6` (log `~/workspace/day35-pi-shots/pi-verify-full35.log`, bắt đầu ~14:08 VN): typecheck PASS (6s), lint PASS (14s), unit PASS (30s), test-db PASS (111s), build PASS (86s), test-security PASS (72s), **e2e 164/164** (shop 31, checkout 16, admin 50, totp 13, quality 54; hydration #418 không tái hiện), DB đường chuẩn ĐÚNG. **VERIFY_FULL_EXIT=0.**
- **Lỗi quy trình của Pi Em (nhận lỗi, lần thứ ba sau Ngày 28 và Ngày 33):** battery kết thúc ~14:26 VN nhưng tín hiệu báo xong không tới; mình ngồi chờ thay vì đọc log theo §8.1. Henry hỏi lúc 14:49 "sao không thấy bạn làm việc vậy?" mới phát hiện. Trong lúc đó VM bị thay: Chrome mất, Postgres là cluster mới (mật khẩu role `hoa` không khớp → server local lỗi auth, không khởi động được).
- **Dựng lại hạ tầng theo công thức:** cogentco đã sạch, apt lists đủ 41 file, lock trống, postgresql-16 16.15 đã có sẵn do replay cài; cài lại Chrome 158.0.8127.107; `rebuild-flower-db.mjs` + `prisma migrate deploy` + `npm run db:seed` + `recreate-test-data.ts`; đặt lại `seo.allowIndexing=false`. Baseline xác nhận lại: 21 SP / 3 đơn / 4 danh mục, hai khóa sao lưu không tồn tại.
- **Số unit/test-db chính xác — chạy lại RIÊNG trên cùng cây `68490e6` sau khi dựng lại hạ tầng** (log `/tmp` của battery mất theo VM; theo ghi chú của Claude ở Ngày 33, phải nêu rõ đây là các lần chạy riêng, không phải log của battery): **unit 754/754** (fail 0), **test-db 304/304** (fail 0 = 302 cũ + 1 race + 1 guard), cả hai exit 0. Không có thay đổi code nào giữa battery và hai lần chạy này.
- Đính chính một câu trong mục Battery của team: "Không có VM thay trong phiên này" đúng với phiên làm việc của team (battery của team chạy xong trước khi VM thay); VM thay xảy ra trong phiên kiểm độc lập của Pi Em, sau battery của team và của Pi Em.

### §10.3. test:head riêng — TẤT CẢ ĐẠT

- Server khởi động lại bằng `scripts/start-standalone.sh 3000` (PID 7530; log `~/workspace/day35-pi-shots/pi-start-server35.log`): 6 PASS (home, category-parent, product, news-list, static-faq, cart) + 2 SKIP volatile (category-child, news-detail — 404 vì thiếu fixture, như mọi ngày). Log `~/workspace/day35-pi-shots/pi-test-head35.log`.

### §10.4. Diễn tập riêng — race đỏ/xanh + guard xanh

- **Race, chiều xanh:** chạy trực tiếp ca test race mới → xanh, exit 0 (log `~/workspace/day35-pi-shots/pi-race-green35.log`); sau test, cả `backup.hold` và `backup.countsConfirmedAt` đều không còn (test tự dọn).
- **Race, chiều đỏ (kiểm độ nhạy):** khôi phục file `cron.ts` CŨ từ 29853b5 (`git show`) → ca test race **5/5 fail, tất cả `2 !== 1`**; khôi phục lại file đã sửa từ bản sao `/tmp`, `git status` sạch, chạy lại → xanh, exit 0 (log `~/workspace/day35-pi-shots/pi-race-green35b.log`). Cả hai chiều đều đã chứng minh.
- **Guard Nhánh 3:** chạy trực tiếp ca test mới → xanh, exit 0 (log `~/workspace/day35-pi-shots/pi-guard-green35.log`).

### §10.5. Chưa kiểm (Pi Em xác nhận lại)

1. **C** — diễn tập khôi phục từ bản live đầu tiên (chờ Phần F của Henry).
2. `npm audit` — không chạy lại (proxy chặn 403; Claude nhờ Henry chạy ở máy có mạng).
3. Hydration #418 — không tái hiện trong battery này.
4. **D** — CI trên GitHub (việc của Henry, chưa xong).

### §10.6. Kết luận

Ngày 35 làm đúng đặc tả: race tái hiện tất định 20/20 rồi sửa bằng CAS (xanh 20/20), test guard 2 biến thể IPv6 đúng như đặc tả, battery riêng exit 0, test:head đạt, diễn tập đỏ/xanh của Pi Em đều qua. **Sẵn sàng đẩy + tag v1.0-rc12.**

### §10.7. Đã đẩy + tag + live-check đạt (02/12 ~15:1x giờ VN)

- Đẩy: branch `rc12-push` từ remote main 29853b5, cherry-pick 4 commit (58d7b04, 6f080d4, 68490e6, 91504ec) → **bc75058**; diff hai điểm vs local main chỉ có ci.yml (local-only, không đẩy). **Remote main = bc75058, tag `v1.0-rc12` trên bc75058** (ls-remote xác nhận main = tag). Askpass #191 đã xóa sau khi đẩy.
- Live-check trên deployment mới `68lp6-1796198216720`: home 200; smoke **22/22** (log `pi-smoke-live35.log`), go-live **6/6** (log `pi-golive-live35.log`), security **24/24** (log `pi-security-live35.log`); cron live 503, health/backup `{"ok":false}` (chưa có env Phần F, như dự kiến); lập chỉ mục vẫn TẮT.
