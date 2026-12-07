# Báo cáo Ngày 66 — Theo dõi flake shop + XFF + sửa quy trình battery/tag (ngày nhẹ)

Repo: dinhhuong105/flowershop. Ngày 66 xong, đề xuất GIỮ tag v1.0-rc25 (không gắn rc26). Không đổi code production — chỉ đổi scripts + test + tài liệu. P1 CHƯA KIỂM có lý do (không có preview deployment để quan sát XFF mà không đụng live); P2 flake không tái hiện; P3 thêm rào chắn battery + rà soát tên tag.

## §0. Điều kiện đóng Ngày 65 (verdict Claude lần 3, chat 1667fe18, ~09:09 07/12/2026)

- Ngày 65 ĐÓNG HẲN, giữ v1.0-rc25. Hai chi tiết nhỏ không chặn đóng: (1) battery của team đợt đính chính chạy ở HEAD 956803a (f11ec81), chưa có 09870df — lần sau chạy battery trên đúng cây sẽ đẩy; (2) dùng tên tag đầy đủ `v1.0-rc25` trong lệnh và tài liệu.
- Còn treo sang Ngày 66: P3 chuỗi XFF thực trên live chưa quan sát (chỉ chuyển "đã kiểm" khi có preview deployment hoặc route chẩn đoán an toàn); P2 đường allowlist trong-cửa-sổ mới chỉ có unit test, chưa từng bị lỗi thật kích hoạt (nếu flake tái hiện, lưu log đầy đủ để đối chiếu giả thuyết); mục A vòng 28, hoãn ≠ bỏ, vẫn chặn go-live, lập chỉ mục và chuyển khoản.

## §1. P0 — Xác minh đóng Ngày 65: ĐÃ XÁC MINH

- `v1.0-rc25^{commit}` = `19827c1`, HEAD lúc bắt đầu = `ebcf435`, live `/api/health` trả `ebcf435`.
- `git diff --name-status v1.0-rc25..ebcf435 -- src` (nguyên văn, 4 dòng):
  ```
  M	src/lib/admin/import-batches.db.test.ts
  A	src/lib/admin/import-gates-positive.db.test.ts
  M	src/lib/admin/import-gates.test.ts
  M	src/lib/admin/ip.test.ts
  ```
  Cả 4 đều là file test — không file src/ production nào đổi từ rc25 qua cả 3 đợt Ngày 64/65/đính chính.

## §2. P1 — Chuỗi XFF thực trên live: CHƯA KIỂM, có lý do

- `vercel status` (connector `/opt/hatch/bin/vercel`): `{"status":"not_connected","reason":"no vercel config found"}` — không có `~/.vercel`, không có `VERCEL_TOKEN`, không có `.vercel` trong repo. Không có cách nào liệt kê preview deployment mà không có kết nối Vercel; kết nối cần Henry đăng nhập qua trang connect.
- Không đẩy branch để tạo preview (branch dayXX không bao giờ đẩy), không gửi XFF giả lên live. DỪNG ở đó theo đặc tả.
- Trạng thái P3 vẫn là "có nguồn" (tài liệu Vercel + test đơn vị mô phỏng 1 hop/2 hop từ Ngày 65 đính chính), **chưa phải kiểm thực tế**. Chi tiết: `~/workspace/day66-shots/pi-p1-xff66.md`.

## §3. P2 — Theo dõi flake "Connection closed" của shop: ĐẠT, không tái hiện

- Suite shop chạy 10 lần liên tiếp (E2E_SKIP_BUILD=1; build từ battery Pi Em Ngày 65 đính chính, cây 6baeeb5 có nội dung giống hệt ebcf435 nên SKIP_BUILD hợp lệ): **10/10 lần 32/32 PASS, 0 lần xuất hiện "Connection closed"** (log `~/workspace/day66-shots/pi-p2-shop10x66.log`, 07/12 09:12–09:19 giờ VN, mỗi lần ~43s).
- Tổng cộng flake chưa tái hiện trong 30 lần chạy shop liên tiếp (10 lần Ngày 65 + 10 lần Ngày 65 đính chính + 10 lần Ngày 66), 0 lần "Connection closed".
- Giữ nguyên allowlist, không nới rộng, không sửa code. Đường allowlist trong-cửa-sổ vẫn chỉ có unit test bao phủ, chưa từng bị lỗi thật kích hoạt — ghi rõ trạng thái này.

