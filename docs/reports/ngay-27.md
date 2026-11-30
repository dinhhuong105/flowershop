# Báo cáo Ngày 27 — Sao lưu, diễn tập khôi phục, dọn dữ liệu định kỳ (30/11/2026)

Nền: commit `07b5228` (Ngày 26 §15). Đặc tả: `~/workspace/ngay-27-dac-ta.md` (đọc cùng `~/workspace/bao-mat-dac-ta.md`).

**Quy trình: không vi phạm — chưa đẩy lên remote, chưa gắn thẻ `v1.0-rc3` (chờ kiểm độc lập cuối ngày, §6). `ci.yml` giữ local-only (diff `07b5228..HEAD` rỗng). Không thêm dependency: diff `package.json` chỉ thêm 2 script (`backup:images`, `backup:restore`) + danh sách file test.**

**Sao lưu live CHƯA kiểm.** Live `https://flowershop-steel.vercel.app/api/cron/daily` trả **404** (xem §6.5) — bản deploy trên Vercel vẫn là code trước Ngày 27, chưa có route cron; chưa đặt `CRON_SECRET`/`BACKUP_ENCRYPTION_KEY` trên Vercel. Mọi khẳng định về sao lưu trong báo cáo này chỉ đúng ở mức local.

## Phần A. Lõi sao lưu — ĐÃ LÀM XONG 30/11/2026

- `src/lib/backup/index.ts` (+ `FORMAT.md`): xuất qua Prisma trong một transaction `RepeatableRead` → JSONL → gzip (`mtime: 0` để lặp lại được) → AES-256-GCM. Envelope: magic `HFBK` + version byte `0x01` + headerLen uint32BE + header JSON + IV 12 B + tag GCM 16 B + ciphertext. Header: `formatVersion "1"`, `createdAt` ISO UTC, migration mới nhất từ `_prisma_migrations`, models (17), `rowCounts` đủ 17 bảng, `contentSha256` của JSONL gốc.
- Gồm 17 model (kể cả `AdminTwoFactor` để khôi phục không làm 2FA tắt lặng); loại 4: `AdminSession`, `AdminPendingSession`, `AdminLoginAttempt`, `RateLimitEvent`. Test canh: mỗi model trong Prisma DMMF phải nằm ở danh sách "gồm" hoặc "loại" — thêm bảng mới mà quên thì test đỏ.
- Khóa `BACKUP_ENCRYPTION_KEY` (base64, 32 byte) phải khác `AUTH_ENCRYPTION_KEY` (so theo byte đã giải mã, timing-safe); thiếu/sai/trùng → throw, không tạo tệp, không ghi bản rõ. `.env.example` thêm tên biến + cách sinh + cảnh báo.
- Test mới: `backup.test.ts` 15 ca unit (không DB), `backup.db.test.ts` 2 ca DB.
- Kiểm độc lập (§6): `npm run test` 720/720, `test:db` 255/255 đều gồm các ca này; diễn tập vòng tròn tự chạy (§6.3) dùng đúng `createBackup` này.
- Sự cố môi trường (không phải lỗi code, xem `day27-shots/A-results.md`): VM bị thay giữa chừng (~11:25), role `hoa` mất → dựng lại Postgres + `migrate deploy` + `db seed` + `recreate-test-data.ts`, chạy lại `test:db` 230/230 lúc đó.

### Mục để lại / chưa đạt (Phần A)

Không có. Lưu ý: `getBackupKey()` throw cả khi `AUTH_ENCRYPTION_KEY` thiếu/sai (không xác minh được khác nhau) — theo đúng đặc tả.

## Phần B. Khôi phục — ĐÃ LÀM XONG 30/11/2026

- `src/lib/backup/restore.ts` + `scripts/backup-restore.ts` (`npm run backup:restore -- <tệp>`): mặc định dry-run (giải mã, in header + số hàng, không ghi); `--confirm` chỉ ghi vào DB đã migrate và trống; bảng nào có dữ liệu (kể cả do migration chèn sẵn) phải xử lý tường minh — ở diễn tập, 1 trang do migration chèn sẵn được xóa tường minh trước khi khôi phục. Đích không phải localhost cần thêm `--i-know-this-is-production`. Giữ nguyên ID và thời gian, đặt lại sequence, đúng thứ tự khóa ngoại (kể cả danh mục cha–con), một transaction, lỗi thì rollback toàn bộ. Từ chối khi: sai khóa, tệp bị sửa/cụt, phiên bản lạ, migration không khớp.
- Test mới: `restore.db.test.ts` 11 ca DB (gồm các ca từ chối).
- Diễn tập vòng tròn của team (log `day27-shots/B-rehearsal.log`, dữ liệu stress 150 SP + 60 đơn + 30 tin + 20 danh mục): sao lưu **22.815 byte, 62 ms**, tổng 537 hàng; khôi phục **1.117 ms**; so số hàng + checksum sha256 từng bảng chính ↔ phụ: **17/17 KHỚP**; SP mới id=313, đơn mới id=114 (sequence đúng); kiểm tệp mã hóa: **0/257** chuỗi tên/SĐT khách mẫu xuất hiện dạng rõ. DB chính về baseline sau dọn.
- Kiểm độc lập (§6.3): tự chạy lại vòng tròn ngắn trên DB baseline (không stress) — **17/17 bảng khớp**, SP mới id=22, đơn mới id=4.

### Mục để lại / chưa đạt (Phần B)

