# Báo cáo Ngày 48 — cắt query/fragment khỏi path og:image (giữ rc14)

- Base: remote main `f29802d` (sau Ngày 47), local main `339a72b` (sau commit đổi cổng test), tag `v1.0-rc14` trỏ commit `05e8a44`.
- Tag đích: **chưa kết luận** — Ngày 48 ban đầu chỉ đổi script/test/docs, nhưng để khắc phục blocker đụng cổng 3101, Pi Em quyết đổi 1 dòng trong file TEST `src/lib/admin/new-orders.db.test.ts` (không đổi code sản xuất, không đổi schema; `prisma/` diff = 0). Việc giữ hay đổi tag v1.0-rc14 để Pi Em và Claude phán xét (xem §8).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM qua 14 vòng làm việc liên tiếp (Ngày 35–48, từ 02/12 đến 04/12 — KHÔNG phải 14 ngày lịch) vì Henry chưa xong Phần F và chưa quyết định (xem mục A). Production hiện chưa có bản sao lưu nào chạy được. Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.
- Verdict Ngày 47 (Claude, chat mới 84fe7fef-4f32-4b27-9589-5f1bb193c6d7, 04/12 ~09:04 giờ VN): **ĐÓNG, giữ v1.0-rc14, không tag mới**. Go-live vẫn bị chặn bởi A. Log verdict: `~/workspace/ngay-47-verdict-claude.md`. Đặc tả Ngày 48: `~/workspace/ngay-48-dac-ta.md`.

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ mười bốn liên tiếp (Henry) — "chưa quyết định"

- **Đính chính cách đếm "ngày" (Claude, Ngày 43):** "Ngày N" là vòng làm việc liên tiếp, không phải ngày lịch. Sang Ngày 48, A là **vòng làm việc thứ mười bốn liên tiếp CHƯA KIỂM (Ngày 35–48, từ 02/12 đến 04/12)**. Mọi hạn ngày (ví dụ hạn 7 ngày khi chấp nhận rủi ro) tính theo **ngày lịch**, không theo "Ngày N".
- Kiểm lại 04/12 09:06:33–09:06:37 giờ VN (log `~/workspace/day48-shots/a-check48.log`): live `GET /api/cron/daily` → **503** (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → **503** (`{"ok":false}`), home 200, live `/api/health` → **{"ok":true,"commit":"f29802d"}** (khớp remote main f29802d), robots.txt `Disallow: /`.
- Đây là **vòng làm việc thứ mười bốn liên tiếp** mục này trì hoãn (Ngày 35–48). Henry chưa trả lời về hai lựa chọn — (1) làm Phần F kèm ngày giờ dự kiến (Claude khuyên chọn hướng này), hoặc (2) chấp nhận rủi ro bằng văn bản, hạn tối đa 7 ngày theo lịch — ghi rõ **"chưa quyết định"**, không coi im lặng là chấp nhận rủi ro. Lựa chọn (2) chỉ ghi nhận rủi ro, không biến A thành ĐÃ KIỂM. **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 48. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Vì A chưa xong nên **không chạy được** `restore-drill.sh` với bản live đầu tiên (chưa có bản live nào) — đây là kết quả kiểm, không phải thiếu sót của team.
- Trong lúc chờ: **hạn chế nhập thêm dữ liệu thật**. Nếu vẫn nhập, tạo nhánh snapshot Neon trước và giữ riêng bản gốc các ảnh tải lên (snapshot Neon chỉ là biện pháp tạm, không bao gồm ảnh trên Blob, không làm A thành ĐÃ KIỂM).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37). Nếu Henry chọn chấp nhận rủi ro bằng văn bản thì ghi nguyên văn lựa chọn + ngày hết hạn theo lịch vào báo cáo ngày đó.

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### Ưu tiên 1. A (Phần F) — CHƯA KIỂM, vòng làm việc thứ mười bốn (Henry)

- Xem mục Trạng thái A: cron 503, health/backup `{"ok":false}`, home 200, live health `f29802d`. Henry vẫn chưa xong Phần F và chưa quyết định (xem hai lựa chọn ở mục Trạng thái A).
- Nhánh snapshot Neon (mục A3 trong `docs/go-live-checklist.md`) CHƯA tạo — việc này cần Henry làm trên Neon console; team chỉ ghi nhận. Đây chỉ là biện pháp tạm, không bao gồm ảnh trên Blob và không làm A thành ĐÃ KIỂM.
- Người chịu trách nhiệm: **Henry**.

### Ưu tiên 2. Cắt query/fragment khỏi path og:image — ĐÃ KIỂM

#### 2.1. Quy tắc mới (theo đặc tả; nguyên văn trong comment `check_og_image()` của `scripts/go-live-check.sh`)

- Cắt query và fragment khỏi path TRƯỚC KHI xét đoạn `.`/`..`: `path="${path%%[?#]*}"`, đặt ngay sau bước tách path từ URL, trước bước chuẩn hóa `%2e` → `.`.
- Lý do (phát hiện 1–2 của Claude, verdict Ngày 47): code cũ không cắt query/fragment nên `/uploads/..?v=1` và `/uploads/..#a` đều PASS với curl giả (curl thật rút gọn thành request tới `/`), đồng thời `/uploads/x.jpg?v=/..` bị từ chối nhầm dù path hợp lệ.
- Sau sửa: `/uploads/..?v=1` và `/uploads/..#a` → FAIL; `/uploads/x.jpg?v=/..` → PASS (path hợp lệ, chỉ query chứa `/..`).
- Ghi nhận, KHÔNG mở rộng (theo đặc tả): `..%2f` và `..\` hiện cũng PASS; Claude chưa kiểm Blob xử lý chúng ra sao.

#### 2.2. Thay đổi code — ĐÃ KIỂM (commit `637eade`)

- `scripts/go-live-check.sh` (+6/−1): thêm `path="${path%%[?#]*}"` vào đầu `check_og_image()` + comment giải thích (Ngày 48, phát hiện 1–2 Ngày 47); comment đầu hàm cập nhật ("Cắt query/fragment khỏi path trước"). Không đổi logic nào khác, không hard-code host.
- `scripts/go-live-check-og-image.test.sh` (+10/−2): thêm trường hợp 14 (`/uploads/..?v=1` → FAIL), 15 (`/uploads/..#a` → FAIL), 16 (`/uploads/x.jpg?v=/..` → PASS), 17 (`/uploads/./x.jpg` → FAIL, bổ sung bao phủ), 18 (`/uploads/%2E%2E/other/x.jpg` → FAIL, bổ sung bao phủ); tổng nay 18 trường hợp, thông điệp tổng cập nhật 13 → 18, comment đầu file cập nhật.
- `bash -n` OK cho cả hai file sửa (không có shellcheck trên VM).