## §4. P3 — Sửa quy trình: ĐẠT

### (a) Rào chắn battery chạy đúng cây sẽ đẩy
- `scripts/run-battery.sh` nay ghi thêm `== HEAD lúc kết thúc: <sha> ==` + CẢNH BÁO nếu HEAD đổi trong lúc chạy (xem cuối log battery).
- Script mới `scripts/check-battery-head.sh <log-battery> <sha-cây-sẽ-đẩy>`: thoát 0 chỉ khi HEAD lúc bắt đầu = HEAD lúc kết thúc = SHA đích, cây làm việc sạch, EXIT=0. Log cũ (trước Ngày 66, thiếu dòng HEAD lúc kết thúc) không xác minh được → FAIL.
- Red-first: `scripts/check-battery-head.test.sh` 8/8 trường hợp (log tốt; HEAD đầu sai; HEAD đổi giữa chừng; EXIT≠0; cây bẩn; log cũ thiếu dòng cuối; log không tồn tại; thiếu đối số) — chạy trước khi có script → FAIL đúng 1 trường hợp (log tốt), sau khi viết script → 8/8 PASS. Thêm npm `test:battery-head`.
- Kiểm chứng với log cũ: log battery team đợt đính chính Ngày 65 (`pi-battery65fix-run2.log`, HEAD đầu 956803a, cây bẩn, thiếu dòng HEAD cuối) → checker FAIL đúng 3 lý do — chứng minh rào chắn bắt được chính trường hợp verdict đã nêu.
- `npm run test:registration` PASS — 131 file test đều đã đăng ký (file `.test.sh` mới không thuộc phạm vi quét `*.test.ts(x)` của script đăng ký).

### (b) Rà soát tên tag `rc25` trần
- Quét toàn repo (trừ node_modules/.next/.git): **0 lần** dùng `rc25` trần làm ref git ngoài `docs/reports/`. 9 lần còn lại đều nằm trong các báo cáo lịch sử đã commit (`ngay-63.md` 1, `ngay-64.md` 4, `ngay-65.md` 2, `ngay-65-dinh-chinh.md` 2) — là bản ghi lịch sử, KHÔNG viết lại. Không cần sửa code/tài liệu nào; báo cáo Ngày 66 này dùng `v1.0-rc25` đầy đủ.

## §5. P4 — Trang chờ Henry: ĐẠT

- `docs/cho-henry-quyet-dinh.md` cập nhật ngày Ngày 66, mục A thành **vòng 29** (Ngày 35–66), ghi rõ "hoãn ≠ bỏ", vẫn chặn go-live, lập chỉ mục, chuyển khoản.

## §6. Battery + số test

- Battery lần 1: 09:20:11–09:37:23 giờ VN 07/12, **EXIT=0**, log `~/workspace/day66-shots/pi-battery66-run1.log`, per-step `run-2026-12-07_09-20-11`. HEAD lúc bắt đầu = HEAD lúc kết thúc = `eae8a5e` (commit báo cáo); cây chỉ bẩn `.github/workflows/` chưa commit (ngoại lệ đứng ci.yml). Đối chiếu bằng `scripts/check-battery-head.sh` → **PASS**.
- Battery lần 2: 09:38:10–09:55:24 giờ VN 07/12, **EXIT=0**, log `~/workspace/day66-shots/pi-battery66-run2.log`, per-step `run-2026-12-07_09-38-10`. HEAD lúc bắt đầu = HEAD lúc kết thúc = `36c8065` (commit điền số liệu lần 1); cây chỉ bẩn `.github/workflows/` chưa commit. Đối chiếu bằng `scripts/check-battery-head.sh` → **PASS**.
- Số test (cả 2 lần battery giống nhau): **unit 880/880** (fail 0); **test-db 366/366** ("✖ failing tests:" = 0); **e2e 258/258** (shop 32, checkout 16, day58 19, day59voucher 9, day60ratelimit 15, day61edengift 14, day62reviewqueue 32, admin 54, totp 13, quality 54); **og-image 18/18**; **test-security 23 PASS, 0 FAIL**; **418/Hydration 0**. test:head: **6 PASS + 2 SKIP, EXIT=0** (log `~/workspace/day66-shots/pi-test-head66.log`, chạy riêng trên cây cuối sau battery 2).
- VM không bị thay trong ca Ngày 66 (uptime lúc bắt đầu 2:21, Postgres online suốt) nên không cần rebuild.

