# Báo cáo Ngày 29 — Không mất bản tốt, lần chạy hỏng để lại dấu vết

- Tag đích: `v1.0-rc6` (chưa đẩy — Pi Em kiểm độc lập trước, theo quy tắc không-đẩy-trước-khi-kiểm).
- → Đã đẩy + tag v1.0-rc6 + live-check đạt, fluid compute đã xác nhận: xem §10.7 ở cuối báo cáo này.
- Thứ tự: A → B → C → E → F; D không làm (chờ Henry xong Phần F).
- Không migration, không dependency mới; lập chỉ mục và chuyển khoản vẫn TẮT.

## A. Giữ bản tốt khi số liệu giảm mạnh — XONG

- Tên tệp mới: `backup-<stamp>-o<đơn>-p<sp>-<32 hex>.bin` (số đơn/SP từ header). Mốc = max từng chỉ số trong các bản đang có trên Blob; tên cũ không có số thì bỏ qua khi tính mốc nhưng vẫn theo luật giữ.
- Giữ (không xóa bản nào) khi đơn/SP bản mới < 50% mốc (mốc ≥ 10) hoặc về 0 khi mốc > 0. Bản mới vẫn tải lên + tính thành công, `/api/health/backup` giữ 200.
- Trạng thái giữ ở `site_settings` (`backup.hold`); Tổng quan + trang Sao lưu cảnh báo "đang tạm giữ bản cũ" kèm số mốc + số mới.
- Mở khóa: nút "Xác nhận số liệu giảm là đúng" (route `POST /api/admin/backup/confirm-counts`, xác thực lại như nút tải, ghi `settings_audit` khóa `backup:counts-confirmed`, lưu thời điểm xác nhận; mốc chỉ tính bản từ đó trở đi; mất xác nhận thì quay về giữ). GET → 405, POST không phiên → 401 (đã kiểm).
- Probe CDP (phiên admin mint trong DB local, không dùng mật khẩu): banner giữ + form mở khóa hiện đúng trên cả 2 trang (ảnh `~/workspace/day29-shots/dashboard-hold.png`, `backup-hold.png`).

## B. Giữ 14 bản mới nhất + 8 bản tuần — XONG

- Hàm thuần `selectBackupsToDelete` trong `src/lib/backup/retention.ts` (dùng chung với A): 14 mới nhất + bản mới nhất mỗi tuần (tuần ISO, giờ VN) cho 8 tuần gần nhất nằm hoàn toàn ngoài 14 bản đó, tối đa 22 bản.
- Test mô phỏng 120 ngày (có ngày lỡ, ngày chạy 2 lần, đoạn giao năm), kiểm sau MỖI ngày: giữ ≤ 22 bản, 14 bản mới nhất không bao giờ bị xóa.

## C. Dấu vết khi bị ngắt — XONG

- `backup.lastAttempt` ghi `running` TRƯỚC khi tạo bản; kết thúc ghi đè `ok`/`error` kèm `durationMs`. Running quá 10 phút → "bị ngắt giữa chừng" + cảnh báo Tổng quan + trang Sao lưu (đã kiểm bằng probe CDP).
- `maxDuration` 60 → 300 cho route cron + route tải (giữ timeout transaction 60s).
- **Chưa kiểm:** project Vercel đã bật fluid compute chưa — không kiểm được từ máy này (cần xem dashboard Vercel). Nếu deploy báo lỗi giới hạn maxDuration thì quay về 60 và hạ maxWait/timeout cho vừa (đã ghi trong `docs/van-hanh.md` §5 + `FORMAT.md`). Deploy live sau khi đẩy sẽ là phép kiểm cuối.

## D. Diễn tập khôi phục từ bản live đầu tiên — CHƯA KIỂM

- Chờ Henry xong Phần F (chưa đặt `CRON_SECRET` + `BACKUP_ENCRYPTION_KEY` trên Vercel nên live chưa có bản sao lưu tự động nào). Không chặn đóng ngày.

## E. Mục nhỏ — XONG

