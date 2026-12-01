# Báo cáo Ngày 31 — Bắt buộc holdAt

- Tag đích: `v1.0-rc8` (chưa đẩy — Pi Em kiểm độc lập trước, theo quy tắc không-đẩy-trước-khi-kiểm).
- Thứ tự: A → B → C; C không làm (Henry chưa xong Phần F — live vẫn chưa có env).
- Không migration, không dependency mới; lập chỉ mục và chuyển khoản vẫn TẮT.
- Base: remote main f46a63c (= local 950eaad cùng cây, chỉ khác ci.yml local-only).

## Verdict Ngày 30 của Claude (01/12 ~17:57, chat mới 2d7ade79…)

**ĐÓNG Ngày 30, nhận v1.0-rc7**, kèm 1 lỗi nhỏ đưa vào đầu Ngày 31: thiếu holdAt thì route bỏ qua kiểm tra — `confirmBackupCountsDrop` chỉ so khi `holdAt !== undefined`, nên request không kèm holdAt được xác nhận trạng thái giữ mới nhất. Claude chạy thử: admin thấy 100/40, trạng thái giữ đổi thành 0/0, gọi xác nhận không kèm holdAt thì được chấp nhận với mốc 0/0; sau 150 ngày dữ liệu 0/0, xóa 145 bản, bản tốt còn 0. Mức thấp: form rc7 luôn gửi holdAt + vẫn phải qua xác thực lại; đường vào thực tế chỉ là tab/JS cũ trước rc7 hay request tự viết; live chưa có env nên chưa thể có trạng thái giữ. Không cần mở lại Ngày 30. Henry làm Phần F được, và sau khi rc7 lên live thì nút xác nhận dùng được, miễn là tải lại trang trước khi bấm.

Ghi nhận không bắt buộc sửa (đã ghi lại, không làm trong ngày này): gọi lại cron 6 phút sau một lần running thì dấu vết bị ghi đè (đúng ngưỡng 10 phút, lịch hằng ngày không gặp); cổng `<head>` nay chỉ kiểm bản render cho bot, không kiểm đường stream của trình duyệt thường (đánh đổi đã chọn ở Ngày 29).

## A. Bắt buộc holdAt — XONG, test đỏ trước

- `confirmBackupCountsDrop(holdAt: string)` — không còn tham số tùy chọn. holdAt thiếu, rỗng, sai kiểu hoặc lệch `hold.at` → `hold-changed`, route trả 409 kèm yêu cầu tải lại trang.
- Khi bị từ chối: trạng thái giữ còn nguyên, không ghi `backup.countsConfirmedAt`, không ghi audit "đã xác nhận" (test đếm audit trước/sau).
- Route: holdAt thiếu/sai kiểu → `""` để hàm từ chối (hold-changed) → 409; không còn đường bỏ qua kiểm tra.
- Sửa 2 test cũ gọi `confirmBackupCountsDrop()` không tham số: ca "3 ngày liên tiếp" nay lấy `hold.at` hiện tại mà gửi; ca "không có trạng thái giữ" gửi một chuỗi bất kỳ, vẫn trả lỗi (no-hold — trạng thái giữ được kiểm trước holdAt).
- Test mới (4 ca, describe "Ngày 31 A"): thiếu holdAt (undefined) → hold-changed; holdAt rỗng `''` → hold-changed; holdAt sai kiểu (số) → hold-changed; giữ → gọi thiếu holdAt → bị từ chối → lần 0/0 kế tiếp vẫn giữ, xóa 0 (mốc 100/100 từ mọi bản vì không có mốc xác nhận).
- Log đỏ: `~/workspace/day31-shots/red-holdat31.log` — 2/4 ca mới đỏ (thiếu holdAt + lần 0/0 kế tiếp; ca rỗng và sai kiểu đã đỏ sẵn từ Ngày 30 vì `!== hold.at`). Xanh sau khi cài đặt: `green-cron-db31.log` — **38/38** trong `cron.db.test.ts`.

## B. Kiểm 409 qua HTTP — XONG (đóng mục "Chưa kiểm" số 2 của Ngày 30)

