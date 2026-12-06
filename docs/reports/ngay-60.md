# Báo cáo Ngày 60 — kiểm live rc21 + dọn nợ test + E2E rate-limit qua HTTP thật + hủy đơn trả lại lượt mã — (Pi Em quyết định tag sau kiểm độc lập)

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ hai mươi ba liên tiếp (Henry)

- **Mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM** vì Henry quyết định 05/12 ~10:22 giờ VN: **"bỏ qua phần này đi, tập trung phát triển các chức năng của dự án"** — bỏ qua xoay khóa (P1 verdict Ngày 52) + diễn tập khôi phục + kiểm cron đêm 05→06/12, tập trung làm chức năng. Mục A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Claude đề nghị (verdict Ngày 59): Henry hoặc xếp một khung giờ cố định (khoảng 30–60 phút, Pi Em làm cùng), hoặc ghi rõ "hoãn đến khi nào".

## §0. Khảo sát (06/12 ~14:25–16:10 giờ VN)

- Nguồn: verdict Claude chat `ccb4baa5-3afe-4bf1-af5b-939d80ab4800`, ~14:25 giờ VN 06/12/2026; đặc tả `~/workspace/ngay-60-dac-ta.md`.
- Ngày 59 ĐÓNG, giữ tag v1.0-rc21. Ngày 60 thiên về chức năng theo ý Henry, kèm vài việc dọn nhỏ.
- Branch làm việc `day60-work`, HEAD team `06fff16` (5 commit: P2, P3, fix cách ly rate-limit, P4). Base so sánh: `4cc953e` (tag v1.0-rc21).
- **Xác nhận theo yêu cầu của Claude (điều phối viên kiểm trực tiếp trên repo):** `git diff e9cf503..4cc953e` chỉ chạm `docs/reports/ngay-59.md` (+9/−1) — chênh 111 dòng (sha256 `ea3d918409ae62d66edd864dd826a927b65b1054740bd627d81835afc7cc09d4` tại fd100d9) → 119 dòng (sha256 `57c8a72e5429e3f448807a7fdd703330de692dccc2d48fe457cb9308d93745af` tại 4cc953e) là do §10 thêm sau.
- **VM bị thay 1 lần trong ca** (~14:52 giờ VN, uptime 1 phút lúc kiểm, Postgres mất) — dựng lại NGAY theo quy tắc đứng: lần 1 `pi-rebuild-vm60.log` FAIL vì apt của runtime replay giữ khóa dpkg (đang cài postgresql-16 từ cache); đợi replay xong rồi chạy lại lần 2 `pi-rebuild-vm60b.log`: **PASS** (baseline 21/3/4, tự kiểm 9/9). Battery run 1b bị VM thay giết giữa chừng (không có dòng EXIT=), không được tính.
- Điều kiện tag rc22 (đề xuất, Pi Em quyết ở §10): có đổi code + mọi cổng xanh + unit ≥ 824, test-db ≥ 336, e2e ≥ 192 cộng test mới, og-image 18, test:head 6+2. V1 LIVE chưa kiểm (chờ Henry) không chặn tag.
- Quy tắc giữ nguyên: không ghi thử vào DB live hay Blob Production; 2FA và email vẫn TẮT; số test không giảm ở cổng nào; chỉ gắn tag mới khi có đổi code và mọi cổng xanh; mọi kết luận test-db đọc CẢ phần "✖ failing tests:" VÀ exit code; mỗi lần chạy dùng tên log DUY NHẤT trong `~/workspace/day60-shots/`, không ghi đè. Quy ước tên (verdict Ngày 57 mục 6): diễn tập khôi phục gọi là "mục A (diễn tập)", chức năng tra cứu đơn gọi là "tra cứu đơn".

## ĐÃ KIỂM (có bằng chứng — team làm, điều phối viên kiểm lại bằng log trực tiếp + battery đầy đủ 2 lần; log đọc trực tiếp, không tin miệng)

### P1. Kiểm live, chỉ đọc — ĐẠT (live đã rc21)

- Kiểm lúc **14:26 giờ VN 06/12/2026**, chỉ 3 GET đọc công khai, không ghi DB live hay Blob: `GET /api/health` → 200 `{"ok":true,"commit":"4cc953e"}` (đúng commit rc21); trang chủ `/` → 200; cron không secret `GET /api/cron/daily` → 401 `{"ok":false,"error":"bad-secret"}`. Push main đã tự deploy rc21, không cần quyết "lúc nào nâng".
- Log: `~/workspace/day60-shots/pi-p1-live60.log`. Điều phối viên kiểm lại trực tiếp sau đó: health vẫn `4cc953e`, home 200, cron 401.

