# Báo cáo Ngày 28 — Sao lưu đáng tin trên production: chạy được, hỏng thì biết, khôi phục được (30/11–01/12/2026)

Nền: `v1.0-rc3` = `803391b`. Đặc tả: `~/workspace/ngay-28-dac-ta.md` (đọc cùng `~/workspace/bao-mat-dac-ta.md`). Đích: tag `v1.0-rc4`.

**Quy trình: không vi phạm — chưa đẩy lên remote, chưa gắn thẻ `v1.0-rc4` (chờ kiểm độc lập, §7). `ci.yml` giữ local-only. Không thêm migration, không thêm dependency: diff `2fefda1..HEAD` trên `package.json` chỉ thêm 1 script (`backup:create`) + 1 file test vào danh sách `test:db`; `package-lock.json` không đổi. Không đổi luồng đặt hàng. Indexing vẫn TẮT, bank transfer vẫn TẮT.**

**Sao lưu live CHƯA kiểm.** Phần F chưa làm (cần Henry đặt `CRON_SECRET` + `BACKUP_ENCRYPTION_KEY` trên Vercel Production rồi redeploy — xem §F). Mọi khẳng định về sao lưu trong báo cáo này chỉ đúng ở mức local.

## Phần A. Giới hạn thời gian transaction — ĐÃ LÀM XONG 30/11/2026

- `BACKUP_TRANSACTION_OPTIONS` (maxWait 15 s, timeout 60 s, `RepeatableRead`) cho `createBackup`; `RESTORE_TRANSACTION_OPTIONS` (maxWait 30 s, timeout 300 s) cho `restoreBackup`; `wakeDatabase` (tối đa 3 lần, `SELECT 1 AS x`, backoff 250 ms × lần thử) trước sao lưu; `RESTORE_BATCH_SIZE = 500`; `export const maxDuration = 60` trên route cron và route tải.
- Test đỏ trước, xanh sau (log `day28-shots/A-red.log` → `A-green.log`): test chèn độ trễ cho transaction vượt 5 s — A1 sao lưu/khôi phục đỏ với timeout mặc định 5 s của Prisma; A5 test chèn theo lô đỏ (`1 !== 3`). Sau sửa: sao lưu với độ trễ 7,0 s, `pg_sleep` 12,1 s, khôi phục với độ trễ 13,3 s — đều qua. Typecheck PASS, lint 0 lỗi / 4 cảnh báo (có sẵn), `backup.test.ts` 17/17.
- Diễn tập A6 (xem §6.2): 5.001 hàng, có độ trễ 250 ms/truy vấn, vào DB trống.

### Mục để lại / chưa đạt (Phần A)

Không có.

## Phần B. Sao lưu hỏng thì phải biết — ĐÃ LÀM XONG 30/11/2026

- Cron: dọn dẹp vẫn chạy; sao lưu `error` → 500, `skipped` trên production (`VERCEL_ENV=production`) → 503, `ok` trong body khớp trạng thái. Ngoại lệ có ghi chú trong code và ở đây: dedup `recent-success` (thành công dưới 10 phút) trả 200/`ok:true` cả trên production — đó không phải lỗi, chỉ là "không cần tạo thêm bản".
- `backup.lastAttempt` (thời điểm, trạng thái, mã lý do ngắn) ghi vào `site_settings` sau mỗi lần thử; trang Sao lưu hiện cả lần thử cuối và lần thành công cuối. `uploadBackupToBlob` trả `pruneError` riêng: tải lên thành công thì ghi `lastAutoSuccessAt`, lỗi xóa bản cũ chỉ là cảnh báo riêng (`pruneWarning: "prune-failed"`).
- Trang Tổng quan admin hiện cảnh báo khi quá 36 giờ, hoặc đã cấu hình đủ biến mà chưa lần nào thành công (`data-testid="dashboard-backup-warning"`). Trường hợp sau cũng tính vào điểm Sẵn sàng: `backupConfigured` — đã cấu hình mà chưa thành công thì tính vào tổng (tổng 14 mục), chưa cấu hình mà chưa thành công vẫn loại như cũ.
- `GET /api/health/backup`: 200 khi lần thành công cuối dưới 36 giờ, ngược lại 503; body chỉ `{"ok":...}`, `no-store`, giới hạn 60/phút/IP (fail-open, khóa `health-backup:ip:`), DB sập → 503. Đã khai báo trong danh sách route công khai của máy quét (`API_PUBLIC` trong `scripts/security-scan.mjs`). `docs/van-hanh.md` §7.1 hướng dẫn Henry gắn UptimeRobot vào URL này với từ khóa `"ok":true`.
- Cron dedup 10 phút trong `runDailyJobs` (dọn dẹp vẫn chạy khi dedup).
- Test đỏ trước, xanh sau (log `day28-shots/B-red.log`, `B4-red.log`, `B5-red.log` → `B-green.log`, `B4-green.log`, `B5-green.log`): B 8/8, B4 1/1, B5 3/3; `cron.db.test.ts` 17/17, `readiness.test.ts` 30/30. Hai sửa test trong lúc làm B: assertion B4 phân biệt hoa/thường (`Đã cấu hình` vs `đã cấu hình` — sửa bằng `.toLowerCase()`); `cron.db.test.ts` thêm `beforeEach` xóa `LAST_AUTO_BACKUP_KEY` + `LAST_ATTEMPT_KEY` vì dedup có trạng thái, các test dùng chung DB test.

### Mục để lại / chưa đạt (Phần B)

Không có. Lưu ý: trên local không có `BLOB_READ_WRITE_TOKEN` nên cron luôn `skipped/missing-blob-token` (xem §6.3) — dedup chỉ kiểm được qua route khi có token, đã kiểm bằng token giả (xem §6.3).

## Phần D. Quy trình khôi phục làm theo được khi có sự cố — ĐÃ LÀM XONG 30/11/2026

- `--clear-migration-rows`: `MIGRATION_INSERTED_ROWS` (hiện 1 trang `chinh-sach-bao-mat`), `findMigrationRows`, `assertOnlyMigrationRows`, `restoreBackup` nhận cờ `clearMigrationRows` — xóa đúng các hàng do migration chèn trong cùng transaction, `console.log` in ra trước khi xóa, trả `clearedMigrationRows` trong `RestoreResult`; dry-run báo sẽ xóa gì mà không xóa. Còn bất kỳ hàng nào khác → vẫn từ chối. Không còn bước gõ SQL tay trong tài liệu (không còn `DELETE FROM "pages"` ở đâu).
- Test canh D2: DB vừa `migrate deploy` chỉ có đúng các hàng đã biết (mọi bảng 0 trừ Page 1, slug `chinh-sach-bao-mat`). Test đỏ trước, xanh sau (log `day28-shots/D-red.log` → `D-green.log` 4/4); `restore.db.test.ts` 17/17. Sửa phụ: `dropTestDbIfExists` chấm dứt session đang giữ DB test trước khi DROP (lỗi Postgres 55006 khi chạy cả file); test D1 dùng try/finally + `$disconnect()` để lỗi đỏ không rò kết nối.
- `docs/van-hanh.md` §5.3 viết lại cho production: tạo DB mới **trống** (nhánh Neon tạo từ `main` có sẵn dữ liệu, không dùng làm đích); `migrate deploy` → dry-run → `--confirm` → kiểm số hàng; **sau đó mới** đổi `DATABASE_URL` trên Vercel và redeploy (build chạy `prisma db seed`; trỏ vào DB trống trước khi khôi phục thì seed chèn dữ liệu mẫu và lệnh khôi phục từ chối); bản sao lưu cũ hơn migration hiện tại: checkout đúng commit có migration đó rồi mới `migrate deploy`. Mục cất khóa giữ cả `BACKUP_ENCRYPTION_KEY` và `AUTH_ENCRYPTION_KEY` (bí mật 2FA trong bản sao lưu mã hóa bằng khóa AUTH).