- Không cần mật khẩu thật: e2e dùng mật khẩu quản trị tạm của `e2e/run.mjs` + cookie admin như ca tải bản sao lưu.
- Helper DB mới `e2e/lib/e2e-db.ts`: lệnh `seed-backup-hold` (gieo `backup.hold` 100/40, in JSON `{seeded, at}`; xóa mốc xác nhận cũ trước) và `clear-backup-hold` (xóa trạng thái giữ + mốc xác nhận sau test; audit để nguyên vì là nhật ký).
- Ca e2e mới trong `admin.e2e.mjs` (ngay sau ca tải bản sao lưu, đã đăng nhập): gieo giữ → POST confirm-counts thiếu holdAt → **409**; holdAt cũ → **409**; holdAt đúng → **200**; dọn settings sau test. Thứ tự thiếu → cũ → đúng (ca đúng mở khóa + xóa trạng thái giữ nên chạy cuối).
- **Lỗi script e2e, đã sửa và ghi lại:** bản đầu parse `seedHold.out` bằng `slice(lastIndexOf("{"))` — out gộp stdout+stderr nên cảnh báo UNDICI ở stderr nằm sau JSON, `JSON.parse` ném `SyntaxError ... position 48` làm rớt cả suite (43 PASS, 1 FAIL). Đã sửa: chỉ lấy dòng bắt đầu bằng `{"seeded"` rồi parse; thêm check riêng cho bước gieo.
- **Lỗi hạ tầng e2e, đã sửa và ghi lại:** lần chạy đầu (sau khi sửa parse) vẫn FAIL 3 ca vì server e2e chạy build cũ — `ensureBuild` dùng lại `.next/standalone` nếu đã có, không tự build lại sau khi sửa code; lần đó thiếu holdAt trả 200 (đúng lỗi Ngày 30 trên code cũ) rồi 2 ca sau trả 400 vì trạng thái giữ đã bị ca đầu mở khóa mất. Đã chạy `npm run build` rồi chạy lại suite: **50/50 PASS** (log `~/workspace/day31-shots/e2e-admin31c.log`). Bài học: sau khi sửa code server, build lại trước khi chạy e2e (không tin build cũ). Lần chạy lỗi để lại 1 dòng audit "đã xác nhận" (ca 200 trên code cũ) — audit là nhật ký nên để nguyên; settings đã dọn sạch.
- Không gặp vướng 2FA (tắt trong suite admin) hay giới hạn tốc độ (3 lần POST đều dùng mật khẩu đúng, không ghi lần sai).

## C. Diễn tập khôi phục từ bản live đầu tiên — CHƯA KIỂM

- Live vẫn chưa có env: `GET /api/cron/daily` → 503, `/api/health/backup` → `{"ok":false}` (kiểm 01/12 ~19:0x). Không chặn đóng ngày.

## Battery — ĐẠT (verify:full exit 0)

- `verify:full` exit 0 (chạy 01/12 ~19:1x–19:3x, ~16 phút, log `~/workspace/day31-shots/verify-full31.log`): typecheck PASS, lint PASS, **unit 754/754**, **test-db 299/299** (295 cũ + 4 mới: Ngày 31 A), build PASS, **test-security PASS**, **test:e2e 164/164** (shop 31, checkout 16, admin 50 — 46 cũ + 4 mới: gieo giữ + thiếu/cũ/đúng, totp 13, quality 54 — hydration #418 không tái hiện).
- DB sau battery về đường chuẩn: 21 SP / 3 đơn / 4 danh mục, `allowIndexing=false`. Log e2e: `e2e/shots/e2e-2026-12-01T11-12-33.log`.
- Lưu ý: battery chạy trên cây cuối phần code (trước commit báo cáo này); commit báo cáo chỉ đổi file `.md` nên cây code được kiểm là đúng cây sẽ đẩy. Pi Em kiểm độc lập sẽ chạy lại battery trên cây cuối trước khi đẩy.

## Chưa kiểm (tổng hợp)

1. **C — diễn tập khôi phục từ bản live đầu tiên** (chờ Phần F của Henry).
2. `npm audit` (proxy chặn 403, ghi nguyên trạng — không đổi dependency).
3. Hydration #418: không tái hiện trong đợt này (e2e quality — xem battery).

## Commit local (chưa đẩy)

- `d4a491f` Ngày 31 A: bắt buộc holdAt khi xác nhận số liệu giảm (test đỏ trước, 38/38)
- `cb1ea35` Ngày 31 B: kiểm 409 qua HTTP bằng e2e (gieo backup.hold, thiếu/cũ → 409, đúng → 200)

Diff vs remote main: 5 file code (+ ci.yml local-only, không đẩy), không migration, không dependency mới, package-lock không đổi.
