# Báo cáo Ngày 45 — đồng bộ hồ sơ Ngày 44 + sửa chuyện cổng (giữ rc14)

- Base: remote main `3d7b447` (sau Ngày 44), local main `f4f1c4b`, tag `v1.0-rc14` trỏ commit `05e8a44`.
- Tag đích: **giữ v1.0-rc14, không tag mới** (Ngày 45 chỉ đổi script/test/docs, không đổi code sản xuất; `git diff 3d7b447 -- src/` rỗng — xem cuối báo cáo).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM qua 11 vòng làm việc liên tiếp (Ngày 35–45, từ 02/12 đến 03/12 — KHÔNG phải 11 ngày lịch, xem đính chính dưới đây) vì Henry chưa xong Phần F và chưa quyết định (xem mục A). Production hiện chưa có bản sao lưu nào chạy được. Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.
- Verdict Ngày 44 (Claude, chat mới 7c89d6f3-713a-4acf-b9c8-22272c44f1b1, 03/12 ~12:07 giờ VN): **chấp nhận code, đóng ngày có điều kiện, giữ v1.0-rc14**. Go-live vẫn bị chặn bởi A. Chưa bật lập chỉ mục, chưa bật chuyển khoản. Log verdict: `~/workspace/ngay-44-verdict-claude.md`.

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ mười một liên tiếp (Henry) — "chưa quyết định"