### P2. Dọn nợ test, không đổi code production — ĐẠT

- Commit `1adf734` — chỉ đổi 2 file (`src/lib/voucher.db.test.ts` +68/−15, `e2e/run.mjs` +6/−1).
- **Hook dọn voucher:** thêm `cleanupTestData()` dọn theo dấu vết test (đơn qua bản chụp mã redemption tiền tố `T57`/`T58`, voucher theo tiền tố, SP tạm theo slug), thứ tự đơn → voucher → SP để thỏa FK; gọi ở cả `before` (dọn rác lần chạy trước bị ngắt) và `after`. Ca tranh lượt: ghi mã đơn thắng vào `createdOrderCodes` NGAY sau `Promise.allSettled`, trước mọi assert.
- **Chứng minh lỗi cũ (trước sửa):** cố ý sửa tạm assert ca tranh lượt 1 → 2 rồi chạy: `day60-p2-voucher-oldbug-fail-01.log` EXIT=1, fail 2 — ca tranh lượt rớt + hook `after` chết vì `Foreign key constraint violated ... voucher_redemptions_voucherId_fkey`; rác còn lại 6 voucher T57*/T58*, đơn `015YKPKBRV`, 2 SP tạm. Chạy lại ngay: `day60-p2-voucher-oldbug-rerun-02.log` EXIT=1, pass 0, `before` rớt, toàn bộ test bị cancel.
- **Chứng minh sau sửa:** `day60-p2-voucher-fixed-run1.log` EXIT=0, pass 7, fail 0 (tự dọn sạch rác demo lỗi cũ qua `before`, DB sau chạy sạch); `day60-p2-voucher-fixed-run2.log` EXIT=0, pass 7, fail 0. Thử fail cố ý trên code đã sửa: `day60-p2-voucher-fixed-tempfail.log` EXIT=1, fail 1 (chỉ đúng ca bị phá; hook `after` KHÔNG chết nữa), DB sau đó sạch; chạy lại `day60-p2-voucher-fixed-after-tempfail.log` EXIT=0, pass 7, fail 0.
- **Bộ đếm 418:** mẫu cũ `/418|Hydration/` → mẫu mới `/HTTP 418|status 418|418 I'm a teapot|#418|Hydration/` (giữ `#418` để theo dõi tham chiếu issue, giữ `Hydration`). Thử bằng script trích regex THẬT từ `e2e/run.mjs` trên 9 dòng log mẫu (`day60-p2-418-counter-check.log`, EXIT=0): trước đếm 8/9 (đếm nhầm cả 3 dòng PID/cổng `server pid 41823`, `chrome pid 1418`, `listen port 4180`); sau đếm 5/9 — chỉ ngữ cảnh HTTP thật, 3 dòng PID/cổng không bị đếm nhầm.
- Typecheck + eslint 2 file đổi: EXIT=0 (1 warning có sẵn từ trước: `sleep` import thừa ở `e2e/run.mjs:12`, không phải do P2).
- Giới hạn: chỉ chạy file `voucher.db.test.ts` đơn lẻ trong ca P2; cổng test-db đầy đủ do battery của điều phối viên chạy (xem §6). Giỏ hàng mồ côi (token ngẫu nhiên) vẫn chưa quét được theo tiền tố — đã ghi chú trong code là vô hại với lần chạy sau.

### P3. E2E rate-limit voucher qua HTTP thật — ĐẠT