Không có. Khôi phục từ giao diện web không làm (ngoài đặc tả).

## Phần C. Chạy tự động và tải tay — ĐÃ LÀM XONG 30/11/2026

- `GET /api/cron/daily` (`src/app/api/cron/daily/route.ts` + `src/lib/backup/cron.ts` + `src/lib/cron-auth.ts`): `Authorization: Bearer $CRON_SECRET`, so sánh timing-safe (băm SHA-256 hai phía rồi `timingSafeEqual`). Thiếu env → 503, sai → 401, cả hai không chạm DB. `vercel.json`: crons `0 19 * * *` (≈ 02:00–02:59 giờ VN, xem mục để lại), giữ `regions: ["sin1"]`.
- Tải tệp mã hóa lên Blob với tên có hậu tố ngẫu nhiên, giữ 14 bản mới nhất; chỉ xóa bản cũ sau khi bản mới tải lên thành công, chỉ xóa trong prefix `backups/`. Store đang Public nên mã hóa là bắt buộc; URL không xuất hiện trong log hay trang công khai (đã kiểm bằng grep log: 0 kết quả).
- Thiếu khóa hoặc token thì bỏ qua sao lưu, vẫn dọn dẹp. Sao lưu và dọn dẹp độc lập (try/catch riêng): một bên lỗi, bên kia vẫn chạy. Phản hồi chỉ trạng thái + số đếm.
- Nút "Tải bản sao lưu" (`POST /api/admin/backup/download`, `BackupDownloadForm.tsx`): nhập lại mật khẩu + TOTP khi 2FA bật (dùng lại `verifyExportReauth`), rate limit, ghi nhật ký, phản hồi stream. E2E nút tải (suite admin, 5 ca mới): chưa đăng nhập → 401; sai mật khẩu → 401; đúng mật khẩu → 200 + tệp mã hóa (magic `HFBK`, 28.457 byte với dữ liệu stress); tệp tải về giải mã được bằng khóa local.
- Trang Sẵn sàng thêm mục: lần sao lưu tự động thành công gần nhất dưới 36 giờ (`backup.lastAutoSuccessAt`); chưa từng sao lưu → "Cần xem" nhưng `excludedFromTotal=true`, không tính vào tổng cho tới khi có sao lưu thật.
- Test mới: `cron-auth.test.ts` 8 ca unit; `cron.db.test.ts` 9 ca DB; `readiness.test.ts` +2 ca. Quét tĩnh có ngoại lệ cron tường minh + kiểm rằng route thật sự kiểm secret.
- Kiểm độc lập (§6.4): tự chạy lại đủ 4 ca trên route thật — không header → 401, sai secret → 401, unset env → 503, đúng secret → 200 (`backup skipped/missing-blob-token` + `cleanup ok 0/0`).

### Mục để lại / chưa đạt (Phần C)

1. **Sao lưu live CHƯA kiểm** — env chưa có trên Vercel, live trả 404 (chưa deploy code Ngày 27), xem §6.5.
2. Cron Vercel Hobby chạy trong khoảng giờ, không đúng 02:00 chính xác (xem mục để lại tổng hợp).

## Phần D. Dọn dẹp — ĐÃ LÀM XONG 30/11/2026

- `src/lib/cleanup.ts` + `runDailyCleanup()`: xóa `rate_limit_events` cũ hơn 24 giờ (mọi cửa sổ ≤ 1 giờ); xóa giỏ ACTIVE hết hạn, chưa gắn đơn. `scripts/cleanup-carts.ts` refactor gọi chung lib (giữ CLI `npm run cleanup:carts`); `pruneRateLimitEvents` chỉ còn được gọi trong test. Không đụng đơn hàng và `email_outbox` (đã kiểm: đơn + 2 hàng outbox không đổi sau cleanup).
- Độc lập backup/cleanup hai chiều: backup lỗi → cleanup vẫn chạy (có từ Phần C); cleanup lỗi (qua tham số test-only `runCleanup?`) → backup vẫn ok, tải 1 bản lên Blob mock, ghi `lastAutoSuccessAt`; cả hai cùng lỗi → cả hai đều báo error.
- Ngưỡng 24h: hàng 24h+5s bị xóa, 24h−5s còn (kiểm ±5s vì "đúng 24h" không ổn định do thời gian trôi). Chạy thật trên DB local: giỏ trước 2 → sau 1, exit 0.
- Test mới: `cleanup.db.test.ts` 4 ca; `cron.db.test.ts` +2 ca độc lập hai chiều (tổng `cron.db.test.ts` 9 ca, `cleanup.db.test.ts` 4 ca).

### Mục để lại / chưa đạt (Phần D)

Không có. Ghi nhận: `settingsAudit` 103 → 0 do chính bộ `test:db` cũ (test clean-production) dọn, không phải Phần D; sau các lần chạy battery/e2e Ngày 27 số này lên lại 109 (nhật ký audit từ các lần chạy test, không phải dữ liệu shop).

## Phần E. Tài liệu + backup:images — ĐÃ LÀM XONG 30/11/2026

