# Báo cáo Ngày 41 — chặn lộ settings ra client (tag v1.0-rc14), SHA vào /api/health, battery fail sớm khi DB sập, đính chính "bằng chứng sống"

- Base: v1.0-rc13 (tag `dcd1373`), remote main `13c47cf` (sau Ngày 40; `dcd1373` là remote main TRƯỚC Ngày 40 — mốc so sánh số đếm file của Ngày 40).
- Tag đích: **v1.0-rc14** (Ngày 41 đổi code sản xuất `src/lib/settings.ts`, `src/app/layout.tsx`, `src/components/layout/Header.tsx`, `src/components/layout/MobileMenu.tsx`, `src/app/api/health/route.ts`; không migration, không dependency mới, không bật lập chỉ mục, không bật chuyển khoản).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM ngày thứ bảy liên tiếp vì Henry chưa xong Phần F và chưa quyết định (xem mục A). Production hiện chưa có bản sao lưu nào chạy được. Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.

## Trạng thái A — CHƯA KIỂM, ngày thứ bảy (Henry) — "chưa quyết định"

- Kiểm đầu phiên 03/12 ~05:57–05:58 giờ VN: live `GET /api/cron/daily` → **503**, `/api/health/backup` → **503** `{"ok":false}`, home 200.
- Kiểm lại cuối phiên 03/12 ~06:50 giờ VN: live `GET /api/cron/daily` → **503**, `/api/health/backup` → `{"ok":false}`, home 200.
- Đây là **ngày thứ bảy liên tiếp** mục này trì hoãn (Ngày 35, 36, 37, 38, 39, 40, 41). Henry chưa trả lời về hai lựa chọn của đặc tả Ngày 40/41 — (1) làm Phần F kèm ngày giờ dự kiến, hoặc (2) chấp nhận rủi ro bằng văn bản, có ngày hết hạn — ghi rõ **"chưa quyết định"**, không coi im lặng là chấp nhận rủi ro (theo đặc tả). Lựa chọn (2) chỉ ghi nhận rủi ro, không biến A thành ĐÃ KIỂM. **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 41. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Vì A chưa xong nên **không chạy được** `restore-drill.sh` với bản live đầu tiên (chưa có bản live nào) — đây là kết quả kiểm thứ ba theo đặc tả, không phải thiếu sót của team.
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37). Nếu Henry chọn chấp nhận rủi ro bằng văn bản thì ghi nguyên văn lựa chọn + ngày hết hạn vào báo cáo ngày đó.

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### 1. Chặn lộ settings ra client — ĐÃ KIỂM (ưu tiên cao nhất)