- Commit `208dab6` — 3 file mới/sửa (+159/−1): suite mới `e2e/day60-voucher-ratelimit.e2e.mjs` (118 dòng), 2 helper test trong `e2e/lib/e2e-db.ts` (`rate-limit-events` chỉ đọc, `clear-voucher-preview-limits`), 1 dòng đăng ký suite trong `e2e/run.mjs`.
- Qua form checkout trên Chrome headless thật (CDP): 10 lần thử mã sai (`E2EWRONG99`, mã không tồn tại — không tạo mã, không đặt đơn) hiện lỗi mã không hợp lệ, lần 11 hiện đúng câu **"Bạn đã thử mã giảm giá quá nhiều lần, vui lòng thử lại sau."** 11 lần trong ~7,9 giây (trong cửa sổ 60 giây); DB ghi đúng 1 khóa voucher-preview với 10 sự kiện (lần 11 bị chặn không ghi); baseline sau chạy ĐÚNG.
- **IP test đến từ đâu:** khóa rate-limit là `127.0.0.1` — Chrome nối từ localhost tới server standalone `http://localhost:3321`; Next.js standalone tự thêm `x-forwarded-for` bằng địa chỉ remote của socket (127.0.0.1) → `clientIpFromHeaders` (TRUSTED_PROXY_HOPS=1, lấy phần tử cuối) trả `"127.0.0.1"`. Khóa trong DB test: `voucher-preview:ip:12ca17b49af2289436f303e0166030a21e525d266e209267433801a8fd4071a0` = `voucher-preview:ip:<sha256("127.0.0.1")>`, đã xác nhận bằng băm trực tiếp. Giả thiết ban đầu ("unknown") đã sai — lần chạy đầu rớt đúng 1 check này và lộ ra khóa thật; đã sửa suite theo bằng chứng DB rồi chạy lại 2 lần đều PASS.
- Số lần chạy suite: run 1 `day60-p3-ratelimit-run1.log` 14 PASS / 1 FAIL (chỉ rớt check khóa IP; hành vi rate-limit 10+1 đã đúng ngay lần này); run 2 `day60-p3-ratelimit-run2.log` 15 PASS / 0 FAIL, exit 0; run 3 `day60-p3-ratelimit-run3.log` 15 PASS / 0 FAIL, exit 0. Đếm 418/Hydration = 0 cả 3 lần. Ảnh chụp lúc bị chặn: `e2e/shots/day60-voucher-ratelimit-blocked.png` (không commit, xem trực tiếp trong repo).
- Giới hạn: suite chỉ kiểm đường xem trước mã ở checkout (`previewVoucherAction`); đường `placeOrder` có mã dùng chung khóa nhưng không bấm đặt đơn thật trong suite này. IP `127.0.0.1` là đặc thù môi trường test local; trên live Vercel, IP lấy từ XFF qua 1 proxy vẫn là suy luận chưa kiểm (xem CHƯA KIỂM).

### Fix cách ly ngân sách rate-limit của suite day60ratelimit — ĐẠT (lỗi thật, sửa trong ca)

- **Battery run 1c (14:56–15:15) EXIT=1** vì suite day60ratelimit rớt 4 check: lần 8, 9, 10 đã hiện câu "quá nhiều lần" thay vì "mã không hợp lệ" (log `pi-battery60-run1c.log`). Đây là lỗi cách ly test, KHÔNG phải lỗi production.
- **Nguyên nhân gốc (đo được):** rate-limit xem trước mã là 10 sự kiện / 60 giây / khóa IP. Mọi lần gọi `previewVoucherAction` được phép — kể cả mã hợp lệ — đều ghi 1 sự kiện. Các suite chạy trước trong battery dùng chung IP 127.0.0.1 nên cùng ăn vào một ngân sách: day58 2 sự kiện (1 lần xem trước mã E2E10 hợp lệ + 1 lần `placeOrder` kèm mã), day59voucher 1 sự kiện (1 lần xem trước mã mới hợp lệ), checkout 0. Snapshot DB cuối suite ghi `count: 10, first: 08:04:30` — sự kiện đầu tiên lúc 08:04:30 chính là lần áp mã của day58. Trùng khớp số học: 3 + 7 = 10 → lần 8 bị chặn. Helper `clear-voucher-preview-limits` trước đây chỉ được gọi trong `cleanup()` cuối suite — dọn sau khi đã rớt, không bảo vệ đầu suite.
- **Cách sửa (commit `c887982`, 1 file +15/−0, không đổi code production, không đổi ngưỡng):** đầu `run()` của `e2e/day60-voucher-ratelimit.e2e.mjs`, trước 11 lần thử, gọi `ctx.e2edb("clear-voucher-preview-limits")` bằng helper đã có (chỉ chạy trên DB localhost).
- **Chứng minh:** chạy lẻ 2 lần (`pi-day60ratelimit-fix-alone1.log`, `pi-day60ratelimit-fix-alone2.log`) đều 15/15 PASS, EXIT=0; chuỗi battery-like `checkout,day58,day59voucher,day60ratelimit` (`pi-day60ratelimit-fix-chain1.log`) **59/59 PASS**, EXIT=0, DB về đường chuẩn — log chuỗi ghi `day60ratelimit: xóa sự kiện voucher-preview trước suite: {"deleted":3}` (đúng 3 sự kiện cũ), snapshot sau đó đúng 10 sự kiện của chính suite. Battery đầy đủ sau fix: run 3 + run 4 đều EXIT=0 với day60ratelimit 15/15 (xem §6).
- Giới hạn: fix này cách ly riêng day60ratelimit; nếu sau này có suite khác cũng đo ngưỡng 10 lần/phút trên cùng IP, nó sẽ cần cùng kiểu dọn đầu suite.