### D5. Diễn tập bởi người chưa viết tài liệu — ĐÃ LÀM XONG 30/11/2026

Một subagent độc lập (không viết tài liệu) làm theo §5.3 từng bước trên DB scratch `hoa_shop_rehearsal_d5`: **69/69 hàng, 17/17 bảng khớp header, sequence đúng (SP mới id 22, đơn mới id 4), DB diễn tập đã xóa**. Kết quả giống hệt trên hai lần chạy độc lập dù giữa chừng VM bị thay 2 lần (subagent dựng lại DB theo §5.7). Log: `day28-shots/rehearsal-d5.log` (725 dòng); tệp sao lưu `day28-shots/rehearsal-d5-backup.bin` (6.490 byte, v1).

Chỗ vướng tìm được và đã sửa (commit `36debad`):
- **F1** — tài liệu không có cách lấy tệp sao lưu trên máy local → thêm `npm run backup:create` (`scripts/backup-create.ts`).
- **F3** — mô tả dry-run sai (dry-run thường không nhắc cờ; cảnh báo "--confirm sẽ bị từ chối" hiện cả khi đã có cờ) → script in "[kiểm tra] DB đích chỉ có đúng 1 hàng do migration chèn…" khi có cờ và chỉ có hàng migration; tài liệu bước 5 hiện lệnh dry-run CÓ cờ.
- **F2** — cách trỏ lệnh vào DB đích (truyền `DATABASE_URL` theo từng lệnh, không sửa `.env`) + lệnh `createdb` tương đương trên local.
- **F5** — diễn tập local bỏ qua bước 1, lấy `createdAt` từ header.
- **F6** — diễn tập local dừng ở bước 8; bước 10–12 chỉ dành cho cắt qua production.
- **F4** — chứng minh sequence bằng Prisma trực tiếp được chấp nhận trên local, không cần trình duyệt.
- Đã kiểm live: `backup:create` ghi 6.498 byte / 69 hàng; dry-run không cờ vẫn cảnh báo, có cờ in dòng kiểm tra mới; DB diễn tập đã xóa.
- Lưu ý: subagent diễn tập có một lần in `DATABASE_URL` kèm mật khẩu ra lỗi shell (không lưu vào file log nào) — không bao giờ in `DATABASE_URL`.

### Mục để lại / chưa đạt (Phần D)

Không có.

## Phần C. Định dạng tệp v2 — ĐÃ LÀM XONG 30/11/2026

- `BACKUP_FORMAT_VERSION = "2"`, byte phiên bản `0x02`, `setAAD` trên magic + version + headerLen + header (byte thô từ tệp). v1 (`0x01`) vẫn đọc được, in cảnh báo "header của bản v1 không được xác thực" + `headerAuthenticated: false` (v2 là `true`); `RestoreResult` cũng mang `headerAuthenticated`; script khôi phục cảnh báo với tệp v1. Header thêm `commit` (`VERCEL_GIT_COMMIT_SHA`, `""` trên local). Hậu tố tên tệp 32 ký tự hex (`randomBytes(16)`).
- Test đỏ trước, xanh sau (log `day28-shots/C-red.log` 4/4 đỏ → `C-green.log` 4/4, `C5-green.log` 1/1): sửa từng trường header → v2 từ chối; tệp v1 mẫu (dựng từ một bản v2 thật) khôi phục được vào DB trống: 21 SP / 3 đơn / 4 trang. Cập nhật `FORMAT.md`, docstring `index.ts`/`blob.ts`, mẫu tên tệp trong `van-hanh.md` §5.3 (32 hex).
- Cập nhật assertion theo định dạng mới: `formatVersion "1"` → `"2"` trong `backup.db.test.ts`, `cron.db.test.ts`, `restore.db.test.ts`; test byte phiên bản `0x02` → `0x03`; regex hậu tố tên tệp `{6}` → `{32}`. Kiểm đầy đủ: `backup.test.ts` 21/21, backup+cron DB 42/42, `restore.db.test.ts` 18/18; typecheck + lint 0 lỗi.

### Fixup e2e sau verify:full — ĐÃ SỬA XONG 30/11/2026 (commit `3d103c5`)

- Lỗi duy nhất của e2e (159/160): test admin "tệp sao lưu tải về giải mã được bằng khóa local (dry-run)" (`e2e/admin.e2e.mjs:555`). Bước tải về PASS (200, size=12.302, magic `HFBK`); chỉ phần kiểm dry-run rớt. Nguyên nhân: assertion khớp cứng chuỗi `phiên bản định dạng: 1` trong output của `backup-restore` — dry-run với định dạng v2 in `2` nên rớt dù giải mã thành công (không có lỗi nào trong log e2e). Đây là lỗi test do đổi định dạng, không phải lỗi code sao lưu.
- Sửa: regex `phiên bản định dạng: 1` → `2` (ghim đúng phiên bản hiện tại; đổi định dạng lần sau test sẽ đỏ lại đúng chỗ). Chạy lại suite admin: **46/46 PASS** (120 s), gồm cả ca này (size=13.638). Tổng e2e: 159/160 (chạy đủ) + suite admin chạy lại 46/46 → **160/160 ca đều đạt** (shop 31, checkout 16, admin 46, totp 13, quality 54).

### Mục để lại / chưa đạt (Phần C)

Không có.

## Phần E. Sao lưu được ảnh của live — ĐÃ LÀM XONG 30/11/2026

- `collectImageReferencesFromTables(tables)` dùng chung `collectFromPlainRows` với đường DB (`images.test.ts` 7/7, `images.db.test.ts` 1/1 — refactor không làm hỏng đường DB).
- `npm run backup:images -- --from-backup=<tệp.bin>` bỏ qua kiểm `DATABASE_URL` production (không chạm DB), giải mã tệp, lấy tham chiếu ảnh từ các bảng trong tệp. Vẫn tải qua `safeFetch` (test chặn loopback + `169.254.169.254` giữ nguyên).
- Kiểm live: tệp v2 → 20 tham chiếu, 1 URL duy nhất, tải 1, thiếu 0, exit 0; tệp v1 (tệp diễn tập D5) → kết quả tương tự; với `DATABASE_URL` production giả → vẫn thành công. `docs/van-hanh.md` §5.5 ghi chế độ `--from-backup`.
- **E3: ảnh Blob của live CHƯA KIỂM** — sản phẩm live vẫn là 20 mẫu seed (ảnh giữ chỗ `/images/placeholder.svg`, không phải Blob; Henry chưa gửi ảnh thật); kiểm trực tiếp trang live bị chặn (HTTP 403 khi lấy `https://flowershop-steel.vercel.app/hoa-tuoi`) và không được thử lại qua công cụ/endpoint khác; đã ghi "chưa kiểm" trong `docs/van-hanh.md` §5.5.

### Mục để lại / chưa đạt (Phần E)

- E3 như trên — chỉ kiểm được khi live có ảnh Blob thật.

## §6. Kiểm độc lập (team, chạy trên cây cuối `3d103c5`)

### §6.1 Battery

| Bước | Kết quả |
|---|---|
| typecheck | PASS |
| lint | 0 lỗi / 4 cảnh báo (có sẵn) |
| unit | **728/728** |
| test:db | **275/275** |
| build | PASS |
| test:security | **PASS** — kiểm động 74/74, quét live 23/23 |
| test:head | PASS (6 đạt, 2 bỏ qua volatile như thường; /faq đạt — flake không tái hiện) |
| verify:full (trước fixup e2e) | các bước khác ALL PASS; e2e 159/160 (610 s); sau fixup, suite admin chạy lại 46/46 → **e2e 160/160** |

Ghi chú: lần chạy `test:security` đầu tiên sau khi build lại báo 1 bước FAIL — kiểm động 73/74, ca "server action: Origin evil" không tìm thấy lý do chặn trong log server. Nguyên nhân là thứ tự chạy của chính mình, không phải lỗi code: `npm run build` đã xóa `.next/standalone-server.log` trong khi server cũ vẫn chạy và ghi vào inode đã xóa (đã xác nhận bằng `/proc/<pid>/fd`: `standalone-server.log (deleted)`). Khởi động lại server (log mới có mặt) rồi chạy lại `test:security`: **PASS toàn bộ** (log `day28-shots/final-security2.log`).