- `docs/van-hanh.md` mục 5 viết lại (§5.1–§5.5, rollback → §5.6, dữ liệu test local → §5.7): sao lưu tự động ĐÃ CÓ (cron Vercel `0 19 * * *` ≈ 02:00–02:59 VN, AES-256-GCM lên Blob prefix `backups/`, giữ 14 bản, dọn dẹp cùng cron); XÓA câu "giữ 7 ngày" sai — ghi rõ Neon Free chỉ giữ lịch sử 6 giờ, nhánh `snapshot-2026-11-26` là điểm khôi phục thủ công cũ; quy trình khôi phục từng bước (§5.3: lấy tệp ở đâu, khóa cất ở đâu + cảnh báo **MẤT KHÓA LÀ MẤT MỌI BẢN SAO LƯU**, dry-run, migration khớp, DB trống đã migrate + bước xóa tường minh hàng migration chèn sẵn, `--confirm`, đối chiếu số hàng, đặt đơn mới + tạo SP mới chứng minh sequence, ảnh không nằm trong tệp sao lưu).
- `README.md`: đoạn sao lưu viết lại cho khớp van-hanh + cập nhật số ca test (unit 719, test:db 255 lúc đó — số cũ 386/92 từ Ngày 17 đã lỗi thời). `docs/go-live-checklist.md` thêm mục 10 — gói Vercel trước khi mở bán (Hobby chỉ phi thương mại, shop thật nhiều khả năng cần Pro/chuyển host; nguồn là bản trích Điều khoản bên thứ ba chưa mở được trang gốc, Henry cần TỰ XÁC NHẬN — không viết như sự thật đã kiểm chứng). `docs/huong-dan-quan-tri.md` §9 thêm 1 dòng về trang Cài đặt → Sao lưu. `.env.example` không sửa (đã có từ A/C). `.gitignore` thêm `backup-images/`.
- Mới: `src/lib/backup/images.ts` (+ `scripts/backup-images.ts`, `npm run backup:images`, chỉ DB localhost, chỉ đọc), `images.test.ts` 5 ca unit (+1 ca hồi quy SSRF của kiểm độc lập, §6.2), `images.db.test.ts` 1 ca DB. Ảnh liệt kê từ schema thật: `Product.images` (+ bản thu nhỏ `-t` suy ra), `Category.coverImage`, `NewsArticle.coverImage`, `OrderItem.image`, `SiteSetting` general.logo / general.favicon / seo.defaultOgImage. Không gồm `ImportRow.payload` và `SettingsAudit` — ghi rõ trong docstring.
- Chạy thử `npm run backup:images` trên DB local (30/11 ~12:25): **20 tham chiếu, 1 URL duy nhất** (`/images/placeholder.svg` — SP mẫu đang dùng ảnh giữ chỗ; 21 SP nhưng chỉ 20 tham chiếu vì 1 SP có mảng images rỗng), **tải được 1, thiếu 0**; thư mục `backup-images/20261130-122517/` (đã xóa khi dọn cuối ngày, §6.6; bản sao manifest ở `day27-shots/E-backup-images-manifest.json`).

### Mục để lại / chưa đạt (Phần E)

Không có. Lưu ý: thư mục `backup-images/` thử nghiệm đã xóa ở §6.6.

## Phần F. Cổng chất lượng (kiểm độc lập, §6) — ĐẠT

Xem §6 chi tiết. Tóm tắt: `verify:full` exit 0; unit 720/720; test:db 255/255; e2e 160/160 (668 s); `test:security` TẤT CẢ ĐẠT; smoke live 22/22; go-live-check 6/6 (lần cuối; 2 lần trước flake 5/6 do proxy, xem §6.5); security-scan-live 24/24. **Chưa đẩy, chưa gắn thẻ `v1.0-rc3` — chờ quyết định của coordinator.**

## Bảng byte / thời gian sao lưu + khôi phục

| Diễn tập | Tổng hàng | Sao lưu | Khôi phục | So sánh |
|---|---|---|---|---|
| B — dữ liệu stress (team, `B-rehearsal.log`) | 537 | 22.815 byte, 62 ms | 1.117 ms | 17/17 bảng: số hàng + sha256 KHỚP |
| F — DB baseline, tự chạy (§6.3, `F-rehearsal.log`) | 186 | 9.107 byte, 283 ms | 3.241 ms (gồm khởi động tsx) | 17/17 bảng: số hàng + sha256 KHỚP; DB chính không đổi |
| C — tải tay e2e (team) | dữ liệu stress | tệp tải về 28.457 byte (magic `HFBK`), giải mã được | — | — |

## Bảo mật (bảng S1–S12 — mục mới Ngày 27)