### P4. Hủy đơn trả lại lượt mã — ĐẠT (Henry quyết 15:25: "theo khuyến nghị của Claude đi")

- Commit `06fff16` — 11 file, +278/−11.
- **Code:** migration mới `prisma/migrations/20261206082924_voucher_redemption_refund/migration.sql` — `ALTER TABLE "voucher_redemptions" ADD COLUMN "refundedAt" TIMESTAMP(3)` (nullable). Tạo bằng `migrate dev --create-only`, rồi `migrate deploy` + `prisma generate` riêng (không dùng `migrate dev` trực tiếp; không truyền DATABASE_URL làm shadow). `prisma/schema.prisma` thêm `VoucherRedemption.refundedAt DateTime?` + chú thích. `src/lib/admin/orders.ts` — chỉ sửa `transitionOrder`, nhánh `CANCELLED`, trong transaction hiện có: tìm redemption → claim có điều kiện `updateMany({ refundedAt: null })` → `decrement usedCount` với sàn `> 0` → ghi dấu `"Đã trả 1 lượt mã <CODE>."` vào note của `OrderEvent` STATUS_CHANGE. Dữ liệu lệch (usedCount đã 0) chỉ `console.error` mã đơn + voucherId, vẫn commit hủy đơn. Không đụng tiền đơn, không sửa `cancelOrderAction`/`ORDER_NEXT`.
- **Bắt buộc theo migration mới (tiền lệ Ngày 57 B, commit `25592c1`):** cập nhật tên migration mới nhất ở 8 chỗ trong 6 file sao lưu (`backup.db.test.ts`, `backup.test.ts`, `restore.db.test.ts`, `index.ts`, `restore.ts`, `FORMAT.md`). Không cập nhật thì test khôi phục A5 bị từ chối đúng luật do sai migration — đã gặp trực tiếp ở lần chạy green đầu rồi sửa theo tiền lệ.
- **Test mới: 9 ca db** — `orders.db.test.ts` +7 ca (hủy 1 lần trả đúng 1 lượt; hủy lần 2 không trả thêm + refundedAt giữ nguyên; đơn không dùng mã; mã nhiều lượt 2→1; hai lần hủy song song chỉ trừ 1; mã hết hạn/tắt vẫn trả; dữ liệu lệch usedCount 0 không âm), `voucher.db.test.ts` +1 ca vòng đời đặt → hủy → đặt lại (mã 1 lượt dùng lại được), `restore.db.test.ts` +assert `refundedAt` đi-về qua sao lưu/khôi phục.
- **Red-first có thật:** `p4-cancel-red.log` — orders.db.test.ts 12 pass / **6 fail** (đúng lý do: `usedCount phải giảm đúng 1`, exit 1); `p4-voucher-red.log` — 7 pass / **1 fail** ("hủy phải trả lại lượt"); `p4-restore-red.log` — 21 pass / **1 fail** ("đơn đã hủy → lượt đã trả về"). **Xanh sau sửa:** `p4-cancel-green.log` — orders 18/0, exit 0; `p4-voucher-green.log` — voucher 8/0; `p4-restore-green2.log` — restore 22/0 (lần green đầu `p4-restore-green.log` còn 1 fail ở test A5 do tên migration cũ trong fixture — đã sửa rồi chạy lại xanh); `p4-backupdb-green.log` — backup.db 4/0; `p4-backup-unit.log` — backup unit 21/0. Typecheck + lint: exit 0.
- **Lệch nhỏ so với đặc tả khảo sát §A1.2 bước 5:** đặc tả viết "SAU khi ghi OrderEvent" mới trả lượt; code thực tế tính refund TRƯỚC khi insert event để note mang được dấu `"Đã trả 1 lượt mã …"` — cùng một transaction, trạng thái cuối giống hệt, không ảnh hưởng hành vi quan sát được.
- **Không hồi tố:** các redemption của đơn đã hủy TRƯỚC khi tính năng này live vẫn `refundedAt = NULL`, `usedCount` không tự hồi tố (đúng đặc tả — hồi tố cần quyết riêng + script một lần, không làm ngầm trong migration).
- **CSV — CHƯA CODE (đúng lệnh):** phần CSV thêm 2 cột "Mã giảm giá"/"Giảm giá" không code gì. Lý do: đặc tả Ngày 60 P4 + Claude nói rõ đợi Henry xong kiểm CSV Ngày 54 (P1.3, `pi-phone-check54.md`) vì đụng định dạng file phần mềm shop đọc; Henry chưa làm kiểm này. Khảo sát + đặc tả đầy đủ vẫn giữ nguyên trong `~/workspace/day60-shots/p4-dac-ta-huy-don-csv.md` (§B1), code sau khi Henry kiểm xong.
- **Chức năng tiếp theo (lấy data từ edengift.com.vn) — KHÔNG LÀM GÌ trong Ngày 60:** xung đột quy tắc đứng EdenGift, xem mục "Chức năng tiếp theo" dưới đây.

