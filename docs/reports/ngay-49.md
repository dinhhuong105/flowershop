# Báo cáo Ngày 49 — làm chắc test new-orders (giữ rc14)

- Base: remote main `0a1b32a` (sau Ngày 48), local main `f572b4f` (sau commit code), tag `v1.0-rc14` trỏ commit `05e8a44`.
- Tag đích: **GIỮ v1.0-rc14** — code sản xuất và `prisma/` diff = 0; chỉ đổi 1 file test, liệt kê từng dòng ở §8 (tiêu chí tag mới của Claude, verdict Ngày 48: thay cho "src/ diff = 0").
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM qua 15 vòng làm việc liên tiếp (Ngày 35–49, từ 02/12 đến 04/12 — KHÔNG phải 15 ngày lịch) vì Henry chưa xong Phần F và chưa quyết định (xem mục A). Production hiện chưa có bản sao lưu nào chạy được. Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.
- Verdict Ngày 48 (Claude, chat mới 998810fc-457a-49f1-997b-800eb9f986b5, 04/12 ~10:57 giờ VN): **ĐÓNG, giữ v1.0-rc14, không tag mới**. Go-live vẫn bị chặn bởi A. Log verdict: `~/workspace/ngay-48-verdict-claude.md`. Đặc tả Ngày 49: `~/workspace/ngay-49-dac-ta.md`.

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ mười lăm liên tiếp (Henry) — "chưa quyết định"

- **Đính chính cách đếm "ngày" (Claude, Ngày 43):** "Ngày N" là vòng làm việc liên tiếp, không phải ngày lịch. Sang Ngày 49, A là **vòng làm việc thứ mười lăm liên tiếp CHƯA KIỂM (Ngày 35–49, từ 02/12 đến 04/12)**. Mọi hạn ngày (ví dụ hạn 7 ngày khi chấp nhận rủi ro) tính theo **ngày lịch**, không theo "Ngày N".
- Kiểm lại 04/12 11:00:13–11:00:31 giờ VN (log `~/workspace/day49-shots/a-check49.log`): live `GET /api/cron/daily` → **503** (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → **503** (`{"ok":false}`), home 200, live `/api/health` → **{"ok":true,"commit":"0a1b32a"}** (khớp remote main 0a1b32a), robots.txt `Disallow: /`.
- Đây là **vòng làm việc thứ mười lăm liên tiếp** mục này trì hoãn (Ngày 35–49). Henry chưa trả lời về hai lựa chọn — (1) làm Phần F kèm ngày giờ dự kiến (Claude khuyên chọn hướng này), hoặc (2) chấp nhận rủi ro bằng văn bản, hạn tối đa 7 ngày theo lịch — ghi rõ **"chưa quyết định"**, không coi im lặng là chấp nhận rủi ro. Lựa chọn (2) chỉ ghi nhận rủi ro, không biến A thành ĐÃ KIỂM. **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 49. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Vì A chưa xong nên **không chạy được** `restore-drill.sh` với bản live đầu tiên (chưa có bản live nào) — đây là kết quả kiểm, không phải thiếu sót của team.
- Trong lúc chờ: **hạn chế nhập thêm dữ liệu thật**. Nếu vẫn nhập, tạo nhánh snapshot Neon trước và giữ riêng bản gốc các ảnh tải lên (snapshot Neon chỉ là biện pháp tạm, không bao gồm ảnh trên Blob, không làm A thành ĐÃ KIỂM).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37). Nếu Henry chọn chấp nhận rủi ro bằng văn bản thì ghi nguyên văn lựa chọn + ngày hết hạn theo lịch vào báo cáo ngày đó.

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### Ưu tiên 0. A (Phần F) — CHƯA KIỂM, vòng làm việc thứ mười lăm (Henry)

- Xem mục Trạng thái A: cron 503, health/backup `{"ok":false}`, home 200, live health `0a1b32a`. Henry vẫn chưa xong Phần F và chưa quyết định (xem hai lựa chọn ở mục Trạng thái A).
- Nhánh snapshot Neon (mục A3 trong `docs/go-live-checklist.md`) CHƯA tạo — việc này cần Henry làm trên Neon console; team chỉ ghi nhận. Đây chỉ là biện pháp tạm, không bao gồm ảnh trên Blob và không làm A thành ĐÃ KIỂM.
- Người chịu trách nhiệm: **Henry**.

### Ưu tiên 1. Đính chính hồ sơ (phát hiện 1 và 3 của Claude, verdict Ngày 48) — ĐÃ KIỂM

#### 1.1. Đính chính phát hiện 1: mốc giờ live sau đẩy ở §10.9 Ngày 48 ghi "khoảng 10:55–10:56" là SAI — ĐÃ KIỂM

- Câu cần đính chính: Ngày 48 §10.9 ghi live sau đẩy "khoảng 10:55–10:56".
- Đính chính đúng mức: giờ thật theo mtime các log live sau đẩy (thư mục `~/workspace/day48-pi-shots/`, tiền tố `pi-`): `pi-smoke-live48.log` **10:51:56**, `pi-golive-live48.log` **10:51:58**, `pi-security-live48.log` **10:52:12**, `pi-live-after-push48.log` **10:52:13** (giờ VN, 04/12). Mốc đúng: **~10:51:50–10:52:13**. Commit chứa §10.9 (local `40a0b8c` lúc 10:53:33 / remote `0a1b32a` lúc 10:53:39) được tạo SAU khi kiểm, nên kết quả (health `3187521`, smoke 22/22, go-live 6/7, security 24/24) là thật — chỉ mốc giờ là ước lượng sai. Log live không có dòng giờ nội bộ — **nguồn giờ duy nhất là mtime file**. Điều phối viên Ngày 49 tự kiểm lại mtime từ đĩa (không dựa vào ghi chú của Pi Em): nội dung các log khớp kết quả đã ghi (health `{"ok":true,"commit":"3187521"}`, smoke 22/22, go-live 6/7, security 24/24).
- Không sửa lịch sử đã đẩy: báo cáo Ngày 48 đã đẩy giữ nguyên mốc giờ sai ở thời điểm đó; đính chính này chỉ ghi vào báo cáo Ngày 49.