### §6.2 Diễn tập vòng tròn (A6)

Script `~/workspace/hoa-tuoi-demo/.pi-tmp/a6-rehearsal.mts` (1 danh mục + 5.000 SP, độ trễ 250 ms/truy vấn, DB scratch `hoa_shop_a6_rehearsal`, xóa sau khi xong). Log `day28-shots/A6-rehearsal.log`:

- Bản sao lưu: **42.672 byte, 5.001 hàng**, định dạng 2, commit `''`.
- Khôi phục vào DB trống trong **12,5 s** (mỗi truy vấn chậm 250 ms); hàng migration đã dọn: Page `chinh-sach-bao-mat` (id=1).
- Đếm lại trong DB đích: Product=5.000, Category=1 — khớp. DB diễn tập đã xóa.

### §6.3 Route cron/health (server standalone :3000)

Log `day28-shots/route-check.log`, `dedup-route.log`:

- cron không auth → **401**; sai secret → **401**; đúng secret → **200** (`backup skipped/missing-blob-token` — local không có token Blob, đúng kỳ vọng; `cleanup ok 0/0`).
- `GET /api/health/backup`: chưa từng thành công → **503** `{"ok":false}`; vừa thành công → **200** `{"ok":true}`; thành công 40 giờ trước → **503** `{"ok":false}`.
- Dedup qua route thật (server chạy với `BLOB_READ_WRITE_TOKEN` giả — dedup xảy ra TRƯỚC khi chạm Blob — đặt `lastAuto` = bây giờ rồi gọi cron): **200** `{"ok":true,"backup":{"status":"skipped","reason":"recent-success"}}`. Server đã khởi động lại bình thường sau đó (không còn token giả).

### §6.4 Probe CDP các trang chạm tới (B2/B4)

Log `day28-shots/probe28.log`, ảnh `day28-shots/probe28-dashboard.png`: **6/6 PASS** — Tổng quan có cảnh báo "quá 36 giờ" + banner `data-testid="dashboard-backup-warning"`; trang Sao lưu hiện "Lần thử gần nhất" + "lỗi (backup-failed)" và "Lần sao lưu tự động thành công gần nhất"; trang Sẵn sàng có mục "Sao lưu tự động" ghi "hơn 36 giờ". Phiên admin mint tạm qua DB rồi xóa sau probe; trạng thái `lastAuto`/`lastAttempt` đã khôi phục về trước khi probe.

### §6.5 DB về đường chuẩn sau mọi lần chạy

21 sản phẩm / 3 đơn / 4 danh mục / 4 trang / 28 siteSettings / 5 orderItems / 4 shippingZones, còn lại 0, `seo.allowIndexing=false`. Cặn do test để lại (1 giỏ + 1 hàng giỏ, `import_mappings` 3, `rate_limit_events` 32 từ e2e/test:security) đã dọn bằng script tạm (chỉ xóa 2 bảng telemetry/tra cứu, không đụng hàng nghiệp vụ) và kiểm lại bằng `dbcount28`.

## §7. Đã kiểm / Chưa kiểm

### Đã kiểm (số liệu thật, xem §6)

- A1–A6 (trừ A6 đã chạy riêng, xem §6.2), B1–B6, C1–C5, D1–D5, E1–E2.
- Battery đầy đủ trên cây cuối; e2e 160/160 (sau fixup); diễn tập vòng tròn D5 (69/69 hàng) và A6 (5.001 hàng); route cron/health + dedup; probe CDP 6/6; test:head.
- Không thêm migration, không thêm dependency, không đổi luồng đặt hàng.

### Chưa kiểm

- **Sao lưu live CHƯA kiểm** (Phần F chưa làm — xem §F). Live vẫn chạy code `v1.0-rc3`, chưa có code Ngày 28.
- **E3: ảnh Blob của live CHƯA KIỂM** (live chưa có ảnh Blob thật).
- **`npm audit` CHƯA KIỂM** — thử lại 30/11 ~19:28 (log `day28-shots/npm-audit.log`): proxy chặn endpoint audit, 403 `policy_denied` (`POST /-/npm/v1/security/audits/quick`). Không khẳng định 0. Không đổi dependency trong Ngày 28 (chỉ thêm script + file test), nên trạng thái này không đổi so với Ngày 27.
- **Kiểm độc lập của Pi Em (§8) ĐÃ CHẠY 01/12 ~02:45–03:10** — battery độc lập exit 0, diễn tập vòng tròn riêng đạt, route + probe đạt; xem §8. Đã đẩy + tag `v1.0-rc4` sau kiểm độc lập (chờ live-check).
- Live smoke / go-live / security-scan-live: chưa chạy (chỉ chạy sau khi đẩy).

## §8. Kiểm độc lập của Pi Em (01/12/2026 ~02:45–03:10, chạy trên cây cuối `fc3edf0`)

Đã đọc đặc tả `~/workspace/ngay-28-dac-ta.md` nguyên văn trước khi kiểm. Không dùng lại kết quả của team — tự chạy battery, tự diễn tập vòng tròn, tự kiểm route và probe CDP.

### §8.1 Battery độc lập — `VERIFY_FULL_EXIT=0`

Log: `~/workspace/day28-pi-shots/pi-verify-full28.log` (+ `/tmp/verify-*.log`).

| Bước | Kết quả Pi Em |
|---|---|
| typecheck | PASS (6s) |
| lint | PASS (14s) — lần chạy đầu FAIL do chính file nháp của Pi Em (`.pi-tmp/pi-dbcount28.mts` dùng `any`, eslint quét cả `.pi-tmp/`); đã xóa file nháp và chạy lại sạch. Đây là lỗi probe của Pi Em, không phải lỗi code Ngày 28. |
| unit | **728/728** (30s) |
| test:db | **275/275** (112s) |
| build | PASS (82s) |
| test:security | **PASS** (35s) — kiểm động 74/74, quét live 23/23 (xem `/tmp/verify-test-security.log`) |
| test:head (chạy riêng) | **TẤT CẢ ĐẠT** — 6 pass, 2 skip volatile như thường; `/faq` đạt (flake không tái hiện). Lần chạy đầu FAIL 8/8 vì chưa khởi động server (test:head cần server :3000) — đã start server rồi chạy lại. Log `day28-pi-shots/pi-test-head28.log`. |
| e2e | **160/160** (shop 31, checkout 16, admin 46, totp 13, quality 54), DB về đường chuẩn |

### §8.2 Diễn tập vòng tròn riêng — PASSED

Script riêng `~/workspace/hoa-tuoi-demo/.pi-tmp/pi-rehearsal28.mts` (đã xóa sau khi chạy), log `day28-pi-shots/pi-rehearsal28.log`, tệp `pi28-backup-v2.bin` (6.732 byte) + `pi28-backup-v1.bin`:

- Sao lưu v2 từ DB app: formatVersion `2`, migration `20261130170000_day26_d_policy_drafts`, `headerAuthenticated=true`, rowCounts khớp DB app (21 SP / 3 đơn / 4 trang / 4 danh mục).
- **Sửa 1 byte trong header (migration) → v2 từ chối** ("giải mã thất bại"); **sửa 1 byte ciphertext → từ chối**. AAD xác thực header đúng như đặc tả C1.
- Dựng tệp v1 (không AAD, byte `0x01`, formatVersion `"1"`) từ cùng dữ liệu → đọc được, `headerAuthenticated=false`, có cảnh báo "header của bản v1 không được xác thực".
- Khôi phục v2 vào DB scratch vừa `migrate deploy`: đúng 1 trang migration; dry-run không cờ → từ chối (Page=1), không xóa gì; dry-run có cờ → báo sẽ dọn đúng 1 hàng, chưa xóa; `--confirm` không cờ → từ chối; `--confirm --clear-migration-rows` → **17/17 bảng khớp header**, đã dọn 1 hàng migration, SP đầu tiên khớp nội dung DB app, **SP mới id 22, đơn mới id 4**.
- Tệp v1 khôi phục vào DB đã có dữ liệu → từ chối. Tệp v1 khôi phục vào DB trống (script riêng `pi-v1restore28.mts`, log trong `pi-rehearsal28.log`): formatVersion `1`, `headerAuthenticated=false`, đã dọn 1 hàng migration, số hàng khớp (21/3/4) — **V1 RESTORE INTO EMPTY DB PASSED**.
- DB diễn tập đã xóa; khóa test sinh ngẫu nhiên trong tiến trình, không ghi ra đĩa.