### Chức năng tiếp theo (KHÔNG phải P4 — quyết định của Henry ~15:58 ngày 06/12/2026)

- **Quyết định của Henry:** CHẤP NHẬN đổi quy tắc đứng EdenGift (trước đây: chỉ học cấu trúc/hành vi, không copy chữ/ảnh/tên/giá) — nay Henry chấp nhận lấy dữ liệu thật từ trang https://edengift.com.vn/categories/hoa-tuoi về để website hiển thị đầy đủ dữ liệu thật. Pi Em đã nêu rủi ro một lần và Henry chấp nhận.
- **Khảo sát sơ bộ của Pi Em (06/12 ~16:00, chỉ đọc trang):** trang danh mục hiện 24 sản phẩm ở trang đầu (Kệ Hoa / Giỏ Hoa / Lẵng Hoa / Bó Hoa, tên + giá bán + giá gốc, đều giảm 5%, ví dụ 2.285.000₫ so với 2.410.000₫), có phân trang và bộ lọc giá — cần kiểm tra tổng số sản phẩm và cấu trúc phân trang khi làm.
- **Đề xuất đưa vào đặc tả Ngày 61 (Claude quyết):** công cụ import lấy danh mục hoa tươi từ EdenGift (tên, giá, ảnh) về DB shop, ảnh lưu theo quy tắc storage đã chốt (Vercel Blob khi ở Vercel), sản phẩm import cần duyệt trước khi hiển thị (isActive=false/needsReview=true như import wizard), không ghi đè 21 sản phẩm hiện có. KHÔNG code gì cho chức năng này trong Ngày 60.

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### P1.3 (Ngày 54). SĐT trong CSV — CHƯA KIỂM (Henry)

- Chờ Henry mở CSV mẫu `~/workspace/day54-shots/pi-phone-sample54.csv` bằng đúng phần mềm shop dùng và trả lời 3 ý theo `pi-phone-check54.md`.

### P2 (Ngày 54). V1 ảnh URL → Blob thật — CHƯA KIỂM (Henry + team)

- Chờ Henry đồng ý dùng store Blob riêng và tự đặt token vào `.env` local. V1 LIVE chờ Henry đồng ý + đặt token. Khi chạy LIVE: mở trang nhìn tận mắt ảnh hiển thị, hoặc kiểm `naturalWidth > 0` bằng Playwright.

### B. Các mục khác chưa kiểm

