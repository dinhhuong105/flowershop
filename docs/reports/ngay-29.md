# Báo cáo Ngày 29 — Không mất bản tốt, lần chạy hỏng để lại dấu vết

- Tag đích: `v1.0-rc6` (chưa đẩy — Pi Em kiểm độc lập trước, theo quy tắc không-đẩy-trước-khi-kiểm).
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

## Bài học hạ tầng (ghi vào AGENTS.md)

- **Không `source .env` bằng bash:** giá trị `ADMIN_PASSWORD_HASH` chứa `$` nên bash expand làm hỏng hash → server trả 503 "Chưa cấu hình quản trị" (mọi lần restart tay trước đó đều dính, chỉ không phát hiện vì chưa vào /admin). Khởi động standalone đúng cách: `node --env-file=.env .next/standalone/server.js` hoặc `bash scripts/start-standalone.sh` (script này còn copy static/public + xóa cache + kiểm chunk).
- **Không `pkill -f` với pattern xuất hiện trong chính lệnh/script của mình** (đã kill nhầm shell 1 lần) — dùng PID chính xác hoặc bracket trick.
- **Khởi động server standalone phải copy static/public sau build** (`scripts/start-standalone.sh` làm đủ bước): `next build` tạo lại `.next/standalone/` nên copy cũ mất, thiếu CSS/JS → trang không có style, probe CDP chụp ảnh sai.