### §8.3 Route cron/health + dedup — PASSED

Chạy trên server standalone :3000 (code Ngày 28), log trong các lệnh kiểm (không ghi file riêng ngoài `pi-standalone-dedup28.log`):

- cron không auth → **401**; sai secret → **401**; đúng secret → **200** `skipped/missing-blob-token`, cleanup ok 0/0 (local không có token Blob — đúng kỳ vọng).
- `GET /api/health/backup`: chưa từng thành công → **503** `{"ok":false}`; vừa thành công → **200** `{"ok":true}`; thành công 40 giờ trước → **503** `{"ok":false}`.
- Dedup qua route thật (server chạy với `BLOB_READ_WRITE_TOKEN` giả — dedup xảy ra trước khi chạm Blob, đặt `lastAuto` = bây giờ rồi gọi cron): **200** `{"ok":true,"backup":{"status":"skipped","reason":"recent-success"}}`. Server đã khởi động lại sạch sau đó (không còn token giả).

### §8.4 Probe CDP các trang chạm tới (B2/B4) — 6/6 PASS

Script riêng `.pi-tmp/pi-probe28.mjs` (đã xóa), log `day28-pi-shots/pi-probe28.log`, ảnh `pi-probe28-dashboard.png` + `pi-probe28-readiness.png`. Phiên admin mint tạm qua DB rồi xóa sau probe; trạng thái `lastAuto` (40 giờ trước) / `lastAttempt` (error/backup-failed) đặt tạm rồi dọn sạch sau probe:

- Tổng quan có banner cảnh báo "quá 36 giờ" (`data-testid="dashboard-backup-warning"`).
- Trang Sao lưu hiện "Lần thử gần nhất" + "lỗi (backup-failed)" và "Lần sao lưu tự động thành công gần nhất".
- Trang Sẵn sàng có mục "Sao lưu tự động" ghi hơn 36 giờ.
- Lưu ý: tiến trình probe treo sau khi in 6/6 PASS (WebSocket CDP không đóng, `cdp.close()` không được gọi trong script) — đã kill tay PID node + Chrome; kết quả đã ghi đủ trong log, không ảnh hưởng kiểm chứng.

### §8.5 Đọc code đối chiếu đặc tả (không chỉ chạy test)

- A: `BACKUP_TRANSACTION_OPTIONS` (maxWait 15s/timeout 60s) cho `createBackup`, `RESTORE_TRANSACTION_OPTIONS` (30s/300s) cho `restoreBackup`, `wakeDatabase` (tối đa 3 lần) trước sao lưu, `RESTORE_BATCH_SIZE = 500`, `maxDuration = 60` trên cả route cron và route tải.
- B: `dailyJobsHttpStatus` — error → 500, skipped trên production (trừ dedup `recent-success`) → 503; `backup.lastAttempt` ghi sau MỖI lần thử (kể cả skipped/error); tải thành công thì ghi `lastAutoSuccessAt` ngay cả khi xóa bản cũ lỗi (`pruneWarning` riêng); `isBackupConfigured` = đủ cả 3 biến; readiness: đã cấu hình mà chưa thành công thì tính vào điểm (không excluded), chưa cấu hình vẫn excluded như cũ.
- C: `setAAD` trên đúng các byte magic + version + headerLen + header; v1 vẫn đọc (cảnh báo + `headerAuthenticated=false`); header thêm `commit`; hậu tố tên tệp `randomBytes(16)` = 32 hex; `FORMAT.md` đã cập nhật.
- D: `MIGRATION_INSERTED_ROWS` (1 trang `chinh-sach-bao-mat`), `assertOnlyMigrationRows`, cờ `--clear-migration-rows` dọn trong cùng transaction + in ra trước khi xóa; `docs/van-hanh.md` §5.3 viết lại đủ các điểm D3 (DB mới trống, nhánh Neon từ `main` có sẵn dữ liệu không dùng làm đích, migrate → dry-run → --confirm → kiểm số hàng → MỚI đổi `DATABASE_URL` trên Vercel + redeploy, seed chèn dữ liệu mẫu nếu trỏ sớm, bản sao lưu cũ hơn migration thì checkout đúng commit, giữ cả 2 khóa).
- E: `backup:images -- --from-backup=<tệp.bin>` bỏ qua kiểm `DATABASE_URL` production, không chạm DB; vẫn qua `safeFetch`. **E3 (ảnh Blob của live) vẫn CHƯA KIỂM** — live chưa có ảnh Blob thật (chỉ ảnh giữ chỗ); giữ nguyên trạng thái "chưa kiểm" trong báo cáo này.
- `package.json` diff: chỉ thêm script `backup:create` + 1 file test vào `test:db`; `package-lock.json` không đổi (không thêm dependency). Không thêm migration. Không đổi luồng đặt hàng. Indexing vẫn TẮT, bank vẫn TẮT.

### §8.6 Chưa kiểm được (giữ nguyên trạng thái)

- **Sao lưu live CHƯA kiểm** (Phần F — cần Henry đặt `CRON_SECRET` + `BACKUP_ENCRYPTION_KEY` trên Vercel rồi redeploy).
- **E3: ảnh Blob của live CHƯA KIỂM** (live chưa có ảnh Blob thật).
- **`npm audit` CHƯA KIỂM** — thử lại 01/12 ~03:09 (log `day28-pi-shots/pi-npm-audit28.log`): proxy chặn endpoint audit, 403 `policy_denied` (`POST /-/npm/v1/security/audits/quick`). Không khẳng định 0. Không đổi dependency trong Ngày 28 nên trạng thái không đổi so với Ngày 27.
- Live smoke / go-live / security-scan-live: chạy sau khi đẩy (xem §8.7).

### §8.7 Sau kiểm độc lập — ĐÃ ĐẨY + LIVE (ghi sau khi làm)

- (Pi Em ghi sau khi đẩy xong: remote main, tag `v1.0-rc4`, kết quả live-check.)

**Đã đẩy + tag 01/12 ~03:15 (giờ VN):** remote main `aae1faa` (9 commit: 8 của team + §8 của Pi Em; two-dot diff so với local main chỉ còn `ci.yml` local-only), tag **`v1.0-rc4` trên `aae1faa`**. Live-check sau đẩy: smoke **22/22**, go-live **6/6**, security-scan-live **24/24** (log `day28-pi-shots/pi-smoke-live28.log`, `pi-golive-live28.log`, `pi-security-live28.log`). `GET /api/cron/daily` live → **503** (chưa có `CRON_SECRET` — đúng kỳ vọng, code Ngày 28 đã live); `GET /api/health/backup` live → **503** `{"ok":false}` (chưa từng thành công — route mới này chứng tỏ code Ngày 28 đã deploy). Indexing vẫn TẮT (noindex + robots Disallow). **Sao lưu live vẫn CHƯA kiểm** — chờ Henry đặt `CRON_SECRET` + `BACKUP_ENCRYPTION_KEY` trên Vercel + redeploy (Phần F).

## §9. Fixup Ngày 28 — lỗi null ở cột Json khi khôi phục (01/12/2026, chạy trên cây cuối `29b4fad`, CHƯA ĐẨY, CHƯA TAG)