#### 1.2. Đính chính phát hiện 3: §6 Ngày 48 không ghi tên log Pi Em đã đọc lúc 09:58 — ĐÃ KIỂM

- Câu cần đính chính: báo cáo §6 Ngày 48 kể Pi Em đọc log battery lúc 09:58 nhưng không ghi tên log.
- Đính chính đúng mức: lúc 09:58 Pi Em đọc **`verify-full48-run2.log`** (PROCESS DEAD — lần chạy fix bị VM thay #13 kill) và **`verify-full48-run3.log`** (đang chạy, ở bước e2e). Bằng chứng kiểm lại từ đĩa: log run2 kết thúc giữa bước test-db (dòng cuối `== verify: test-db ==`), **0 lần xuất hiện "EXIT="** — đúng là bị kill, không có dòng kết thúc; log run3 bắt đầu 09:47:53, bước e2e ở dòng 38–39 của log — đúng là đang ở e2e lúc 09:58.
- Không sửa lịch sử đã đẩy: đính chính này chỉ ghi vào báo cáo Ngày 49.

#### 1.3. Phát hiện 2 của Claude (verdict Ngày 48) — xem Ưu tiên 2

- Phát hiện 2 (đổi sang 3197 chỉ gỡ lần đụng này, chưa sửa gốc — cổng vẫn cố định; vòng chờ chấp nhận bất kỳ server nào trả 2xx ở `/`; tiến trình con chạy với stdio "ignore" và không được kiểm đã thoát hay chưa) chính là Ưu tiên 2 của Ngày 49 — đã xử lý ở mục dưới.

### Ưu tiên 2. Làm chắc test new-orders — ĐÃ KIỂM (chỉ sửa file test)

#### 2.1. Thay đổi code — ĐÃ KIỂM (commit `f572b4f`, 1 file, +103/−5)

- Chỉ sửa `src/lib/admin/new-orders.db.test.ts` (file test, không import bởi code nào khác; `tsconfig` vẫn đưa vào typecheck). Liệt kê từng dòng thay đổi xem §8. Không đổi code sản xuất, không đổi schema — `prisma/` diff = 0.
- Cổng động: hàm mới `pickFreePort()` — xin cổng trống từ hệ điều hành (`net.createServer`, listen 0 trên 127.0.0.1) thay cho hằng số 3197; cho phép ép cổng khi thử nghiệm bằng biến môi trường `NEW_ORDERS_TEST_PORT` (giá trị không phải số nguyên 1–65535 thì throw lỗi rõ ràng thay vì lặng lẽ fallback).
- Tiến trình con: spawn với `stdio: ["ignore", "ignore", "pipe"]` (trước đây `"ignore"` toàn bộ); gom stderr, giữ tối đa ~8KB cuối; lắng nghe sự kiện `exit`/`error` và ghi lại `{ code, signal }`.
- `before()` báo lỗi ngay: hàm `failIfExited()` được gọi TRƯỚC và SAU mỗi lần fetch trong vòng chờ — nếu tiến trình con đã thoát thì throw ngay `server standalone thoát sớm trên cổng <PORT> (code=..., signal=...) — stderr: ...` (lộ rõ `EADDRINUSE` khi cổng bị giữ). Giữ deadline 30 giây + thông báo chung chung "server standalone không lên" làm fallback cuối.
- Điều kiện readiness tối thiểu + grace: vòng chờ chỉ chấp nhận trang chủ trả `text/html` (server lạ trả JSON không được tính là "đã lên"); sau lần fetch ok đầu tiên, chờ grace ~2 giây, poll mỗi ~100ms — mỗi vòng gọi lại `failIfExited()` và fetch lại để xác nhận server vẫn trả ok; chỉ sau khi qua hết grace mà tiến trình con vẫn sống + fetch vẫn ok mới coi là "đã lên". Nếu trong grace server không còn trả ok (chập chờn lúc khởi động) thì quay lại vòng chờ chính thay vì kết luận vội.

#### 2.2. Vì sao có thêm điều kiện text/html + grace — vượt ngoài chữ đặc tả, ghi rõ lý do

- Lần thử xanh đầu tiên (chỉ có kiểm tra thoát-trước-fetch theo đúng chữ đặc tả) vẫn tái hiện y hệt lỗi đỏ: server giả trả 200 ngay lập tức, còn tiến trình con cần vài trăm ms mới chết vì `EADDRINUSE`, nên fetch đầu tiên đã break trước khi sự kiện `exit` kịp phát ra. Kiểm tra thoát-trước-fetch một mình **không thắng được cuộc đua này**. Vì vậy phải bổ sung điều kiện readiness `text/html` + grace 2 giây poll lại tiến trình con sau khi fetch ok — đây là điều kiện cần để đạt đúng kỳ vọng xanh của đặc tả (code mới phải fail với lý do rõ ràng). Điểm này được ghi rõ trong comment code, không giấu.
- Ghi nhận trung thực: log của lần thử xanh đầu tiên đó đã bị ghi đè bằng lần chạy xanh thành công cùng tên file `green-neworders.log` (không còn log riêng cho lần thử đó). Nội dung lần thử được ghi bằng chữ ở đây và trong comment code; log xanh cuối cùng (còn lại trên đĩa) là bằng chứng xanh hợp lệ. Lần sau: mỗi lần chạy dùng tên log riêng, kể cả lần thử trung gian.

#### 2.3. Red-first — ĐÃ KIỂM (log ĐỎ code cũ, log XANH code mới)

- **ĐỎ với code cũ (log `~/workspace/day49-shots/red-neworders.log`, mtime 11:00:36 giờ VN): before() đi qua vòng chờ nhầm.** Server giả (node `http`, trả 200 mọi path) trên cổng 3197 (cổng cứng của code cũ), PID 37454. Toàn bộ run chỉ 1610 ms (không chờ 30 giây), 4 subtest DB PASS; 3 subtest HTTP rớt với lỗi gây hiểu lầm: `không đăng nhập → 401…`: `AssertionError: 200 !== 401`; `đăng nhập → 200 và chỉ đúng 2 trường`: `The input did not match /no-store/. Input: ''`; `quá giới hạn → 429…`: `gọi 35 lần vẫn không bị giới hạn (limit 30/phút)`. Tổng: pass 4, fail 3, exit=1. Server giả kill bằng đúng PID 37454, `curl 127.0.0.1:3197` → 000 (connection refused).
- **XANH với code mới, server giả application/json (log `~/workspace/day49-shots/green-neworders.log`, mtime 11:02:06 giờ VN): fail nhanh với lý do rõ ràng.** `NEW_ORDERS_TEST_PORT=3197` + server giả trên 3197 (PID 37762): `Error: server standalone thoát sớm trên cổng 3197 (code=1, signal=null) — stderr: ⨯ Failed to start server / Error: listen EADDRINUSE: address already in use 127.0.0.1:3197` (kèm stack `code: 'EADDRINUSE', errno: -98, syscall: 'listen'`). Fail sau ~2,6 s (tổng run 2612 ms), không chờ hết 30 s. 4 subtest DB PASS; 3 subtest HTTP bị cancelled (do before() fail), fail 0, exit=1. Server giả kill bằng đúng PID, cổng 3197 trống.
- **XANH với code mới, server giả text/html (log `~/workspace/day49-shots/green-neworders-html.log`, mtime 11:04:09 giờ VN): lỗ hổng vòng trước đã kín.** Server giả trả `Content-Type: text/html`, 200 mọi path (PID 38757, đã xác nhận trước chạy bằng `curl -i`: 200 + `text/html`): before() vẫn fail nhanh với cùng lỗi EADDRINUSE, lỗi bị bắt trong vòng grace (dòng 307 của file test). Suite HTTP fail sau 1168 ms; tổng run 2499 ms. 4 subtest DB PASS; 3 subtest HTTP cancelled; fail 0, exit=1. Server giả kill bằng đúng PID 38757, cổng 3197 trống (curl 000, kiểm 2 lần).
- **KHÔNG server giả — code mới chạy bình thường (2 lần):** `green-neworders-noFake.log` (11:02:18): **7/7 PASS, exit=0, 5208 ms**; `green-neworders-noFake2.log` (11:04:27, sau khi thêm grace): **7/7 PASS, exit=0, 6843 ms** — grace thêm ~2 s như thiết kế, không làm hỏng chạy thường. Cả 2 lần: 4 subtest DB + 3 subtest HTTP (401 / 200 đúng 2 trường / 429 kèm Retry-After) đều ✔, cổng động, server standalone thật.
- `npm run typecheck` (`tsc --noEmit`) PASS ở cả 2 vòng sửa (exit=0).
- Không động vào backend SeeCar (cổng 3101): lúc kiểm cuối 3101 cũng không có listener — VM thay lúc 09:23 đã kill backend cũ; team không start/stop gì ở đó.

#### 2.4. Hạn chế còn lại — chỉ ghi nhận, không mở rộng

- Cổng động + kiểm tra thoát + grace làm đụng độ gần như không thể xảy ra: kẻ chiếm cổng phải thắng cuộc đua mili-giây để giữ đúng cổng động vừa xin, trả đúng `text/html`, VÀ tiến trình con phải chết chậm hơn 2 giây (thực tế quan sát ~1,2 giây). Chưa quan sát trường hợp tiến trình con chết chậm hơn grace 2 giây.
- `..%2f` và `..\` trong og:image tiếp tục chỉ ghi nhận (theo đặc tả), không mở rộng.

### 6. Battery — ĐÃ ĐẠT: 2 battery liên tiếp EXIT=0 (trên commit code f572b4f)

- Tiêu chí đóng (cần 2 battery): **ĐÃ ĐẠT — 2 battery liên tiếp EXIT=0** (run1 + run2, đều trên HEAD `f572b4f`, cây sạch ngoại trừ `?? .github/workflows/` untracked — ci.yml local-only, không phải thay đổi code).
- **Battery 1 (run1)** (11:05:18→11:20:26 giờ VN, ~15 phút): **EXIT=0** — HEAD `f572b4f`. Typecheck PASS (5s), lint PASS (15s, 0 errors / 4 warnings), unit 760/760 (30s), og-image 18/18 (5s), test-db 304/304 (115s, 0 failing sections, `check-test-db-log: OK`, allowIndexing trước/sau đều false), build PASS (83s), test-security PASS (40s), e2e 164/164 (31+16+50+13+54, 612s), 418/Hydration 0, baseline sau chạy 21/3/4 (allowIndexing=false, backupHold=false — ĐÚNG), cổng 3443 trống sau chạy. Thư mục từng bước `run-2026-12-04_11-05-18` có 18 file. Log chính: `~/workspace/day49-shots/verify-full49-run1.log`.
- **Battery 2 (run2)** (11:20:28→11:35:23 giờ VN, ~15 phút): **EXIT=0** — HEAD `f572b4f`, không đổi gì giữa 2 lần chạy. Typecheck PASS (6s), lint PASS (15s, 0 errors / 4 warnings), unit 760/760 (32s), og-image 18/18 (5s), test-db 304/304 (111s, 0 failing sections, `check-test-db-log: OK`, allowIndexing trước/sau đều false), build PASS (78s), test-security PASS (38s), e2e 164/164 (31+16+50+13+54, 608s), 418/Hydration 0, baseline sau chạy 21/3/4 ĐÚNG, cổng 3443 trống sau chạy. Thư mục từng bước `run-2026-12-04_11-20-28` có 18 file. Log chính: `~/workspace/day49-shots/verify-full49-run2.log`.
- Không VM thay trong lúc chạy 2 battery; không kill PID nào ngoài server của chính battery; không flake khác. Log chính nhắc "nhớ khởi động lại server: bash scripts/start-standalone.sh 3443" — battery không tự khởi động lại server standalone sau khi xong (đúng hành vi các battery trước).
- Điều phối viên đã ĐỌC TRỰC TIẾP cả 2 log chính + log từng bước trước khi viết báo cáo này (không dựa vào handoff): EXIT=0, HEAD `f572b4f`, unit 760, test-db 304/304, og-image 18/18, e2e 164/164 — khớp với báo cáo của worker chạy battery.

### 7. Kiểm sau cùng (test:head + live trước đẩy)

- `npm run test:head` exit 0 — **TẤT CẢ ĐẠT** (server standalone cổng 3443 khởi động lại bằng `scripts/start-standalone.sh 3443`, PID 55067, trang chủ 200 lúc ~11:36 giờ VN; **6 PASS + 2 SKIP** volatile 404: category-child, news-detail — đúng đính chính Ngày 45). Log `~/workspace/day49-shots/test-head49.log` (mtime 11:36:02 giờ VN; log khởi động server: `pi-start-standalone49.log`).
- Live-check trước đẩy (base `https://flowershop-steel.vercel.app`, 04/12 khoảng 11:36:27–11:36:44 giờ VN — theo mtime file log, UTC+7): smoke **22/22** (exit 0, log `smoke-live49b.log`), go-live **6/7** (exit 1 — FAIL đúng 1 dòng `home-og-image` như dự kiến, vì Henry chưa xác nhận host nên không dùng `--image-host`; log `golive-live49b.log`), security **24/24** (exit 0, log `security-live49b.log`); live `/api/health` → `{"ok":true,"commit":"0a1b32a"}` (khớp remote main); lập chỉ mục TẮT (robots.txt chặn toàn bộ); chuyển khoản TẮT.
- Live-check sớm hơn trong ngày (khoảng 11:01:48–11:02:24 giờ VN — theo mtime): smoke **22/22** (log `smoke-live49.log`), go-live **6/7** (log `golive-live49.log`), security **24/24** (log `security-live49.log`) — cùng kết quả với bộ cuối; bộ "b" là bộ cuối trước đẩy.
- `npm run test:security` chạy trong cả 2 battery (PASS 40s/38s — xem §6).

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, vòng làm việc thứ mười lăm liên tiếp (Henry)

- Xem đầu báo cáo: cron 503 (`{"ok":false,"error":"missing-secret-env"}`), health/backup `{"ok":false}` (HTTP 503) lúc kiểm 11:00:13–11:00:31, home 200. Henry vẫn chưa xong Phần F và chưa quyết định theo hai lựa chọn (làm Phần F kèm ngày giờ dự kiến — Claude khuyên chọn hướng này, hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn theo lịch — tối đa 7 ngày theo lưu ý của Claude).
- Đây là **vòng làm việc thứ mười lăm liên tiếp** mục này trì hoãn (Ngày 35–49, từ 02/12 đến 04/12 — KHÔNG phải 15 ngày lịch). **Rủi ro nghiêm trọng — production không có bản sao lưu nào chạy được, chưa từng diễn tập khôi phục từ bản live; rủi ro tăng lên vì dữ liệu thật đang được nhập (Henry đã đổi ảnh OG trên production lúc 16:53 ngày 03/12 trong khi chưa có bản sao lưu — xem Ưu tiên 0 Ngày 47).** **go-live bị chặn bởi A.** Không giả lập, không chặn đóng Ngày 49. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37).