- Khảo sát trước khi sửa (file `~/workspace/day41-shots/audit-settings-to-client.md`, chỉ khảo sát, không sửa code): `ShopSettings` có 28 trường (general 4, contact 9, bank 5, telegram 2, seo 5, notify 3). Rà toàn `src/` — chỉ có **1 đường lộ toàn bộ object** ra client công khai: `src/app/layout.tsx:149` → props `settings={settings}` vào `Header` (`"use client"`) → `Header.tsx:291` truyền tiếp vào `MobileMenu` (`"use client"`) — Next serialize toàn bộ 28 trường vào RSC flight payload của **mọi trang shop**. Mọi đường khác đã lọc (xem bảng đường × trường trong file khảo sát, 24 đường): `generateMetadata` + JSON-LD (7 trường SEO/liên hệ), `FloatingContact`/`TopBar` (props vô hướng), checkout chỉ truyền boolean `bankConfigured` vào `CheckoutForm`, FAQ/policy chỉ dùng boolean, trang đơn hàng render thông tin ngân hàng thành HTML có chủ đích (khách cần STK để chuyển khoản; `BankTransferBox` là RSC). Không có API route nào trả settings; `/api/health` và `/api/health/backup` chỉ trả `{"ok":...}`; `robots.ts` chỉ dùng `allowIndexing`; `sitemap.ts` không dùng settings. SMTP (`SMTP_URL`, `EMAIL_FROM`) và token Telegram bot chỉ ở biến môi trường, KHÔNG có trong `ShopSettings`/DB.
- Live trước đẩy (file `~/workspace/day41-shots/live-baseline41.md`, lấy lúc ~05:57–05:58 giờ VN): trang chủ `/` HTTP 200, 121.292 byte; **cả 28/28 tên trường đều có mặt trong HTML** (27/28 nằm trong chunk RSC flight `self.__next_f`). 10 trường nội bộ đang lộ, mỗi trường đúng 1 lần: `bankCode`, `accountNumber`, `accountName`, `transferNoteTemplate`, `bankEnabled`, `telegramChatId`, `telegramEnabled`, `notifyEnabled`, `notifyOwnerEmail`, `notifySendCustomerConfirmation`. Chỉ ghi TÊN trường, không chép giá trị thật vào báo cáo hay file khảo sát.
- Sửa: `src/lib/settings.ts` thêm kiểu `PublicSettings` = `Pick<ShopSettings, "siteName" | "logo" | "hotline" | "zalo" | "openHours" | "topBarNote">` + `PUBLIC_SETTINGS_FIELDS` + `toPublicSettings(settings)` pick tường minh từng trường (allowlist, không dùng danh sách loại trừ), kèm comment giải thích từng nhóm bị bỏ. So với đề xuất 19 mục trong khảo sát §4, đã **BỎ 13 mục, có lý do ghi trong comment code**: `slogan`, `email`, `address`, `facebook`, `instagram`, `tiktok` — chỉ Footer (RSC) render thành HTML phía server, không có client component nào dùng; `favicon`, `titleTemplate`, `defaultDescription`, `defaultOgImage`, `metaKeywords` — chỉ `generateMetadata()` phía server dùng; `allowIndexing` — chỉ phía server (metadata `robots: noindex` + `robots.ts`); `bankConfigured` — KHÔNG thêm (CheckoutForm đã nhận boolean này riêng từ trang checkout; Header/MobileMenu không cần, tránh trùng lặp vô ích). 10 trường nội bộ không bao giờ vào PublicSettings.
- `src/app/layout.tsx:149`: `settings={settings}` → `settings={toPublicSettings(settings)}` vào `Header`. `Header.tsx` + `MobileMenu.tsx`: đổi kiểu props `ShopSettings` → `PublicSettings` (Header truyền tiếp object đã lọc vào MobileMenu). Footer là RSC nên giữ nguyên object đầy đủ phía server; `generateMetadata()`/JSON-LD giữ nguyên object đầy đủ (server-side). Đường 13 (trang đơn hàng) **giữ nguyên có chủ đích, KHÔNG đổi** — `git diff` trên `src/app/order/` + `src/components/order/` = 0 dòng; STK chỉ render khi đơn đó là chuyển khoản + chưa trả + ngân hàng đã cấu hình. Kiểm chứng local: đơn mẫu BANK_TRANSFER/UNPAID có `bankConfigured(local): false` nên `showBankBox: false` (đúng điều kiện cũ, không phải hồi quy).
- Red-first — unit (a)+(b): test dùng marker giả cho từng trường nội bộ + assert `Object.keys ⊆ allowlist` + trường mới giả không lọt. **Đỏ** (code cũ, log `red-unit-settings41.log`): exit=1, 5/5 subtests mới fail (29 pass, 5 fail). **Xanh** (sau sửa, log `green-unit-settings41.log`): 34/34 pass. Thêm 5 test mới trong `src/lib/settings.test.ts` (111 dòng).
- Red-first — HTTP (c): script standalone `check-home-no-internal41.mjs` + seed/restore `seed-markers41.ts` (seed marker vào DB local rồi fetch `/`, dùng lại `e2e/lib/server.mjs`, không thêm dependency). **Đỏ** (build code cũ, log `red-http41.log`): exit=1, cả 10 trường nội bộ lộ (6 marker chuỗi + 4 key boolean), trường công khai vẫn hiện. **Xanh** (build code mới, log `green-http41.log`): exit=0, 10/10 PASS không lộ, 3/3 marker công khai vẫn hiện. Marker DB đã restore về gốc (file gốc đã xóa sau restore).
- Kiểm sau sửa: `npm run typecheck` exit 0; `npm run lint` exit 0, 0 errors, 1 warning `<img>` có sẵn ở Header (không phải do sửa này). Unit toàn bộ: **760/760 pass** (log `green-unit-all41.log`); `settings.db.test.ts`: **10/10 pass** (log `green-settings-db41.log`). DB local sau chạy: **21 sản phẩm / 3 đơn / 4 danh mục, `allowIndexing="false"`** — đúng baseline, không đổi.
- Kiểm trang chủ / sản phẩm / giỏ / checkout: `test:head` PASS 6 trang, SKIP 2 volatile như thiết kế (log `test-head41.log`). Kiểm tay server standalone :3000 (log `pages-check41.log`): `/` 200 — 0 lần xuất hiện của cả 10 tên trường nội bộ; sản phẩm `/hoa-tuoi/bo-hong-do-tinh-yeu` 200; `/cart` 200; `/checkout` 307 → `/cart` do giỏ trống — hành vi có sẵn tại `checkout/page.tsx:24` (`if (cart.count === 0) redirect("/cart")`), không phải hồi quy. E2E shop + checkout (Chrome thật): **47 PASS, 0 FAIL** (log `e2e-shop-checkout41.log`) — gồm đặt COD thành công tới `/order/FD07AZY0VV` (đơn e2e, đã dọn; baseline sau đó vẫn 21/3/4).

### 2. Xác nhận deployment — ĐÃ KIỂM một nửa (SHA đã thêm; kiểm live sau đẩy là CHƯA KIỂM)

- `src/app/api/health/route.ts`: thêm trường `commit` vào body thành công — `{"ok":true,"commit":"<7 ký tự>"}` từ `VERCEL_GIT_COMMIT_SHA` (cắt 7 ký tự); thiếu biến thì trả `"unknown"` (đã chọn `"unknown"`, ghi rõ). Body lỗi giữ nguyên `{"ok":false}` 503 (và 429 khi rate-limit). Không đổi hành vi khác. Comment đầu route cập nhật (trước đây ghi "KHÔNG lộ phiên bản" — nay chỉ lộ SHA rút gọn của commit).
- Baseline live trước đẩy đã lưu (xem mục 1 + file `live-baseline41.md`): `/` 200, 121.292 byte, 28/28 tên trường trong HTML; `/api/health` 200, body `{"ok":true}`.
- **Tiêu chí kiểm sau đẩy (Pi Em kiểm sau khi đẩy): SHA trong `/api/health` live phải khớp remote main sau khi đẩy, và các trường nội bộ phải biến mất khỏi HTML live. Chưa thấy cả hai thì ghi CHƯA KIỂM.** Hiện tại (chưa đẩy Ngày 41) ghi CHƯA KIỂM cho mục này — không phải thiếu sót của team.

### 3. Battery fail sớm khi DB sập — ĐÃ KIỂM