Verdict của Claude 01/12 ~08:20 (chat verdict Ngày 28): Ngày 28 **CHƯA ĐÓNG** — còn một lỗi chặn ở đường khôi phục. Kết luận từ đọc mã (chưa tái hiện): `deserializeRow` gán `null` trần cho mọi giá trị null rồi đưa vào `createMany`; các cột `ImportBatch.mappingJson`, `ImportBatch.payload`, `ImportRow.payload` là `Json?`; theo hiểu biết của Claude về Prisma 6, null trần bị từ chối ở các cột này, phải dùng `Prisma.DbNull`/`JsonNull`. App tự tạo ra trạng thái đó (`cleanupStaleImportRowPayloads` đặt `ImportRow.payload = Prisma.DbNull` cho lô cũ hơn 7 ngày). Hậu quả dự kiến: sao lưu báo thành công, `--confirm` lỗi và rollback toàn bộ; dry-run không phát hiện; test khôi phục không nhắc tới ImportBatch/ImportRow.

### §9.1 Kết luận cuối — Claude sai về cơ chế, đúng về lỗi

Sau khi kiểm chứng bằng test đỏ + thí nghiệm cơ chế + diễn tập, kết luận chính xác là:

- **Claude SAI về cơ chế lỗi:** null trần KHÔNG bị từ chối, không lỗi, không rollback. `createMany`/`create` với null trần ở cột `Json?` đều thành công.
- **Claude ĐÚNG về lỗi (bản chất):** null trần ở cột `Json?` được Prisma ghi thành **JSON null, không phải SQL NULL**. Vòng tròn sao lưu/khôi phục biến SQL NULL thành JSON null một cách lặng lẽ — dữ liệu bị sai ngữ nghĩa mà không báo lỗi nào. Đây là lỗi thật, cần sửa đúng như R2 của Claude (`deserializeRow`: cột `Json` mà null → `Prisma.DbNull`).

Bằng chứng cơ chế (thí nghiệm tối giản `pi-json-mech-check.mts`, log `day28-fixup-shots/pi-json-mech-check.log`, kiểm bằng SQL `IS NULL` trên DB scratch):

| Cách ghi | Kết quả SQL |
|---|---|
| `createMany` + null trần | `payload IS NULL` = **false** (JSON null) |
| `create` + null trần | `payload IS NULL` = **false** (JSON null) |
| `createMany` + `Prisma.DbNull` | `payload IS NULL` = **true** (SQL NULL) |
| `create` + `Prisma.JsonNull` | `payload IS NULL` = **false** (JSON null) |

Và một bài học kiểm thử quan trọng: **Prisma client đọc cả SQL NULL lẫn JSON null về đều thành JS `null`** (đã kiểm: đọc `JsonNull`, `DbNull`, bỏ qua field, cả null lồng trong JSON `{a: null}` đều trả về `null` thuần — log `pi-json-read-check.log`). Vì vậy so sánh giá trị đọc về (`=== null`) KHÔNG phân biệt được hai trạng thái; chỉ có `IS NULL` trong SQL mới phân biệt được.

### §9.2 R1 — test đỏ trước, và cái bẫy "xanh giả"

Test mới trong `src/lib/backup/restore.db.test.ts` (describe "Fixup Ngày 28 R1/R2 — Json NULL qua vòng tròn sao lưu/khôi phục", 2 test):

- **R1:** DB nguồn có 1 ImportBatch `mappingJson`/`payload` NULL + 1 ImportRow `payload` NULL, cùng 1 lô có JSON thật và 1 ImportRow `payload = Prisma.JsonNull`; sao lưu rồi khôi phục vào DB trống; kiểm JSON thật còn nguyên, các trường NULL đúng là SQL NULL.
- **R2 (test canh):** duyệt DMMF — mỗi model trong `EXPORTED_MODELS` (17 bảng) có 1 hàng kiểm: mọi cột nullable → NULL, cột bắt buộc điền dummy theo kiểu, enum lấy từ DMMF, FK giải quyết theo tên quan hệ hoặc quy ước `<Model>Id`; sau khôi phục kiểm từng cột bằng SQL `IS NULL`. **Sửa Ngày 29 E (theo verdict Claude):** câu cũ "thêm cột nullable mới mà fixture chưa phủ thì test đỏ" là sai — test canh tự điền NULL cho cột nullable mới nên nó KHÔNG tự đỏ khi thêm cột; nó đỏ khi khôi phục xử lý sai cột đó (vd ghi JSON null thay vì SQL NULL như lỗi fixup) hoặc khi gặp kiểu/khóa ngoại mà builder không dựng được.

Diễn biến (log `day28-fixup-shots/`):

1. **Lần chạy đầu: XANH GIẢ** (file `R1-false-green.log`, tên cũ `R1-red.log` đã đổi tên cho đúng) — 2/2 pass trên code chưa sửa. Nguyên nhân: assertion lúc đó so sánh giá trị đọc về (`=== null`) và `SELECT "<col>" AS v` rồi so `v === null`; cả hai đều mù trước JSON null vs SQL NULL (xem §9.1). Kết luận "Claude sai" lúc đó là SAI — commit `6f3b271` ghi message đó đã được sửa lại bằng rebase (thành `f7add94`, message trung tính) sau khi sự thật lộ ra.
2. **Thí nghiệm đọc** (`pi-json-read-check.log`) chứng minh các trạng thái null đều collapse về `null` khi đọc — từ đó suy ra assertion phải dùng `IS NULL`.
3. **Diễn tập vòng tròn bắt được lỗi thật** (xem §9.4): sau khôi phục, hàng lô cũ `payload IS NULL` = **false** trong khi DB nguồn là true — đây mới là **đỏ thật**.
4. **Sửa assertion sang `IS NULL` rồi chạy lại trên code chưa sửa → ĐỎ THẬT** (log `R1-red2.log`): fail 2/2, R1 rớt tại `false !== true` ở kiểm `mappingJson IS NULL`.
5. **Áp dụng R2 rồi chạy lại → XANH THẬT** (log `R1-green.log`): pass 2/2.

Một phát hiện phụ, đã kiểm nhưng KHÔNG sửa: `serializeValue(Prisma.JsonNull)` trả `{}` thay vì `null` (đỏ trong `R1-red-unit.log`). Nhưng đường sao lưu không bao giờ gặp `JsonNull`/`DbNull` — khi đọc từ DB, Prisma luôn trả về `null` thuần (log `pi-json-read-check.log`) — nên nhánh đó không tới được qua backup. Unit test viết cho quirk này đã được revert (file `backup.test.ts` về nguyên trạng, unit vẫn 21/21 ở lần kiểm đó); quirk chỉ ghi nhận ở đây, không đổi `serializeValue`.

### §9.3 R2 — sửa `deserializeRow` + FORMAT.md

`src/lib/backup/restore.ts` (`deserializeRow`): field có `type === "Json"` mà giá trị null → `Prisma.DbNull`; các cột khác null trần vẫn đúng (String?/Int?/DateTime? → SQL NULL). Không đổi `serializeValue`, không đổi định dạng tệp, không thêm migration/dependency.

`src/lib/backup/FORMAT.md`: ghi rõ JSON null và SQL NULL đều đọc về thành `null` thuần nên trong tệp JSONL cả hai đều là `null`; khi khôi phục, `deserializeRow` map null ở cột `Json` thành `Prisma.DbNull` (không đưa null trần — null trần vào `createMany` ở cột `Json?` Prisma ghi thành JSON null, chỉ phân biệt được bằng SQL `IS NULL`); nhờ đó cả hai đều khôi phục thành SQL NULL, không phân biệt được hai trạng thái sau một vòng tròn. Câu chữ trong commit `f7add94` ban đầu nói "deserializeRow đưa null vào createMany, Prisma ghi thành SQL NULL" là SAI với code chưa sửa — đã sửa lại trong commit `29b4fad` cho đúng cơ chế (chỉ đúng sau khi dùng `DbNull`).