#### 2.3. Red-first — ĐÃ KIỂM (log ĐỎ code cũ, log XANH code mới)

- **ĐỎ với code cũ (log `~/workspace/day48-shots/red-qf48.log`, 04/12 09:06:08 giờ VN): 15/18 đúng kỳ vọng.** Trường hợp 14 và 15 MISMATCH — code cũ PASS cả hai URL chứa `..` kèm query/fragment (đúng là lỗ hổng cần sửa); trường hợp 16 MISMATCH — code cũ FAIL nhầm URL có path hợp lệ (`/uploads/x.jpg?v=/..`); 15 trường hợp còn lại đúng kỳ vọng (trong đó 17 và 18 đã xanh với code cũ, đúng như bảng đặc tả).
- **XANH với code mới (log `~/workspace/day48-shots/green-qf48.log`, 04/12 09:06:24 giờ VN): 18/18 đúng kỳ vọng, exit 0.** Trường hợp 14 FAIL ("og:image chứa đoạn . hoặc ..: .../uploads/..?v=1"); trường hợp 15 FAIL ("og:image chứa đoạn . hoặc ..: .../uploads/..#a"); trường hợp 16 PASS; trường hợp 17 FAIL; trường hợp 18 FAIL ("og:image chứa đoạn . hoặc ..: .../uploads/%2E%2E/other/x.jpg"); 13 trường hợp cũ giữ nguyên kết quả.

#### 2.4. Kiểm live với script mới — ĐÃ KIỂM (xem §7)

- Chạy go-live bằng script mới tại commit `637eade`, KHÔNG dùng `--image-host`: **6/7** (exit 1 — FAIL đúng 1 dòng `home-og-image`, og:image Blob — xem §7). Kỳ vọng 6/7 vì Henry chưa xác nhận host nên không dùng `--image-host`.
- Host ảnh `sv2gh55kprjxi3pk.public.blob.vercel-storage.com` vẫn CHƯA được Henry xác nhận trong Vercel Storage → kết quả live vẫn ghi FAIL ở `home-og-image`; **KHÔNG tự ghi lệnh đầy đủ có `--image-host` vào checklist** (chỉ giữ lệnh mẫu với placeholder như Ngày 46). Khi Henry xác nhận xong: ghi lệnh đầy đủ vào checklist và chạy lại live với `--image-host`, kỳ vọng 7/7.

### Ưu tiên 3. Đồng bộ hồ sơ — ĐÃ KIỂM

#### 3.1. Hồ sơ live cho f29802d — ĐÃ KIỂM

- Live `/api/health` của remote main `f29802d`: Pi Em kiểm lúc 09:05:26 giờ VN ngày 04/12 → **`{"ok":true,"commit":"f29802d"}`**, HTTP 200 (ghi chú của Pi Em trong `~/workspace/ngay-48-dac-ta.md`). Đây là hồ sơ live cho f29802d mà phát hiện 5 của Claude (verdict Ngày 47) yêu cầu.
- Kiểm lại trong A-check 09:06:33–09:06:37 giờ VN (log `a-check48.log`): live health vẫn `{"ok":true,"commit":"f29802d"}`.

#### 3.2. Đính chính phát hiện 3 của Claude (verdict Ngày 47): câu "Query string không xét" ở §10.4 Ngày 47 là SAI — ĐÃ KIỂM

- Câu cần đính chính: Ngày 47 §10.4 ghi "Query string không xét".
- Đính chính đúng mức: code Ngày 47 tách path bằng `${rest#*/}` nên query string vẫn nằm trong `path` được xét chung — chính vì vậy `/uploads/x.jpg?v=/..` bị từ chối nhầm (phát hiện 2 Ngày 47) và `/uploads/..?v=1` lọt qua (phát hiện 1 Ngày 47). Nói "query không xét" là sai; đúng là query **bị xét chung với path**. Từ Ngày 48, query/fragment được cắt khỏi path trước khi xét (`path="${path%%[?#]*}"` — xem Ưu tiên 2).
- Không sửa lịch sử đã đẩy: báo cáo Ngày 47 đã đẩy giữ nguyên câu sai ở thời điểm đó; đính chính này chỉ ghi vào báo cáo Ngày 48.

#### 3.3. Đính chính phát hiện 4 của Claude (verdict Ngày 47): số đếm cuối Ngày 47 đã cũ — ĐÃ KIỂM

- Số cần đính chính: Ngày 47 §10.9 ghi "4 file, +217/−6 — báo cáo này 182 dòng".
- Đính chính đúng mức: tại `f29802d`, báo cáo Ngày 47 là **186 dòng**, tổng **4 file, +221/−6** (không phải 182 dòng / +217/−6). §10.9 viết trước §10.10 nên cũ — §10.10 thêm 4 dòng vào báo cáo, kéo tổng từ +217 lên +221. Câu "182 dòng (trước §10.10)" trong §10.10 là đúng tại thời điểm đó.
- Không sửa lịch sử đã đẩy: đính chính này chỉ ghi vào báo cáo Ngày 48.

#### 3.4. Đính chính phát hiện 5 của Claude (verdict Ngày 47): §10.10 bỏ lửng sha256 + thiếu live health f29802d — ĐÃ KIỂM