| Nhóm | Số ca mới | PASS/FAIL | Phát hiện (mức độ) | Đã sửa (commit) | Phần chưa test |
|---|---|---|---|---|---|
| S1 Phân quyền | cron-auth 8 unit + cron.db 9 + readiness 2 | PASS | Không có | Route cron không dùng phiên admin mà dùng Bearer secret (ngoại lệ tường minh trong quét tĩnh S1 + kiểm route thật §6.4); `POST /api/admin/backup/download` `requireAdmin` + nhập lại mật khẩu/TOTP + rate limit | — |
| S2 Phiên/đăng nhập | 0 | PASS | Không có | Không đổi; tải tay dùng lại `verifyExportReauth` | — |
| S3 Tiêm nhiễm | 0 | PASS | Không có | Không đổi | — |
| S4 CSRF | 0 | PASS | Không có | Route download kiểm Origin trùng Host (theo mẫu các route admin) | — |
| S5 Upload/ảnh | 0 | PASS | Không có | Không đổi | — |
| S6 SSRF | 1 ca hồi quy mới (unit) | **FAIL → PASS** | **LỖI THẬT, High: `backup:images` tải URL ảnh từ DB bằng `fetch` thô, bypass `safe-fetch`** — URL do admin nhập có thể trỏ loopback/IP nội bộ/metadata đám mây; quét tĩnh C7 báo FAIL (xem §6.2) | `31ab1fe`: đường mặc định dùng `safeFetch` (kind `image`, chặn loopback/IP nội bộ, ghim IP, tối đa 3 redirect, kiểm Content-Type + magic bytes); test cũ dùng cờ test-only `allowLoopbackForTest`; ca hồi quy: loopback + `169.254.169.254` bị chặn, 0 byte tải | Tải ảnh Blob thật qua safeFetch chưa chạy đầu cuối (DB local chỉ có ảnh giữ chỗ local; Blob URL thật chỉ có khi Henry tải ảnh thật lên) |
| S7 Tra cứu đơn/PII | 0 | PASS | Không có | Không đổi; tệp mã hóa kiểm 0/257 chuỗi tên/SĐT mẫu xuất hiện dạng rõ (Phần B) | — |
| S8 Logic nghiệp vụ | cleanup 4 ca DB | PASS | Không có | Cleanup không đụng đơn/email_outbox (đã kiểm trực tiếp Phần D) | — |
| S9 Giới hạn tốc độ | 0 | PASS | Không có | Route download có rate limit; cron không rate limit (đã có secret) | — |
| S10 Header/CSP | 24 live + 23 local | PASS | Không có | `security-scan-live.sh` live 24/24; local 23/23 (xem §6.1/§6.5) | — |
| S11 Chuỗi cung ứng/bí mật | quét tĩnh 91 ok | **FAIL → PASS** | 2 FAIL quét tĩnh lúc đầu kiểm độc lập: (1) `docs/reports/ngay-26.md:458` còn trích nguyên văn chuỗi mẫu khóa riêng PEM — **Medium (báo giả, không phải khóa thật)**; (2) xem S6 (C7, lỗi thật) | (1) `0efd2a1`: diễn đạt lại câu, không trích nguyên văn; (2) `31ab1fe` (xem S6). Sau sửa: quét tĩnh **91 ok, 0 FAIL** | **`npm audit --omit=dev` CHƯA KIỂM ĐƯỢC**: proxy VM chặn endpoint audit (`403 policy_denied`, log `F-audit.log`) — không bịa số 0. Không thêm dependency trong Ngày 27 (diff `package.json` chỉ scripts + danh sách test), nên rủi ro mới từ dependency là không có; lần kiểm gần nhất có kết quả là Ngày 26: 0 vulnerabilities |
| S12 Nhật ký/phục hồi | 0 | PASS | Không có | Log cron/server không chứa URL Blob (grep 0 kết quả, Phần C); nhật ký tải tay ghi lại; quy trình khôi phục đã diễn tập 2 lần (B + §6.3) | Kiểm thử xâm nhập độc lập của bên thứ ba (đề xuất ngoài phạm vi, theo `bao-mat-dac-ta.md`) |

**Tổng kết bảo mật Ngày 27: không Critical/High mở sau 2 fixup kiểm độc lập.** Log: `~/workspace/day27-shots/F-test-security.log` (test:security trong verify), `F-security-scan-live.log` (live 24/24), `F-audit.log` (audit bị chặn).

## Mục để lại (tổng hợp A/B/C/D/E/F)

1. **Sao lưu live CHƯA kiểm** — env chưa đặt trên Vercel; live trả 404 cho `/api/cron/daily` (chưa deploy code Ngày 27). Cần Henry đặt env + kiểm một lần chạy thật (xem "Chờ Henry" 1).
2. **`npm audit --omit=dev` CHƯA KIỂM ĐƯỢC** — proxy VM chặn endpoint audit (403 `policy_denied`). Không thêm dependency trong Ngày 27; lần kiểm gần nhất (Ngày 26) là 0 vulnerabilities.
3. **`/faq` flake + hydration #418 KHÔNG làm** theo đặc tả (ngoài phạm vi Ngày 27). Ghi nhận: trong lần `verify:full` của kiểm độc lập, `test:head` PASS ngay lần đầu (không tái hiện flake `/faq` lần này).
4. **Mục Sẵn sàng "sao lưu tự động" đang `excludedFromTotal`** cho tới khi có sao lưu thật (đúng thiết kế: `readiness.ts:492`); sau lần sao lưu thật đầu tiên, mục này mới tính vào tổng.
5. **Cron Hobby chạy trong khoảng giờ, không đúng 02:00 chính xác** — `vercel.json` đặt `0 19 * * *` (≈ 02:00 VN) nhưng gói Hobby không bảo đảm đúng giờ; tài liệu đã ghi "khoảng 02:00–02:59".
6. **Cron Vercel (vercel.json) là legacy, Vercel đang chuyển sang Schedules** — ghi chú theo đặc tả; chưa kiểm độc lập trang gốc của Vercel, cần theo dõi khi cấu hình/cập nhật sau này.
7. **go-live-check flake 2/4 lần chạy** (http-to-https trả 000): curl trực tiếp 11/12 lần trả 308 đúng; lần 000 duy nhất cũng xảy ra ở curl trực tiếp — do egress proxy của VM chập chờn với http://, không phải lỗi live. Lần chạy cuối 6/6 PASS.
8. **`settingsAudit` còn 109 hàng** sau battery/e2e (nhật ký audit từ các lần chạy test, không phải dữ liệu shop; không nằm trong baseline yêu cầu). DB `hoa_shop_shadow` còn tồn tại từ trước (không phải DB phụ của Ngày 27, không xóa).
9. ~~Không push, không tag~~ — vẫn giữ (chờ coordinator quyết định sau kiểm độc lập).