- **Mục A (diễn tập khôi phục): vẫn CHƯA KIỂM, vòng 23** — chặn go-live, lập chỉ mục và chuyển khoản. Khi diễn tập, dùng một bản sao lưu mã hóa bằng khóa mới, và giữ bản cũ cho đến khi bản mới được xác minh.
- **Khóa:** trước go-live xoay lại một lần nữa, Henry tự đặt, không dán giá trị vào chat. (Cả 3 khóa đã xoay tối 05/12 nhưng đã đi qua chat nên vẫn tính là đã lộ theo chuẩn Claude.)
- **V1.1 LIVE + V1.2–V1.9 LIVE** với token thật: chưa chạy.
- **CSV thêm 2 cột — CHƯA CODE, chờ Henry kiểm xong CSV Ngày 54 (P1.3):** khảo sát + đặc tả đã có trong `~/workspace/day60-shots/p4-dac-ta-huy-don-csv.md` (§B1); Henry đã đồng ý theo khuyến nghị của Claude (thêm 2 cột ở cuối) nhưng Claude nói rõ đợi sau khi kiểm CSV Ngày 54.
- **TRUSTED_PROXY_HOPS = 1 đúng cho Vercel — CHƯA KIỂM:** chỉ là suy luận từ tài liệu Vercel, chưa kiểm trên live. KHÔNG kiểm bằng cách gửi XFF giả lên live, vì làm vậy ghi vào `rate_limit_events` live, vi phạm quy tắc không ghi thử.
- **Câu đơn tối thiểu vẫn xác nhận mã có thật** — chấp nhận như đã ghi (verdict Ngày 59); độ an toàn thực tế còn phụ thuộc độ ngẫu nhiên của mã (mã dạng E2ETZ566585 rất ngắn nếu admin tự đặt tên dễ đoán — rủi ro vận hành, không phải lỗi code).
- **Giới hạn kiểm Ngày 60:** P3 chỉ kiểm đường xem trước mã ở checkout, không bấm đặt đơn thật ở `placeOrder`; IP `127.0.0.1` là đặc thù môi trường test local. P4 chưa deploy — migration chỉ áp trên DB local; khi deploy phải chạy `prisma migrate deploy` theo quy trình hiện tại; chưa kiểm trên live (đúng quy tắc không ghi thử).

## §6. Mức kiểm tối thiểu — battery đầy đủ (điều phối viên chạy, 06/12)

- **Battery run 1 (14:37–14:38 giờ VN, EXIT=1):** FAIL sớm ở cổng build — cổng 3443 đang bị server mồ côi giữ (PID 55338, `next-server`, PPID 1, sót lại từ ca P3). Battery KHÔNG tự tắt server của người khác theo thiết kế. Điều phối viên dừng đúng PID đó rồi chạy lại. Log `~/workspace/day60-shots/pi-battery60-run1.log`. Không tính là pass hay fail của code.
- **Battery run 1b (bắt đầu ~14:40, KHÔNG HOÀN THÀNH):** bị **VM thay giết giữa chừng** (đang chạy suite quality, log `~/workspace/day60-shots/pi-battery60-run1b.log` dở dang, **KHÔNG có dòng EXIT=**). Lúc đó mọi cổng verify đã PASS (typecheck, lint, unit, og, build, test-db, test-security) và e2e shop/checkout/day58/day59voucher đều PASS. Không tính là pass hay fail — dựng lại VM rồi chạy lại từ đầu.
- **Battery run 1c (14:56:28–15:15:33 giờ VN, EXIT=1):** verify TẤT CẢ PASS; e2e **203 PASS, 4 FAIL** — cả 4 ở suite day60ratelimit (lần 8/9/10 bị chặn sớm do 3 sự kiện cũ của day58/day59voucher — xem mục Fix cách ly ở trên). Log `~/workspace/day60-shots/pi-battery60-run1c.log` + `run-2026-12-06_14-56-28/`. Không tính — đã sửa rồi chạy lại từ đầu.
- **Battery run 2 (bắt đầu 15:24:55, KHÔNG HOÀN THÀNH):** điều phối viên dừng tay ở bước build (mới qua typecheck/lint/unit/og) để nhường chỗ cho code P4 (Henry quyết 15:25) — log `~/workspace/day60-shots/pi-battery60-run2.log` dở dang, **KHÔNG có dòng EXIT=**. Không tính là pass hay fail.
- **Battery run 3: EXIT=0** (15:34:54–15:51:41 giờ VN, log `~/workspace/day60-shots/pi-battery60-run3.log` + `run-2026-12-06_15-34-54/`; HEAD `06fff16`). verify: typecheck PASS, lint PASS, unit **824/824 PASS**, og-image **18/18**, build PASS, test-db **344/344 PASS**, test-security PASS, không có dòng `✖ failing tests:`. e2e **207/207 PASS** (shop 31, checkout 16, day58 19, day59voucher 9, day60ratelimit 15, admin 50, totp 13, quality 54), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false.
- **Battery run 4: EXIT=0** (15:51:48–16:09:33 giờ VN, log `~/workspace/day60-shots/pi-battery60-run4.log` + `run-2026-12-06_15-51-48/`; HEAD `06fff16`). verify: typecheck PASS, lint PASS, unit **824/824 PASS**, og-image **18/18**, build PASS, test-db **344/344 PASS**, test-security PASS, không có dòng `✖ failing tests:`. e2e **207/207 PASS** (shop 31, checkout 16, day58 19, day59voucher 9, day60ratelimit 15, admin 50, totp 13, quality 54), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false.
- test:head (chạy riêng sau khi khởi server standalone bằng `bash scripts/start-standalone.sh 3443` — home 200, log `~/workspace/day60-shots/pi-start-standalone60.log`): **6 PASS + 2 SKIP, exit 0**, log `~/workspace/day60-shots/pi-test-head60.log` (2 SKIP là trang volatile 404 — cần fixture trong DB, giống mốc Ngày 54–59).
- So với mốc rc22 (unit ≥ 824, test-db ≥ 336, e2e ≥ 192 + test mới, og-image 18, test:head 6+2): unit 824 (=), test-db 344 (+8 so với Ngày 59 — P4: 7 ca orders + 1 ca voucher), e2e 207 (+15 so với Ngày 59 — đúng bằng suite day60ratelimit mới), og-image 18 (=), test:head 6+2 (=) — **số test không giảm ở cổng nào**, đủ điều kiện tag theo §0 (quyết định tag ở §10).
- Ghi chú đếm test mới: unit +0 (Ngày 60 không thêm unit test); test-db +8 (P4); e2e +15 (P3). Tổng test mới của Ngày 60 = **23**.
- Không sửa code để chạy battery (không có commit fix nào sau battery run 3 — cả 2 lần battery xanh ngay ở HEAD `06fff16`, trừ fix cách ly `c887982` đã có trước run 3). Không bị thay VM trong 2 lần battery đạt liên tiếp (run 3 + run 4).