**Tệp v1/v2 cũ vẫn khôi phục được, không đổi định dạng:** `serializeValue`/`createBackup` không đổi (diff fixup không chạm `index.ts`, không đổi version định dạng); tệp v1 được test C5 trong `test:db` bao phủ (pass trong battery §9.5); tệp v2 cũ chứa `null` cho các trường Json NULL — byte giống hệt tệp v2 mới — và đường khôi phục mới chỉ đổi cách ghi null (thành SQL NULL đúng). Diễn tập §9.4 dùng backup v2 mới tạo qua cùng writer.

### §9.4 Diễn tập vòng tròn có lô nhập đã dọn payload — PASSED (sau sửa)

Script riêng `.pi-tmp/pi-fixup-rehearsal.mts` (đã xóa trước battery), log `day28-fixup-shots/fixup-rehearsal.log`. DB nguồn scratch `hoa_shop_fixup_rehearsal_src`: lô cũ 8 ngày (2 ImportRow có JSON thật) + lô mới (1 hàng) + 1 danh mục + 1 SP + 1 đơn:

- `cleanupStaleImportRowPayloads()` dọn đúng **2 hàng** lô cũ; kiểm SQL: hàng cũ `payload IS NULL` = true, hàng mới còn nguyên.
- Backup v2: **2.514 byte**, formatVersion `2`.
- Khôi phục vào DB đích scratch: **17/17 bảng khớp header**; sau khôi phục hàng lô cũ `payload IS NULL` = true (kiểm bằng SQL), lô mới JSON nguyên vẹn, lô cũ giữ nguyên `mappingJson`/`payload` của nó.
- Sequence đúng: SP mới id **2**, đơn mới id **2**.
- **ALL FIXUP REHEARSAL CHECKS PASSED.**

Chú ý: lần chạy diễn tập ĐẦU (trước sửa) **FAIL** đúng ở kiểm `IS NULL` sau khôi phục — đó là bằng chứng đỏ độc lập với test R1/R2. Lần chạy đầu cũng để lại DB scratch; lần chạy sau (sau sửa) đã dọn sạch. Một lỗi script diễn tập (kiểm lô cũ phải NULL trong khi lô cũ vốn có JSON thật — chỉ các HÀNG bị dọn) đã sửa trong script rồi chạy lại. Tệp `fixup-rehearsal-backup.bin` trong `day28-fixup-shots/` mã hóa bằng khóa ngẫu nhiên chỉ sống trong tiến trình diễn tập, đã mất — không giải mã lại được, không dùng làm bằng chứng khôi phục.

### §9.5 Battery đầy đủ — `VERIFY_FULL_EXIT=0` (lần chạy 4, trên cây `29b4fad`)

Log: `~/workspace/day28-fixup-shots/fixup-verify-full.log` (+ `/tmp/verify-*.log`).

| Bước | Kết quả |
|---|---|
| typecheck | PASS (7s) |
| lint | PASS (13s) |
| unit | **728/728** (38s) |
| test-db | **277/277** (105s) — tăng từ 275 (Ngày 28) nhờ 2 test fixup R1/R2 |
| build | PASS (75s) |
| test-security | **PASS** (36s) — 250/250 |
| e2e | **160/160** (shop 31, checkout 16, admin 46, totp 13, quality 54; 699s) |
| test:head (chạy riêng) | **TẤT CẢ ĐẠT** — log `fixup-test-head.log`; lần chạy đầu FAIL 8/8 vì chưa khởi động server (cần server :3000) — đã start standalone rồi chạy lại; `news-detail` SKIP 404 (trang volatile, cần fixture trong DB) như thường. |

Ba lần chạy battery trước đó KHÔNG đạt và đều có nguyên nhân ngoài code fixup (ghi rõ để không nhầm là lỗi code):

1. **Lần 1:** verify.sh PASS hết, e2e chết ngay khi khởi động: `spawn /usr/bin/google-chrome ENOENT` — VM đã bị thay, Chrome mất. Đã cài lại Chrome 158.0.8127.88 từ Google .deb (sau khi gỡ mirror cogentco khỏi `ubuntu.sources`).
2. **Lần 2:** test-db **272/277, fail 5** — do lần 1 e2e đã seed-shop vào DB app rồi chết trước khi dọn (dư bài "E2E Tin shop" id 26 và dữ liệu e2e khác), làm 5 test đếm số hàng rớt (danh mục P1+P5, header count backup, `--confirm` từ chối, `getHomeData`, `listRelatedNews`). Không phải lỗi fixup. Đã dựng lại DB về đường chuẩn rồi chạy lại.
3. **Lần 3:** bị giết giữa chừng — **VM bị thay lần nữa** (service restart ~01:43), tiến trình battery chết ở test-db, Postgres + Chrome mất theo. Đã dựng lại toàn bộ hạ tầng (xem §9.7) rồi chạy lại lần 4.

### §9.6 Chưa kiểm được (giữ nguyên trạng thái từ §8.6)

- **Sao lưu live CHƯA kiểm** (Phần F — cần Henry đặt `CRON_SECRET` + `BACKUP_ENCRYPTION_KEY` trên Vercel rồi redeploy). Fixup này không ảnh hưởng sao lưu (chỉ đổi đường khôi phục), nên Henry vẫn làm Phần F được ngay.
- **E3: ảnh Blob của live CHƯA KIỂM** (live chưa có ảnh Blob thật).
- **`npm audit` CHƯA KIỂM** — không chạy lại trong fixup (proxy chặn endpoint audit, 403 `policy_denied` đã xác nhận 01/12 ~03:09, xem §8.6). Không đổi dependency trong fixup nên trạng thái không đổi.

### §9.7 Sự cố môi trường trong fixup (01/12 ~01:40–02:00)

- VM bị thay giữa chừng (service restart ~01:43): Postgres 16 + Chrome mất. Đã dựng lại: gỡ mirror cogentco khỏi `/etc/apt/sources.list.d/ubuntu.sources`; `apt-get update` của runtime replay (PID 828) kẹt 3:37 không có kết nối mạng, lists trống — đã kill đúng PID 828 (không kill shell replay cha), rồi `apt-get update` của mình xong trong 10s; cài `postgresql-16`, `pg_ctlcluster 16 main start`; `node ~/workspace/rebuild-flower-db.mjs` + `prisma migrate deploy` + `npm run db:seed` + `recreate-test-data.ts` + `reset-allow-indexing-off.ts`; cài lại Chrome 158.0.8127.88. DB về đúng đường chuẩn (21 SP / 3 đơn / 4 danh mục / 4 trang / 28 siteSettings / 5 orderItems / 4 shippingZones, `allowIndexing=false`).
- Không bao giờ truyền `DATABASE_URL` thật làm `--shadow-database-url` cho `prisma migrate diff`.

### §9.8 Commit fixup (local, CHƯA ĐẨY, CHƯA TAG — Pi Em kiểm độc lập xong mới đẩy/tag v1.0-rc5)

| Commit | Nội dung |
|---|---|
| `f7add94` | R1/R2: test vòng tròn Json NULL + FORMAT.md (test canh DMMF mọi cột nullable, kiểm bằng SQL `IS NULL`) |
| `ae43d9a` | R3: `backup-*.bin` vào `.gitignore` (backup:create ghi tệp vào thư mục hiện tại, repo public; đã kiểm `git check-ignore` trước đó không chặn) |
| `29b4fad` | R2: `deserializeRow` map null ở cột Json thành `Prisma.DbNull` (null trần thành JSON null, không phải SQL NULL) |

Local main `29b4fad`; remote main vẫn `9e8ff6f`; tag `v1.0-rc4` giữ nguyên trên `aae1faa`. Không thêm migration, không thêm dependency, không đổi luồng đặt hàng. Indexing vẫn TẮT, bank transfer vẫn TẮT. `ci.yml` local-only (không nằm trong các commit fixup).

## §10. Kiểm độc lập của Pi Em cho fixup (01/12/2026, trên cây cuối `94a9bcf`)