## Chờ Henry (nhắc đúng một lần)

1. **Đặt `CRON_SECRET` và `BACKUP_ENCRYPTION_KEY` trên Vercel, cất khóa vào trình quản lý mật khẩu** (mất khóa sao lưu là mất mọi bản sao lưu). Sau đó kiểm một lần chạy thật (cron chạy + tải được bản sao lưu + khôi phục thử ở local).
2. **Tự xác nhận gói Vercel Hobby trước khi mở bán** (Hobby chỉ dành cho mục đích cá nhân hoặc phi thương mại; shop bán hoa thật nhiều khả năng cần Pro hoặc chuyển nơi host — xem `docs/go-live-checklist.md` mục 10; nguồn là bản trích Điều khoản bên thứ ba, chưa mở được trang gốc).
3. Các mục cũ còn mở: dán `ci.yml` qua giao diện web GitHub + bật Dependabot alerts; gắn UptimeRobot cho `/api/health`; bật 2FA trước khi bật chuyển khoản; Gmail SMTP (tạo "mật khẩu ứng dụng", đặt `SMTP_URL`/`EMAIL_FROM` trên Vercel); dữ liệu thật khi có (sản phẩm và ảnh, khu vực và phí, nội dung chính sách, tên miền, SEO).

## §6. Kiểm độc lập của Tét Tơ (kiểm chứng lại toàn bộ Ngày 27) — ĐÃ XONG 30/11/2026

**Phạm vi:** đọc toàn bộ đặc tả Ngày 27 + `bao-mat-dac-ta.md` + kết quả các phần A–E + diff `07b5228..HEAD` (38 file, +3880/−86); tự chạy lại toàn bộ battery; tự chạy diễn tập vòng tròn ngắn; tự kiểm route cron thật; probe CDP tự viết bằng Chrome thật (không dùng lại probe của team); kiểm live chỉ đọc. Không tin báo cáo của team xây — mọi số dưới đây là số tự chạy lại.

**Sự cố giữa chừng:** không có — VM không bị thay trong phiên kiểm độc lập; PostgreSQL 16 + Chrome 158 còn nguyên từ đầu.

### §6.1. Battery — ĐẠT toàn bộ (exit 0, trừ audit bị chặn)

| Cổng | Kết quả | Thời gian | Log |
|---|---|---|---|
| typecheck | PASS | 14 s (verify) | `F-typecheck-lint.log`, `F-verify-full.log` |
| lint | PASS, 0 lỗi, **4 warning có sẵn** (2 `<img>`, 2 biến thừa — không thuộc file Ngày 27) | 55 s (verify) | `F-typecheck-lint.log` |
| unit | **720/720 PASS** (689 Ngày 26 + 31 mới: backup 15 + images 6 gồm 1 SSRF hồi quy + cron-auth 8 + readiness 2) | 84 s (verify) | `F-unit.log` |
| test:db | **255/255 PASS** (228 Ngày 26 + 27 mới: backup.db 2 + images.db 1 + restore.db 11 + cron.db 9 + cleanup.db 4) | 118 s (verify) | `F-test-db.log` |
| build | PASS | 120 s | `F-verify-full.log` |
| test:security | **TẤT CẢ ĐẠT** — quét tĩnh 91 ok / 0 FAIL; `security-live-check` local 74 PASS; `security-scan-live` local 23 PASS; `test:head` TẤT CẢ ĐẠT | 37 s (verify) / 67 s chạy riêng | `F-test-security.log` |
| test:e2e | **160/160 PASS** — shop 31, checkout 16, admin 46, totp 13, quality 54 | 668 s | `F-verify-full.log` |
| `verify:full` | **exit 0** (12:35:50–12:54:08 UTC) | ~18 phút | `F-verify-full.log` |
| `npm audit --omit=dev` | **CHƯA KIỂM ĐƯỢC** — proxy VM chặn endpoint audit (`403 policy_denied`); không bịa số 0 | — | `F-audit.log` |
| Không thêm dependency | ĐẠT — diff `package.json` chỉ scripts + danh sách test; diff `ci.yml` rỗng | — | — |

DB về đường chuẩn sau battery: 21 SP / 3 đơn / 4 danh mục / 4 trang, `seo.allowIndexing=false`, outbox 0, phiên admin 0 (giỏ e2e thừa 1 đã xóa ở §6.6).

### §6.2. Hai fixup do kiểm độc lập bắt được (đều đã commit, đều có test/chứng cứ)