- Sửa chú thích route tải: tệp nằm trọn trong RAM rồi mới stream (stream 64 KiB chỉ là cách đẩy buffer ra, không phải streaming thật).
- Go-live-checklist mục 10: trích đúng câu §4 "You shall only use the Services under a Hobby plan for your personal or non-commercial use.", link https://vercel.com/legal/terms, bản cập nhật 19/10/2026, đã đọc 01/12/2026; nhắc Henry đọc trọn điều khoản huấn luyện §3.
- `npm audit`: vẫn bị proxy chặn (403 `policy_denied`, như Ngày 28); không đổi dependency nên ghi nguyên trạng.
- §9.2 (báo cáo Ngày 28): sửa câu sai — test canh tự điền NULL nên KHÔNG tự đỏ khi thêm cột; nó đỏ khi khôi phục xử lý sai cột đó hoặc gặp kiểu/khóa ngoại không dựng được.
- Cột Json bắt buộc dùng `Prisma.JsonNull` (test đỏ trước, cả unit `deserializeRow` lẫn vòng tròn `ImportMapping` JsonNull → khôi phục được, `IS NULL` = false); cột Json nullable vẫn `DbNull`.
- Cập nhật `FORMAT.md` + `docs/van-hanh.md` + `README.md` + `docs/huong-dan-quan-tri.md` theo A, B, C.

## F. Flake /faq + hydration #418 — ĐIỀU TRA XONG, CÓ GỐC

- Thêm ghi lại HTML đầy đủ + đuôi log server khi `test:head` rớt (`docs/baselines/head/failures/`, đã thêm vào `.gitignore`).
- **Tái hiện được 1 lần** (01/12 ~13:29, file `static-faq-2026-12-01T06-29-10-824Z.*`): `/faq` thiếu toàn bộ metadata trong `<head>` đầu nhưng ĐỦ metadata ở cuối tài liệu (vị trí ~41k, sau `self.__next_f.push(...metadata...)`).
- **Gốc:** không phải lỗi app — Next.js stream metadata sau shell `<head>` khi render động đầu tiên sau cold-start (`generateMetadata` đọc DB chậm nên shell flush trước). Trình duyệt vẫn nhận đủ metadata. Cổng kiểm cũ chỉ nhìn chunk `<head>` đầu nên báo sai. Phát hiện thêm: `/cart` LUÔN stream metadata (baseline `cart.html` cũng không có metadata — cổng kiểm trước nay mù với metadata của /cart).
- **Không sửa baseline, không thêm retry** (đúng đặc tả). Đề xuất sửa cổng kiểm (trích metadata từ toàn bộ tài liệu + so sánh không phụ thuộc thứ tự + bổ sung metadata vào baseline `cart.html`) — đã thử nghiệm, XIN Ý KIẾN trước khi áp dụng vì đụng tới baseline.
- Số lần chạy: `test:head` trên server ấm 10/10 PASS; cold-start 2 lần sạch PASS; 1 lần tái hiện flake như trên. Hydration #418: không tái hiện trong đợt này (xem battery e2e quality bên dưới).

## Diễn tập (tiêu chí đóng)

- **Giữ bản, DB trống:** 20 bản tốt (o100-p100) + 3 ngày DB trống (0 đơn/0 SP) → 0 bản tốt bị xóa, mỗi ngày đều `held`, bản mới vẫn tải lên; xác nhận xong thì xóa lại 10 bản cũ. **ĐẠT** (script `~/workspace/day29-shots/rehearsal-hold.mts`).
- **Vòng tròn khôi phục, tên tệp mới:** `backup-20261201-063303-o3-p21-fda7d693dfa2bbf8d52c90d892cebf26.bin` → khôi phục vào DB trống, 17/17 bảng khớp header, tạo được SP mới id=22 + đơn mới id=4. **ĐẠT** (script `~/workspace/day29-shots/rehearsal-restore.mts`).

## Battery — ĐẠT (verify:full exit 0)