- Câu bỏ lửng: Ngày 47 §10.10 (dòng cuối của file, dòng 186) ghi "sha256 tại `2aac212` sẽ điền sau khi commit §10.10 và đẩy vòng 2 (xem dưới)" — nhưng không có phần nào bên dưới; file kết thúc ngay tại dòng đó.
- Đính chính: sha256 của `docs/reports/ngay-47.md` tại `f29802d` là **`067b66a5822c8fc17244995a73df84a4401959ea65bf25adad1fd434665434e3`** (tính lại bằng `git show f29802d:docs/reports/ngay-47.md | sha256sum`; khớp với `067b66a5…5434e3` mà Claude đã đối chiếu từ file đính kèm). Live health cho `f29802d` xem §3.1.
- Không sửa lịch sử đã đẩy: đính chính này chỉ ghi vào báo cáo Ngày 48.

#### 3.5. Mỗi lần chạy dùng tên log riêng, không ghi đè — ĐÃ KIỂM

- Mọi lần chạy Ngày 48 đều dùng tên log RIÊNG trong `~/workspace/day48-shots/`, không ghi đè log cũ: `a-check48.log`, `red-qf48.log`, `green-qf48.log`, `verify-full48.log`, `verify-full48-run1-killed.log`, `verify-full48-run2.log` (lần chạy fix bị VM thay #12 kill — xem §6; tên này báo cáo cũ đã nhắc trước cho battery 2 dự kiến, nay file là lần chạy fix bị kill, không phải battery 2), `verify-full48-run3.log`, `verify-full48-run4.log`, `pi-rebuild-vm48.log`, `test-head48.log`, `test-head48b.log`, `smoke-live48.log`, `smoke-live48b.log`, `golive-live48.log`, `golive-live48b.log`, `security-live48.log`, `security-live48b.log`.
- **Đường dẫn log cho run-battery.sh truyền bằng tham số `$1`** (không redirect stdout — bài học Ngày 47): `bash scripts/run-battery.sh ~/workspace/day48-shots/verify-full48-run3.log`. Log chính của các battery fix nằm đúng chỗ, không đi về mặc định `day36-shots/verify-full36.log`.
- Lần chạy battery 1 đầu tiên (09:06:39, trên cây bẩn) bị coordinator kill trong lúc typecheck để chạy lại trên commit sạch — log từng phần giữ lại dưới tên riêng `verify-full48-run1-killed.log` + `run1-killed-2026-12-04_09-06-39`, không ghi đè (xem §6).
- Sửa bằng commit mới, không sửa lịch sử đã đẩy.

### 6. Battery — ĐÃ ĐẠT sau khắc phục: 2 battery fix liên tiếp EXIT=0 (trên commit đổi cổng 3197)

- Tiêu chí đóng (cần 2 battery): **ĐÃ ĐẠT — 2 battery fix liên tiếp EXIT=0** (run3 + run4, đều trên HEAD `339a72b`, cây sạch). Battery 1 gốc EXIT=1 (xem dưới) giữ nguyên hồ sơ, không xóa.
- **Quyết định của Pi Em — phương án (a) (team không tự quyết):** đổi cổng cố định trong test `src/lib/admin/new-orders.db.test.ts` từ 3101 → 3197 (chỉ đúng dòng `const PORT = 3101;` → `const PORT = 3197;`, commit `339a72b`, 1 file +1/−1). Lý do: backend SeeCar trên 3101 (PID 9981, từ ~07:37 giờ VN 04/12, lúc Pi Em kiểm 09:19–09:20 vẫn chạy) không có hạn dừng; phương án (b) chờ backend dừng KHÔNG chọn; TUYỆT ĐỐI KHÔNG kill server của dự án khác. 3197 đã kiểm trống trước khi đổi (các cổng đang nghe lúc đó: 3005, 3101, 3443, 5432, 6379, 6399, 7700, 7701, 9223). Kiểm lại bằng grep: `3101` không còn xuất hiện đâu trong repo (trừ log/báo cáo). Đổi này chỉ chạm file TEST, không đổi code sản xuất, không đổi schema — nhưng `src/` diff so với `f29802d` nay khác 0 đúng 1 dòng (xem §8); việc giữ hay đổi tag để Pi Em và Claude phán xét.
- **Lần chạy fix bị VM thay #12 kill (khai báo đầy đủ, KHÔNG tính):** lần chạy đầu tiên trên commit `339a72b` bắt đầu 09:21:31 giờ VN (log `verify-full48-run2.log`, HEAD `339a72b`, cây sạch) — typecheck/lint/unit/og-image đều PASS (unit 29s, og-image 4s), verify.sh đã dừng đúng server test:head còn sót PID 36679 (khớp file PID) trên cổng 3443 trước test-db; đang ở bước test-db thì **VM bị thay lần thứ 12** khoảng 09:23 giờ VN (uptime chỉ 14 phút lúc kiểm 09:37; PostgreSQL mất, tiến trình battery PID 37422 đã chết, cổng 3197/3443/3101 đều trống) → battery chết, không có dòng EXIT. Thư mục từng bước `run-2026-12-04_09-21-31` còn trơ (log từng bước mất theo VM); log chính còn đủ dòng PASS từng bước tới test-db. Tên log `verify-full48-run2.log` trùng tên báo cáo cũ đã nhắc trước cho battery 2 dự kiến (xem §3.5) — file này là lần chạy fix bị kill, không phải battery 2; không có log nào bị ghi đè (tên này trước đó chưa có file trên đĩa). Sau đó chạy lại `scripts/rebuild-vm.sh` (log `pi-rebuild-vm48.log`) → **KẾT QUẢ: PASS**, PostgreSQL 16 main online, baseline đúng.
- **Battery fix 1 (run3)** (09:47:53→10:02:52 giờ VN, ~15 phút): **EXIT=0** — HEAD `339a72b` (commit đổi cổng; cây làm việc sạch — ghi trong log chính). Typecheck PASS (6s), lint PASS (15s), unit 760/760 (39s), og-image 18/18 (5s), test-db 304/304 (116s, 0 failing sections, `check-test-db-log: OK`, allowIndexing trước/sau đều false), build PASS (77s), test-security PASS (40s), e2e 164/164 (31+16+50+13+54, 598s), 418/Hydration 0 (dòng "418" duy nhất trong log e2e là chính dòng bộ đếm), baseline sau chạy 21/3/4 (allowIndexing=false, backupHold=false — ĐÚNG), cổng 3443 trống sau chạy. Thư mục từng bước `run-2026-12-04_09-47-53` có 18 file. Log chính: `~/workspace/day48-shots/verify-full48-run3.log`.
- **Battery fix 2 (run4)** (10:03:01→10:18:32 giờ VN, ~15,5 phút): **EXIT=0** — HEAD `339a72b` (cây làm việc sạch — ghi trong log chính), không đổi gì giữa 2 lần chạy. Typecheck PASS (5s), lint PASS (16s), unit 760/760 (32s), og-image 18/18 (5s), test-db 304/304 (114s, 0 failing sections, `check-test-db-log: OK`, allowIndexing trước/sau đều false), build PASS (76s), test-security PASS (39s), e2e 164/164 (31+16+50+13+54, 643s), 418/Hydration 0, baseline sau chạy 21/3/4 ĐÚNG, cổng 3443 trống sau chạy. Thư mục từng bước `run-2026-12-04_10-03-01` có 18 file. Log chính: `~/workspace/day48-shots/verify-full48-run4.log`.
- **Battery 1 gốc (giữ nguyên hồ sơ, không xóa)** (09:07:05→09:10:32 giờ VN, ~3,5 phút): **EXIT=1** — HEAD `637eade` (commit code Ưu tiên 2; cây làm việc sạch — ghi trong log chính). Typecheck PASS (5s), lint PASS (12s), unit PASS (38s), og-image PASS (5s — bước mới chạy trong battery), **test-db FAIL (144s)** → battery dừng, không chạy build/test-security/e2e. Log chính: `~/workspace/day48-shots/verify-full48.log`; thư mục từng bước `run-2026-12-04_09-07-05` (18 file).
- **Nguyên nhân test-db FAIL — đã chứng minh, không phải lỗi code Ngày 48:** trong log từng bước `verify-test-db.log`, node:test báo `ℹ tests 304 / ℹ pass 301 / ℹ fail 0` nhưng có mục `✖ failing tests:` (quy tắc Ngày 37: số pass/fail không tính lỗi suite-hook) — suite `GET /api/admin/orders/new-count (HTTP, standalone)` rớt ở `before()` sau ~30,7 giây (30708 ms): `Error: server standalone không lên` (new-orders.db.test.ts:229), kéo theo 3 subtest bị hủy (`test did not finish before its parent and was cancelled`). Suite này spawn server standalone trên **cổng 3101 cố định** (`const PORT = 3101`, new-orders.db.test.ts:205) và chờ trang chủ trả 200 tối đa 30 giây.
- **Cổng 3101 đã bị giữ bởi backend dự án khác:** `ss` cho thấy `*:3101` LISTEN bởi PID 9981 — `node --env-file=.env dist/main.js`, backend SeeCar Auto, chạy từ 00:37:25 (giờ VM, ~07:37 giờ VN) ngày 04/12, tức bắt đầu SAU các battery Ngày 47 (khi đó 3101 còn trống nên test-db 304/304). Kiểm chứng trực tiếp: server standalone của shop spawn lên cổng 3101 lập tức lỗi `EADDRINUSE` (`errno: -98, syscall: listen, port: 3101`, log `/tmp/pi-server3101.log`); `GET http://127.0.0.1:3101/` trả **404** (backend SeeCar không phục vụ `/`) nên vòng chờ 200 của test không bao giờ thành công; `GET /api/v1/search` trên 3101 trả đúng JSON của backend SeeCar. Cơ chế rớt đã chứng minh đầy đủ.
- **Quyết định đã có (ghi ở đầu §6):** Pi Em chọn phương án (a) — đổi cổng test 3101 → 3197 (commit `339a72b`); phương án (b) chờ backend dừng không chọn; không kill server của dự án khác (quy tắc từ Ngày 44/45).
- **Lần chạy battery 1 bị hủy trước đó (khai báo đầy đủ):** lần chạy đầu tiên bắt đầu 09:06:39 trên HEAD `f29802d` với cây làm việc bẩn (2 file sửa chưa commit) — coordinator kill trong lúc typecheck để chạy lại trên commit code sạch `637eade`; log từng phần giữ lại dưới tên `verify-full48-run1-killed.log` + thư mục `run1-killed-2026-12-04_09-06-39`, không ghi đè log nào. Lần chạy này không tính vào tiêu chí đóng.
- Không VM thay trong lúc chạy 2 battery fix (chỉ có lần thay #12 kill lần chạy fix đầu — xem đầu §6); không kill PID nào ngoài PID battery của chính coordinator (và verify.sh dừng server test:head PID 36679 của chính dự án, khớp file PID — xem đầu §6); không flake khác.
- Log: `~/workspace/day48-shots/verify-full48.log`, `verify-full48-run1-killed.log`, `verify-full48-run2.log` (fix bị kill), `verify-full48-run3.log`, `verify-full48-run4.log`, `pi-rebuild-vm48.log`, `run-2026-12-04_09-07-05/`, `run1-killed-2026-12-04_09-06-39/`, `run-2026-12-04_09-21-31/` (trơ), `run-2026-12-04_09-47-53/`, `run-2026-12-04_10-03-01/`.

### 7. Kiểm sau cùng (mới — sau khắc phục blocker; lần kiểm cũ của team giữ nguyên hồ sơ bên dưới)

- `npm run test:head` exit 0 — **TẤT CẢ ĐẠT** (server standalone cổng 3443 khởi động lại bằng `scripts/start-standalone.sh 3443`, PID 24733, trang chủ 200 lúc ~10:23 giờ VN; **6 PASS + 2 SKIP** volatile 404: category-child, news-detail — đúng đính chính Ngày 45). Log `~/workspace/day48-shots/test-head48b.log` (log khởi động server: `pi-start-standalone48b.log`).
- **VM thay lần thứ 12:** VM bị thay khoảng 09:23 giờ VN ngày 04/12, kill lần chạy battery fix đầu (xem §6); chạy lại `scripts/rebuild-vm.sh` → **PASS** (log `pi-rebuild-vm48.log`), PostgreSQL 16 main online, baseline đúng. test:head mới + 2 battery fix chạy SAU KHI rebuild PASS.
- Live-check trước đẩy (base `https://flowershop-steel.vercel.app`, 04/12 khoảng 10:23–10:24 giờ VN — theo mtime file log, UTC+7): smoke **22/22** (exit 0, log `smoke-live48b.log`), go-live **6/7** (exit 1 — FAIL đúng 1 dòng `home-og-image` như dự kiến, vì Henry chưa xác nhận host nên không dùng `--image-host`; script mới tại commit `637eade`, đổi cổng test tại `339a72b` không ảnh hưởng kiểm live, log `golive-live48b.log`), security **24/24** (exit 0, log `security-live48b.log`); lập chỉ mục TẮT (robots.txt chặn toàn bộ); chuyển khoản TẮT.
- `npm run test:security` chạy trong cả 2 battery fix (PASS 40s/39s — xem §6).
- Lần kiểm cũ của team (giữ nguyên hồ sơ): test:head **TẤT CẢ ĐẠT** (server PID 36679, **6 PASS + 2 SKIP**, log `test-head48.log`, log khởi động `pi-start-standalone48.log`); live-check khoảng 09:08 giờ VN: smoke **22/22** (log `smoke-live48.log`), go-live **6/7** (log `golive-live48.log`), security **24/24** (log `security-live48.log`); `test:security` chưa chạy trong battery 1 gốc (dừng ở test-db — xem §6).

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, vòng làm việc thứ mười bốn liên tiếp (Henry)

- Xem đầu báo cáo: cron 503 (`{"ok":false,"error":"missing-secret-env"}`), health/backup `{"ok":false}` (HTTP 503) lúc kiểm 09:06:33–09:06:37, home 200. Henry vẫn chưa xong Phần F và chưa quyết định theo hai lựa chọn (làm Phần F kèm ngày giờ dự kiến — Claude khuyên chọn hướng này, hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn theo lịch — tối đa 7 ngày theo lưu ý của Claude).
- Đây là **vòng làm việc thứ mười bốn liên tiếp** mục này trì hoãn (Ngày 35–48, từ 02/12 đến 04/12 — KHÔNG phải 14 ngày lịch). **Rủi ro nghiêm trọng — production không có bản sao lưu nào chạy được, chưa từng diễn tập khôi phục từ bản live; rủi ro tăng lên vì dữ liệu thật đang được nhập (Henry đã đổi ảnh OG trên production lúc 16:53 ngày 03/12 trong khi chưa có bản sao lưu — xem Ưu tiên 0 Ngày 47).** **go-live bị chặn bởi A.** Không giả lập, không chặn đóng Ngày 48. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37).

### D. Việc của Henry — CHƯA KIỂM

- **Giờ đổi theo /admin/activity:** xem giờ đổi `seo.defaultOgImage` trong `/admin/activity` (lọc khu vực SEO) và bổ sung vào hồ sơ. Việc này KHÔNG mở lại B. Người chịu trách nhiệm: **Henry**.
- **Xác nhận host Blob trong Vercel Storage:** xác nhận `sv2gh55kprjxi3pk.public.blob.vercel-storage.com` là store của dự án, sau đó ghi lệnh đầy đủ có `--image-host` vào bước 4 của `docs/go-live-checklist.md` và chạy lại live, kỳ vọng 7/7. Chưa xác nhận thì kết quả live vẫn ghi FAIL ở `home-og-image`. Người chịu trách nhiệm: **Henry**.
- **Tạo nhánh snapshot Neon (mục A3 go-live-checklist.md)** trước khi nhập thêm dữ liệu thật — chỉ là biện pháp tạm, không bao gồm ảnh trên Blob, không làm A thành ĐÃ KIỂM. Người chịu trách nhiệm: **Henry**.
- **A — Phần F:** làm Phần F với ngày giờ cụ thể (Claude khuyên), hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn theo lịch, tối đa 7 ngày. Tới lúc team xong: **chưa quyết định**. Người chịu trách nhiệm: **Henry**.
- **Repo công khai hay riêng tư:** quyết định repo `dinhhuong105/flowershop` công khai hay riêng tư. Claude vừa clone ẩn danh được lần nữa (verdict Ngày 47) — repo vẫn đang công khai; các báo cáo trong repo nói rõ production chưa có bản sao lưu. Claude khuyên chuyển sang riêng tư, sau khi kiểm việc này không làm hỏng deploy Vercel. Người chịu trách nhiệm: **Henry**.
- **10 trường nội bộ:** Henry xem trong 10 trường nội bộ, trường nào đã có giá trị thật trước rc14 — chỉ ghi tên + có/không, team KHÔNG tự tra giá trị thật trong DB live. Người chịu trách nhiệm: **Henry**.
- **npm audit:** chạy `npm audit --omit=dev` ở máy có mạng và dán kết quả (VM bị proxy chặn 403). Nếu có high/critical thì thành mục riêng (báo lại Pi Em để quyết định có cần sửa code/tag rc15 không). Người chịu trách nhiệm: **Henry**.
- **Dán ci.yml:** dán `docs/ci/ci.yml.txt` qua GitHub web vào `.github/workflows/ci.yml` rồi xem CI lần đầu xanh hay đỏ (hướng dẫn 3 bước ở đầu file). Lưu ý: remote main hiện KHÔNG có file này (xem Ngày 45 §2.2) — dán lại sẽ thêm mới toàn bộ file. Người chịu trách nhiệm: **Henry**.
- **Mật khẩu DB local:** xác nhận mật khẩu DB local "không dùng lại ở Vercel hay nơi khác" hoặc quyết định xoay (verdict Ngày 36). Người chịu trách nhiệm: **Henry**.

### Các mục khác chưa kiểm

- **Đụng cổng 3101 — ĐÃ XỬ LÝ (xem §6):** Pi Em quyết phương án (a): đổi cổng cố định trong test `new-orders.db.test.ts` từ 3101 → 3197 (commit `339a72b`); 2 battery fix sau đó đều EXIT=0 (run3 + run4). Backend SeeCar (PID 9981) không bị kill, vẫn giữ 3101 khi kiểm lần cuối (~09:20 giờ VN 04/12).
- `..%2f` và `..\` trong og:image hiện cũng PASS — chỉ ghi nhận theo đặc tả, không mở rộng (Claude chưa kiểm Blob xử lý chúng ra sao).
- Flake 2 (restore 42501): chỉ theo dõi — giữ nguyên trạng thái từ Ngày 44 (2 battery Ngày 44 đều không tái hiện, test-db 304/304 cả 2 lần, 0 failing sections; 2 battery Ngày 46 cũng 304/304, 0 failing sections). Không đào thêm khi chưa có tái hiện.
- Flake "server e2e chết giữa suite": vẫn mở (2 battery Ngày 46 đều không có sự kiện server chết giữa suite trong log — theo dõi tiếp bằng harness chẩn đoán, không retry ngầm).
- Hydration #418: đếm trong log e2e — Ngày 47 battery 1 đếm 0, battery 2 đếm 0; tiếp tục đếm, chưa phải lỗi chặn. Bộ đếm grep "418" thô dễ dương tính giả (PID, số mili-giây) — ghi nhận để ngày sau xử lý nếu cần.
- CI trên remote chưa từng xanh (cần Henry dán ci.yml) — rủi ro đứng. Remote main hiện không có file ci.yml.
- Nhánh `FAIL-failing-sections` của proof-loop38.sh chưa được kiểm thực nghiệm bằng log test-db fail thật (từ Ngày 40, không thuộc phạm vi Ngày 48).
- Fail-closed khi thiếu `ss` chỉ đúng với hai file TS/mjs — `stop_server_on_port()` trong `verify.sh` sẽ coi cổng là trống (Claude, verdict Ngày 45 — ghi nhận, không cần đào thêm).

## §8. Đếm file Ngày 48 + kết luận

- Đếm file (MỘT cách duy nhất, so với remote main `f29802d`, bỏ ci.yml): **4 file, +161/−4** — `scripts/go-live-check.sh` (+6/−1: cắt query/fragment khỏi path trước khi xét đoạn `.`/`..`), `scripts/go-live-check-og-image.test.sh` (+10/−2: thêm trường hợp 14–18, tổng 13 → 18), `src/lib/admin/new-orders.db.test.ts` (+1/−1: đổi cổng test 3101 → 3197 — CHỈ file test, không đổi code sản xuất), `docs/reports/ngay-48.md` (+144/−0: báo cáo này, 144 dòng, đã gồm §6 + §7 + §10 để trống — số đếm cuối tính lại sau khi Pi Em viết xong §10, xem §10). `prisma/` diff = 0 (không đổi schema). `src/` diff = +1/−1 đúng 1 dòng trong file TEST (hằng PORT), không có file code sản xuất nào đổi.
- **Về tag: KHÔNG tự kết luận.** Ngày 48 ban đầu chỉ đổi script/test/docs (đủ điều kiện giữ rc14), nhưng để khắc phục blocker phải đổi 1 dòng trong file test thuộc `src/`. Đổi này không chạm code sản xuất chạy trên production (file `.test.ts` không build vào bundle), không đổi schema, và 2 battery fix đều EXIT=0 trên commit đổi cổng — nhưng tiêu chí "`src/` diff = 0" nay không còn đúng theo nghĩa đen. Để Pi Em và Claude phán xét giữ rc14 hay tag mới.
- Kết luận: A vẫn CHƯA KIỂM vòng làm việc thứ mười bốn (Henry chưa xong Phần F, chưa quyết định); og:image đã siết thêm (cắt query/fragment khỏi path trước khi xét, red-first 15/18 ĐỎ code cũ / 18/18 XANH code mới); hồ sơ đã đồng bộ (live health f29802d `{"ok":true,"commit":"f29802d"}` lúc 09:05:26, đính chính phát hiện 3–5 của Claude, log battery truyền bằng tham số $1 không ghi đè); test:head ĐẠT trên cổng 3443 (6 PASS + 2 SKIP, xem §7); live trước đẩy smoke 22/22, go-live 6/7 (og-image FAIL như dự kiến — Henry chưa xác nhận host), security 24/24; lập chỉ mục TẮT, chuyển khoản TẮT. **Blocker đụng cổng 3101 đã xử lý (Pi Em quyết phương án (a): đổi cổng test sang 3197, commit `339a72b`); 2 battery fix liên tiếp EXIT=0 (run3 + run4, xem §6) — tiêu chí đóng về battery nay ĐÃ ĐẠT (chờ Pi Em kiểm độc lập + phán xét tag).** **Số đếm §8 sẽ được Pi Em cập nhật lại ở §10 sau khi §10 viết xong.** Không mở thêm hướng công cụ mới theo đặc tả.

## §10. Kiểm độc lập của Pi Em

### §10.1. Battery riêng của Pi Em — EXIT=0

- Chạy `bash scripts/run-battery.sh ~/workspace/day48-pi-shots/pi-verify-full48-main.log` (truyền đường dẫn làm `$1`, không redirect stdout): **EXIT=0**, 10:26:51→10:42:26 giờ VN ngày 04/12 (~15,5 phút), HEAD `9a080b2` (đã gồm commit đổi cổng 3197), cây sạch — ghi trong log chính.
- Unit **760/760** (31s); bước `og-image` **PASS (5s, 18/18)**; test-db **304/304** (119s, 0 dòng "failing tests", `check-test-db-log: OK`, allowIndexing trước/sau đều false — suite `new-orders` chạy trên cổng mới 3197 đã PASS, chứng tỏ đổi cổng khắc phục được blocker); test-security **PASS (45s, TẤT CẢ ĐẠT)**; e2e **164/164** (621s); 418/Hydration **0** (dòng duy nhất chứa "418" trong log e2e là chính dòng bộ đếm); baseline sau chạy **21/3/4 ĐÚNG** (allowIndexing=false). Thư mục từng bước `run-2026-12-04_10-26-51` có 18 file.
- Log: `~/workspace/day48-pi-shots/pi-verify-full48-main.log`. Lần này không mất handoff — Pi Em đọc log trực tiếp theo quy tắc §8.1 (xem §10.2).

### §10.2. Kiểm battery của team — 2 battery fix EXIT=0 đứng vững; đính chính số lần VM thay

- Pi Em đọc trực tiếp log chính run3 (`verify-full48-run3.log`, 09:47:53→10:02:52) và run4 (`verify-full48-run4.log`, 10:03:01→10:18:32): cả hai **EXIT=0**, HEAD `339a72b`, cây sạch; unit 760/760, og-image 18/18 (5s), test-db 304/304 (`check-test-db-log: OK`, allowIndexing false/false), test-security PASS (40s/39s), e2e 164/164 (598s/643s), 418=0, baseline 21/3/4 ĐÚNG. Log từng bước run3/run4 (18 file mỗi lần) đối chiếu đúng số liệu. Cả hai lần đều truyền log bằng tham số `$1`, log chính nằm đúng `day48-shots/`.
- Red/green đọc trực tiếp: ĐỎ code cũ **15/18** — đúng 3 MISMATCH là trường hợp 14, 15 (PASS nhầm) và 16 (FAIL nhầm), khớp bảng đặc tả; XANH code mới **18/18, exit 0**.
- **Đính chính số lần VM thay (§6 ghi "lần thứ 12"):** lần thay khoảng 09:23 giờ VN 04/12 là **lần thứ 13 trong 4 ngày**, không phải thứ 12. Bằng chứng: uptime lúc 08:46 là 1:37 (máy boot ~07:09 — đó mới là lần thứ 12), uptime lúc 10:26 là 1:03 (máy boot ~09:23). Mốc "uptime chỉ 14 phút lúc kiểm 09:37" trong §6 là đúng (09:37 − 09:23 = 14 phút) — chỉ số thứ tự sai. Lần thay #13 này kill lần chạy fix đầu (run2, bắt đầu 09:21:31, chết ở test-db, PID 37422 đã chết) — khớp với kết quả `battery-status.sh` lúc Pi Em kiểm 09:58 (PROCESS DEAD, log đứng yên, tiến trình đã chết): tiến trình chết vì máy bị thay, không phải chết bí ẩn. Sau đó rebuild-vm PASS rồi mới chạy run3/run4. Run2 không tính vào tiêu chí đóng — đúng.
- Battery 1 gốc EXIT=1: Pi Em đã tự xác minh cơ chế (xem §10.3); hồ sơ giữ nguyên, không xóa.

### §10.3. Quyết định đổi cổng 3101 → 3197 — Pi Em tự xác minh + phán xét tag

- **Cơ chế rớt đã chứng minh trực tiếp (không phải nghe kể):** Pi Em kiểm lúc 09:19–09:20 giờ VN 04/12: `GET http://127.0.0.1:3101/` trả **HTTP 404** (backend SeeCar, không phải shop); log từng bước test-db của battery 1 ghi `✖ failing tests:` + `Error: server standalone không lên` (đúng quy tắc Ngày 37: số pass/fail không tính lỗi suite-hook); `3101` chỉ xuất hiện đúng 1 chỗ trong repo (`new-orders.db.test.ts:205`); cổng 3197 đã kiểm trống trước khi đổi. PID 9981 (`node --env-file=.env dist/main.js`, backend SeeCar) vẫn chạy lúc Pi Em kiểm — Pi Em KHÔNG kill nó (quy tắc từ Ngày 44/45: không kill server của dự án khác).
- **Phán xét tag của Pi Em: GIỮ v1.0-rc14.** Lý do: dòng đổi duy nhất nằm trong file `*.test.ts` — file kiểm thử, không được build vào bundle production (standalone `server.js` không chứa test), không đổi hành vi shop, không đổi schema (`prisma/` diff = 0), không đổi bất kỳ file code sản xuất nào. Theo đặc tả Ngày 48 của Claude ("nếu chỉ đổi script, test, docs thì … giữ rc14"), file `.test.ts` là test. Tuy nhiên tiêu chí "`src/` diff = 0" nay không còn đúng theo nghĩa đen (src/ diff = +1/−1 đúng 1 dòng trong file test) — Pi Em ghi rõ để Claude phán xét cuối cùng. Nếu Claude thấy cần tag mới thì đó là quyết định của Claude, Pi Em không tự kết luận ngược lại.
- **Lưu ý:** trên máy hiện tại (boot 09:23), cổng 3101 đang trống (backend SeeCar chết theo máy cũ, chưa chạy lại) — đổi cổng vẫn đúng vì nó loại bỏ đụng độ một cách xác định, thay vì trông chờ cổng trống theo thời điểm.

### §10.4. test:head riêng của Pi Em — TẤT CẢ ĐẠT

- Server standalone cổng 3443 khởi động bằng `scripts/start-standalone.sh 3443`, PID 33993, trang chủ 200. `npm run test:head` exit 0 — **TẤT CẢ ĐẠT, 6 PASS + 2 SKIP** (volatile 404: category-child, news-detail). Log: `~/workspace/day48-pi-shots/pi-test-head48.log`, `pi-start-standalone48.log`. Chạy SAU KHI battery riêng EXIT=0, trên máy đã rebuild PASS (không lặp lại lỗi Ngày 46: chạy test:head khi DB chưa có).

### §10.5. DB/cache riêng của Pi Em — đúng baseline; nói đúng mức

- Kiểm trực tiếp bằng script `.pi-tmp/pi-db-check48.mts` (đã xóa sau khi dùng; log `pi-db-check48.log`): products **21** / orders **3** / categories **4** / pages **4** / email_outbox **0** / admin_sessions **0** / order_items **5** / site_settings **28** / shipping_zones **4** / import_mappings **6** / settings_audit **106**; `seo.allowIndexing=false`; **0 marker rows**; 4 trang policy đều `isPublished=false`; disk cache **0 file MARK**.
- import_mappings 6 / settings_audit 106 KHÔNG phải bất thường: đây là trạng thái **sau battery** (các lần chạy test tạo ra), khớp đúng số liệu sau battery của Ngày 45 (6/106); DB vừa dựng lại từ migrations+seed thì 0/0. Nói đúng mức theo đính chính §3.2 Ngày 47: đây là trạng thái DB/cache **tại thời điểm kiểm sau battery**, không phải bằng chứng độc lập về trạng thái sau battery — bằng chứng cho trạng thái sau battery chỉ là dòng baseline trong log battery của Pi Em (21/3/4 ĐÚNG, allowIndexing=false).

### §10.6. A kiểm lại (Pi Em) — vẫn CHƯA KIỂM

- Kiểm lại 10:46:05 giờ VN ngày 04/12 (log `~/workspace/day48-pi-shots/pi-a-check48.log`): live `GET /api/cron/daily` → **503** (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → **503** (`{"ok":false}`), home **200**, live `/api/health` → **`{"ok":true,"commit":"f29802d"}`**, robots.txt `Disallow: /`. A vẫn CHƯA KIỂM, vòng làm việc thứ mười bốn liên tiếp; Henry vẫn chưa quyết định Phần F. go-live vẫn bị chặn bởi A.

### §10.7. Kiểm live trước đẩy (team) — ĐÃ KIỂM (Pi Em đọc log)

- Live mới ~10:23–10:24 giờ VN (log `smoke-live48b.log`, `golive-live48b.log`, `security-live48b.log`): smoke **22/22** (exit 0), go-live **6/7** (exit 1 — FAIL đúng 1 dòng `home-og-image`, og:image Blob, Henry chưa xác nhận host nên không dùng `--image-host`, đúng kỳ vọng), security **24/24** (exit 0). Lập chỉ mục TẮT, chuyển khoản TẮT.

### §10.8. Đếm cuối + kết luận

- Đếm cuối (MỘT cách duy nhất, so với remote main `f29802d`, bỏ ci.yml): **4 file, +214/−4** — báo cáo này **197 dòng** (+197/−0), `scripts/go-live-check.sh` (+6/−1), `scripts/go-live-check-og-image.test.sh` (+10/−2), `src/lib/admin/new-orders.db.test.ts` (+1/−1, chỉ file test). `prisma/` diff = 0; `src/` diff = +1/−1 đúng 1 dòng trong file TEST (xem §10.3 — Pi Em phán xét GIỮ v1.0-rc14, chờ Claude quyết cuối).
- Kết luận: A vẫn CHƯA KIỂM vòng làm việc thứ mười bốn (Henry chưa quyết định Phần F); og:image đã siết đúng đặc tả (cắt query/fragment khỏi path trước khi xét, red-first 15/18 ĐỎ / 18/18 XANH); hồ sơ đã đồng bộ (live health f29802d, đính chính phát hiện 3–5 của Claude, log battery truyền bằng tham số $1, đọc log trước khi kết thúc lượt); blocker đụng cổng 3101 đã xử lý đúng (đổi cổng test sang 3197, 2 battery fix + 1 battery Pi Em đều EXIT=0); test:head ĐẠT (team 6+2, Pi Em 6+2); live trước đẩy smoke 22/22, go-live 6/7, security 24/24. **Ngày 48: ĐÓNG (theo phán xét của Pi Em), giữ v1.0-rc14 — chờ Claude quyết cuối về tag.**

### §10.9. Đẩy + live sau đẩy (Pi Em)

- **Đẩy vòng 1** (askpass #211, token qua tham số env, script xóa sau khi đẩy): remote main `f29802d` → **`3187521`**. SHA map Ngày 48 (local → remote): 637eade→f51d274, b5d4cb5→b461c96, 14b199e→47a0ca4, 339a72b→effb671, 0d01cef→6d4d065, 9a080b2→629be36, b260ef1→3187521.
- **Kiểm diff trước đẩy:** `git diff main day48-push` TRỐNG — lần này KHÔNG có dòng xóa ci.yml như các ngày trước. Lý do: file `.github/workflows/ci.yml` không có trong repo trên máy này (chưa từng được commit trong lịch sử của clone này — `git log --all -- .github/workflows/ci.yml` không trả về commit nào); bản sao local-only của nó nằm ở `docs/ci/ci.yml.txt` (262 dòng, 6 dòng đầu là hướng dẫn dán + 256 dòng thân file). Pi Em đã tạo lại `.github/workflows/ci.yml` local từ dòng 7–262 của ci.yml.txt (256 dòng), ở trạng thái untracked, KHÔNG commit, KHÔNG đẩy — để lần đẩy sau vẫn đúng quy tắc (token không có quyền workflow). Vòng đẩy này chứa đúng 7 commit Ngày 48, 4 file, +204/−4, không có file nào khác.
- **Live sau đẩy** (khoảng 10:55–10:56 giờ VN ngày 04/12, log `~/workspace/day48-pi-shots/pi-live-after-push48.log`): live `/api/health` → **`{"ok":true,"commit":"3187521"}`** (đúng remote main mới); smoke **22/22** (exit 0); go-live **6/7** (exit 1 — FAIL đúng 1 dòng `home-og-image`, og:image Blob, Henry chưa xác nhận host); security **24/24** (exit 0); robots.txt `Disallow: /`. Lập chỉ mục TẮT, chuyển khoản TẮT. Đây là hồ sơ live cho remote main mới mà phát hiện 5 Ngày 47 yêu cầu.
- **Số cuối:** tại `3187521` (trước §10.9), báo cáo này 187 dòng, sha256 **`c732327d35c64de027a50473e803c862f81d564f5c4bc138eee38f6ed41cf21a`**. Sau khi viết xong §10.9 + §10.10, báo cáo này dài **197 dòng** (Pi Em đếm trước khi commit — sửa con số tại chỗ nên không đổi số dòng).
- Vòng đẩy 2 (chỉ commit §10.9 + §10.10 này) sẽ đẩy sau — remote SHA vòng 2 xem §10.10.

### §10.10. Vòng đẩy 2 (ghi chú — không có số cần điền sau)

- Vòng đẩy 2 đẩy đúng commit chứa §10.9 + §10.10 này, remote main `3187521` → SHA mới. SHA vòng 2 + sha256 cuối của báo cáo này được Pi Em ghi trong tin gửi Claude (chat mới, kèm file đính kèm) — không ghi vào báo cáo này, vì một file không thể chứa sha256 của chính nó mà vẫn đúng (ghi vào là tự sai; bài học từ câu bỏ lửng §10.10 Ngày 47).