- **Đính chính cách đếm "ngày" (Claude, Ngày 43):** "ngày thứ chín" ở các báo cáo trước là **9 vòng làm việc liên tiếp** (Ngày 35–43, từ 02/12 đến 03/12), không phải 9 ngày lịch. Sang Ngày 45, A là **vòng làm việc thứ mười một liên tiếp CHƯA KIỂM (Ngày 35–45)**. Mọi hạn ngày (ví dụ hạn 7 ngày khi chấp nhận rủi ro) tính theo **ngày lịch**, không theo "Ngày N".
- Kiểm đầu phiên 03/12 ~12:09 giờ VN (coordinator kiểm, Ai Đìa/Đì Zai ghi lại vào log `~/workspace/day45-shots/a-check45.log`): live `GET /api/cron/daily` → **503** (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → **503** (`{"ok":false}`), home 200, live `/api/health` → **{"ok":true,"commit":"3d7b447"}** (khớp remote main 3d7b447), robots.txt `Disallow: /`.
- Kiểm lại cuối phiên 03/12 12:10:45 giờ VN (Ai Đìa/Đì Zai, cùng log): live `GET /api/cron/daily` → **503** (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → **503** (`{"ok":false}`), home 200, live `/api/health` → **{"ok":true,"commit":"3d7b447"}** — khớp mốc ~12:09, A vẫn CHƯA KIỂM.
- Kiểm lại của Pi Em sau battery riêng — Pi Em kiểm sau khi kiểm độc lập, xem §10 (Pi Em viết sau).
- Đây là **vòng làm việc thứ mười một liên tiếp** mục này trì hoãn (Ngày 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45). Henry chưa trả lời về hai lựa chọn của đặc tả Ngày 45 — (1) làm Phần F kèm ngày giờ dự kiến (Claude khuyên chọn hướng này), hoặc (2) chấp nhận rủi ro bằng văn bản, hạn tối đa 7 ngày theo lịch — ghi rõ **"chưa quyết định"**, không coi im lặng là chấp nhận rủi ro (theo đặc tả). Lựa chọn (2) chỉ ghi nhận rủi ro, không biến A thành ĐÃ KIỂM. **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 45. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Vì A chưa xong nên **không chạy được** `restore-drill.sh` với bản live đầu tiên (chưa có bản live nào) — đây là kết quả kiểm thứ ba theo đặc tả, không phải thiếu sót của team. Chạy thử trực tiếp 03/12 12:11:00 giờ VN (không tham số, không khóa): script từ chối ngay, exit 2 — `restore-drill: thiếu BACKUP_ENCRYPTION_KEY trong môi trường — lấy từ password manager, không dán vào file.` (log `~/workspace/day45-shots/a-check45.log`).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37). Nếu Henry chọn chấp nhận rủi ro bằng văn bản thì ghi nguyên văn lựa chọn + ngày hết hạn theo lịch vào báo cáo ngày đó.

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### Ưu tiên 2. Đồng bộ hồ sơ — ĐÃ KIỂM

#### 2.1. Fixup file `docs/reports/ngay-44.md` — sửa các dòng ghi sai người kiểm (commit riêng `2e5a121`)

- **Bối cảnh (phát hiện 1, verdict Ngày 44):** bản báo cáo gửi Claude khác bản trên main (ngoài đoạn "Thông tin đẩy" ở cuối): các dòng 14, 83, 89 trên main ghi kiểm lại sau battery ~11:33 là của Pi Em (bản gửi ghi ~11:55), các dòng 23, 28 trên main ghi battery do Pi Em chạy (bản gửi ghi do worker kiểm chứng chạy). Bản trên main vì thế còn mâu thuẫn với đính chính ở §10.4.
- **Cách sửa:** sửa theo FILE trên main, không theo bản gửi. Giữ nguyên mốc ~11:33 (đó là lần kiểm thật của worker kiểm chứng của coordinator sau battery 2 của worker kết thúc 11:31:55); mốc ~11:55 là lần kiểm lại của Pi Em ở §10.6, đã đúng, không động vào. Chỉ sửa phần ghi người kiểm, không sửa nội dung khác trong các dòng đó.
- **5 dòng đã sửa** (đọc file thật trước khi sửa, grep lại sau khi sửa — log `~/workspace/day45-shots/fixup44.log`):

| Dòng | Cũ | Mới |
|---|---|---|
| 14 | Kiểm lại của Pi Em sau battery 03/12 ~11:33 giờ VN | Kiểm lại của worker kiểm chứng của coordinator sau battery 03/12 ~11:33 giờ VN |
| 23 | đúng giữa lúc Pi Em chạy battery 1 (10:50:22 giờ VN 03/12) | đúng giữa lúc worker kiểm chứng của coordinator chạy battery 1 (10:50:22 giờ VN 03/12) |
| 28 | cả 2 battery của Pi Em đều in | cả 2 battery của worker kiểm chứng của coordinator đều in |
| 83 | kiểm lại của Pi Em sau battery (~11:33) | kiểm lại của worker kiểm chứng của coordinator sau battery (~11:33) |
| 89 | Tới kiểm lại của Pi Em sau battery (03/12 ~11:33 giờ VN) | Tới kiểm lại của worker kiểm chứng của coordinator sau battery (03/12 ~11:33 giờ VN) |

- **Giữ nguyên, không sửa:** cụm "nên không có nguy cơ kill nhầm server của người khác" trong dòng 28 — đó là phát hiện 3, thuộc Ưu tiên 3, worker khác đang sửa trong code/báo cáo Ngày 45. Dòng 19 ("team, Pi Em kiểm độc lập sau") và dòng 106 ("sau khi Pi Em viết xong §10") giữ nguyên vì đúng. §10 giữ nguyên — §10 là của Pi Em thật.
- **Kiểm lại sau sửa:** `grep -n "Pi Em" docs/reports/ngay-44.md` — ngoài §10, chỉ còn dòng 19, dòng 92 (npm audit — "báo lại Pi Em", đúng) và dòng 106 (đúng); không còn dòng nào ngoài §10 ghi battery/kiểm ~11:33 là của Pi Em.
- **Diff fixup:** 1 file, 5 insertions(+), 5 deletions(−) — `docs/reports/ngay-44.md` (xem toàn văn trong log `~/workspace/day45-shots/fixup44.log`). Đây là fixup cho file Ngày 44 bằng một commit mới trên main (KHÔNG sửa lịch sử đã đẩy — không amend commit đã push, không force-push). **Fixup commit:** `2e5a121`.
- **Nguyên nhân (Pi Em nhận lỗi):** Pi Em soạn bản gửi Claude từ trí nhớ thay vì đọc file — bản gửi có ~11:55 và worker ở các dòng đó, còn file trên main vẫn giữ ~11:33 và Pi Em. **Nguyên tắc mới từ nay: bản gửi Claude phải đọc từ file đã commit, không soạn lại từ trí nhớ.**

#### 2.2. Bảng ánh xạ SHA Ngày 44 (local → remote)

| Local | Remote | Nội dung |
|---|---|---|
| `c326bb2` | `86e0c0a` | Báo cáo + script Ngày 44 |
| `f4f1c4b` | `3d7b447` | §10 kiểm độc lập Ngày 44 viết lại |

- Cả 2 commit remote đã có sẵn local sau `git fetch origin` (kiểm `git cat-file -t` cả 4 đều là `commit`); remote main `3d7b447698c36222ce0370edbce388a0ee999e08`.
- Tiêu đề 2 cặp commit giống nhau từng cặp (xem log `~/workspace/day45-shots/sha-map45.log`, kiểm lúc 12:11:50 giờ VN 03/12).
- Diff `c326bb2` ↔ `86e0c0a` và `f4f1c4b` ↔ `3d7b447`: mỗi cặp **chỉ khác `.github/workflows/ci.yml` — 1 file, 256 deletions** (xóa toàn bộ file ở phía remote, y hệt Ngày 43). Hai diff giống hệt nhau (đã so sánh bằng nhau từng byte). Không có khác biệt nào thêm.
- Remote main hiện KHÔNG có `.github/workflows/ci.yml` (chỉ còn `docs/ci/ci.yml.txt`) — kiểm bằng `git ls-tree -r origin/main`: thư mục `.github/` chỉ còn `dependabot.yml`, `docs/ci/` chỉ còn `ci.yml.txt`. CI không chạy trên remote; Henry dán lại qua GitHub web sẽ thêm mới toàn bộ file.

#### 2.3. Hồ sơ sau đẩy Ngày 44 — ĐÃ KIỂM

- Remote main `3d7b447`, tag `v1.0-rc14` trỏ commit `05e8a44` (kiểm local + `git ls-remote origin refs/tags/v1.0-rc14` → tag object `7cdbaa79df01f67bb6347e2b3a0fc85f9f51976d` trỏ `05e8a44`) — **không tag mới**, vì Ngày 44 chỉ đổi script/test/docs.
- Live `/api/health` trả `{"ok":true,"commit":"3d7b447"}` khớp remote main (kiểm trực tiếp bằng curl 03/12 12:10:45 giờ VN, Ai Đìa/Đì Zai, log `~/workspace/day45-shots/a-check45.log`).
- Live-check sau đẩy (chạy lại trực tiếp Ngày 45, base `https://flowershop-steel.vercel.app` — Ngày 45 không đổi code sản xuất nên live vẫn là bản Ngày 44): home 200, **smoke 22/22, go-live 6/6, security 24/24**, `robots.txt` trả `Disallow: /` (lập chỉ mục vẫn TẮT — kiểm trực tiếp 03/12 12:10:45 giờ VN: `User-Agent: *`, `Disallow: /`, kèm dòng `Sitemap: https://flowershop-steel.vercel.app/sitemap.xml`). Log: `~/workspace/day45-shots/smoke-live45.log` (12:11:05–12:11:22 giờ VN, PASS 22 FAIL 0, EXIT=0), `golive-live45.log` (12:11:25–12:11:28 giờ VN, PASS 6 FAIL 0, EXIT=0), `security-live45.log` (12:11:28–12:11:43 giờ VN, 24 PASS 0 FAIL, EXIT=0). Kết quả khớp hồ sơ sau đẩy Ngày 44 đã ghi — không thay đổi.
- A vẫn CHƯA KIỂM ở vòng làm việc thứ mười một lúc đẩy Ngày 44 (cron 503, health/backup `{"ok":false}`); sang Ngày 45 vẫn là vòng thứ mười một (xem mục Trạng thái A).

### 6. Battery — 2 lần liên tiếp EXIT=0 — ĐÃ KIỂM

- Tiêu chí đóng (đổi script/test/docs → giữ rc14, cần 2 battery): cả 2 lần đều EXIT=0, chạy liên tiếp trên cùng cây làm việc (HEAD `f4f1c4b`, có thay đổi chưa commit: 7 file script/test + fixup `docs/reports/ngay-44.md` của worker khác — đầu log ghi đúng HEAD + cây làm việc + hash diff, truy vết Ngày 40-5 hoạt động đúng). Battery dùng cổng riêng **3443** (không phải 3000 nữa).
- **Battery 1 (worker battery)** (`verify-full45.log`, 12:24:40→12:41:03 giờ VN): **EXIT=0** — typecheck PASS (4s), lint PASS (14s), unit 760/760 (30s), test-db 304/304 (112s, 0 failing sections, `check-test-db-log: OK`), build PASS (79s), test-security PASS (42s; gồm dòng "khởi động server standalone cổng battery 3443" PID 46267 + dòng "dừng server cổng battery 3443 (PID 46267) trước bước kiểm không lộ settings (Ngày 44/45)" + bước kiểm OK), e2e 164/164 (shop 31 + checkout 16 + admin 50 + totp 13 + quality 54, 698s), 418/Hydration 0, SERVER DIED 0, allowIndexing false/false, baseline sau chạy 21/3/4, allowIndexing=false, không khóa giữ. Poll 7 lần trong cùng lượt làm việc: #1 12:26:44 RUNNING (verify test-db, log đứng 75s), #2 12:31:47 RUNNING (e2e admin, log đứng 13s), #3 12:33:39 RUNNING (e2e totp, log đứng 1s), #4 12:35:31 RUNNING (e2e quality, log đứng 14s), #5 12:37:24 RUNNING (e2e quality, log đứng 48s), #6 12:39:16 RUNNING (e2e quality, log đứng 59s), #7 12:41:08 DONE EXIT=0 (kết thúc thật 12:41:03).
- **Battery 2 (worker battery) — lần đầu bị service restart giết, chạy lại từ đầu:** lần đầu bắt đầu 12:41:16 giờ VN, chết giữa e2e quality khi service/VM restart — tiến trình battery (PID 48851) nhận SIGTERM, log đứng yên từ 12:51:47 giờ VN ở bước e2e quality (122 dòng PASS đã ghi, chưa có dòng EXIT=; log gốc giữ nguyên tại `verify-full45-run2-interrupted.log`). Poll 5 lần trước khi chết: #1 12:43:12 RUNNING (verify test-db, log đứng 62s), #2 12:45:09 RUNNING (verify build, log đứng 69s), #3 12:47:06 RUNNING (e2e checkout, log đứng 5s), #4 12:49:02 RUNNING (e2e admin, log đứng 3s), #5 12:50:59 RUNNING (e2e totp, log đứng 45s). Lúc 12:52:14 `battery-status.sh` vẫn báo RUNNING (log đứng 27s) nhưng kiểm trực tiếp cho thấy PID đã chết, không còn tiến trình node/npm nào, mtime log đông cứng 12:51:47 — không chờ handoff thụ động. DB sập theo (không còn tiến trình postgres, `/var/run/postgresql/` biến mất) → VM đã bị thay. Dựng lại bằng `bash scripts/rebuild-vm.sh`: lần 1 exit 1 (chỉ ~20s — apt lock bị tiến trình apt-get PID 2333 của runtime replay giữ; PID 2333 đã tự thoát khi kiểm lại, KHÔNG kill; log `rebuild-vm45.log`), lần 2 exit 0 PASS — tự kiểm baseline 21/3/4, allowIndexing=false (log `rebuild-vm45-run2.log`). Chạy lại từ đầu (`verify-full45-run2.log`, 12:56:51→13:13:31 giờ VN): **EXIT=0** — typecheck PASS (5s), lint PASS (16s), unit 760/760 (38s), test-db 304/304 (118s, 0 failing sections, `check-test-db-log: OK`), build PASS (83s), test-security PASS (39s; gồm dòng "khởi động server standalone cổng battery 3443" + dòng "dừng server cổng battery 3443 (PID 13316) trước bước kiểm không lộ settings (Ngày 44/45)" + bước kiểm OK), e2e 164/164 (31+16+50+13+54, 698s), 418/Hydration 0, SERVER DIED 0, allowIndexing false/false, baseline sau chạy 21/3/4, allowIndexing=false, không khóa giữ. Poll 9 lần trong cùng lượt làm việc: #1 12:58:47 RUNNING (verify test-db, log đứng 54s), #2 13:00:43 RUNNING (verify build, log đứng 53s), #3 13:02:40 RUNNING (e2e checkout, log đứng 1s), #4 13:04:37 RUNNING (e2e admin, log đứng 5s), #5 13:06:34 RUNNING (e2e totp, log đứng 20s), #6 13:08:32 RUNNING (e2e quality, log đứng 11s), #7 13:10:30 RUNNING (e2e quality, log đứng 3s), #8 13:12:26 RUNNING (e2e quality, log đứng 100s), #9 13:13:36 DONE EXIT=0 (kết thúc thật 13:13:31).
- Cả 2 lần đạt: guard "check-test-db-log: OK" chạy mỗi lần; `allowIndexing` trước/sau test-db đều `false`/`false`; mỗi thư mục con run-<timestamp>/ có log từng bước (verify-unit, verify-test-db, verify-test-security, verify-typecheck, verify-lint, verify-build, e2e-*.log + log server từng suite + 5 health log); `battery.pid` đã bị xóa sau DONE; baseline sau chạy 21/3/4, allowIndexing=false, không khóa giữ. Thư mục con: `run-2026-12-03_12-24-40` (battery 1), `run-2026-12-03_12-41-16` (battery 2 lần đầu, bị giết), `run-2026-12-03_12-56-51` (battery 2 chạy lại). Số đếm unit/test-db/e2e kiểm từ thư mục con, không chỉ tin dòng tóm tắt.
- Log: `~/workspace/day45-shots/verify-full45.log`, `~/workspace/day45-shots/verify-full45-run2.log`, `~/workspace/day45-shots/verify-full45-run2-interrupted.log`, `~/workspace/day45-shots/rebuild-vm45.log`, `~/workspace/day45-shots/rebuild-vm45-run2.log`.

### 7. Kiểm sau cùng

- `npm run test:head` exit 0 — **TẤT CẢ ĐẠT** (server standalone cổng 3443 khởi động lại bằng `scripts/start-standalone.sh 3443`, PID 15795, trang chủ 200 lúc 13:14:33 giờ VN; 5 PASS + 2 SKIP volatile 404: category-child, news-detail — giống Ngày 37–44). Log `~/workspace/day45-shots/test-head45.log`.
- Live-check Ngày 45 (trích từ phần hồ sơ, KHÔNG chạy lại): smoke **22/22**, go-live **6/6**, security **24/24**; lập chỉ mục TẮT (robots.txt chặn toàn bộ); chuyển khoản TẮT. Log `~/workspace/day45-shots/smoke-live45.log` (PASS 22 FAIL 0, base `https://flowershop-steel.vercel.app`), `~/workspace/day45-shots/golive-live45.log` (PASS 6 FAIL 0), `~/workspace/day45-shots/security-live45.log` (24 PASS, 0 FAIL).

### Ưu tiên 3. Sửa chuyện cổng, làm gọn — ĐÃ KIỂM

#### 3.1. Khảo sát hiện trạng cổng — ĐÃ KIỂM

- **Cổng riêng mới của battery: 3443.** Chọn sau khi kiểm `ss -ltn` lúc ~12:12 giờ VN 03/12: không có gì nghe trên 3443, không trùng :3000 của SeeCar / `next dev` mặc định, không trùng 3442 của server riêng trong phép kiểm không lộ settings, không trùng dải cổng động e2e (từ 3321). Grep toàn repo hoa-tuoi-demo (trừ `node_modules`/`/.next`): "3443" có 0 kết quả trước khi đổi. Log: `~/workspace/day45-shots/port-survey45.log`.
- **Mọi chỗ battery dùng :3000 (đã đổi hết sang 3443):**
  - `scripts/start-standalone.sh:44` mặc định `PORT="${1:-${PORT:-3443}}"` (cũ 3000); `:50` `export PORT` (mới — xem 3.4e); `:52` file PID `.next/standalone-server.pid` (mới); bước 1 dừng server cũ `:84-114` (chỉ kill PID đã đối chiếu, xem 3.4b).
  - `scripts/verify.sh:26` mặc định `PORT="${PORT:-3443}"` (cũ 3000); `:27` file PID; `stop_server_on_port()` `:87-116` trước test-db (chỉ kill PID đã đối chiếu).
  - `scripts/test-security.mjs:37-38` `BATTERY_PORT = 3443`, `BASE` mặc định `http://localhost:3443` (cũ `http://localhost:3000`); `:133` gọi `start-standalone.sh 3443`; `:72` `portListening()`, `:128` `stopOwnServer()` (mới).
  - `scripts/check-no-internal-settings.ts:330` `BATTERY_PORT = 3443`; `:332` `isBatteryPortBusy()` kiểm socket (mới, thay `server3000Up()` cũ); server riêng của phép kiểm vẫn ở 3442 (`freePort(3442)`, không đổi).
  - `scripts/head-snapshot.ts:139` mặc định `BASE=http://localhost:3443` (cũ 3000) — `npm run test:head` chạy độc lập dùng mặc định này; trong test:security nó được gọi với BASE tham số.
  - `scripts/security-live-check.ts:19` mặc định `BASE=http://localhost:3443` (cũ 3000) — cùng lý do như trên.
  - `e2e/lib/server.mjs`: e2e vốn đã dùng cổng động `freePort(3321)` (`e2e/run.mjs:150`), không dùng :3000 — không đổi số cổng, chỉ đổi hành vi kill (xem 3.4b).
- **Script live-check nhận base URL tham số — KHÔNG ĐỔI (đã kiểm):** `scripts/smoke-live.sh` (bắt buộc tham số `<base-url>`, `:16` chỉ là ví dụ trong comment), `scripts/go-live-check.sh` (bắt buộc tham số, yêu cầu https), `scripts/security-scan-live.sh` (bắt buộc tham số, `:8` chỉ là ví dụ trong comment). Không có mặc định cổng nào trong ba script này.
- **Chỗ nhắc :3000 nhưng KHÔNG phải battery — KHÔNG ĐỔI:** `src/config/site.ts:20` fallback `SITE_URL` mặc định; `.env` `SITE_URL="http://localhost:3000"` (cấu hình local của app; server standalone được ghi đè SITE_URL theo cổng thật khi khởi động — xem 3.4e); `Dockerfile:30,36` + `docker-compose.yml:71` (mặc định container); comment trong `login/route.ts:41`, `upload/route.ts:86`; các test unit dùng `http://localhost:3000` làm origin ví dụ.
- **Hiện trạng lúc khảo sát (~12:12 giờ VN 03/12):** `:3000` đang bị giữ bởi PID 30963, `next-server v15.5.29`, cwd `hoa-tuoi-demo/.next/standalone` — server standalone CỦA SHOP HOA còn sót lại từ lần chạy trước, KHÔNG phải SeeCar (SeeCar dùng Next 14.2.5, cwd `.../seecarauto/frontend`). Không tự tắt/khởi động lại server SeeCar, không kill tiến trình nào ngoài phạm vi thí nghiệm của chính mình.

#### 3.2. Kiểm log battery Ngày 44 — có dòng "dừng server" nào trúng PID SeeCar không — ĐÃ KIỂM

- PID server SeeCar lúc đó (theo `point3-44.log` Ngày 44): Next 14.2.5, PID 48939 lúc ~10:32 giờ VN 03/12 → restart thành PID 50765 lúc ~10:36 → PID 53297, tự dừng ~10:46:39 rồi khởi lại (giờ khởi lại không ghi trong log đó). Hai battery Ngày 44 bắt đầu 11:00:58 và 11:17:11 giờ VN. Log: `~/workspace/day45-shots/seecar-pid-check45.log`.
- **KHÔNG CÓ DÒNG NÀO trong log battery Ngày 44 ghi việc dừng/kill trúng PID SeeCar (48939 / 50765 / 53297).** Grep toàn bộ `~/workspace/day44-shots`: 3 PID SeeCar chỉ xuất hiện trong `point3-44.log:77,128` (ghi chú điều tra Ngày 44, không phải dòng kill).
- Từng điểm có thể kill, mỗi battery:
  - (a) `verify.sh` `stop_server_on_port()` trước test-db: KHÔNG có dòng "dừng server standalone cũ (PID …)" trong `pi-verify-full44.log` lẫn `pi-verify-full44-run2.log` → cổng trống lúc đó, CHẮC CHẮN không kill ai.
  - (b) `start-standalone.sh` bước 1 đầu test-security: KHÔNG có dòng "dừng server cũ (PID …)" trong cả 4 log (`test-security44.log:2188` PID 55166, `test-security44-run2.log:2188` PID 56329, `run-2026-12-03_11-00-58/verify-test-security.log:529` PID 11906, `run-2026-12-03_11-17-11/verify-test-security.log:529` PID 18911 — chỉ có dòng "OK — server PID … trên cổng 3000") → cổng trống lúc đó, CHẮC CHẮN không kill ai.
  - (c) `stopServer3000()` trước bước kiểm không lộ settings (4 dòng, `test-security44.log:2339` và tương tự): CÓ kill (cổng được giải phóng — script kiểm chạy được ngay sau, không từ chối), nhưng **log KHÔNG GHI PID bị kill nên KHÔNG ĐỦ BẰNG CHỨNG ĐỂ KẾT LUẬN TUYỆT ĐỐI** rằng PID bị kill là PID của battery. Bằng chứng gián tiếp mạnh: PID do battery khởi động giữ cổng liên tục từ lúc khởi động tới lúc dừng (kiểm động + quét live + so `<head>` PASS ngay trước dòng dừng); không dòng nào nhắc PID SeeCar.
  - (d) `stopServer3000()` cuối file (4 dòng, `test-security44.log:2417` và tương tự): lúc này :3000 đã trống từ điểm (c) nên gần như chắc chắn không kill ai, nhưng log cũng không ghi PID nên cũng KHÔNG ĐỦ BẰNG CHỨNG TUYỆT ĐỐI.
- Các dòng dừng khác trong `day44-shots` (không phải battery): `memcache44.log:9` dừng server leftover CỦA SHOP HOA (phục vụ 'Hoa Tươi Demo', PID cũng không ghi trong log); `red-cache44.log`/`green-cache44.log` dừng server riêng 3442 của phép kiểm; `point3-44.log` ghi team đã KHÔNG tự tắt server SeeCar khi nó chiếm :3000 lúc ~10:32 ("Chủ của nó không phải team này nên KHÔNG tự tắt").
- **Hạn chế đã ghi:** code Ngày 44 không log PID bị kill trong `stopServer3000()` — Ngày 45 vá bằng cách ghi PID đã khởi động + đối chiếu trước khi kill + log rõ PID (xem 3.4b).

#### 3.3. Red-first phát hiện 2 (cổng bị chiếm mà không trả lời) — ĐÃ KIỂM

- **ĐỎ với code cũ (12:13:09–12:13:13 giờ VN 03/12, log `~/workspace/day45-shots/red-port45.log`):** tiến trình python3 chiếm cổng 3459 bằng socket listen, không accept, không phản hồi HTTP. `ss -ltn` xác nhận `127.0.0.1:3459 LISTEN`. Chạy nguyên văn logic cũ `server3000Up()` (fetch `http://localhost:3459/` timeout 3s, `red-port45.log` + script `~/workspace/day45-shots/repro-old-port45.mjs`): trả **FALSE (coi là cổng trống)**, exit code **1**, mất 3,19s (đúng timeout 3s). Lỗi tái hiện đúng như Claude mô tả: cổng đang bị chiếm nhưng hàm cũ cho qua nhầm.
- **XANH với code mới (12:17:28 giờ VN 03/12, log `~/workspace/day45-shots/green-port45.log`):** cùng kịch bản ép lỗi trên cổng 3459, logic mới kiểm socket đang nghe bằng `ss -ltn` (`~/workspace/day45-shots/repro-new-port45.mjs`): trả **BẬN**, exit code **0**.
- **Kiểm từ chối khi cổng battery bận (cùng log `green-port45.log`, 12:17:28–12:17:32 giờ VN):** tiến trình khác (python listener im lặng) giữ cổng battery mới 3443, chạy `npx tsx scripts/check-no-internal-settings.ts` → **exit 1**, thông báo rõ "TỪ CHỐI CHẠY: server cổng battery 3443 ĐANG CHẠY … Dừng server cổng battery 3443 rồi chạy lại. … nếu do người khác bật thì KHÔNG tự tắt — dừng tay rồi chạy lại." **Không ghi DB:** file gốc `~/workspace/day42-shots/markers42-originals.json` KHÔNG tồn tại trước và sau kiểm (không seed marker nào).

#### 3.4. Các thay đổi (a–e) — ĐÃ KIỂM

##### (a) Battery dùng cổng riêng 3443 — ĐÃ KIỂM

- Đổi mọi chỗ ở 3.1 sang 3443 (file:dòng xem 3.1). Không bước nào còn mặc định dùng :3000 nữa (chỉ còn nhắc :3000 trong comment giải thích — vd "không trùng :3000 của SeeCar" — và timeout 3000ms của fetch sẵn sàng, không phải cổng).
- Server riêng của phép kiểm vẫn ở 3442 (không đổi); các script live-check nhận base URL tham số (không đổi).

##### (b) Chỉ kill PID do chính mình khởi động — ĐÃ KIỂM

- **Thiết kế (ghi trong comment code + đây):** PID server do `start-standalone.sh` ghi vào file `.next/standalone-server.pid` (nằm trong `.next`, đã gitignore) SAU KHI server lên, lấy PID thật đang nghe trên cổng từ `ss` — không dùng PID của tiến trình `setsid`/`nohup`. Trước khi kill, đối chiếu 2 lớp: (1) PID đang giữ cổng (từ `ss`) phải khớp PID trong file; (2) tiến trình đó phải là server standalone của repo này — cwd là `<repo>/.next/standalone` và tên tiến trình bắt đầu bằng `next-server`. Nếu cổng do tiến trình khác giữ (hoặc không có file PID để đối chiếu) thì DỪNG LẠI, báo rõ, exit 1 — KHÔNG tự tắt server của người khác. File PID cũ mà cổng đã trống thì xóa (stale).
- **Vì sao không đối chiếu bằng cmdline:** kiểm thực tế Ngày 45 — Next standalone tự đổi tên tiến trình thành `next-server (v15.5.29)` nên `/proc/<pid>/cmdline` KHÔNG còn chứa đường dẫn `server.js`; bản sửa đầu tiên dùng cmdline đã FAIL (server trả 200 nhưng không ghi được file PID nên tự dừng — fail-closed đúng thiết kế). Đã sửa sang đối chiếu cwd + tên tiến trình, kiểm lại bằng thực nghiệm (server leftover :3000 PID 30963 cũng có cwd `.next/standalone` + tên `next-server`, đúng mẫu).
- `scripts/start-standalone.sh:84-114` `is_own_standalone_server()` + bước 1 (chỉ kill khi khớp cả 2 lớp, ngược lại `fail`); `:168-172` ghi PID thật từ `ss` vào file PID sau khi chunk 200 (không ghi được thì dừng server vừa khởi động + exit 1, không để server chạy mà không dừng được an toàn).
- `scripts/verify.sh:87-116` `stop_server_on_port()` (cùng 2 lớp đối chiếu; cổng trống thì xóa file PID stale; sai khớp thì `FAIL … KHÔNG tự tắt server của người khác` + exit 1).
- `scripts/test-security.mjs:102-113` `isOwnStandaloneServer()`, `:113-119` `readRecordedPid()`, `:128-157` `stopOwnServer(port, expectedPid)` (log rõ PID giữ cổng + PID do battery khởi động trước khi kill; không khớp thì KHÔNG kill, trả false); `:238-246` cổng bận lúc bắt đầu: chỉ dùng lại khi PID giữ cổng khớp file PID + đúng server của repo (server do battery lần trước để lại), ngược lại FAIL ngay, không chạy kiểm động lên server của người khác; `:269` đọc PID sau khi khởi động; `:298`, `:309` dừng bằng `stopOwnServer()` ở cả 2 điểm (trước bước kiểm + cuối file).
- `e2e/lib/server.mjs:134-144` `startStandalone()` — cổng e2e vừa được `freePort()` xác nhận trống nên bình thường không ai giữ; nếu có PID giữ cổng thì **throw TỪ CHỐI khởi động, KHÔNG tự tắt** (trước đây kill luôn PID đó). `:186-215` `stopServer()` — kill `proc.pid` của mình trước; fallback cũ kill bất kỳ PID nào giữ cổng đã bỏ: chỉ kill lại khi PID trên cổng == `proc.pid`, nếu là PID khác thì log `KHÔNG DỪNG … KHÔNG tự tắt server của người khác` và trả **false**; trả **true** khi cổng đã trống (kiểu trả mới — `check-no-internal-settings.ts` kiểm giá trị này, xem dưới).
- **Kiểm thực nghiệm (log `~/workspace/day45-shots/standalone-refuse45.log`, ~12:19 giờ VN 03/12):** (A) chạy lại `start-standalone.sh 3443` khi server CỦA MÌNH (PID 39379) đang giữ cổng → dừng PID cũ, khởi động mới PID 39473, home 200, file PID khớp `ss`. (C) giữ 3443 bằng python listener lạ (PID 39537) rồi chạy `start-standalone.sh 3443` → **exit 1**, "cổng 3443 đang bị tiến trình khác giữ (PID 39537, file PID ghi: 39473) — KHÔNG tự tắt server của người khác", **listener lạ vẫn sống** sau khi script từ chối. (B) dừng server của mình bằng kill PID trong file (server do chính thí nghiệm khởi động) — 3443 trống sau đó.

##### (c) Kiểm cổng bận bằng socket đang nghe, không bằng phản hồi HTTP — ĐÃ KIỂM

- `scripts/check-no-internal-settings.ts:332-345` `isBatteryPortBusy()` (mới, thay `server3000Up()` cũ): đọc `ss -ltn` bằng `execFileSync`, kiểm dòng chứa `:3443 `; không chạy được `ss` thì fail-closed (coi như BẬN). `:348-360` `assertBatteryPortFree()` ném lỗi với thông báo từ chối đầy đủ.
- `scripts/test-security.mjs:72-88` `portListening(port)` (cùng cách làm bằng `ss -ltn`, fail-closed khi không chạy được `ss`); `:55-62` `serverUp()` giữ nguyên là kiểm SẴN SÀNG bằng HTTP 200 (khác với kiểm cổng BẬN — comment ghi rõ phân biệt này, vì một cổng bị chiếm mà không trả lời HTTP vẫn tính là "chưa sẵn sàng" nhưng phải tính là BẬN khi quyết định khởi động).
- Kiểm lại sau sửa: cổng bị chiếm mà không trả lời HTTP được phát hiện là BẬN — XANH (xem 3.3).

##### (d) Sửa câu chữ theo phát hiện 3 và 4 — ĐÃ KIỂM

- **Phát hiện 3:** bỏ khẳng định "không có nguy cơ kill nhầm server người khác" (cụm này không còn trong code — grep `scripts/ e2e/` còn 0 kết quả; cụm "khép hẳn" chỉ còn 1 lần trong comment ghi chú "thu hẹp câu 'khép hẳn' của Ngày 44"). Thay bằng mô tả đúng ở mọi chỗ: "chỉ kill PID đã khởi động và đã đối chiếu; nếu cổng do người khác giữ thì dừng lại và báo" (comment đầu file `test-security.mjs:14-22`, `start-standalone.sh:68-80`, `verify.sh:76-86`, thông báo lỗi trong code).
- **Phát hiện 4:** câu "khép hẳn lỗ hổng" thu hẹp trong `check-no-internal-settings.ts:300-307` thành: "đó là cách khép trên đường chạy bình thường, khi không ai bật cổng battery trong lúc kiểm; nếu tiến trình bị kill hoặc VM bị thay giữa chừng thì finally không chạy, phải chạy restore bằng tay (Ngày 45 Ưu tiên 3, phát hiện 4 — thu hẹp câu 'khép hẳn' của Ngày 44). Thứ tự xóa-sau-restore chỉ khép cửa đĩa."

##### (e) Phép kiểm từ chối kiểm đúng cổng battery mới + kiểm LẠI — ĐÃ KIỂM

- `scripts/check-no-internal-settings.ts:381-387` `main()` kiểm `assertBatteryPortFree()` trước mọi thao tác DB/cache, áp cho cả chế độ thường lẫn `restore`.
- **Kiểm LẠI (phát hiện 2 — script cũ chỉ kiểm một lần lúc đầu):** `:437` kiểm lại ngay trước `seed()` (ném lỗi để khối `finally` vẫn chạy restore + xóa cache); `:362-376` `warnIfBatteryPortBusyAfterCheck()` kiểm lại SAU restore + xóa cache (cả chế độ thường `:483-484` lẫn `restore` `:399` và nhánh `main().catch` `:526` — server bật lên giữa chừng vẫn có thể giữ marker trong bộ nhớ) — phát hiện bận sau kiểm thì tính là FAIL (`:501-504`, thông báo rõ).
- **Giới hạn còn lại (ghi rõ):** kiểm lại thu hẹp cửa sổ xuống khoảng giữa restore và lần kiểm cuối, nhưng không triệt tiêu hoàn toàn — server bật lên ĐÚNG trong lúc `checkPages()` (giữa seed và restore) chỉ bị phát hiện ở lần kiểm sau restore; server bật lên SAU lần kiểm cuối thì đọc giá trị đã khôi phục nên vô hại. Script không bao giờ tự tắt server lạ — chỉ FAIL to và báo để người vận hành dừng tay + kiểm lại HTML.
- `check-no-internal-settings.ts:449-458`: `stopServer()` của server riêng 3442 nay trả boolean — dừng không được thì tính là FAIL (server riêng còn sống sẽ giữ marker trong bộ nhớ sau restore).

#### Hai lỗi phát hiện thêm khi chạy kiểm (đã sửa, ghi rõ để coordinator khỏi ngạc nhiên)

- **(e1) `export PORT` thiếu trong `start-standalone.sh`:** lần chạy `test:security` đầu tiên với cổng mới FAIL sau 30s — server standalone của Next đọc cổng từ biến môi trường `PORT`, nhưng script chỉ gán `PORT=3443` mà không export nên node không thấy, server rơi về mặc định 3000 và `EADDRINUSE` (do server leftover PID 30963 giữ :3000). Trước Ngày 45 lỗi này bị che vì cổng mặc định trùng đúng 3000. Sửa: `scripts/start-standalone.sh:45-50` `export PORT` + comment. (Lỗi này cũng chứng minh server leftover :3000 không bị động tới — nó vẫn chạy suốt.)
- **(e2) `SITE_URL` trong `.env` trỏ :3000 trong khi server chạy trên 3443:** lần chạy `test:security` thứ hai FAIL 2 bước — `security-live-check` 73 PASS 1 FAIL ("DELETE ảnh … kỳ vọng 200, được 400") và `test:head` 4 FAIL (canonical `http://localhost:3000` trong khi BASE là `http://localhost:3443`, đường chuẩn đã chuẩn hóa về `__BASE__`). Cùng một gốc: app render URL tuyệt đối từ `SITE_URL` (`.env` ghi `localhost:3000`), còn server phục vụ trên 3443 — URL ảnh upload trỏ :3000 (tới server leftover), DELETE với URL 3443 bị handler từ chối vì không khớp origin cấu hình. Sửa: `scripts/start-standalone.sh:129-137` `export SITE_URL="http://localhost:${PORT}"` trước khi khởi động (biến môi trường của tiến trình thắng `--env-file=.env` của Node; file `.env` gốc KHÔNG bị sửa). Kiểm lại: canonical trang chủ là `http://localhost:3443`, HTML không còn `localhost:3000` nào. `check-no-internal-settings.ts` không bị ảnh hưởng (server riêng 3442 của nó dùng `.env` qua e2e, phép kiểm không assert canonical).
- **(e3) Đối chiếu quyền sở hữu bằng cmdline sai:** bản sửa đầu tiên kiểm `cmdline` chứa `.next/standalone/server.js` — kiểm thực tế cho thấy Next tự đổi tên tiến trình thành `next-server (v15.5.29)` nên cmdline không còn đường dẫn đó; server trả 200 nhưng script không ghi được file PID nên tự dừng (fail-closed). Đã sửa sang đối chiếu cwd + tên tiến trình (xem 3.4b).

#### 3.5. Kết quả kiểm độc lập sau sửa (Tét Tơ) — ĐÃ KIỂM

- `tsc --noEmit`: **exit 0** (chạy lại sau mọi sửa, ~12:23 giờ VN 03/12, log `~/workspace/day45-shots/typecheck45.log`).
- `eslint` các file đã đổi (`check-no-internal-settings.ts`, `head-snapshot.ts`, `security-live-check.ts`, `test-security.mjs`, `e2e/lib/server.mjs`): **exit 0** (chạy lại sau mọi sửa, log `~/workspace/day45-shots/lint45.log`).
- `npm run test:security` đầy đủ — **TẤT CẢ ĐẠT, exit 0** (lần 3, 12:21:52–12:22:29 giờ VN 03/12, log `~/workspace/day45-shots/test-security45.log`): quét tĩnh 94 ok 0 FAIL; kiểm động 74 PASS 0 FAIL (gồm DELETE ảnh đã PASS sau sửa (e2)); quét live 23 PASS 0 FAIL; `test:head` TẤT CẢ ĐẠT; kiểm không lộ settings PASS (restore 16/16, baseline 21 SP / 3 đơn / 4 danh mục không đổi, file gốc đã xóa). Log có dòng dừng server đúng cổng mới + đúng PID: "dừng server cổng battery 3443 (PID 41119) trước bước kiểm không lộ settings", "stopOwnServer: cổng 3443 đang bị giữ bởi PID 41119; PID do battery khởi động: 41119", "stopOwnServer: đã dừng server của mình (PID 41119) trên cổng 3443", cuối file "stopOwnServer: cổng 3443 đã trống — không có gì để dừng." Server riêng phép kiểm lên tại `http://localhost:3442 (PID 41435)`. Sau chạy: 3443 + 3442 đều trống; server leftover :3000 (PID 30963) không bị động tới.
  - Lần 1 (12:17:38–12:18:31 giờ VN): exit 1 — chỉ rớt bước khởi động server do thiếu `export PORT` (e1); các bước trước đó (quét tĩnh 94 ok, migrate diff, reset indexing) đều OK. Lần 2 (12:20:12–12:20:57 giờ VN): exit 1 — 2 bước FAIL do `SITE_URL` lệch cổng (e2); bước kiểm không lộ settings đã PASS ngay trong lần 2 này. Lần 3 (sau sửa e1+e2): exit 0. Cả 3 lần đều chạy cùng code cổng mới, khác nhau chỉ ở 2 sửa (e1, e2) — ghi rõ để không ai đọc nhầm lần 1/2 là lỗi cổng.
- Phép kiểm HTTP chạy độc lập: **PASS, exit 0** (12:22:41 giờ VN 03/12, log `~/workspace/day45-shots/green-regress45.log`): `npx tsx scripts/check-no-internal-settings.ts` trực tiếp khi 3443 trống — không lộ trường nội bộ trên /, trang SP, /cart; trường công khai vẫn hiện; restore 16/16; baseline không đổi.
- Kiểm từ chối khi cổng battery bận: **exit 1, thông báo rõ, không ghi DB** (xem 3.3).
- **Commit:** coordinator commit cùng báo cáo này (commit Ngày 45, xem §7).

#### 3.6. Giới hạn còn lại — ĐÃ KIỂM (ghi rõ, không giấu)

- Đã khép trên đường chạy bình thường, khi không ai bật cổng battery trong lúc kiểm; nếu tiến trình bị kill hoặc VM bị thay giữa chừng thì `finally` không chạy, phải chạy restore bằng tay (phát hiện 4 — xem 3.4d). Kiểm lại sau restore thu hẹp nhưng không triệt tiêu cửa sổ server bật lên giữa chừng (xem 3.4e).
- Chỉ kill PID đã khởi động và đã đối chiếu; nếu cổng do người khác giữ thì dừng lại và báo — battery FAIL ở bước đó thay vì tự tắt (phát hiện 3). Điều này có nghĩa: nếu SeeCar (hay bất kỳ ai) đang giữ 3443 lúc battery chạy, battery sẽ FAIL to và chờ người vận hành dừng tay — đó là hành vi có chủ ý, không phải lỗi.
- `serverUp()` trong `test-security.mjs` vẫn là kiểm sẵn sàng bằng HTTP 200 (không phải kiểm cổng bận) — có chủ ý, đã ghi rõ phân biệt trong comment; phép kiểm cổng bận dùng `portListening()` bằng `ss`.
- Server leftover :3000 (PID 30963, shop hoa, từ trước Ngày 45) vẫn đang chạy — không thuộc phạm vi mục này nên không dừng; battery giờ không cần :3000 nữa.
- Sau mục này thì **DỪNG đào thêm phần cache marker** (theo đặc tả) — không mở thêm hướng kiểm mới ngoài đặc tả.

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, vòng làm việc thứ mười một liên tiếp (Henry)

- Xem đầu báo cáo: cron 503 (`{"ok":false,"error":"missing-secret-env"}`), health/backup `{"ok":false}` (HTTP 503) cả đầu phiên (~12:09) lẫn kiểm lại (12:10:45) và kiểm lại của Pi Em sau battery riêng (xem §10), home 200. Henry vẫn chưa xong Phần F và chưa quyết định theo hai lựa chọn (làm Phần F kèm ngày giờ dự kiến — Claude khuyên chọn hướng này, hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn theo lịch — tối đa 7 ngày theo lưu ý của Claude).
- Đây là **vòng làm việc thứ mười một liên tiếp** mục này trì hoãn (Ngày 35–45, từ 02/12 đến 03/12 — KHÔNG phải 11 ngày lịch). **Rủi ro nghiêm trọng — production không có bản sao lưu nào chạy được, chưa từng diễn tập khôi phục từ bản live.** **go-live bị chặn bởi A.** Không giả lập, không chặn đóng Ngày 45. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37).