1. **`0efd2a1` — S11 báo giả (quét tĩnh FAIL có sẵn từ Ngày 26).** `docs/reports/ngay-26.md:458` còn trích nguyên văn chuỗi mẫu khóa riêng PEM (chính §15 kể lại vụ fixup `d92f4e4`) nên `scripts/security-scan.mjs` báo FAIL "private key". Sửa: diễn đạt lại câu, giữ nguyên ý — giống cách `d92f4e4` đã làm cho dòng 347. Chỉ sửa đúng chỗ đó, không sửa nội dung khác của báo cáo Ngày 26.
2. **`31ab1fe` — LỖI THẬT, SSRF (High): `backup:images` tải URL remote bằng `fetch` thô (quét tĩnh C7 FAIL).** `src/lib/backup/images.ts` tải mọi URL http(s) lấy từ DB (do admin nhập) qua `fetch` trực tiếp, bypass `safe-fetch`: URL có thể trỏ loopback/IP nội bộ/metadata đám mây (`169.254.169.254`), redirect không kiểm lại, không giới hạn Content-Type/magic bytes. Phần E không phát hiện vì test dùng máy chủ giả loopback qua `fetch` mặc định. Sửa: đường tải mặc định dùng `safeFetch` (kind `image`, `maxBytes` giữ 10 MB, chặn loopback/IP nội bộ, ghim IP đã kiểm, tối đa 3 redirect, kiểm Content-Type + magic bytes + kích thước điểm ảnh); lý do lỗi giữ thông báo của `safeFetch` (vd "máy chủ trả HTTP 404") để manifest chẩn đoán được; test cũ truyền cờ test-only `allowLoopbackForTest: true` (script production không bao giờ đặt). Thêm ca hồi quy unit: không có cờ → URL loopback + `169.254.169.254` đều bị chặn, 0 byte tải. Sau sửa: quét tĩnh **91 ok, 0 FAIL**; unit images 6/6; `backup:images` trên DB local vẫn chạy (ảnh giữ chỗ local không qua mạng).
   - Lưu ý trung thực: tải ảnh Blob thật qua `safeFetch` chưa chạy đầu cuối — DB local chỉ có ảnh giữ chỗ `/images/placeholder.svg` (đường dẫn local, không qua mạng); chỉ kiểm được khi có URL Blob thật.

### §6.3. Diễn tập vòng tròn NGẮN tự chạy — ĐẠT (17/17 bảng khớp)

Script `F-rehearsal.mts` (đã xóa sau khi chạy; log `day27-shots/F-rehearsal.log`, tệp sao lưu `F-backup-baseline.bin` giữ làm bằng chứng):

| Bước | Kết quả |
|---|---|
| Baseline DB chính | 186 hàng (21 SP / 3 đơn / 4 danh mục / 4 trang / 28 SiteSetting / 109 SettingsAudit / 6 ImportMapping / 1 giỏ + 1 CartItem thừa từ e2e) |
| Sao lưu bằng `createBackup` | **9.107 byte, 283 ms**, migration `20261130170000_day26_d_policy_drafts`, tổng 186 hàng |
| DB phụ `hoa_shop_restore_f` | tạo mới → `migrate deploy` 10.226 ms, 26/26 migration |
| Xóa tường minh hàng migration chèn sẵn | 1 hàng ở `Page` (slug chính sách bảo mật) |
| Khôi phục `--confirm` | **3.241 ms** (gồm khởi động tsx), ghi 186 hàng |
| So sánh chính ↔ phụ | **17/17 bảng: số hàng + sha256 (JSONL đã sắp xếp, `serializeRow`) KHỚP** |
| Sequence trên DB phụ | SP mới id=22 (max cũ 21) → PASS; đơn mới id=4 (max cũ 3) → PASS |
| Dọn dẹp | DB phụ đã xóa; DB chính không đổi trong diễn tập (snapshot trước = sau) |

Khác với diễn tập Phần B: vòng này dùng DB baseline thật (không seed stress) và tự viết lại toàn bộ kịch bản, không dùng lại script của team.

### §6.4. Route cron thật trên standalone local — ĐẠT (4/4 ca)

Log `day27-shots/F-cron-route.log` (server :3000 với `CRON_SECRET` đã đặt; server :3001 với `CRON_SECRET` rỗng, dừng sau kiểm):

| Ca | Kết quả |
|---|---|
| Không header | 401 `{"ok":false,"error":"bad-secret"}` |
| Sai secret | 401 `{"ok":false,"error":"bad-secret"}` |
| `CRON_SECRET` unset, không header | 503 `{"ok":false,"error":"missing-secret-env"}` |
| `CRON_SECRET` unset, đúng secret | 503 `{"ok":false,"error":"missing-secret-env"}` |
| Đúng secret, thiếu BLOB token local | 200 `{"ok":true,"backup":{"status":"skipped","reason":"missing-blob-token"},"cleanup":{"status":"ok","rateLimitEventsDeleted":0,"cartsDeleted":0}}` |

Phản hồi chỉ trạng thái + số đếm, không lộ URL Blob hay secret. (Secret không in ra log/báo cáo.)

### §6.5. Probe CDP tự viết + kiểm live — ĐẠT, trừ sao lưu live chưa kiểm

**Probe CDP** (Chrome thật 158, phiên admin mint tạm trong DB rồi xóa sau; script `F-probe.mjs` đã xóa; log `F-cdp-probe.log`, ảnh `F-backup-{1440,390}.png`, `F-readiness-{1440,390}.png`): **20/20 PASS, 0 FAIL** — trang `/admin/settings/backup` + `/admin/readiness` × viewport 1440/390 × 5 kiểm (tải được không redirect login, không tràn ngang, không lỗi console/exception, axe 0 critical/serious, nút "Tải bản sao lưu" hiện đúng / trang Sẵn sàng có mục sao lưu). Đã xem ảnh: trang Sao lưu hiện "Chưa có lần sao lưu tự động nào thành công — cần đặt CRON_SECRET và BACKUP_ENCRYPTION_KEY trên Vercel thì cron mới chạy" + form tải tay (ô mật khẩu + nút "Tải bản sao lưu"); trang Sẵn sàng hiện "1/13 mục đã sẵn sàng" (mục sao lưu đang `excludedFromTotal` nên không tính).