- `scripts/run-battery.sh`: thêm bước kiểm kết nối DB NGAY ĐẦU, TRƯỚC khi chạy `npm run verify:full`, có timeout. Cách kiểm: probe nhỏ bằng `tsx --env-file=.env -e` import đúng `src/lib/db.ts` (cùng `PrismaClient` mà `test:db` dùng) và chạy `SELECT 1` qua `$queryRawUnsafe` — đọc đúng `DATABASE_URL` mà `verify.sh` dùng (Prisma tự đọc `.env`; biến môi trường vẫn thắng `.env` nên red-test bằng override cổng vẫn có tác dụng), chứng minh được cả đăng nhập đúng + DB tồn tại. Không dùng `pg_isready` (có sẵn ở `/usr/bin/pg_isready`): phải tự tách host/port khỏi URL trong bash (dễ sai khi mật khẩu có ký tự đặc biệt) mà chỉ chứng minh được cổng TCP mở. Timeout: `timeout 10` (probe thường <1s; mã 124 → lý do "hết timeout 10s"). Không kết nối được thì log ghi `== DB không kết nối được: <lý do> ==` + `== battery dừng sớm, không chạy verify:full ==` + `EXIT=3` (khác 0, phân biệt với lỗi verify thường là 1); `battery.pid` được xóa như đường chạy thường. Không nuốt output: toàn bộ stderr của probe (trừ dòng marker) vẫn ghi vào log.
- Red-first (code cũ = HEAD, chưa sửa, cổng DB 5999, log `db-precheck-red.log`): chạy tiếp typecheck PASS (6s), lint PASS (17s), unit PASS (33s), vào tới `test-db` rồi mới đứng; không có dòng `EXIT=` (bị kill giữa chừng sau khi đã chứng minh chạy tiếp). Dọn sạch tiến trình mồ côi sau red (npm/verify.sh/tsx) và `battery.pid`.
- Green (code mới, cổng 5999, log `db-precheck-green.log`): fail sau **2,7s**, `EXIT=3`, lý do `Can't reach database server at 'localhost:5999'`, không chạy bước verify nào.
- Green-ok (code mới, DB đúng, log `db-precheck-green-ok.log`): precheck qua, vào `verify:full` bình thường, nhưng battery dừng ở **typecheck FAIL, EXIT=1** — nguyên nhân KHÔNG phải code script: `src/lib/settings.test.ts` lúc đó đang được agent Ưu tiên 1 sửa dở (gọi `PUBLIC_SETTINGS_FIELDS` / `toPublicSettings` / `PublicSettings` chưa tồn tại). Chứng minh đối chứng: stash chỉ 2 file script → `tsc --noEmit` vẫn rớt đúng 3 lỗi y hệt → pop stash. Sau khi Ưu tiên 1 xong, battery 2 + battery 3 (xem mục 6) đều qua precheck và chạy đầy đủ — đường chạy thường không bị phá vỡ.

### 4. Đính chính và dọn nhỏ — ĐÃ KIỂM

- **Đính chính "bằng chứng sống" (báo cáo Ngày 40 §2, §6, §10.2): RÚT.** Tái dựng đúng ca battery #1 Ngày 40 (thư mục `living-proof-case/`: copy nguyên văn `pi-verify-full40.log`, `battery.pid` = 48544 đã chết, mtime log 6 phút trước — đúng điều kiện poll #3 04:57:07 khi battery #2 chưa khởi động): code cũ `dcd1373` (log `living-proof-old.log`) báo **PROCESS DEAD** (PID 48544 đã chết), exit=1; code mới (log `living-proof-new.log`) báo **PROCESS DEAD y hệt**, exit=1. Vì code cũ đã tra `battery.pid` khi log đứng ≥300s (dòng 75–89 của bản `dcd1373`), và lúc đó `battery.pid` vẫn chứa PID 48544 đã chết — nên câu cũ sai. **Câu rút** (báo cáo Ngày 40 `docs/reports/ngay-40.md`, §2, dòng 98): *"Code cũ Ngày 39 lúc đó sẽ báo RUNNING nhầm (log đứng 6 phút < ngưỡng STALLED 10 phút) — đây là bằng chứng sống cho mục 2."* — cùng ý này nhắc lại ở dòng 151 cũng rút theo. Chi tiết đầy đủ: file `living-proof41.md`. **Không sửa báo cáo Ngày 40** (chỉ đính chính trong báo cáo Ngày 41 này). Điều vẫn đúng: poll #3 báo PROCESS DEAD là đúng, và HUNG vẫn là tính năng mới thật (code cũ chỉ báo RUNNING khi PID sống + log đứng ≥15 phút).
- **Ghi nguồn PID ở cả RUNNING, PROCESS DEAD và HUNG:** thêm `, nguồn: $PID_SOURCE` vào 2 dòng còn thiếu trong `scripts/battery-status.sh` (RUNNING khi log đứng >5 phút + PID sống; PROCESS DEAD); HUNG đã có từ trước. Mã thoát không đổi. Kiểm chứng (log `pid-source.log`): PROCESS DEAD → `nguồn: dòng đầu log`; RUNNING (log đứng 6 phút + PID sống) → `nguồn: dòng đầu log`; HUNG → `nguồn: dòng đầu log`. Hồi quy 8 ca Ngày 40 chạy lại với PID sống thay thế (PID 43189 đã chết sau VM thay): **8/8 đúng** — fresh RUNNING, DONE EXIT=0 (exit 0), DONE EXIT=3, STALLED, fallback PID sống RUNNING + nguồn `battery.pid (fallback…)`, fallback PID chết PROCESS DEAD + nguồn, biên 899s RUNNING, biên 900s HUNG, NO LOG exit 2 (log `status-regression41.log`, runner `status-regress41.sh`). Lưu ý: nhánh RUNNING tươi (<5 phút) không tra PID nên không có nguồn để ghi — chỉ 3 trạng thái tra PID mới ghi nguồn.

### 5. Sửa ngoài kế hoạch trong lúc kiểm battery — ĐÃ KIỂM (hồi quy do Ưu tiên 2 gây ra)