### D. Việc của Henry — CHƯA KIỂM

- **A — Phần F:** làm Phần F với ngày giờ cụ thể (Claude khuyên), hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn theo lịch, tối đa 7 ngày. Tới lúc team xong: **chưa quyết định** (Pi Em kiểm lại sau battery riêng — xem §10). Người chịu trách nhiệm: **Henry**.
- **Repo công khai hay riêng tư:** quyết định repo `dinhhuong105/flowershop` công khai hay riêng tư. Theo đặc tả Ngày 44, Claude vừa clone ẩn danh được lần nữa — repo vẫn đang công khai. Các báo cáo trong repo nói rõ production chưa có bản sao lưu. Nếu không chủ ý công khai, nên chuyển sang riêng tư sớm. Người chịu trách nhiệm: **Henry**.
- **10 trường nội bộ:** Henry xem trong 10 trường nội bộ, trường nào đã có giá trị thật trước rc14 — chỉ ghi tên + có/không, team KHÔNG tự tra giá trị thật trong DB live. Người chịu trách nhiệm: **Henry**.
- **npm audit:** chạy `npm audit --omit=dev` ở máy có mạng và dán kết quả (VM bị proxy chặn 403). Nếu có high/critical thì thành mục riêng (báo lại Pi Em để quyết định có cần sửa code/tag rc15 không). Người chịu trách nhiệm: **Henry**.
- **Dán ci.yml:** dán `docs/ci/ci.yml.txt` qua GitHub web vào `.github/workflows/ci.yml` rồi xem CI lần đầu xanh hay đỏ (hướng dẫn 3 bước ở đầu file). Lưu ý: remote main hiện KHÔNG có file này (xem mục 2.2) — dán lại sẽ thêm mới toàn bộ file. Người chịu trách nhiệm: **Henry**.
- **Mật khẩu DB local:** xác nhận mật khẩu DB local "không dùng lại ở Vercel hay nơi khác" hoặc quyết định xoay (verdict Ngày 36). Người chịu trách nhiệm: **Henry**.