**Live (chỉ GET/HEAD, không ghi gì lên production):**

| Kiểm | Kết quả |
|---|---|
| `GET /api/cron/daily` live | **404** `Không tìm thấy trang` (log `F-live-cron.log`) — bản deploy trên Vercel vẫn là code trước Ngày 27, chưa có route cron; kỳ vọng 503 trong đặc tả giả định code đã deploy. **Sao lưu live CHƯA kiểm.** |
| `smoke-live.sh` | **22/22 PASS** (log `F-smoke-live.log`) |
| `go-live-check.sh` | **6/6 PASS ở lần chạy cuối** (log `F-go-live-check.log`); 2/4 lần chạy trước 5/6, FAIL duy nhất `http-to-https` trả 000 — curl trực tiếp ngay sau đó trả 308 (11/12 lần 308, 1 lần 000) → flake do egress proxy của VM chập chờn với http://, không phải lỗi live (xem mục để lại 7) |
| `security-scan-live.sh` | **24/24 PASS** (log `F-security-scan-live.log`) — CSP/nonce, HSTS, nosniff, no-store admin/login, 404 thống nhất tra cứu đơn, payload SQLi/XSS không 500/không phản chiếu |

### §6.6. Dọn dẹp cuối — ĐÃ XONG

- Scratch trong `.pi-tmp` đã xóa (`F-rehearsal.mts`, `F-probe.mjs`, `F-cron-check.sh`, `F-cleanup.mts`); **giữ lại `dbcount.mts` + `dbcount27.mts`** (script đếm dùng chung từ các ngày trước, còn ích cho lần kiểm sau).
- DB phụ `hoa_shop_restore_f` đã xóa (kiểm bằng `SELECT datname`: chỉ còn `hoa_shop` + `hoa_shop_shadow` có từ trước).
- Giỏ thừa do e2e để lại (1 cart + 1 cartItem) đã xóa; server standalone :3000/:3001 đã dừng.
- Thư mục `backup-images/20261130-122517/` thử nghiệm của Phần E đã xóa (đã gitignore; chỉ còn bản sao manifest ở `day27-shots/E-backup-images-manifest.json`).
- DB cuối (đếm trực tiếp): **21 SP / 3 đơn / 4 danh mục / 4 trang, `email_outbox` 0, `admin_sessions` 0, `cart` 0, `seo.allowIndexing=false`**; `settingsAudit` 109 (nhật ký từ các lần chạy test, xem mục để lại 8).

### §6.7. Kết luận kiểm độc lập

- **ĐỦ ĐIỀU KIỆN ĐẨY (về mặt kỹ thuật local), với 2 ngoại lệ phải ghi rõ:** (1) `npm audit` chưa kiểm được do proxy chặn; (2) sao lưu live CHƯA kiểm (404 vì chưa deploy + chưa có env). Cả hai đều không phải lỗi code Ngày 27, nhưng coordinator cần quyết định có đẩy `v1.0-rc3` trước khi hai cổng này xanh hay không.
- 2 fixup kiểm độc lập (`0efd2a1`, `31ab1fe`) đều đã commit local, đều có test/chứng cứ; không còn FAIL quét tĩnh.
- Không thêm dependency, `ci.yml` không đổi, chưa đẩy, chưa tag — theo đúng quy tắc.

## §7. Kiểm độc lập của Pi Em (lần 2, sau §6) — 30/11 ~20:00–21:00

Pi Em đọc toàn bộ báo cáo §1–§6, đọc trực tiếp code backup/restore/cron/blob/download/readiness (không chỉ tin log của team), rồi chạy battery của mình từ đầu.

### §7.1. Bối cảnh: VM thay giữa chừng + 1 lỗi môi trường (không phải lỗi code)

- **Lần chạy `verify:full` đầu tiên của Pi Em bị giết giữa e2e** do VM thay (~20:16–20:19, log `pi-verify-full27.log`) — kết quả KHÔNG tính, chạy lại từ đầu (cùng quy tắc như Ngày 26 lần 3).
- Sau VM thay: hạ tầng dựng lại — Postgres 16 khởi động lại, DB rebuild (`migrate deploy` + seed + `recreate-test-data`, về đúng baseline 21 SP / 3 đơn / 4 danh mục / 4 trang), Chrome 158 cài lại từ .deb. (Apt replay của runtime giữ lock một lúc; đã gỡ mirror `cogentco` kẹt trước khi `apt-get update`.)
- **Lần chạy thứ hai rớt `test:db` 2 ca restore** (`khôi phục đúng…` và `lỗi giữa chừng (trùng slug) → rollback…`) với lỗi Postgres 42501 `permission denied to create database` — test `restore.db.test.ts` tạo DB phụ bằng chính role app `hoa`, mà role này trong cluster mới **thiếu quyền CREATEDB**. Đây là thiếu sót của môi trường rebuild, KHÔNG phải lỗi code Ngày 27: team chạy 255/255 vì cluster của họ có CREATEDB từ trước. Pi Em đã cấp `ALTER USER hoa CREATEDB` và sửa `~/workspace/rebuild-flower-db.mjs` để lần rebuild sau tự cấp CREATEDB (cả khi tạo role mới lẫn role đã có). Chạy lại `test:db`: **255/255 PASS**.