- **Battery 1 EXIT=1 vì `test-security` FAIL** (xem mục 6): `scripts/security-live-check.ts:298` assert body `/api/health` phải đúng nguyên văn `'{"ok":true}'`, trong khi Ưu tiên 2 đã thêm trường `commit` → body thành `{"ok":true,"commit":"unknown"}`. Đây là hồi quy do chính thay đổi Ngày 41 gây ra — agent Ưu tiên 1 chưa chạy `test:security` nên không phát hiện. Sửa: đổi assert thành kiểm JSON (`body.ok === true` và `typeof body.commit === "string"`), cập nhật tên check + comment (ghi rõ Ngày 41 Ưu tiên 2). Đồng thời sửa comment đầu `src/app/api/health/route.ts` còn ghi "KHÔNG lộ phiên bản" (nay chỉ lộ SHA rút gọn). Chạy lại `npm run test:security` (log `test-security-fix41.log`): **exit=0, TẤT CẢ ĐẠT** — health check PASS, `security-live-check: 74 PASS, 0 FAIL`, `security-scan: 94 ok, 0 FAIL`, `security-scan-live: 23 PASS, 0 FAIL`. Red đã có sẵn là battery 1 (FAIL log), green là lần chạy lại này + battery 2/3 sau đó (test-security PASS cả 2 lần).

### 6. Battery — 2 lần liên tiếp EXIT=0 (sau 1 lần EXIT=1 đã sửa) — ĐÃ KIỂM

- Chỉ tính 2 lần liên tiếp EXIT=0 theo tiêu chí đóng (đổi code sản xuất → tag rc14, cần 2 battery). Tổng cộng chạy 3 lần trong ngày (battery 1 EXIT=1 đã sửa ở mục 5; battery 2 + battery 3 EXIT=0).
- **Battery 1** (`verify-full41-run1.log`, 06:08:41→06:13:18): **EXIT=1** — typecheck PASS (5s), lint PASS (13s), unit 760/760, test-db 304/304 (0 failing sections), build PASS (84s), **test-security FAIL (35s)** — đúng 1 assert health body (xem mục 5). Poll 2 lần: #1 06:08:56 RUNNING (lint), #2 06:13:18 DONE EXIT=1.
- **Battery 2** (`verify-full41-run2.log`, 06:14:51→06:29:40): **EXIT=0** — typecheck PASS (6s), lint PASS (14s), unit 760/760, test-db 304/304 (0 failing sections), build PASS (77s), test-security PASS (33s), e2e 164/164 (31+16+50+13+54), 418/Hydration 0, SERVER DIED 0. Poll 5 lần trong cùng lượt làm việc: #1 06:15:06 RUNNING (lint), #2 06:19:47 RUNNING (e2e shop), #3 06:24:29 RUNNING (e2e totp, log đứng 45s), #4 06:29:11 RUNNING (e2e quality, log đứng 54s), #5 06:29:40 DONE EXIT=0. (Lệnh sleep+poll thứ 5 bị gián đoạn vì service restart đi kèm VM thay — xem dưới; kiểm trực tiếp ngay sau đó, không mất dấu.)
- **VM thay lần 4 trong 2 ngày (~06:30, giữa battery 2 và battery 3):** exec service restart; uptime 0 phút lúc kiểm; PostgreSQL + Chrome biến mất hoàn toàn (`/usr/lib/postgresql/`, `/etc/postgresql/` không còn; `google-chrome` không còn). Dựng lại lần 1 (`pi-rebuild-vm41.log`): **exit=1** — chỉ bước 2/9 apt thất bại vì lock `/var/lib/apt/lists/lock` bị process 811 (`apt-get update` của runtime replay, con của shell replay 790) giữ, lists vẫn trống sau 1 phút 15 giây, mạng vẫn tốt (curl azure.archive 200) — đúng bẫy đã ghi trong AGENTS.md. Chỉ kill 811 (KHÔNG kill shell replay cha 790 — 790 tự thoát sau đó); kiểm lại không còn process apt/replay nào, lock đã trống. Dựng lại lần 2 (`pi-rebuild-vm41b.log`): **exit=0, PASS 9/9** — baseline 21/3/4, allowIndexing=false, Chrome 158.0.8127.107.
- **Battery 3** (`verify-full41-run3.log`, 06:33:05→06:47:54): **EXIT=0** — typecheck PASS (5s), lint PASS (14s), unit 760/760, test-db 304/304 (0 failing sections), build PASS (70s), test-security PASS (35s), e2e 164/164 (31+16+50+13+54), 418/Hydration 0, SERVER DIED 0. Poll 5 lần: #1 06:33:20 RUNNING (lint), #2 06:38:01 RUNNING (e2e shop), #3 06:42:44 RUNNING (e2e quality), #4 06:46:47 RUNNING (e2e quality, log đứng 30s), #5 ~06:49 DONE EXIT=0 (kết thúc thật 06:47:54).
- Cả 2 lần đạt: guard "check-test-db-log: OK" chạy mỗi lần; `allowIndexing` trước/sau test-db đều `false`/`false`; mỗi thư mục con có đúng 1 file e2e + log server từng suite + 5 health log; `battery.pid` đã bị xóa sau DONE; đầu log ghi HEAD + trạng thái cây đúng (battery 2: HEAD 673988b, cây có thay đổi chưa commit — liệt kê đủ 9 file sửa; battery 3: cùng HEAD, cây có thay đổi chưa commit); baseline sau chạy 21/3/4, allowIndexing=false, không khóa giữ. Unit nay là **760/760** (trước đây 755/755 — +5 test mới của Ưu tiên 1).

### 7. Kiểm sau cùng — ĐÃ KIỂM