### Các mục khác chưa kiểm

- Flake 2 (restore 42501): chỉ theo dõi — giữ nguyên trạng thái từ Ngày 44 (2 battery Ngày 44 đều không tái hiện, test-db 304/304 cả 2 lần, 0 failing sections). Không đào thêm khi chưa có tái hiện.
- Flake "server e2e chết giữa suite": vẫn mở (2 battery Ngày 44 đều không có sự kiện server chết giữa suite trong log — theo dõi tiếp bằng harness chẩn đoán, không retry ngầm).
- Hydration #418: đếm trong log e2e — Ngày 44 đều 0; tiếp tục đếm, chưa phải lỗi chặn.
- CI trên remote chưa từng xanh (cần Henry dán ci.yml) — rủi ro đứng. Remote main hiện không có file ci.yml (xem mục 2.2).
- Nhánh `FAIL-failing-sections` của proof-loop38.sh chưa được kiểm thực nghiệm bằng log test-db fail thật (từ Ngày 40, không thuộc phạm vi Ngày 45).

## §7. Đếm file Ngày 45 + kết luận

- Đếm file (MỘT cách duy nhất, so với remote main `3d7b447`, bỏ ci.yml): **9 file, +718/−128** — `docs/reports/ngay-44.md` (+5/−5: fixup ghi sai người kiểm, phát hiện 1 verdict Ngày 44), `docs/reports/ngay-45.md` (+270/−0: báo cáo này, đã gồm §10 — xem §10.9), `e2e/lib/server.mjs` + 6 file script (`scripts/check-no-internal-settings.ts`, `scripts/head-snapshot.ts`, `scripts/security-live-check.ts`, `scripts/start-standalone.sh`, `scripts/test-security.mjs`, `scripts/verify.sh`) (+443/−123: battery dùng cổng riêng 3443, chỉ kill PID đã đối chiếu, kiểm cổng bận bằng socket). `src/` diff = 0 (không đổi code sản xuất).
- Chỉ đổi script/test/docs, không đổi code sản xuất → **giữ v1.0-rc14, không tag mới**.
- Kết luận: hồ sơ Ngày 44 đã đồng bộ lên main bằng fixup (5 dòng ghi sai người kiểm, mốc ~11:33 giữ nguyên là của worker kiểm chứng, mốc ~11:55 là của Pi Em; bảng ánh xạ SHA Ngày 44 khớp — cả hai diff cặp chỉ khác ci.yml; hồ sơ sau đẩy Ngày 44 đầy đủ); chuyện cổng đã sửa gọn theo đặc tả (battery dùng cổng riêng 3443, chỉ kill PID đã khởi động và đã đối chiếu, kiểm cổng bận bằng socket đang nghe, red-first cổng bị chiếm mà không trả lời ĐỎ với code cũ / XANH với code mới, câu chữ thu hẹp theo phát hiện 3–4; kiểm log battery Ngày 44 không có dòng nào trúng PID SeeCar, nhưng log không ghi PID bị kill nên không đủ bằng chứng tuyệt đối — đã vá bằng cách log PID); test:security chạy lại TẤT CẢ ĐẠT; **2 battery liên tiếp EXIT=0 (760/760 + 304/304 + 164/164, 418=0, SERVER DIED 0)** — battery 2 lần đầu bị VM thay giết giữa e2e quality (PROCESS DEAD/SIGTERM, đã dựng lại VM và chạy lại từ đầu, không giấu); test:head ĐẠT trên cổng mới 3443 (thực tế 6 PASS + 2 SKIP, xem đính chính §10.3); live trước đẩy 22/22 + 6/6 + 24/24 (12:11) — kiểm sau đẩy xem §10.10: smoke 22/22, security 24/24, go-live 6/7 (home-og-image FAIL — ảnh OG trỏ Blob, không phải do code Ngày 45); A và D vẫn CHƯA KIỂM (Henry), A là rủi ro nghiêm trọng qua 11 vòng làm việc liên tiếp (không phải 11 ngày lịch). Sau mục 3 thì DỪNG đào thêm phần cache marker theo đặc tả — công cụ test chạy trên DB local, production chưa có bản sao lưu mới là rủi ro thật.