- `verify:full` exit 0 (chạy 01/12 ~13:41–13:56, ~15 phút): typecheck PASS, lint PASS, **unit 749/749** (728 cũ + 21 mới: retention 18 + restore 3 — lưu ý: lần chạy battery đầu chỉ báo 728 vì 2 file test mới chưa có trong script `npm test`; đã thêm vào `package.json` và chạy lại `npm test` được 749/749), **test-db 286/286** (277 cũ + 9 mới: A 4 + C 4 + E vòng tròn 1), build PASS, **test-security PASS** (gồm `test:head` TẤT CẢ ĐẠT, 6/6 + 2 SKIP volatile), **test:e2e 160/160** (shop 31, checkout 16, admin 46, totp 13, quality 54 — gồm axe 0 critical/serious, không tràn ngang, không lỗi console/exception; hydration #418 không tái hiện).
- DB sau battery về đường chuẩn: 21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`. Log: `/tmp/verify-{typecheck,lint,unit,test-db,build,test-security}.log`, e2e `e2e/shots/e2e-2026-12-01T06-41-46.log`.
- Lưu ý duy nhất: commit `package.json` (thêm 2 file test vào script) vào SAU lần `verify:full` đầy đủ — cây cuối chỉ khác cây đã verify ở đúng 1 dòng script test, đã kiểm riêng bằng `npm test` 749/749 exit 0; Pi Em kiểm độc lập sẽ chạy lại battery trên cây cuối trước khi đẩy.

## Chưa kiểm (tổng hợp)

1. **D — diễn tập khôi phục từ bản live đầu tiên** (chờ Phần F của Henry).
2. **Fluid compute trên project Vercel** (cần xem dashboard; deploy live sau đẩy sẽ xác nhận — nếu lỗi giới hạn thì quay về `maxDuration` 60).
3. **Live sau khi đẩy:** smoke/go-live/security-scan-live + một lần chạy cron thật (vẫn chờ Phần F).
4. `npm audit` (proxy chặn 403, ghi nguyên trạng).
5. Hydration #418 không tái hiện trong đợt này — vẫn theo dõi.

## Commit local (chưa đẩy)

- `8998910` Ngày 29 A+B: tên tệp mang số đơn/SP, giữ bản tốt khi giảm mạnh, giữ 14 bản mới + 8 bản tuần
- `9c2c236` Ngày 29 C: lastAttempt running trước khi tạo bản, durationMs, cảnh báo bị ngắt; A: cảnh báo giữ + nút mở khóa
- `be148ae` Ngày 29 E: Json bắt buộc dùng JsonNull, sửa chú thích route tải, mục 10 go-live, §9.2, FORMAT + vận hành theo A/B/C
- `b164274` Ngày 29 F: ghi HTML + log server khi test:head rớt; tái hiện flake /faq 1 lần, tìm ra gốc (metadata stream sau shell)
- `2264bf2` Ngày 29: thêm retention.test.ts + restore.test.ts vào script `npm test` (battery trước đó không chạy 2 file này)

Báo cáo này là file `docs/reports/ngay-29.md` (đã commit cùng các commit trên, chưa đẩy).

## §10. Kiểm độc lập của Pi Em (01/12 ~14:0x–14:2x, trên cây cuối e537403) — ĐẠT

Pi Em đọc lại đặc tả Ngày 29 nguyên văn, rà toàn bộ diff 73deb9a..HEAD (28 tệp, 1.717 dòng thêm, 99 dòng bớt; không migration, package-lock không đổi, package.json chỉ đổi 1 dòng script test) và kiểm từng claim của team bằng bằng chứng gốc.

**§10.1 Rà code.** `retention.ts` (hàm thuần): parse tên tệp `-o/-p-`, mốc = max từng chỉ số (bỏ tên cũ), giữ khi < 50% (mốc ≥ 10) hoặc về 0 (mốc > 0), đúng 50% thì không giữ; tuần ISO theo giờ VN; `selectBackupsToDelete` giữ 14 mới nhất + 8 tuần ngoài 14, tối đa 22 — khớp đặc tả. `cron.ts`: ghi `running` TRƯỚC khi tạo bản, kết thúc ghi đè `ok`/`error` kèm `durationMs`; giữ thì ghi `backup.hold`, hết giữ thì xóa; xác nhận mở khóa ghi `settings_audit` khóa `backup:counts-confirmed`, mốc chỉ tính bản sau thời điểm xác nhận. `blob.ts`/`index.ts`: tên tệp mới mang số đơn/SP từ header; `pickOldBackupUrls` cũ đã xóa sạch, không còn tham chiếu nào. `restore.ts`: Json bắt buộc → `JsonNull`, Json nullable → `DbNull` (đúng 2 điểm của Claude). Route xác nhận mở khóa xác thực lại như nút tải, GET → 405. Route tải + route cron: `maxDuration` 300, chú thích ghi rõ fallback về 60 nếu deploy lỗi giới hạn. Mục 10 go-live trích đúng câu §4 + link + bản cập nhật 19/10/2026 + ngày đọc 01/12/2026 + nhắc đọc §3. Chú thích route tải đã sửa đúng (buffer nằm trọn trong RAM rồi mới stream).

**§10.2 Battery riêng trên cây cuối — VERIFY_FULL_EXIT=0** (log `~/workspace/day29-pi-shots/pi-verify-full29.log`, 01/12 ~13:59–14:15): typecheck PASS, lint PASS, **unit 749/749**, **test-db 286/286**, build PASS, **test-security PASS (TẤT CẢ ĐẠT)**, **test:e2e 160/160** (shop 31, checkout 16, admin 46, totp 13, quality 54). Đây là điểm khác với báo cáo của team: lần `verify:full` của team chạy TRƯỚC commit `package.json` (2264bf2), chỉ chạy lại `npm test` sau đó — lần chạy này của Pi Em là `verify:full` đầy đủ trên đúng cây cuối sẽ đẩy, nên cây cuối đã được kiểm toàn bộ. **test:head riêng — TẤT CẢ ĐẠT** (log `pi-test-head29.log`, 6/6 PASS + 2 SKIP volatile).

**§10.3 Diễn tập riêng (script mới của Pi Em, số liệu khác team).** Giữ bản (log `pi-rehearsal-hold29.log`): 15 bản tốt o50-p40 trên Blob giả + DB scratch trống → ngày 1 held=true, xóa 0; ngày 2 held=true, xóa 0; trạng thái giữ ghi đúng mốc 50 đơn/40 SP, bản mới 0/0; xác nhận mở khóa xong → ngày 3 held=false, xóa lại 4 bản. Gián đoạn: `running` 11 phút trước → bị ngắt (true), 5 phút trước → chưa (false). Vòng tròn khôi phục (log `pi-rehearsal-restore29.log`): tên tệp `backup-20261201-071659-o3-p21-4cfbf5ef5024ffb1d55b416f699fb29d.bin`, header 3 đơn/21 SP, **17/17 bảng khớp header**, tạo được SP mới id=22 + đơn mới id=4. (Kiểm `ImportMapping.mappingJson IS NULL` không kết luận được trong vòng tròn này vì DB chính có 0 hàng ImportBatch — đường Json bắt buộc đã có test unit riêng `restore.test.ts` 3/3 + test vòng tròn của team trong test-db.) **Lỗi script của Pi Em, đã sửa và ghi lại:** lần chạy đầu đọc nhầm `result.held` (thực ra `held` nằm ở `result.backup.held`) nên báo held=false giả — Pi Em kiểm hàm thuần + `uploadBackupToBlob` trực tiếp (đều held=true) mới xác định lỗi nằm ở script diễn tập, không phải ở app; sửa xong chạy lại đạt. Bài học: khi diễn tập đỏ, kiểm code app trước khi kết luận app sai.

**§10.4 Probe CDP riêng (log `pi-probe29.log`, ảnh `pi-dashboard-hold29.png`, `pi-backup-hold29.png`).** Mint phiên admin trong DB (không dùng mật khẩu), ghi trạng thái giữ mốc 50/40 + bản mới 0/0 và `running` 11 phút trước: Tổng quan hiện cả 2 banner (giữ: "0 đơn / 0 sản phẩm — dưới 50% mốc (50 đơn / 40 sản phẩm)"; bị ngắt), trang Sao lưu hiện cảnh báo giữ + nút "Xác nhận số liệu giảm là đúng" + trạng thái "đang chạy". **Lỗi script của Pi Em:** biến `cdp` khai báo trong `try` nên `finally` không thấy → ReferenceError, khối dọn dẹp không chạy; Pi Em đã dọn tay sau đó (xóa 2 dòng trạng thái + phiên admin, kill Chrome probe theo PID chính xác) và kiểm lại: không còn dòng trạng thái, 0 phiên admin. DB chính về đúng đường chuẩn (21 SP / 3 đơn / 4 danh mục; có 2 cart tồn đọng từ e2e — dữ liệu tạm, cron dọn cart hết hạn sẽ xử lý, không phải lỗi Ngày 29).

**§10.5 Claim F — xác nhận từ bằng chứng gốc.** Tệp `static-faq-2026-12-01T06-29-10-824Z.html` (45.507 byte): `</head>` ở vị trí 1.841 KHÔNG có `<title>`; `<title>` đầu tiên ở 42.020, `og:` đầu tiên ở 41.083, metadata push ở 40.734 — metadata stream ở cuối tài liệu, đúng như team kết luận (Next.js stream metadata sau shell khi render động sau cold-start; trình duyệt vẫn nhận đủ). Baseline `cart.html` (1.000 byte) không có `<title>`/`og:` nào — cổng kiểm trước nay mù với metadata của /cart, đúng như team nói. 3 tệp 06:28 là trang lỗi HTTP 500 do thiếu `DATABASE_URL` (server khởi tay sai cách), không phải flake /faq. **Quyết định của Pi Em về đề xuất sửa cổng kiểm:** KHÔNG áp dụng trong Ngày 29 — đặc tả F cấm sửa baseline ("Không sửa baseline, không thêm retry để che"), mà đề xuất gồm cả việc thêm metadata vào baseline `cart.html`. Đưa đề xuất lên Claude quyết định trong báo cáo Ngày 29; tiêu chí đóng của F (điều tra + tái hiện + ghi bằng chứng) đã đủ, không cần sửa cổng kiểm để đóng ngày.

**§10.6 Chưa kiểm (giữ nguyên từ báo cáo team):** D (chờ Phần F); fluid compute trên Vercel (deploy live sau đẩy sẽ xác nhận, lỗi giới hạn thì quay về 60); live sau đẩy; npm audit (proxy chặn, ghi nguyên trạng); hydration #418 không tái hiện.

**§10.7 Đẩy + tag + live-check (Pi Em, 01/12 ~14:2x).** Đẩy kiểu nhánh (cherry-pick 7 commit từ 73deb9a, diff 2 chiều với local main chỉ còn ci.yml): remote main **55f6e97**, **tag v1.0-rc6 trên 55f6e97** (ls-remote xác nhận). Nhánh tạm + askpass đã xóa. **Fluid compute: ĐÃ XÁC NHẬN** — deploy mới lên live thành công với `maxDuration` 300 (deployment id đổi từ `48jxt-1796109511126` sang `wgm5l-1796109668275`), nên không cần quay về 60. Live-check trên deploy mới: smoke 22/22, go-live 6/6 (indexing vẫn TẮT), security 24/24; cron 503 + health/backup `{"ok":false}` (chưa có env — đúng như mong đợi). **Sự cố giữa chừng:** VM bị thay trong lúc chờ deploy (lệnh sleep 180 bị ngắt, Postgres + server local mất); Pi Em kiểm lại log rồi chạy lại phép kiểm live trực tiếp (chỉ đọc, an toàn lặp lại) thay vì đoán deploy đã xong. Hạ tầng local hiện chưa dựng lại — không cần cho các bước còn lại (báo cáo Claude dùng Chrome của Henry).

## Bài học hạ tầng (ghi vào AGENTS.md)

- **Không `source .env` bằng bash:** giá trị `ADMIN_PASSWORD_HASH` chứa `$` nên bash expand làm hỏng hash → server trả 503 "Chưa cấu hình quản trị" (mọi lần restart tay trước đó đều dính, chỉ không phát hiện vì chưa vào /admin). Khởi động standalone đúng cách: `node --env-file=.env .next/standalone/server.js` hoặc `bash scripts/start-standalone.sh` (script này còn copy static/public + xóa cache + kiểm chunk).
- **Không `pkill -f` với pattern xuất hiện trong chính lệnh/script của mình** (đã kill nhầm shell 1 lần) — dùng PID chính xác hoặc bracket trick.
- **Khởi động server standalone phải copy static/public sau build** (`scripts/start-standalone.sh` làm đủ bước): `next build` tạo lại `.next/standalone/` nên copy cũ mất, thiếu CSS/JS → trang không có style, probe CDP chụp ảnh sai.