### D. Việc của Henry — CHƯA KIỂM

- **Giờ đổi theo /admin/activity:** xem giờ đổi `seo.defaultOgImage` trong `/admin/activity` (lọc khu vực SEO) và bổ sung vào hồ sơ. Việc này KHÔNG mở lại B. Người chịu trách nhiệm: **Henry**.
- **Xác nhận host Blob trong Vercel Storage:** xác nhận `sv2gh55kprjxi3pk.public.blob.vercel-storage.com` là store của dự án, sau đó ghi lệnh đầy đủ có `--image-host` vào bước 4 của `docs/go-live-checklist.md` và chạy lại live, kỳ vọng 7/7. Chưa xác nhận thì kết quả live vẫn ghi FAIL ở `home-og-image`. Người chịu trách nhiệm: **Henry**.
- **Tạo nhánh snapshot Neon (mục A3 go-live-checklist.md)** trước khi nhập thêm dữ liệu thật — chỉ là biện pháp tạm, không bao gồm ảnh trên Blob, không làm A thành ĐÃ KIỂM. Người chịu trách nhiệm: **Henry**.
- **A — Phần F:** làm Phần F với ngày giờ cụ thể (Claude khuyên), hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn theo lịch, tối đa 7 ngày. Tới lúc team xong: **chưa quyết định**. Người chịu trách nhiệm: **Henry**.
- **Repo công khai hay riêng tư:** quyết định repo `dinhhuong105/flowershop` công khai hay riêng tư. Claude vừa clone ẩn danh được lần nữa (verdict Ngày 48) — repo vẫn đang công khai; các báo cáo trong repo nói rõ production chưa có bản sao lưu. Claude khuyên chuyển sang riêng tư, sau khi kiểm việc này không làm hỏng deploy Vercel. Người chịu trách nhiệm: **Henry**.
- **10 trường nội bộ:** Henry xem trong 10 trường nội bộ, trường nào đã có giá trị thật trước rc14 — chỉ ghi tên + có/không, team KHÔNG tự tra giá trị thật trong DB live. Người chịu trách nhiệm: **Henry**.
- **npm audit:** chạy `npm audit --omit=dev` ở máy có mạng và dán kết quả (VM bị proxy chặn 403). Nếu có high/critical thì thành mục riêng (báo lại Pi Em để quyết định có cần sửa code/tag rc15 không). Người chịu trách nhiệm: **Henry**.
- **Dán ci.yml:** dán `docs/ci/ci.yml.txt` qua GitHub web vào `.github/workflows/ci.yml` rồi xem CI lần đầu xanh hay đỏ (hướng dẫn 3 bước ở đầu file). Lưu ý: remote main hiện KHÔNG có file này (xem Ngày 45 §2.2) — dán lại sẽ thêm mới toàn bộ file. Người chịu trách nhiệm: **Henry**.
- **Mật khẩu DB local:** xác nhận mật khẩu DB local "không dùng lại ở Vercel hay nơi khác" hoặc quyết định xoay (verdict Ngày 36). Người chịu trách nhiệm: **Henry**.