## §10. Kiểm độc lập của Pi Em (03/12 ~13:19–13:36 giờ VN)

### 10.1. Đọc code — ĐẠT

- Pi Em đọc toàn bộ diff 7 file script/test so với remote main `3d7b447` (không chỉ tin báo cáo): `scripts/start-standalone.sh` (+92/−14), `scripts/verify.sh` (+42/−16), `scripts/test-security.mjs` (+169/−41), `scripts/check-no-internal-settings.ts` (+107/−35), `e2e/lib/server.mjs` (+29/−13), `scripts/head-snapshot.ts` (+3/−3), `scripts/security-live-check.ts` (+1/−1). Không đổi code sản xuất (`src/` diff = 0).
- Cổng battery 3443 mặc định ở mọi chỗ (start-standalone, verify, test-security, check script, head-snapshot, security-live-check); server riêng của phép kiểm vẫn 3442; live-check nhận base URL tham số (không đổi). `export PORT` + `export SITE_URL="http://localhost:${PORT}"` có trong start-standalone.sh (sửa e1/e2).
- Đối chiếu PID 2 lớp trước khi kill ở cả 3 chỗ (start-standalone, verify, test-security): PID trên cổng (từ `ss`) khớp file `.next/standalone-server.pid` + cwd là `<repo>/.next/standalone` + tên tiến trình bắt đầu `next-server`. Cổng do người khác giữ → DỪNG + báo + exit 1, không tự tắt. `e2e/lib/server.mjs`: khởi động từ chối thay vì kill khi cổng bận; `stopServer()` chỉ kill `proc.pid`, trả boolean (người gọi tính là FAIL nếu dừng không được).
- Kiểm cổng bận bằng `ss -ltn` ở cả 2 chỗ (`isBatteryPortBusy()` trong check script, `portListening()` trong test-security), fail-closed khi không chạy được `ss`. `serverUp()` vẫn kiểm sẵn sàng bằng HTTP 200 — khác với kiểm cổng bận, đã ghi rõ phân biệt trong comment.
- Kiểm LẠI cổng battery: trước `seed()` (ném lỗi để finally vẫn chạy restore + xóa cache) và sau restore + xóa cache ở cả 3 đường (thường / `restore` / `main().catch`).
- Câu chữ: "không có nguy cơ kill nhầm server người khác" còn 0 kết quả trong `scripts/` + `e2e/` (Pi Em grep lại); "khép hẳn" còn 1 lần, trong comment ghi chú thu hẹp câu của Ngày 44.
- Ghi chú nhỏ (không chặn, không sửa trong Ngày 45): 2 comment đầu file còn ghi "cmdline chứa `.next/standalone/server.js`" trong khi code thực tế đối chiếu cwd + tên tiến trình bắt đầu `next-server` (start-standalone.sh bước 1; verify.sh đầu file) — comment cũ từ bản sửa đầu tiên dùng cmdline, đã sai sau khi đổi sang cwd/tên. Comment trong `stopOwnServer()` cũng ghi "(b) cmdline của PID đó" trong khi code gọi `isOwnStandaloneServer()` (cwd + tên). Code đúng, chỉ comment lệch — sửa ở ngày sau nếu tiện.