### §10.1 Đọc code đối chiếu đặc tả fixup của Claude

- `deserializeRow` (`src/lib/backup/restore.ts`): field `type === "Json"` mà giá trị null → `Prisma.DbNull`; các cột khác null trần vẫn đúng (String?/Int?/DateTime? → SQL NULL). Khớp R2.
- `FORMAT.md`: ghi đúng cơ chế đã kiểm chứng (JSON null và SQL NULL đều đọc về thành `null` thuần nên trong tệp JSONL cả hai đều là `null`; khôi phục map null ở cột `Json` thành `DbNull`; không phân biệt được hai trạng thái sau một vòng tròn). Khớp R2.
- `.gitignore`: thêm `backup-*.bin` (R3). Đã kiểm `git check-ignore backup-123.bin` → chặn đúng.
- Test mới (`src/lib/backup/restore.db.test.ts`, describe "Fixup Ngày 28 R1/R2"): hàng kiểm cho mọi model trong `EXPORTED_MODELS` (17 bảng) theo đúng thứ tự khóa ngoại; R1 kiểm `mappingJson`/`payload` NULL + JSON thật + `JsonNull`; R2 (test canh) duyệt DMMF, mọi cột nullable kiểm bằng SQL `IS NULL` (không so giá trị đọc về — đúng bài học "xanh giả"). Khớp R1/R2.
- Diff fixup (04c9376..94a9bcf): 5 tệp, 429 thêm / 1 xóa — chỉ `restore.ts` (11 dòng), `FORMAT.md`, `.gitignore`, test, báo cáo. Không chạm `index.ts` (không đổi định dạng), không migration, không dependency.

### §10.2 Diễn tập vòng tròn riêng của Pi Em — PASSED

Script riêng `.pi-tmp/pi-fixup-rehearsal.mts` (log `~/workspace/day28-fixup-pi-shots/pi-rehearsal-fixup.log`, tệp sao lưu `pi-fixup-backup-v2.bin` 2.528 byte — khóa ngẫu nhiên chỉ sống trong tiến trình, đã mất, không giải mã lại được):

- **Cơ chế (DB riêng, kiểm bằng SQL `IS NULL`):** null trần → `IS NULL=false` (JSON null); `Prisma.DbNull` → `IS NULL=true` (SQL NULL); `Prisma.JsonNull` → `IS NULL=false` (JSON null). Prisma client đọc cả ba về đều thành JS `null` — xác nhận độc lập kết luận §9.1, và xác nhận Claude sai về cơ chế (null trần không bị từ chối) nhưng đúng về lỗi (SQL NULL bị biến thành JSON null lặng lẽ).
- **Cleanup đúng hàm thật:** `cleanupStaleImportRowPayloads()` (chạy trong tiến trình riêng với `DATABASE_URL` trỏ sang DB nguồn — `db` toàn cục tạo lúc load module nên không import trực tiếp trong tiến trình chính) dọn đúng **2 hàng** lô cũ 8 ngày; kiểm SQL: hàng cũ `payload IS NULL` = true, hàng mới còn JSON nguyên vẹn.
- **Sao lưu v2:** 2.528 byte, `formatVersion="2"` (chuỗi, không phải số — lần chạy đầu của script Pi Em FAIL tại assertion `=== 2` do lỗi script của Pi Em, đã sửa thành `"2"` rồi chạy lại; không phải lỗi code).
- **Khôi phục:** dry-run không cờ → trả báo cáo (ghi `Page` 1 hàng đã có dữ liệu), không xóa gì; dry-run có cờ → báo sẽ dọn 1 hàng migration, vẫn chưa xóa; `--confirm` không cờ → từ chối; `--confirm` có cờ → **17/17 bảng** khớp header, `verifiedCounts` khớp; sau khôi phục hàng lô cũ `payload IS NULL` = true (kiểm bằng SQL), hàng lô mới JSON nguyên vẹn, `mappingJson`/`payload` lô cũ nguyên vẹn; sequence đúng: SP mới id **2**, đơn mới id **2**.
- **Đính chính §8 (Ngày 28):** báo cáo Ngày 28 ghi "dry-run không cờ → từ chối" — diễn đạt chưa chính xác. Sự thật (đã kiểm lại cả ở code `fc3edf0` lẫn code hiện tại): dry-run KHÔNG bao giờ từ chối — nó chỉ báo cáo bảng đã có dữ liệu và không ghi gì; chỉ `--confirm` mới từ chối. Hành vi đúng, chỉ lời ghi trong §8 là lỏng.
- **ALL PI FIXUP REHEARSAL CHECKS PASSED.**

### §10.3 Đối chiếu log của team (không tin mù)

- `R1-red2.log`: đỏ thật — R1 rớt tại `false !== true` ở kiểm `mappingJson IS NULL`; R2 canh rớt tại `ImportBatch.mappingJson sau khôi phục phải là SQL NULL`.
- `R1-green.log`: pass 2, fail 0 (sau sửa).
- `pi-json-mech-check.log`: khớp bảng cơ chế §9.1 (null trần → JSON null, `DbNull` → SQL NULL, `JsonNull` → JSON null).
- `fixup-verify-full.log` (team, lần 4): e2e 160/160 (shop 31, checkout 16, admin 46, totp 13, quality 54), `VERIFY_FULL_EXIT=0`.
- `fixup-test-head.log` (team): TẤT CẢ ĐẠT (news-detail SKIP 404 như thường).
- `fixup-rehearsal.log` (team): ALL FIXUP REHEARSAL CHECKS PASSED — 17/17 bảng, `payload IS NULL` đúng, SP id 2, đơn id 2.

### §10.4 Battery của Pi Em trên cây cuối — `VERIFY_FULL_EXIT=0`

Log: `~/workspace/day28-fixup-pi-shots/pi-verify-full-fixup.log` (chạy trên cây `94a9bcf`, 01/12 ~09:07–09:22).

| Bước | Kết quả |
|---|---|
| typecheck | PASS (6s) |
| lint | PASS (17s) |
| unit | **728/728** (chạy lại riêng, log `pi-unit-fixup.log`) |
| test-db | **277/277** (chạy lại riêng, log `pi-test-db-fixup.log`) |
| build | PASS (96s) |
| test-security | PASS (36s) |
| e2e | **160/160** (shop 31, checkout 16, admin 46, totp 13, quality 54; 615s) |
| test:head (chạy riêng, sau khi dựng lại hạ tầng) | **TẤT CẢ ĐẠT** — log `pi-test-head-fixup.log` (6 pass, 2 skip volatile như thường) |

Ghi chú trung thực: log `/tmp/verify-*.log` của lần chạy battery bị mất khi VM thay (tmpfs) nên số đếm unit/test-db không trích lại được từ log battery — đã chạy lại riêng hai bước đó trên cùng cây `94a9bcf` (exit 0 cả hai) để có số liệu. Lần chạy test:head đầu FAIL 6/6 với HTTP 500 — do Postgres chưa chạy sau khi VM thay (server trả lỗi `Can't reach database server at localhost:5432`), không phải lỗi code; sau khi dựng lại hạ tầng (gỡ mirror cogentco, kill đúng PID 811 apt-get update kẹt của replay, cài lại postgresql-16, `pg_ctlcluster 16 main start`, rebuild DB + migrate + seed + recreate-test-data + reset `allowIndexing=false`, cài lại Chrome 158.0.8127.88) và khởi động lại server, chạy lại thì TẤT CẢ ĐẠT. Battery chạy trên cây `94a9bcf`; commit §10 này chỉ thêm nội dung báo cáo, code không đổi so với cây đã kiểm.

### §10.5 Đẩy remote + tag v1.0-rc5 + live-check — ĐÃ XONG (01/12 ~13:2x)