## §6b. Cây battery vs cây sẽ đẩy (rào chắn P3(a), ghi rõ — không để chênh lệch âm thầm)

- Battery 1 chạy trên `eae8a5e` (commit báo cáo Ngày 66, chứa toàn bộ P0–P4 + bản nháp báo cáo). Đối chiếu bằng checker mới → PASS (HEAD đầu = HEAD cuối, chỉ bẩn `.github/workflows/`).
- Battery 2 chạy trên `36c8065` (commit điền số liệu lần 1 — chỉ sửa `docs/reports/ngay-66.md`). Đối chiếu bằng checker → PASS.
- Cây sẽ đẩy = `36c8065` + commit điền số liệu lần 2 này (chỉ `docs/reports/ngay-66.md`, diff xác minh dưới đây chỉ có 1 file tài liệu). Chênh lệch duy nhất là điền số liệu tài liệu; Pi Em chạy battery độc lập trên main sau khi đẩy để bao phủ đúng cây đã đẩy.

## §7. Đẩy + kiểm live

- Đẩy → `80087f7` (askpass #247); KHÔNG tag mới, giữ v1.0-rc25. SHA map Ngày 66 (day66-work → main, liệt kê theo THỨ TỰ ĐẨY): 3c98f0d→5044917, 6bfe507→7793495, eae8a5e→f34f812, 4baa274→4aa896f, 36c8065→d931fbf, 9182424→80087f7. Diff vs ebcf435: 6 file, +269/−3. Local main = remote main = `80087f7`; branch day66-work/day66-push đã xóa.
- Kiểm live sau đẩy ~10:15: smoke-live PASS 22/22 FAIL 0; `/api/health` commit `80087f7`; `/tra-cuu-don-hang` 200; `/api/health/backup` ok.
- Báo cáo này: `docs/reports/ngay-66.md` tại `80087f7`, 79 dòng, sha256 `8f4cccc5667e33bb854d911bfe133f85289038e596467a5fcfb52704c0f7587c` (tính từ `git show 80087f7:docs/reports/ngay-66.md` rồi `sha256sum` — file không chứa hash của chính nó).

## §8. Điều kiện tag Ngày 66

- Giữ v1.0-rc25 vì không đổi code production — chỉ đổi scripts + test + tài liệu.

## §9. Ghi chú khác

- Mục A vẫn chặn go-live / lập chỉ mục / chuyển khoản; "hoãn ≠ bỏ" — không ngày nào diễn đạt như thể go-live đã gần.

## §10. Pi Em kiểm độc lập (điền sau đẩy, theo ghi chú Pi Em gửi Claude)

- Đọc trực tiếp log battery team lần 1 + lần 2 (EXIT=0, unit 880, test-db 366, e2e 258, og 18, 418=0; HEAD đầu = HEAD cuối mỗi lần; checker mới PASS cả 2 lần) + log P2 (shop 10/10 lần 32/32, 0 lần "Connection closed") + battery Pi Em độc lập EXIT=0 cùng số (09:56–10:10, HEAD lúc kết thúc = 9182424 = đúng cây sẽ đẩy) + test:head 6+2 EXIT=0.