### 10.2. Kiểm log của team — ĐẠT (Pi Em tự grep lại từng log)

- Fixup `2e5a121`: diff đúng 5 dòng trong `docs/reports/ngay-44.md` (14, 23, 28, 83, 89) — mốc ~11:33 giữ nguyên, người kiểm sửa thành worker kiểm chứng của coordinator; §10 giữ nguyên (của Pi Em thật). Grep lại: ngoài §10 (dòng 110 trở đi), "Pi Em" chỉ còn ở dòng 19, 92, 106 — đều đúng. Không sửa lịch sử đã đẩy (commit mới trên main, không amend/force-push).
- SHA map Ngày 44: c326bb2→86e0c0a, f4f1c4b→3d7b447 — cả 2 diff cặp chỉ khác `.github/workflows/ci.yml`, 1 file, 256 deletions, giống hệt nhau từng byte (log `sha-map45.log`). Remote main không có ci.yml (chỉ còn `dependabot.yml`).
- Kiểm log battery Ngày 44 xem có dòng dừng server nào trúng SeeCar không: KHÔNG có dòng nào ghi kill trúng PID 48939/50765/53297 (3 PID chỉ xuất hiện trong `point3-44.log` dưới dạng ghi chú điều tra). Hạn chế đã ghi đúng trong báo cáo: ở 2 điểm `stopServer3000()` có kill nhưng log không ghi PID bị kill nên không đủ bằng chứng tuyệt đối — bằng chứng gián tiếp (PID battery giữ cổng liên tục + kiểm động PASS ngay trước) chỉ về PID của battery. Code mới đã vá bằng cách log PID.
- Red-first cổng (phát hiện 2): `red-port45.log` — logic cũ trả FALSE (coi là trống), exit 1, 3,19s (đúng timeout 3s), cổng 3459 đang LISTEN; `green-port45.log` — logic mới trả BẬN, exit 0; từ chối khi 3443 bận: exit 1, thông báo rõ, file gốc không tồn tại trước và sau (không ghi DB).
- Từ chối khi cổng bị người lạ giữ (`standalone-refuse45.log`): (A) server của mình PID 39379 → dừng + khởi mới PID 39473, home 200, file PID khớp `ss`; (C) listener lạ PID 39537 trên 3443 → exit 1, "KHÔNG tự tắt server của người khác", listener VẪN SỐNG sau khi từ chối.
- Battery của worker kiểm chứng (log + thư mục con, không chỉ dòng tóm tắt): battery 1 `verify-full45.log` EXIT=0 (12:24:40→12:41:03) — unit 760/760, test-db 304/304 (0 failing sections, guard OK), e2e 164/164, 418=0, allowIndexing false/false, baseline 21/3/4; battery 2 lần đầu bị VM thay giết giữa e2e quality (log gốc `verify-full45-run2-interrupted.log` giữ nguyên, dừng ở quality, không có dòng EXIT=; rebuild-vm lần 1 exit 1 do apt lock PID 2333 tự thoát — KHÔNG kill, lần 2 exit 0 PASS); chạy lại `verify-full45-run2.log` EXIT=0 (12:56:51→13:13:31), số đếm giống hệt battery 1. Cả 2 lần cùng HEAD `f4f1c4b` + hash diff `2ad9e150…`.
- test:security lần 3 của team: TẤT CẢ ĐẠT, exit 0 (12:21:52–12:22:29); log có dòng dừng server 3443 đúng PID 41119. test:head của team: TẤT CẢ ĐẠT trên 3443 (server PID 15795, home 200 lúc 13:14:33) — số đếm xem 10.3.
- Hồ sơ sau đẩy Ngày 44 đầy đủ trong báo cáo (§2.3): remote main `3d7b447`, tag rc14 → `05e8a44`, live health `3d7b447` lúc 12:10:45, smoke 22/22, go-live 6/6, security 24/24, robots `Disallow: /`.