### §7.2. Battery trọn vẹn lần 3 — PASS toàn bộ (log `pi-verify-full27c.log`)

| Bước | Kết quả |
|---|---|
| typecheck | PASS (24s) |
| lint | PASS (47s) |
| unit | **720/720** |
| test:db | **255/255** (188s) |
| build | PASS (164s) |
| test:security | PASS (37s) |
| e2e | **160/160** — shop 31, checkout 16, admin 46, totp 13, quality 54 |
| `VERIFY_FULL_EXIT` | **0** |

### §7.3. `test:head` — ĐẠT (gồm /faq)

Lần 1 rớt 8/8 mục vì **chưa có server chạy** (`fetch failed`) — không phải lỗi shop. Khởi động standalone :3000 rồi chạy lại: **TẤT CẢ ĐẠT**, gồm `/faq`. Flake metadata /faq của Ngày 26 không tái hiện lần này.

### §7.4. Probe CDP tự viết — 15/15 PASS (log `pi27-cdp-probe2.log`)

Chrome thật 158, phiên admin mint tạm trong DB rồi xóa sau (script `probe-pi27.mjs`): trang `/admin/settings/backup` + `/admin/readiness` × viewport 1440/390 — tải được không redirect login, nút "Tải bản sao lưu" + ô mật khẩu hiện đúng, bấm Tải với mật khẩu trống → báo lỗi và không tải, không tràn ngang, 0 lỗi console, axe 0 critical/serious, trang Sẵn sàng có mục sao lưu tự động. **Ghi chú trung thực:** lần chạy đầu 14/15 — 1 FAIL là lỗi của chính probe (so sánh chuỗi `"true"` với giá trị boolean thật mà `evaljs` trả về); đã sửa probe và chạy lại 15/15.

### §7.5. Route cron tự kiểm trên server local — ĐẠT cả 4 ca

| Ca | Kết quả |
|---|---|
| Không header | **401** |
| Sai secret | **401** |
| Đúng secret (:3000) | **200** `backup skipped/missing-blob-token`, `cleanup ok 0/0` (local không có BLOB token, đúng như team ghi) |
| Secret unset (:3001, có/không header) | **503** `missing-secret-env` |

### §7.6. Diễn tập khôi phục vòng tròn của Pi Em — ĐẠT

Backup DB chính (9.110 byte) → DB phụ mới `hoa_shop_restore_pi27` (migrate deploy) → restore `--confirm` (dry-run trước, xóa tường minh Page do migration chèn sẵn) → so sánh từng bảng: **17/17 bảng khớp cả row counts lẫn sha256 nội dung**; tạo SP mới id **22** và đơn mới id **4** trên DB phụ (sequence đúng). DB phụ đã xóa; DB chính giữ nguyên. **Ghi chú trung thực:** script diễn tập của Pi Em lần đầu quên trường `total` + `paymentMethod` khi tạo đơn thử — lỗi script của Pi Em, không phải lỗi restore; đã sửa và chạy lại trọn vẹn, exit 0.

### §7.7. Một finding nhỏ — đã sửa (comment-only)

Docstring `src/lib/backup/blob.ts` nói route cron "bắt riêng" lỗi xóa bản cũ (bản mới đã lên thì sao lưu vẫn tính thành công) — **sai so với code thật**: `cron.ts` gộp create + upload + ghi mốc thời gian trong MỘT try, nên lỗi xóa làm trạng thái sao lưu thành `"error"` và mốc lần sao lưu cuối không được ghi, dù bản mới đã nằm an toàn trên Blob; lần chạy hôm sau tự lành (tải bản mới rồi thử xóa lại). Không vi phạm đặc tả, không phải lỗi hành vi. Đã sửa docstring cho đúng thực tế (commit fixup kèm §7). Kiểm lại sau fixup: typecheck 0, lint 0, unit **720/720**, test:security exit 0.

### §7.8. `npm audit` — vẫn CHƯA kiểm được

Thử lại độc lập: proxy chặn endpoint audit (403 `policy_denied`), giống team ghi. **Không khẳng định audit 0.** Ngày 27 không thêm dependency nào (diff `package.json` chỉ thêm 2 script).

### §7.9. Kết luận kiểm độc lập của Pi Em

- **ĐỦ ĐIỀU KIỆN ĐẨY `v1.0-rc3`, với đúng 2 ngoại lệ đã nêu ở §6.7:** (1) `npm audit` chưa kiểm được do proxy chặn; (2) sao lưu live CHƯA kiểm (live `/api/cron/daily` vẫn 404 vì code Ngày 27 chưa deploy + chưa có env). Cả hai đều không phải lỗi code.
- Không còn finding mở nào khác. DB cuối (đếm trực tiếp sau mọi lần chạy): **21 SP / 3 đơn / 4 danh mục / 4 trang, `email_outbox` 0, `admin_sessions` 0, `cart` 0, `seo.allowIndexing=false`**; `settingsAudit` 101, `rateLimitEvents` 15 (nhật ký từ các lần chạy test).
- Log kiểm của Pi Em: `~/workspace/day27-pi-shots/` (`pi-verify-full27c.log`, `pi-test-head2.log`, `pi27-cdp-probe2.log`, `pi27-rehearsal-backup.log`, `pi27-rehearsal-restore2.log`, `pi-fixup-*`).