- `npm run test:head` exit 0 — **TẤT CẢ ĐẠT** (server PID 13309, cổng 3000; 5 PASS + 2 SKIP volatile 404: category-child, news-detail — giống Ngày 37–40). Log `~/workspace/day41-shots/test-head41b.log` (log `test-head41.log` của agent Ưu tiên 1 cũng TẤT CẢ ĐẠT).
- Live (code Ngày 40, rc13 — chưa đẩy Ngày 41): smoke 22/22, go-live 6/6, security 24/24; lập chỉ mục TẮT (robots.txt chặn toàn bộ); chuyển khoản TẮT. Log `smoke-live41.log`, `golive-live41.log`, `security-live41.log`.

## CHƯA KIỂM (có lý do + người chịu trách nhiệm)

### Ưu tiên 2. Xác nhận deployment production sau đẩy — CHƯA KIỂM

- Tiêu chí: SHA trong `/api/health` live phải khớp remote main sau khi đẩy, và các trường nội bộ phải biến mất khỏi HTML live. Chưa đẩy nên chưa kiểm được — Pi Em kiểm sau khi đẩy (xem mục 2). Không phải thiếu sót của team.

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, ngày thứ bảy trì hoãn (Henry)

- Xem đầu báo cáo: cron 503, health/backup `{"ok":false}` cả đầu phiên (~05:57) lẫn cuối phiên (~06:50), home 200. Henry vẫn chưa xong Phần F và chưa quyết định theo hai lựa chọn (làm Phần F kèm ngày giờ dự kiến, hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn).
- Đây là **ngày thứ bảy liên tiếp** mục này trì hoãn (Ngày 35–41). **Rủi ro nghiêm trọng — production không có bản sao lưu nào chạy được, chưa từng diễn tập khôi phục từ bản live.** **go-live bị chặn bởi A.** Không giả lập, không chặn đóng Ngày 41. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37).

### D. Việc của Henry — CHƯA KIỂM

- Chạy `npm audit --omit=dev` ở máy có mạng và dán kết quả (VM bị proxy chặn 403). Nếu có high/critical thì thành mục riêng (báo lại Pi Em để quyết định có cần sửa code/tag rc15 không). Người chịu trách nhiệm: **Henry**.
- Dán `docs/ci/ci.yml.txt` qua GitHub web vào `.github/workflows/ci.yml` rồi xem CI lần đầu xanh hay đỏ (hướng dẫn 3 bước ở đầu file). Người chịu trách nhiệm: **Henry**.
- Xác nhận mật khẩu DB local "không dùng lại ở Vercel hay nơi khác" hoặc quyết định xoay (verdict Ngày 36). Người chịu trách nhiệm: **Henry**.
- MỚI (verdict Ngày 40): xác nhận repo `dinhhuong105/flowershop` có đang công khai không. Báo cáo cho thấy trang commit trả HTTP 200, có vẻ không cần đăng nhập. Nếu repo công khai ngoài ý muốn thì cần chuyển sang riêng tư và rà lại báo cáo, docs, lịch sử commit. Người chịu trách nhiệm: **Henry**.

### Các mục khác chưa kiểm

- Flake 2 (restore 42501): chỉ theo dõi — 2 battery Ngày 41 đều không tái hiện (test-db 304/304 cả 2 lần, 0 failing sections). Không đào thêm khi chưa có tái hiện (ngoài phạm vi Ngày 41).
- Flake "server e2e chết giữa suite": vẫn mở (2 battery Ngày 41 đều không SERVER DIED, server sống qua cả 5 suite mỗi lần — theo dõi tiếp bằng harness chẩn đoán, không retry ngầm).
- Hydration #418: đếm trong log e2e 2 battery — đều 0; tiếp tục đếm, chưa phải lỗi chặn.
- CI trên remote chưa từng xanh (cần Henry dán ci.yml) — rủi ro đứng.
- Nhánh `FAIL-failing-sections` của proof-loop38.sh chưa được kiểm thực nghiệm bằng log test-db fail thật (từ Ngày 40, không thuộc phạm vi Ngày 41).
- HUNG có thể báo nhầm nếu một bước hợp lệ trong tương lai im lặng >15 phút (hiện bước dài nhất 6,3 phút, rủi ro thấp).
- `pid_alive` vẫn dựa vào dòng lệnh chứa `run-battery`/`verify:full` như Ngày 39–40 — PID bị tái sử dụng bởi tiến trình khác trùng tên vẫn có thể đánh lừa, xác suất thấp, ngoài phạm vi Ngày 41.
- Đính chính nhỏ: file `a-check41.md` của agent khảo sát ghi A là "ngày thứ sáu" — SAI, Ngày 41 là ngày thứ bảy (Ngày 35–41). Báo cáo này ghi đúng là ngày thứ bảy.

## §7. Đếm file Ngày 41 + kết luận