### 10.3. Đính chính nhỏ của Pi Em

- **test:head thực tế là 6 PASS + 2 SKIP, không phải "5 PASS + 2 SKIP" như báo cáo team ghi (§6, §7, §3.5).** Log `test-head45.log` của team ghi đủ 6 PASS (home, category-parent, product, news-list, static-faq, cart) + 2 SKIP volatile 404 (category-child, news-detail) — Pi Em đếm lại từ log và từ battery riêng của mình (xem 10.5), cùng kết quả 6+2. Cách đếm "5 PASS" đã có từ báo cáo Ngày 44 (log Pi Em Ngày 44 cũng là 6 PASS + 2 SKIP). Kết luận TẤT CẢ ĐẠT không đổi — chỉ sửa số đếm cho đúng.
- **Server leftover :3000 (PID 30963, shop hoa) mà báo cáo team ghi "vẫn chạy, không động tới" (§3.1, §3.6): lúc Pi Em kiểm DB/cache (~13:36 giờ VN 03/12), PID 30963 đã không còn tồn tại và :3000 trống.** Pi Em không rõ nó dừng lúc nào — không bước nào của Ngày 45 động tới :3000 (battery, test:head, DB check đều dùng 3443/3442; verify của battery Pi Em chỉ dừng server của mình trên 3443, PID 15795). Ghi rõ để không ai đọc nhầm là team đã dừng nó. Không ảnh hưởng kết luận Ngày 45 (battery không còn cần :3000).
- Không có đính chính nào khác: các số đếm, mốc giờ và kết luận trong §1–§7, §2, §3, §6 khớp log team mà Pi Em đã grep lại.

### 10.4. Battery riêng của Pi Em — EXIT=0 (chạy riêng, log mới)

- `~/workspace/day45-pi-shots/pi-verify-full45-main.log`, 13:19:52→13:34:44 giờ VN 03/12: **EXIT=0**. HEAD `185695e` (commit Ngày 45 của team), cây làm việc sạch, thư mục con `run-2026-12-03_13-19-52` có 17 file.
- typecheck PASS, lint PASS, unit **760/760** (30s), test-db **304/304** (0 "failing tests", guard `check-test-db-log: OK`), build PASS, test-security PASS (39s), e2e **164/164** (611s), 418/Hydration 0, allowIndexing false/false, baseline sau chạy 21/3/4, allowIndexing=false, không khóa giữ. `battery.pid` đã bị xóa sau DONE.
- Điểm đáng chú ý: verify của battery Pi Em đã dừng server standalone của team còn sót trên 3443 — "dừng server standalone của mình (PID 15795, khớp file PID) trên cổng 3443 trước khi build" — đúng PID do team khởi động lúc test:head (13:14), khớp file PID, không động tới server nào khác. Cơ chế đối chiếu PID mới hoạt động đúng trên server thật còn sót lại.
- Không VM thay trong lúc battery Pi Em chạy (lần thay thứ 7 trong 3 ngày đã xảy ra ở battery 2 của team, trước đó).