- Đẩy theo đúng quy tắc branch+cherry-pick: branch `push-fixup-rc5` từ remote main `9e8ff6f`, cherry-pick 5 commit local (`f7add94`, `ae43d9a`, `29b4fad`, `94a9bcf`, `d20b4a7`) → `1810b2d`; two-dot diff branch-vs-local-main = **chỉ `.github/workflows/ci.yml`** (không đẩy ci.yml — token không có quyền workflow); push `push-fixup-rc5:main` OK; **remote main = `1810b2d`**; branch đã xóa, askpass #174 đã xóa. Ghi chú: lịch sử local main và remote main là hai dòng song song (cherry-pick cùng cây, khác hash) — đã xác minh `git diff 9e8ff6f 04c9376` chỉ có ci.yml trước khi cherry-pick.
- **Tag `v1.0-rc5` trên `1810b2d`, đã đẩy** (ls-remote xác nhận cả main và tag cùng trỏ `1810b2d`). Tag `v1.0-rc4` giữ nguyên trên `aae1faa`, không đụng tới.
- Live-check trên https://flowershop-steel.vercel.app/ (sau khi Vercel deploy bản mới): **smoke 22/22, go-live 6/6, security-scan-live 24/24** (log `pi-smoke-live-fixup.log`, `pi-golive-live-fixup.log`, `pi-security-live-fixup.log`). `GET /api/cron/daily` live → 503, `GET /api/health/backup` live → `{"ok":false}` — vẫn chưa có env, Part F vẫn chờ Henry. Indexing vẫn OFF (robots.txt Disallow: /).

## §F. Phần F — CHƯA LÀM (cần Henry)

Henry đặt `CRON_SECRET` + `BACKUP_ENCRYPTION_KEY` (Production) trên Vercel, cất khóa vào trình quản lý mật khẩu (mất khóa = mất mọi bản sao lưu), rồi **redeploy**; kiểm `BLOB_READ_WRITE_TOKEN` đã có. Sau lượt cron đầu: trang Sao lưu hiện thời điểm thành công; Blob có tệp trong `backups/`. Henry tải một bản từ admin, khôi phục vào DB local trên máy giữ khóa, đối chiếu số hàng. Không dán khóa, secret, URL Blob vào chat, log hay báo cáo.

## Commit local (chưa đẩy, chưa tag)

| Commit | Nội dung |
|---|---|
| `3a0d244` | A: giới hạn thời gian transaction + đánh thức DB + chèn theo lô |
| `9843e02` | B: sao lưu hỏng thì phải biết |
| `36e13b9` | D: quy trình khôi phục làm theo được khi có sự cố |
| `36debad` | D5: sửa chỗ vướng diễn tập §5.3 |
| `79f8b14` | C: định dạng tệp v2, header được GCM xác thực |
| `f2762d6` | E: sao lưu được ảnh của live từ tệp sao lưu |
| `3d103c5` | C (fixup e2e): assertion phiên bản định dạng 1 → 2 |

Local main `3d103c5`; remote main vẫn `803391b` (v1.0-rc3). Tag đích `v1.0-rc4` là việc của Pi Em sau kiểm độc lập.

Fixup Ngày 28 (01/12, xem §9 — local main `29b4fad`, remote main `9e8ff6f`, tag `v1.0-rc4` giữ nguyên trên `aae1faa`, CHƯA ĐẨY, CHƯA TAG):

| Commit | Nội dung |
|---|---|
| `f7add94` | R1/R2: test vòng tròn Json NULL + FORMAT.md (test canh DMMF mọi cột nullable, kiểm bằng SQL `IS NULL`) |
| `ae43d9a` | R3: `backup-*.bin` vào `.gitignore` |
| `29b4fad` | R2: `deserializeRow` map null ở cột Json thành `Prisma.DbNull` |

## Sự cố môi trường trong ngày

- VM bị thay nhiều lần trong ngày 30/11 (lần cuối ~19:28, giữa lúc probe CDP): Postgres sập, Chrome mất. Đã dựng lại theo công thức: `pg_ctlcluster 16 main start`; gỡ mirror cogentco khỏi `/etc/apt/sources.list.d/ubuntu.sources` rồi `apt-get update`; `node ~/workspace/rebuild-flower-db.mjs` (tự cấp CREATEDB) + `prisma migrate deploy` + `npm run db:seed` + `recreate-test-data.ts` + `reset-allow-indexing-off.ts`; cài lại Chrome 158.0.8127.88 từ Google .deb. DB về đúng đường chuẩn; battery cuối chạy lại trên môi trường mới (xem §6.1).
- Không bao giờ truyền `DATABASE_URL` thật làm `--shadow-database-url` cho `prisma migrate diff`.

## Hàng đợi (chưa lấy — lấy theo thứ tự khi Pi Em kiểm xong hoặc khi bị chặn)

1. Giữ thêm bản theo tuần (8 tuần) ngoài 14 bản ngày.
2. Không xóa bản cũ khi số đơn hoặc sản phẩm của bản mới giảm trên 50% so với bản trước; ghi cảnh báo.
3. `npm audit`: thử lại ở môi trường không bị chặn; không được thì ghi nguyên trạng.
4. Sửa chú thích sai ở route tải (tệp vẫn nằm trọn trong RAM trước khi stream).
5. Cập nhật `docs/go-live-checklist.md` mục 10 bằng câu trích từ trang gốc: "You shall only use the Services under a Hobby plan for your personal or non-commercial use." (https://vercel.com/terms, mục 4).
6. Điều tra flake `/faq` và hydration #418.

## Log / bằng chứng

- `~/workspace/day28-shots/`: `verify-full.log`, `e2e.log`, `e2e-admin-rerun.log`, `A-*.log`, `B-*.log`, `B4-*.log`, `B5-*.log`, `C-*.log`, `C5-*.log`, `D-*.log`, `D5-*.log`, `E-*.log`, `rehearsal-d5.log`, `A6-rehearsal.log`, `route-check.log`, `dedup-route.log`, `probe28.log`, `probe28-dashboard.png`, `test-head.log`, `final-typecheck.log`, `final-lint.log`, `final-unit.log`, `final-testdb.log`, `final-build.log`, `final-security.log` (1 FAIL giả do log bị xóa), `final-security2.log` (PASS), `npm-audit.log`, `chrome-install.log`, `chrome-install2.log`, `apt-vm2.log`, `rebuild-vm2.log`, `migrate-vm2.log`, `seed-vm2.log`, `recreate-vm2.log`, `reset-index-vm2.log`, `standalone-*.log`.
- Scratch trong repo (`~/workspace/hoa-tuoi-demo/.pi-tmp/`) đã xóa sau khi kiểm xong; server standalone đã dừng; cổng 3000 trống.
- Fixup Ngày 28 (`~/workspace/day28-fixup-shots/`): `R1-false-green.log` (lần chạy đầu xanh giả — assertion so giá trị, mù JSON null), `R1-red2.log` (đỏ thật 0/2 sau khi sửa assertion sang `IS NULL`), `R1-green.log` (xanh thật 2/2 sau sửa), `R1-red-unit.log`/`R1-green-unit.log` (quirk `serializeValue(JsonNull)` → `{}`, đã revert test), `pi-json-null-check.log`, `pi-json-read-check.log` (đọc collapse mọi trạng thái null về JS `null`), `pi-json-mech-check.log` (null trần → JSON null, `DbNull` → SQL NULL), `fixup-rehearsal.log` (diễn tập PASSED sau sửa; lần đầu FAIL ở kiểm `IS NULL`), `fixup-verify-full.log` (battery lần 4 `VERIFY_FULL_EXIT=0`), `fixup-test-head.log` (TẤT CẢ ĐẠT), `fixup-standalone.log`, `rebuild-fixup2.log`/`rebuild-fixup3.log`, `migrate-fixup2.log`, `seed-fixup2.log`, `recreate-fixup2.log`, `reset-index-fixup2.log`, `apt-fixup.log`/`apt-fixup2.log`, `pg-install-fixup.log`, `chrome-install-fixup.log`/`chrome-install-fixup2.log`, `fixup-rehearsal-backup.bin` (khóa đã mất, không giải mã lại được).