- Đếm file (MỘT cách duy nhất, so với remote main `13c47cf`, bỏ ci.yml): **10 file, +323/−16** — `docs/reports/ngay-41.md` (mới, +100/−0: báo cáo này, 100 dòng, chưa kể §10 của Pi Em — §10 sẽ làm số đếm tăng thêm khi Pi Em kiểm độc lập xong), `src/lib/settings.ts` (+44/−0: PublicSettings + toPublicSettings), `src/lib/settings.test.ts` (+111/−0: 5 test mới), `src/app/layout.tsx` (+7/−1: truyền PublicSettings vào Header), `src/components/layout/Header.tsx` (+4/−2: kiểu props PublicSettings), `src/components/layout/MobileMenu.tsx` (+3/−2: kiểu props PublicSettings), `src/app/api/health/route.ts` (+11/−4: trường commit + cập nhật comment), `scripts/run-battery.sh` (+32/−2: DB precheck + EXIT=3), `scripts/battery-status.sh` (+5/−3: ghi nguồn PID 3 trạng thái), `scripts/security-live-check.ts` (+6/−2: assert health JSON thay vì so chuỗi nguyên văn).
- Đổi code sản xuất → **tag v1.0-rc14** (theo đặc tả; Pi Em tag khi đẩy).
- Kết luận: 10 trường nội bộ đã chặn khỏi RSC payload (red-first unit 5/5 + HTTP 10/10); PublicSettings allowlist chỉ 6 trường client thật sự dùng; /api/health thêm trường commit ("unknown" khi thiếu biến); battery fail sớm khi DB sập (EXIT=3 sau 2,7s, red-first); câu "bằng chứng sống" đã RÚT theo đính chính bắt buộc của Claude (code cũ cũng báo PROCESS DEAD); ghi nguồn PID ở cả 3 trạng thái; 2 battery liên tiếp EXIT=0 (760/760 + 304/304 + 164/164) sau 1 lần EXIT=1 do assert health body cũ (đã sửa, test:security chạy lại TẤT CẢ ĐẠT); test:head ĐẠT; live 22/22 + 6/6 + 24/24; deployment sau đẩy CHƯA KIỂM (Pi Em kiểm sau đẩy); A và D vẫn CHƯA KIỂM (Henry), A là rủi ro nghiêm trọng ngày thứ bảy; VM thay lần 4 trong 2 ngày, đã dựng lại (apt replay kẹt lock, chỉ kill process update 811, dựng lại lần 2 PASS 9/9).

## §10. Kiểm độc lập của Pi Em (03/12 ~06:55–07:13 giờ VN)

### 10.1. Đọc code — ĐẠT

- `src/lib/settings.ts`: `PublicSettings` = `Pick<ShopSettings, "siteName" | "logo" | "hotline" | "zalo" | "openHours" | "topBarNote">` + `PUBLIC_SETTINGS_FIELDS` + `toPublicSettings(settings)` pick tường minh từng trường — allowlist thật, trường mới thêm vào `ShopSettings` sau này không tự lọt ra client (trừ khi ai đó sửa tay hàm pick). Comment giải thích từng nhóm bị bỏ: slogan/email/address/social chỉ Footer (RSC) render; favicon/titleTemplate/description/ogImage/metaKeywords/allowIndexing chỉ phía server; `bankConfigured` không thêm vì CheckoutForm đã nhận riêng từ trang checkout; 10 trường nội bộ liệt kê rõ, không bao giờ ra client qua layout (trừ STK hiển thị có chủ đích trên trang đơn hàng — đường riêng, không qua PublicSettings).
- `src/app/layout.tsx:149`: `settings={settings}` → `settings={toPublicSettings(settings)}` vào `Header`. `Header.tsx` + `MobileMenu.tsx`: kiểu props `ShopSettings` → `PublicSettings` — TypeScript sẽ bắt nếu component nào đọc thêm trường ngoài allowlist (typecheck PASS, xem 10.4). Footer là RSC nên giữ nguyên object đầy đủ phía server; `generateMetadata()`/JSON-LD giữ nguyên object đầy đủ (server-side) — đúng.
- `src/app/api/health/route.ts`: body thành công thành `{"ok":true,"commit":"<7 ký tự>"}` từ `VERCEL_GIT_COMMIT_SHA` (cắt 7 ký tự, thiếu biến → `"unknown"`); body lỗi giữ nguyên `{"ok":false}` 503. Comment đầu route cập nhật đúng (trước đây "KHÔNG lộ phiên bản" — nay chỉ lộ SHA rút gọn). Hằng `HEALTH_COMMIT` tính lúc import module — đúng, vì biến môi trường Vercel đặt lúc build.
- `scripts/run-battery.sh`: DB precheck ngay đầu, trước `verify:full`. Probe dùng đúng `PrismaClient` của `src/lib/db.ts` + `SELECT 1` qua `$queryRawUnsafe` — chứng minh được cả đăng nhập đúng + DB tồn tại (hơn `pg_isready` chỉ chứng minh cổng TCP mở, như comment đã ghi). Timeout 10s (mã 124 → lý do "hết timeout 10s"); không kết nối được thì ghi lý do + `EXIT=3`, không chạy tiếp; `battery.pid` được xóa như đường chạy thường. Không nuốt output: toàn bộ stderr của probe (trừ dòng marker) vẫn ghi vào log. Một lưu ý nhỏ: probe chạy `tsx --env-file=.env -e` — biến môi trường vẫn thắng `.env` nên red-test bằng override cổng vẫn có tác dụng (đúng như báo cáo ghi).
- `scripts/battery-status.sh`: thêm `, nguồn: $PID_SOURCE` vào cả 2 dòng còn thiếu (RUNNING khi log đứng >5 phút + PID sống; PROCESS DEAD); HUNG đã có từ trước. Mã thoát không đổi. Nhánh RUNNING tươi (<5 phút) không tra PID nên không có nguồn để ghi — đúng như báo cáo ghi.
- `scripts/security-live-check.ts`: assert health đổi từ so chuỗi nguyên văn `'{"ok":true}'` sang kiểm JSON (`body.ok === true` và `typeof body.commit === "string"`) — đúng, vì Ưu tiên 2 đổi body. Đây chính là hồi quy battery 1 đã bắt được (xem 10.2).

### 10.2. Kiểm log của team — ĐẠT