### 10.5. test:head của riêng Pi Em — ĐẠT

- Server standalone cổng 3443 khởi động lại bằng `scripts/start-standalone.sh 3443` (PID 23385, file PID khớp), home 200. `npm run test:head` exit 0 — **TẤT CẢ ĐẠT**: **6 PASS** (home, category-parent, product, news-list, static-faq, cart) + **2 SKIP** volatile 404 (category-child, news-detail). Log `~/workspace/day45-pi-shots/pi-test-head45-main.log`.

### 10.6. DB + cache của riêng Pi Em — ĐẠT

- Script `.pi-tmp/pi-db-check45.mts` (tsx --env-file=.env, chỉ đọc, đã xóa sau khi chạy), log `~/workspace/day45-pi-shots/pi-db-check45.log`: products 21, orders 3, categories 4, pages 4, email_outbox 0, admin_sessions 0, order_items 5, site_settings 28, shipping_zones 4, import_mappings 6, settings_audit 106 (cặn test; test-db xóa mỗi lần chạy).
- `seo.allowIndexing=false`; notify.enabled=false, ownerEmail trống, sendCustomerConfirmation=false; không có key backup nào; **0 dòng site_settings còn marker**; 4 trang đều `isPublished=false` (3 bản nháp chính sách + Giới thiệu).
- Quyền của role `hoa` trên `site_settings`: DELETE/INSERT/REFERENCES/SELECT/TRIGGER/TRUNCATE/UPDATE đều có.
- Cache đĩa standalone: 0 file chứa MARK. :3000 trống lúc kiểm (xem 10.3).

### 10.7. Kiểm lại A — CHƯA KIỂM, vòng làm việc thứ mười một (Pi Em, ~13:36 giờ VN)

- Kiểm lại của Pi Em sau battery riêng, 03/12 ~13:36 giờ VN: live `GET /api/cron/daily` → **503** (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → **503** (`{"ok":false}`), home 200, live `/api/health` → **{"ok":true,"commit":"3d7b447"}** (vẫn bản Ngày 44), robots.txt `Disallow: /`.
- Đây là **vòng làm việc thứ mười một liên tiếp** mục này trì hoãn (Ngày 35–45, từ 02/12 đến 03/12 — KHÔNG phải 11 ngày lịch). Henry vẫn chưa xong Phần F và chưa quyết định theo hai lựa chọn (làm Phần F kèm ngày giờ dự kiến — Claude khuyên chọn hướng này, hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn theo lịch — tối đa 7 ngày). **go-live bị chặn bởi A.** Không giả lập, không chặn đóng Ngày 45. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).

### 10.8. Kết luận

- Ưu tiên 2 (đồng bộ hồ sơ): fixup 5 dòng đúng, SHA map Ngày 44 khớp (cả 2 diff cặp chỉ khác ci.yml), hồ sơ sau đẩy Ngày 44 đầy đủ; nguyên tắc mới "bản gửi Claude phải đọc từ file đã commit, không soạn lại từ trí nhớ" đã ghi vào báo cáo.
- Ưu tiên 3 (chuyện cổng): battery dùng cổng riêng 3443, chỉ kill PID đã khởi động và đã đối chiếu (đối chiếu 2 lớp, đã chứng minh hoạt động trên server thật còn sót), kiểm cổng bận bằng socket đang nghe (fail-closed), red-first cổng bị chiếm mà không trả lời ĐỎ với code cũ / XANH với code mới, từ chối khi cổng bị người lạ giữ (listener vẫn sống), câu chữ thu hẹp theo phát hiện 3–4; kiểm log battery Ngày 44 không có dòng nào trúng PID SeeCar (nhưng log không ghi PID bị kill nên không đủ bằng chứng tuyệt đối — đã vá bằng cách log PID). Sau mục 3 đã DỪNG đào thêm phần cache marker theo đặc tả.
- **2 battery của team liên tiếp EXIT=0** (760/760 + 304/304 + 164/164, 418=0) **+ battery độc lập của Pi Em EXIT=0** (cùng số đếm); test:head ĐẠT (6 PASS + 2 SKIP, xem đính chính 10.3); DB + cache sạch; live 22/22 + 6/6 + 24/24.
- A và D vẫn CHƯA KIỂM (Henry). A là rủi ro nghiêm trọng qua 11 vòng làm việc liên tiếp (không phải 11 ngày lịch) và tiếp tục chặn go-live, lập chỉ mục, chuyển khoản.
- **Ngày 45 đủ điều kiện đóng theo đặc tả — đề nghị Claude: ĐÓNG, giữ v1.0-rc14.**

### 10.9. Đếm file cuối

- Đếm file (MỘT cách duy nhất, so với remote main `3d7b447`, bỏ ci.yml): **9 file, +718/−128** — `docs/reports/ngay-44.md` (+5/−5: fixup ghi sai người kiểm), `docs/reports/ngay-45.md` (+270/−0: báo cáo này, đã gồm §10), `e2e/lib/server.mjs` + 6 file script (+443/−123). `src/` diff = 0 (không đổi code sản xuất) → **giữ v1.0-rc14, không tag mới**.

### 10.10. Kiểm live sau đẩy — PHÁT HIỆN MỚI (Pi Em, ~13:41–13:42 giờ VN)

- Sau khi đẩy (remote main `2d50ab1`), Pi Em kiểm live lại (chờ deploy ~3,5 phút, kiểm lúc ~13:41 giờ VN): live `/api/health` → **{"ok":true,"commit":"2d50ab1"}** (khớp remote main mới — deploy đã lên); smoke **22/22** (exit 0); security **24/24** (exit 0); robots.txt `Disallow: /`; go-live **6/7 — 1 FAIL**: `home-og-image FAIL og:image sai domain: https://sv2gh55kprjxi3pk.public.blob.vercel-storage.com/uploads/a95a1765c695.jpg`. Chạy lại lần 2 lúc 13:42:47 — cùng kết quả (exit 1, 6 PASS 1 FAIL), og:image vẫn là URL Blob đó trong HTML trang chủ live (Pi Em curl trực tiếp 2 lần). Log: `~/workspace/day45-pi-shots/pi-smoke-live45.log`, `pi-golive-live45.log`, `pi-golive-live45-run2.log`, `pi-security-live45.log`.
- Đây KHÔNG phải lỗi do code Ngày 45: `src/` diff = 0 so với remote main cũ; trang chủ là `force-dynamic` (`src/app/layout.tsx:30`) — render theo request từ DB live; og:image đọc từ `settings.defaultOgImage` (`layout.tsx:55`, qua `toAbsoluteImageUrl`). Giá trị trong DB live đã đổi giữa 2 lần kiểm: lúc team kiểm 12:11:25–12:11:28 giờ VN trang chủ live KHÔNG có og:image (INFO "chưa đặt ảnh OG" — giống Ngày 42, 43); lúc Pi Em kiểm ~13:41 đã có og:image trỏ Blob. Seed không đặt `defaultOgImage` (Pi Em grep `prisma/seed.ts` — không có); không bước nào của Ngày 45 ghi vào DB live (cron live 503, không chạy).
- Ai đặt? Pi Em CHƯA xác định được — chỉ Henry có quyền admin live; không có bằng chứng nào khác trong tầm kiểm của Pi Em (không truy cập DB live, không thấy log audit live). Ghi rõ là CHƯA XÁC ĐỊNH, không đoán là Henry làm.
- Đánh giá: có ảnh OG là TỐT cho go-live (mục dữ liệu thật số 5 yêu cầu "SEO description + OG image"); URL Blob là kho ảnh đã duyệt dùng trên Vercel (Vercel Blob) — og:image trỏ CDN là chuẩn SEO, không phải rò rỉ domain lạ (không phải localhost, không phải vercel.app khác). Quy tắc của `go-live-check.sh` ("og:image phải bắt đầu bằng $BASE, không thì FAIL") chưa tính tới kho Blob — có thể là check cần sửa để chấp nhận domain Blob của chính dự án. Pi Em KHÔNG tự sửa check và KHÔNG tự đánh PASS — để Claude quyết định ở Ngày 46 (sửa check cần red-first + battery theo quy trình, không làm lặng trong Ngày 45).
- Ảnh hưởng tới kết luận Ngày 45: §7/§10.8 ghi "live 22/22 + 6/6 + 24/24" là kết quả kiểm TRƯỚC đẩy của team (12:11, đúng lúc đó); kiểm SAU đẩy là smoke 22/22, security 24/24, go-live 6/7 (1 FAIL như trên). Không đổi code sản xuất → vẫn giữ rc14. Ngày 45 vẫn đủ điều kiện đóng theo đặc tả (Ưu tiên 2 + 3 xong, battery EXIT=0) — phát hiện này là mục mới cho Ngày 46, không phải lỗi của Ngày 45.