## §8. Đếm file Ngày 60 + kết luận

- Diff so với `4cc953e` (4 commit team + báo cáo này): **15 file, +619/−27** (14 file team +511/−27; báo cáo này +108 dòng).
- Báo cáo này: 108 dòng, sha256 `7a2d4e4796e26f4b413eda9e77ee764e2efd2441b9aca4678bc245ae88083632` (tại commit `6dc784c`; commit §8 này chỉ thay placeholder sha256, số dòng không đổi).
- Kết luận: P1 ĐẠT (live đã rc21 `4cc953e`, home 200, cron 401); P2 ĐẠT (hook dọn voucher chứng minh lỗi cũ + sửa xong, đếm 418 chỉ khớp HTTP thật); P3 ĐẠT (E2E rate-limit qua HTTP thật 15/15, IP khóa 127.0.0.1, lần 11 đúng câu "quá nhiều lần"); fix cách ly rate-limit ĐẠT (nguyên nhân 3 sự kiện cũ đo được, chuỗi 4 suite 59/59, battery run 3 + run 4 đều EXIT=0 với day60ratelimit 15/15); P4 ĐẠT (hủy đơn trả lại lượt mã: transaction + idempotent + đánh dấu refundedAt, red-first 6+1+1 fail → xanh 18/8/22, 9 ca db mới); CSV thêm 2 cột CHƯA CODE (chờ Henry kiểm xong CSV Ngày 54); chức năng tiếp theo (lấy data EdenGift) Henry đã chấp nhận đổi quy tắc — KHÔNG code trong Ngày 60, đề xuất đưa vào đặc tả Ngày 61; P1.3 (Ngày 54) CHƯA KIỂM (chờ Henry mở CSV), P2 LIVE CHƯA KIỂM (chờ Henry đồng ý store + đặt token), mục A (diễn tập) vẫn CHƯA KIỂM (vòng 23), TRUSTED_PROXY_HOPS=1 CHƯA KIỂM (suy luận từ tài liệu, không kiểm bằng XFF giả lên live); tag rc22 theo §0 do Pi Em quyết định ở §10.

## §10. Kiểm độc lập của Pi Em (chờ Pi Em điền)