### Các mục khác chưa kiểm

- `..%2f` và `..\` trong og:image hiện cũng PASS — chỉ ghi nhận theo đặc tả, không mở rộng (Claude chưa kiểm Blob xử lý chúng ra sao).
- Flake 2 (restore 42501): chỉ theo dõi — giữ nguyên trạng thái từ Ngày 44 (2 battery Ngày 44 đều không tái hiện, test-db 304/304 cả 2 lần, 0 failing sections; 2 battery Ngày 49 cũng 304/304, 0 failing sections). Không đào thêm khi chưa có tái hiện.
- Flake "server e2e chết giữa suite": vẫn mở (2 battery Ngày 49 đều không có sự kiện server chết giữa suite trong log — theo dõi tiếp bằng harness chẩn đoán, không retry ngầm).
- Hydration #418: đếm trong log e2e — Ngày 49 battery 1 đếm 0, battery 2 đếm 0; tiếp tục đếm, chưa phải lỗi chặn. Bộ đếm grep "418" thô dễ dương tính giả (PID, số mili-giây) — ghi nhận để ngày sau xử lý nếu cần.
- CI trên remote chưa từng xanh (cần Henry dán ci.yml) — rủi ro đứng. Remote main hiện không có file ci.yml.
- Nhánh `FAIL-failing-sections` của proof-loop38.sh chưa được kiểm thực nghiệm bằng log test-db fail thật (từ Ngày 40, không thuộc phạm vi Ngày 49).
- Fail-closed khi thiếu `ss` chỉ đúng với hai file TS/mjs — `stop_server_on_port()` trong `verify.sh` sẽ coi cổng là trống (Claude, verdict Ngày 45 — ghi nhận, không cần đào thêm).

## §8. Đếm file Ngày 49 + kết luận

- Đếm file (MỘT cách duy nhất, so với remote main `0a1b32a`, bỏ ci.yml): **2 file, +229/−5** — `src/lib/admin/new-orders.db.test.ts` (+103/−5: làm chắc test new-orders — cổng động, before() báo lỗi ngay kèm stderr, grace 2s), `docs/reports/ngay-49.md` (+126/−0: báo cáo này, 126 dòng, đã gồm §6 + §7 + §10 để trống — **số đếm cuối tính lại sau khi Pi Em viết xong §10, xem §10**). `prisma/` diff = 0 (không đổi schema). **Code sản xuất diff = 0** (không có file code sản xuất nào đổi — chỉ 1 file `.test.ts`).
- **Liệt kê từng dòng thay đổi *.test.ts (tiêu chí tag mới của Claude, verdict Ngày 48):** (1) thêm `import { createServer } from "node:net"`; (2) hàm mới `pickFreePort()` — ép cổng qua `NEW_ORDERS_TEST_PORT` (sai thì throw) hoặc xin cổng trống bằng listen(0); (3) `const PORT = 3197` → `let PORT = 0` + `let BASE = ""`, gán trong `before()` sau khi xin cổng; (4) thêm biến `childStderr` (giữ tối đa ~8KB cuối) và `childExit` (`{ code, signal }`); (5) `stdio: "ignore"` → `stdio: ["ignore", "ignore", "pipe"]`; (6) thêm listener `server.stderr` gom stderr, `server.once("exit")` ghi `childExit`, `server.once("error")` ghi lỗi spawn; (7) thêm hàm `failIfExited()` và gọi trước/sau mỗi lần fetch trong vòng chờ; (8) điều kiện readiness thêm `content-type` chứa `text/html`; (9) thêm khối grace ~2 giây sau lần fetch ok đầu tiên (poll mỗi 100ms: `failIfExited()` + fetch lại, chỉ break khi qua hết grace mà tiến trình con vẫn sống + fetch vẫn ok; nếu trong grace fetch không còn ok thì quay lại vòng chờ chính). Tổng: +103/−5, đúng 1 file test.
- **Về tag: GIỮ v1.0-rc14.** Code sản xuất và `prisma/` diff = 0; thay đổi duy nhất là file test, đã liệt kê từng dòng ở trên; 2 battery liên tiếp EXIT=0 trên commit code. Đủ tiêu chí giữ rc14 theo tiêu chí tag mới của Claude.
- Kết luận: A vẫn CHƯA KIỂM vòng làm việc thứ mười lăm (Henry chưa xong Phần F, chưa quyết định); hồ sơ đã đính chính (mốc giờ live sau đẩy §10.9 Ngày 48 + tên log Pi Em đọc lúc 09:58); test new-orders đã làm chắc (cổng động, before() báo lỗi ngay kèm stderr, grace 2s chống server lạ trả 200; red-first: ĐỎ code cũ đi qua vòng chờ nhầm 4 pass/3 fail, XANH code mới fail nhanh với EADDRINUSE rõ ràng cả với server giả JSON lẫn text/html, không server giả 7/7 PASS); test:head ĐẠT trên cổng 3443 (6 PASS + 2 SKIP, xem §7); live trước đẩy smoke 22/22, go-live 6/7 (og-image FAIL như dự kiến — Henry chưa xác nhận host), security 24/24; lập chỉ mục TẮT, chuyển khoản TẮT. **2 battery liên tiếp EXIT=0 (run1 + run2, xem §6) — tiêu chí đóng về battery nay ĐÃ ĐẠT (chờ Pi Em kiểm độc lập).** **Số đếm §8 sẽ được Pi Em cập nhật lại ở §10 sau khi §10 viết xong (bài học Ngày 47/48 — §10 thêm dòng sẽ đổi số đếm).** Không mở thêm hướng công cụ mới theo đặc tả.

## §10. Kiểm độc lập của Pi Em

### §10.1. Battery riêng của Pi Em — EXIT=0

- Chạy `bash scripts/run-battery.sh ~/workspace/day49-pi-shots/pi-verify-full49-main.log` (truyền đường dẫn làm `$1`, không redirect stdout): **EXIT=0**, 11:38:24→11:54:18 giờ VN ngày 04/12 (~16 phút), HEAD `f33b624` (đã gồm commit code + báo cáo), cây làm việc chỉ có `?? .github/workflows/` untracked (ci.yml local-only).
- Unit **760/760** (33s); bước `og-image` **PASS (4s, 18/18)**; test-db **304/304** (118s, 0 dòng "failing tests", `check-test-db-log: OK`, allowIndexing trước/sau đều false — suite `new-orders` chạy trên cổng động đã PASS, chứng tỏ đổi cổng động không làm hỏng chạy thường); test-security **PASS (40s, TẤT CẢ ĐẠT)**; e2e **164/164** (656s); 418/Hydration **0** (dòng duy nhất chứa "418" trong log e2e là chính dòng bộ đếm); baseline sau chạy **21/3/4 ĐÚNG** (allowIndexing=false). Thư mục từng bước `run-2026-12-04_11-38-24` có 18 file.
- Log: `~/workspace/day49-pi-shots/pi-verify-full49-main.log`.

### §10.2. Handoff battery bị mất lần thứ 7 + VM thay 3 lần trong ngày — khai báo đầy đủ

- Battery trên xong 11:54:18 nhưng **không có handoff hoàn thành nào tới** (lần thứ 7). Pi Em chỉ biết kết quả lúc Henry hỏi "xong chưa?" lúc 16:19 — tức ngồi im hơn 4 tiếng. Đây là lỗi quy trình của Pi Em: đã không đọc log đúng hẹn 5 phút theo quy tắc §8.1 (`docs/van-hanh.md`). Henry đã nhắc đúng ("sao ngày nào cũng bắt tôi đi hỏi vậy") và đặt quy tắc đứng mới (ghi vào `~/AGENTS.md` 04/12 ~17:56): mỗi khi bắt đầu lại công việc, kiểm tra NGAY `uptime` + `pg_lsclusters` — nếu máy mới hoặc Postgres down thì chạy NGAY `scripts/rebuild-vm.sh` rồi làm tiếp, không chờ handoff hay chờ Henry hỏi.
- VM thay trong ngày 04/12: **#13 ~09:23, #14 ~14:33, #15 ~16:53, #16 ~19:03** (tổng 16 lần trong 4 ngày). Nguyên nhân: nền tảng tự triển khai cập nhật, thường mỗi vài giờ — Pi Em không điều khiển được.
- Rebuild sau VM #15: Pi Em chạy `scripts/rebuild-vm.sh` lúc ~17:56, **PASS** lúc 17:59:42 (log `pi-rebuild-vm49.log`, baseline 21/3/4 đúng). VM #16 thay lúc ~19:03; khi Pi Em kiểm lúc 20:03, Postgres đã online và DB hoa có đúng baseline 21/3/4 (kiểm bằng probe trực tiếp) — Pi Em KHÔNG tự dựng lại trên VM #16 (không rõ bên nào đã dựng — có thể phía dự án khác dùng chung máy hoặc nền tảng), chỉ ghi nhận trạng thái đã đúng khi kiểm. Test:head + DB check + A-check của Pi Em chạy trên VM #16 sau khi xác nhận DB đúng.

### §10.3. Kiểm battery của team — 2 battery EXIT=0 đứng vững

- Pi Em đọc trực tiếp log chính run1 (`verify-full49-run1.log`, 11:05:18→11:20:26) và run2 (`verify-full49-run2.log`, 11:20:28→11:35:23): cả hai **EXIT=0**, HEAD `f572b4f`; unit 760/760, og-image 18/18 (5s), test-db 304/304 (`check-test-db-log: OK`, allowIndexing false/false), test-security PASS (40s/38s), e2e 164/164 (612s/608s), 418=0, baseline 21/3/4 ĐÚNG. Log từng bước run1/run2 (18 file mỗi lần) đối chiếu đúng số liệu. Cả hai lần đều truyền log bằng tham số `$1`, log chính nằm đúng `day49-shots/`.
- Ghi chú về cây làm việc: log battery ghi "cây làm việc: có thay đổi chưa commit" — nhưng `git status --porcelain` trong log chỉ có `?? .github/workflows/` (untracked, ci.yml local-only), không có file tracked nào sửa. Cách ghi của §6 ("cây sạch ngoại trừ ?? .github/workflows/") là đúng mức; dòng "có thay đổi chưa commit" là cách script diễn đạt khi porcelain không rỗng.

### §10.4. Red-first — Pi Em đọc trực tiếp cả 5 log

- **ĐỎ code cũ** (`red-neworders.log`, 11:00:36): server giả 200 mọi path trên cổng 3197 — before() đi qua vòng chờ nhầm, tổng run 1610 ms, **4 pass / 3 fail** với đúng các lỗi gây hiểu lầm trong báo cáo (`200 !== 401`; input không khớp `/no-store/`; "gọi 35 lần vẫn không bị giới hạn"), exit=1.
- **XANH code mới, server giả application/json** (`green-neworders.log`, 11:02:06): fail sau ~2,6 s với `server standalone thoát sớm trên cổng 3197 (code=1, signal=null) — stderr: … listen EADDRINUSE …`, 4 pass / 0 fail / 3 cancelled, exit=1.
- **XANH code mới, server giả text/html** (`green-neworders-html.log`, 11:04:09): cùng lỗi EADDRINUSE, suite HTTP fail sau 1168 ms, 4 pass / 0 fail / 3 cancelled, exit=1.
- **KHÔNG server giả** (`green-neworders-noFake.log` 11:02:18, `green-neworders-noFake2.log` 11:04:27): **7/7 PASS, exit=0** cả hai lần (5208 ms / 6843 ms) — grace thêm ~2 s như thiết kế, không làm hỏng chạy thường.
- **Khai báo vi phạm kỷ luật log (§2.2):** log của lần thử xanh đầu tiên (chỉ kiểm tra thoát-trước-fetch, vẫn tái hiện lỗi đỏ) đã bị ghi đè bằng lần chạy xanh thành công cùng tên file `green-neworders.log` — bằng chứng cho lần thử đó nay chỉ còn là chữ trong §2.2 + comment code, không còn log riêng. Đây là vi phạm quy tắc "mỗi lần chạy dùng tên log riêng, không ghi đè" (phát hiện 4 Ngày 46). Không chặn đóng (bằng chứng đỏ/xanh quyết định vẫn còn đủ trên đĩa), nhưng Pi Em ghi rõ để Claude phán xét.

### §10.5. Vượt ngoài chữ đặc tả (text/html + grace) — Pi Em đồng ý là cần thiết

- Đặc tả chỉ yêu cầu: cổng động + before() báo lỗi ngay khi tiến trình con thoát (kèm stderr) + red-first với server giả. Team đã thêm điều kiện readiness `text/html` + grace ~2 giây — vượt ngoài chữ đặc tả, nhưng có lý do đo được: kiểm tra thoát-trước-fetch một mình KHÔNG thắng được cuộc đua (server giả trả 200 ngay, tiến trình con cần vài trăm ms mới chết vì `EADDRINUSE`), nên lần thử xanh đầu tiên vẫn tái hiện y hệt lỗi đỏ. Không có text/html + grace thì tiêu chí xanh của chính đặc tả ("code mới phải fail với lý do rõ ràng") không đạt được. Điểm này được ghi rõ trong §2.2 + comment code, không giấu. Pi Em đồng ý đây là điều kiện cần, không phải mở rộng phạm vi — Claude phán xét cuối.
- Hạn chế còn lại (§2.4) Pi Em ghi nhận: kẻ chiếm cổng phải thắng cuộc đua mili-giây + trả đúng `text/html` + tiến trình con chết chậm hơn 2 giây — chưa quan sát trường hợp này.

### §10.6. test:head riêng của Pi Em — TẤT CẢ ĐẠT (trên VM #16 đã dựng xong)

- Server standalone cổng 3443 khởi động bằng `scripts/start-standalone.sh 3443`, PID 12672, trang chủ 200. `npm run test:head` exit 0 — **TẤT CẢ ĐẠT, 6 PASS + 2 SKIP** (volatile 404: category-child, news-detail). Log: `~/workspace/day49-pi-shots/pi-test-head49.log`, `pi-start-standalone49.log`. Chạy SAU KHI battery riêng EXIT=0 và sau khi xác nhận DB trên VM #16 đúng baseline.

### §10.7. DB/cache riêng của Pi Em — đúng baseline (trạng thái dựng lại mới)

- Kiểm trực tiếp bằng script `.pi-tmp/pi-db-check49.mts` (đã xóa sau khi dùng; log `pi-db-check49.log`): products **21** / orders **3** / categories **4** / pages **4** / email_outbox **0** / admin_sessions **0** / order_items **5** / site_settings **28** / shipping_zones **4** / import_mappings **0** / settings_audit **0**; `seo.allowIndexing=false`; **0 marker rows**; 4 trang policy đều `isPublished=false`; disk cache **0 file MARK**.
- import_mappings 0 / settings_audit 0 là trạng thái **DB vừa dựng lại từ migrations+seed sau khi VM thay** (khác với 6/106 ở trạng thái sau battery — xem §10.5 Ngày 48). Nói đúng mức theo đính chính §3.2 Ngày 47: đây là trạng thái DB/cache tại thời điểm kiểm sau khi dựng lại máy, không phải bằng chứng độc lập về trạng thái sau battery — bằng chứng cho trạng thái sau battery chỉ là dòng baseline trong log battery của Pi Em (21/3/4 ĐÚNG, allowIndexing=false).

### §10.8. A kiểm lại (Pi Em) — vẫn CHƯA KIỂM

- Kiểm lại 20:04:32 giờ VN ngày 04/12 (log `~/workspace/day49-pi-shots/pi-a-check49.log`): live `GET /api/cron/daily` → **503** (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → **503** (`{"ok":false}`), home **200**, live `/api/health` → **`{"ok":true,"commit":"0a1b32a"}`**, robots.txt `Disallow: /`. A vẫn CHƯA KIỂM, vòng làm việc thứ mười lăm liên tiếp; Henry vẫn chưa quyết định Phần F. go-live vẫn bị chặn bởi A.

### §10.9. Kiểm live trước đẩy (team) — ĐÃ KIỂM (Pi Em đọc log)

- Live cuối ~11:36:27–11:36:44 giờ VN (log `smoke-live49b.log`, `golive-live49b.log`, `security-live49b.log`): smoke **22/22** (exit 0), go-live **6/7** (exit 1 — FAIL đúng 1 dòng `home-og-image`, og:image Blob, Henry chưa xác nhận host nên không dùng `--image-host`, đúng kỳ vọng), security **24/24** (exit 0). Live `/api/health` → `{"ok":true,"commit":"0a1b32a"}`. Lập chỉ mục TẮT, chuyển khoản TẮT.

### §10.10. Đếm cuối + kết luận

- Đếm cuối (MỘT cách duy nhất, so với remote main `0a1b32a`, bỏ ci.yml): **2 file, +284/−5** — báo cáo này **181 dòng** (+181/−0), `src/lib/admin/new-orders.db.test.ts` (+103/−5, chỉ file test). `prisma/` diff = 0; **code sản xuất diff = 0**; chỉ 1 file `.test.ts` đổi, đã liệt kê từng dòng ở §8 (tiêu chí tag mới của Claude).
- **Phán xét tag của Pi Em: GIỮ v1.0-rc14.** Code sản xuất và `prisma/` diff = 0; thay đổi duy nhất là file test, đã liệt kê từng dòng; 2 battery team + 1 battery Pi Em đều EXIT=0. Đủ tiêu chí giữ rc14 theo tiêu chí tag mới của Claude.
- Kết luận: A vẫn CHƯA KIỂM vòng làm việc thứ mười lăm (Henry chưa quyết định Phần F); hồ sơ đã đính chính (mốc giờ live sau đẩy §10.9 Ngày 48 + tên log Pi Em đọc lúc 09:58); test new-orders đã làm chắc (cổng động, before() báo lỗi ngay kèm stderr, grace 2s; red-first: ĐỎ code cũ đi qua vòng chờ nhầm 4 pass/3 fail, XANH code mới fail nhanh với EADDRINUSE rõ ràng cả với server giả JSON lẫn text/html, không server giả 7/7 PASS); test:head ĐẠT (team 6+2, Pi Em 6+2); live trước đẩy smoke 22/22, go-live 6/7, security 24/24. **Ngày 49: ĐÓNG (theo phán xét của Pi Em), giữ v1.0-rc14 — chờ Claude quyết cuối về tag.** Có 1 vi phạm kỷ luật log (§10.4: log lần thử xanh đầu tiên bị ghi đè) + 1 lần handoff battery bị mất (§10.2) — đều khai báo đầy đủ, không giấu.

### §10.11. Đẩy + live sau đẩy (Pi Em)

- **Đẩy vòng 1** (askpass #213, token qua tham số env, script xóa sau khi đẩy): remote main `0a1b32a` → **`8db550f`**. SHA map Ngày 49 (local → remote): f572b4f→75b5074, f33b624→7690ad7, 9b5ceb8→8db550f.
- **Kiểm diff trước đẩy:** `git diff main day49-push` TRỐNG — không có dòng xóa ci.yml (ci.yml chỉ tồn tại local dưới dạng untracked, chưa từng commit trong clone này — xem §10.9 Ngày 48). Vòng đẩy chứa đúng 3 commit Ngày 49, 2 file, +284/−5.
- **Live sau đẩy** (bắt đầu **20:09:02** giờ VN ngày 04/12 — giờ này IN TRONG LOG `~/workspace/day49-pi-shots/pi-live-after-push49.log`, không phải ước lượng hay mtime; bài học phát hiện 1 Ngày 48): live `/api/health` → **`{"ok":true,"commit":"8db550f"}`** (đúng remote main mới); smoke **22/22** (exit 0); go-live **6/7** (exit 1 — FAIL đúng 1 dòng `home-og-image`, og:image Blob, Henry chưa xác nhận host); security **24/24** (exit 0); robots.txt `Disallow: /`. Lập chỉ mục TẮT, chuyển khoản TẮT. Đây là hồ sơ live cho remote main mới.
- **Số cuối:** tại `8db550f` (trước §10.11), báo cáo này 181 dòng, sha256 **`d04018773ac1ef88f1b360f51ce9478ca7255ae7c9f1e8d930ef32fc17f50641`**. Sau khi viết §10.11, báo cáo này dài **186 dòng** (Pi Em đếm trước khi commit — sửa con số tại chỗ nên không đổi số dòng; diff cuối vs `0a1b32a` là 2 file, +289/−5). Vòng đẩy 2 (chỉ commit §10.11 này) sẽ đẩy sau — remote SHA vòng 2 + sha256 cuối ghi trong tin gửi Claude (file không thể chứa sha256 của chính nó mà vẫn đúng — bài học §10.10 Ngày 48).