- Đếm file tự chạy: 10 file, +323/−16 (báo cáo +100/−0, settings.ts +44/−0, settings.test.ts +111/−0, layout.tsx +7/−1, Header +4/−2, MobileMenu +3/−2, health route +11/−4, run-battery.sh +32/−2, battery-status.sh +5/−3, security-live-check.ts +6/−2) — khớp §7.
- Red-first unit: `red-unit-settings41.log` — 5/5 subtests mới fail, exit 1; `green-unit-all41.log` — `# pass 760, # fail 0`. Thêm đúng 5 test mới (unit 755 → 760).
- Red-first HTTP: `red-http41.log` — `check-home-no-internal41: FAIL` (cả 10 trường nội bộ lộ trên build cũ); `green-http41.log` — `PASS — không lộ trường nội bộ, trường công khai vẫn hiện`; `/api/health` local sau sửa trả `{"ok":true,"commit":"unknown"}` (đúng fallback khi thiếu biến Vercel).
- DB precheck: `db-precheck-red.log` — code cũ chạy tiếp qua typecheck/lint/unit rồi vào tới test-db mới đứng, không có dòng `EXIT=` (đúng là chạy tiếp); `db-precheck-green.log` — `== DB không kết nối được: Can't reach database server at 'localhost:5999' ==` + `EXIT=3` sau 2,7s. `db-precheck-green-ok.log` — precheck qua, dừng ở typecheck FAIL do `settings.test.ts` đang sửa dở (3 lỗi y hệt khi stash chỉ 2 file script — chứng minh đối chứng đúng, không phải lỗi script).
- "Bằng chứng sống" — RÚT, đã kiểm chứng: `living-proof-old.log` — code cũ `dcd1373` trên ca tái dựng (log battery #1 Ngày 40, PID 48544 đã chết, battery.pid nguyên) báo **PROCESS DEAD**, exit 1; `living-proof-new.log` — code mới báo **PROCESS DEAD y hệt**, exit 1. Claude nói đúng — Pi Em + team đều sai ở Ngày 40. Câu ở §2 dòng 98 + dòng 151 báo cáo Ngày 40 rút theo; báo cáo Ngày 40 không sửa (chỉ đính chính ở đây) — đúng cách làm.
- Ghi nguồn PID: `pid-source.log` — PROCESS DEAD → `nguồn: dòng đầu log`; RUNNING (log đứng 6 phút + PID sống) → `nguồn: dòng đầu log`; HUNG → `nguồn: dòng đầu log`. Hồi quy 8 ca (`status-regression41.log`): kiểm từng verdict — fresh RUNNING, DONE EXIT=0 (exit 0), DONE EXIT=3 (exit 1), STALLED, fallback PID sống → RUNNING + nguồn `battery.pid (fallback — log không có dòng PID)`, fallback PID chết → PROCESS DEAD + nguồn, biên 899s RUNNING, biên 900s HUNG, NO LOG exit 2 — tất cả đúng kỳ vọng.
- Battery 2 của team (`verify-full41-run2.log`, 06:14:51→06:29:40, 5 poll): EXIT=0 — unit 760/760, test-db 304/304 (0 failing sections, `check-test-db-log: OK`), build PASS, test-security PASS, e2e 164/164 (31+16+50+13+54), 418/Hydration 0, SERVER DIED 0, allowIndexing false/false, thư mục con có đúng 1 file e2e + 5 health log, battery.pid đã xóa sau DONE, đầu log HEAD 673988b + cây có thay đổi chưa commit (liệt kê đủ 9 file sửa), baseline ĐÚNG.
- Battery 3 của team (`verify-full41-run3.log`, 06:33:05→06:47:54, 5 poll): EXIT=0 — cùng số đếm (760/760 + 304/304 + 164/164, 418=0, SERVER DIED 0, allowIndexing false/false). Kiểm lại từ thư mục con `run-2026-12-03_06-33-05`: unit `ℹ pass 760, fail 0`; test-db `ℹ pass 304, fail 0`.
- Battery 1 EXIT=1 (test-security FAIL vì assert health body cũ): đúng là hồi quy do chính thay đổi Ngày 41 gây ra — đã sửa assert + comment route, chạy lại `test:security` exit 0, TẤT CẢ ĐẠT (health PASS, security-live-check 74/74, security-scan 94 ok, security-scan-live 23/23). Battery 2 + 3 sau đó test-security PASS cả 2 lần.
- VM thay lần 4 trong 2 ngày (~06:30): `pi-rebuild-vm41.log` exit 1 (chỉ bước apt thất bại vì lock bị process 811 `apt-get update` của runtime replay giữ); `pi-rebuild-vm41b.log` exit 0, PASS 9/9 (baseline 21/3/4, allowIndexing=false, Chrome 158.0.8127.107). Đúng bẫy đã ghi trong AGENTS.md — chỉ kill 811, không kill shell replay cha.
- test:head của team (`test-head41b.log`): TẤT CẢ ĐẠT (5 PASS + 2 SKIP volatile). Live-check của team (code Ngày 40, rc13): smoke 22/22, go-live 6/6, security 24/24; lập chỉ mục TẮT; chuyển khoản TẮT.
- Baseline live trước đẩy (`live-baseline41.md`): trang chủ `/` 200, 121.292 byte, 28/28 tên trường trong HTML (27/28 trong chunk RSC flight); `/api/health` 200, body `{"ok":true}`. Chỉ ghi TÊN trường, không chép giá trị thật — đúng quy tắc đặc tả.

### 10.3. Kiểm độc lập trên server local của Pi Em — ĐẠT

- Server standalone khởi động lại bằng `scripts/start-standalone.sh 3000` (trang chủ 200). Fetch `/`: cả 10 tên trường nội bộ đều **0 lần xuất hiện** (`bankCode`, `accountNumber`, `accountName`, `transferNoteTemplate`, `bankEnabled`, `telegramChatId`, `telegramEnabled`, `notifyEnabled`, `notifyOwnerEmail`, `notifySendCustomerConfirmation`); 3 trường công khai mẫu (`siteName`, `hotline`, `topBarNote`) vẫn hiện. `/api/health` local trả `{"ok":true,"commit":"unknown"}` (đúng fallback).
- Trang sản phẩm `/hoa-tuoi/bo-hong-do-tinh-yeu`: 0 lần xuất hiện của 3 trường nội bộ mẫu (`bankCode`, `notifyOwnerEmail`, `telegramChatId`).
- Trang đơn hàng: không kiểm độc lập (cần đơn thật; STK hiển thị có chủ đích theo thiết kế — đường riêng, không qua PublicSettings; e2e của team đã đặt COD tới `/order/FD07AZY0VV` và dọn).

### 10.4. Battery riêng của Pi Em — EXIT=0 đầy đủ

- `pi-verify-full41.log` (06:55:00→07:09:46 giờ VN), poll bằng battery-status.sh trong cùng lượt làm việc, 4 lần: #1 07:00:13 RUNNING (e2e shop, log đứng 0s), #2 07:05:15 RUNNING (e2e quality, log đứng 15s), #3 07:08:16 RUNNING (e2e quality, log đứng 8s), #4 07:11:19 DONE EXIT=0 (kết thúc thật 07:09:46).
- Đầu log ghi đúng HEAD: `d2d1e1f…`, cây làm việc: sạch (chạy trên cây đã commit) — truy vết Ngày 40-5 hoạt động đúng.
- Typecheck PASS, lint PASS, unit **760/760**, test-db **304/304** (0 failing sections), build PASS, test-security PASS; e2e **164/164** (shop 31, checkout 16, admin 50, totp 13, quality 54); đếm 418/Hydration = 0; SERVER DIED 0; guard "check-test-db-log: OK" chạy 1 lần; allowIndexing trước/sau test-db: false/false; thư mục con `run-2026-12-03_06-55-00` có đúng 1 file e2e + log server từng suite + 5 health log; battery.pid đã bị xóa sau DONE; baseline sau chạy 21/3/4, allowIndexing=false, không khóa giữ.

### 10.5. test:head của riêng Pi Em — ĐẠT

- Server standalone khởi động lại bằng `scripts/start-standalone.sh 3000` (trang chủ 200); `npm run test:head` → **TẤT CẢ ĐẠT** (log `~/workspace/day41-pi-shots/pi-test-head41.log`, 5 PASS + 2 SKIP volatile category-child + news-detail 404 — giống team).

### 10.6. A kiểm lại — vẫn CHƯA KIỂM (ngày thứ bảy), "chưa quyết định"

- Kiểm lại sau battery (~07:13 giờ VN 03/12): live `GET /api/cron/daily` → **503**, `/api/health/backup` → `{"ok":false}`, home 200. Henry vẫn chưa xong Phần F và chưa trả lời hai lựa chọn (làm Phần F kèm ngày giờ dự kiến, hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn) — ghi rõ **"chưa quyết định"**, không coi im lặng là chấp nhận rủi ro (dòng đầu báo cáo vẫn đúng). `restore-drill.sh` với bản live đầu tiên không chạy được (chưa có bản live nào). **go-live vẫn bị chặn bởi A.**

### 10.7. Chưa kiểm / chưa xác minh

- Deployment production sau đẩy — **CHƯA KIỂM** (tiêu chí §2: SHA trong `/api/health` live phải khớp remote main sau khi đẩy + các trường nội bộ phải biến mất khỏi HTML live). Pi Em kiểm ngay sau khi đẩy (xem 10.9).
- npm audit --omit=dev (của Henry, VM vẫn bị proxy chặn 403).

### 10.8. Kết luận kiểm độc lập

- Code Ngày 41 đúng đặc tả (PublicSettings allowlist 6 trường + 10 trường nội bộ chặn khỏi RSC payload, red-first unit 5/5 + HTTP 10/10, /api/health thêm commit, DB precheck EXIT=3 sau 2,7s, nguồn PID 3 trạng thái, câu "bằng chứng sống" RÚT có bằng chứng); log team đúng; battery của Pi Em EXIT=0 đầy đủ (760/760 + 304/304 + 164/164); test:head ĐẠT; deployment sau đẩy CHƯA KIỂM (kiểm sau đẩy).
- A vẫn CHƯA KIỂM ngày thứ bảy, "chưa quyết định"; go-live bị chặn bởi A (dòng đầu báo cáo vẫn đúng).
- Đếm file cuối (so với remote main 13c47cf, bỏ ci.yml): **10 file, +395/−16** — báo cáo này 172 dòng (trong đó §10 thêm 72 dòng so với 100 dòng lúc viết §7); đổi code sản xuất → **tag v1.0-rc14**.

### 10.9. Đếm file cuối (sau §10)

- Đếm file (MỘT cách duy nhất, so với remote main 13c47cf, bỏ
  ci.yml): **10 file, +395/−16** — `docs/reports/ngay-41.md`
  (+172/−0: báo cáo này, 172 dòng, §10 thêm 72 dòng so với 100
  dòng lúc viết §7), `src/lib/settings.ts` (+44/−0),
  `src/lib/settings.test.ts` (+111/−0), `src/app/layout.tsx`
  (+7/−1), `src/components/layout/Header.tsx` (+4/−2),
  `src/components/layout/MobileMenu.tsx` (+3/−2),
  `src/app/api/health/route.ts` (+11/−4),
  `scripts/run-battery.sh` (+32/−2),
  `scripts/battery-status.sh` (+5/−3),
  `scripts/security-live-check.ts` (+6/−2).
- Đổi code sản xuất → **tag v1.0-rc14**.
