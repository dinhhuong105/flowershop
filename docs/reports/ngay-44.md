# Báo cáo Ngày 44 — khép hẳn lỗ hổng cache marker (giữ rc14), bảng ánh xạ SHA Ngày 43 + hồ sơ sau đẩy

- Base: remote main `d8d7a59` (sau Ngày 43), local main `0d3d3fd`, tag `v1.0-rc14` trỏ commit `05e8a44`.
- Tag đích: **giữ v1.0-rc14, không tag mới** (Ngày 44 chỉ đổi script/test/docs, không đổi code sản xuất; `git diff d8d7a59 -- src/` rỗng — xem cuối báo cáo).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM qua 10 vòng làm việc liên tiếp (Ngày 35–44, từ 02/12 đến 03/12 — KHÔNG phải 10 ngày lịch, xem đính chính dưới đây) vì Henry chưa xong Phần F và chưa quyết định (xem mục A). Production hiện chưa có bản sao lưu nào chạy được. Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ mười liên tiếp (Henry) — "chưa quyết định"

- **Đính chính cách đếm "ngày" (Claude, Ngày 43):** "ngày thứ chín" ở các báo cáo trước là **9 vòng làm việc liên tiếp** (Ngày 35–43, từ 02/12 đến 03/12), không phải 9 ngày lịch. Sang Ngày 44, A là **vòng làm việc thứ mười liên tiếp CHƯA KIỂM (Ngày 35–44)**. Mọi hạn ngày (ví dụ hạn 7 ngày khi chấp nhận rủi ro) tính theo **ngày lịch**, không theo "Ngày N".
- Kiểm đầu phiên 03/12 10:20:47 giờ VN (Ai Đìa/Đì Zai, log `~/workspace/day44-shots/a-check44.log`): live `GET /api/cron/daily` → **503** (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → **503** (`{"ok":false}`), home 200, live `/api/health` → **{"ok":true,"commit":"d8d7a59"}** (khớp remote main d8d7a59).
- Kiểm lại cuối phiên 03/12 10:22:19 giờ VN (Ai Đìa/Đì Zai, cùng log): live `GET /api/cron/daily` → **503** (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → **503** (`{"ok":false}`), home 200, live `/api/health` → **{"ok":true,"commit":"d8d7a59"}** — khớp mốc 10:20:47, A vẫn CHƯA KIỂM.
- Kiểm lại của worker kiểm chứng của coordinator sau battery 03/12 ~11:33 giờ VN: live `GET /api/cron/daily` → **503**, `/api/health/backup` → **{"ok":false}**, home 200, live `/api/health` → **{"ok":true,"commit":"d8d7a59"}** (vẫn bản Ngày 43) — khớp hai mốc trên.
- Đây là **vòng làm việc thứ mười liên tiếp** mục này trì hoãn (Ngày 35, 36, 37, 38, 39, 40, 41, 42, 43, 44). Henry chưa trả lời về hai lựa chọn của đặc tả Ngày 44 — (1) làm Phần F kèm ngày giờ dự kiến (Claude khuyên chọn hướng này), hoặc (2) chấp nhận rủi ro bằng văn bản, hạn tối đa 7 ngày theo lịch — ghi rõ **"chưa quyết định"**, không coi im lặng là chấp nhận rủi ro (theo đặc tả). Lựa chọn (2) chỉ ghi nhận rủi ro, không biến A thành ĐÃ KIỂM. **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 44. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Vì A chưa xong nên **không chạy được** `restore-drill.sh` với bản live đầu tiên (chưa có bản live nào) — đây là kết quả kiểm thứ ba theo đặc tả, không phải thiếu sót của team.
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37). Nếu Henry chọn chấp nhận rủi ro bằng văn bản thì ghi nguyên văn lựa chọn + ngày hết hạn theo lịch vào báo cáo ngày đó.

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### Ưu tiên 2. Khép hẳn lỗ hổng cache marker — ĐÃ KIỂM

- **Bối cảnh môi trường:** VM bị thay lần thứ 6 trong 3 ngày, đúng giữa lúc worker kiểm chứng của coordinator chạy battery 1 (10:50:22 giờ VN 03/12): runtime restart giết battery giữa test-db (xem mục 6); dựng lại bằng `bash scripts/rebuild-vm.sh` — lần 1 exit 1 do apt lock bị tiến trình `apt-get update` PID 820 của runtime replay giữ (khi kiểm lại thì PID 820 đã tự hết — KHÔNG kill gì; log `~/workspace/day44-shots/rebuild-vm44.log`); chạy lại lần 2 **exit 0, tự kiểm PASS, baseline đúng** (log `~/workspace/day44-shots/rebuild-vm44b.log`). Không thay VM thêm trong lúc chạy battery sau đó.
- **3 điểm hở Claude nêu (đọc code Ngày 43, chưa chạy tái hiện):** (1) Sai thứ tự — stopServer → clearStandaloneCache() → restore(): lúc xóa cache DB vẫn còn marker, request tới :3000 giữa hai bước có thể ghi marker lại vào cache đĩa, sau restore không còn lần xóa nào. (2) Cache trong bộ nhớ — :3000 đã đọc marker thì xóa thư mục đĩa chưa chắc làm tiến trình bỏ bản đang giữ, câu "xóa cache làm :3000 render lại từ DB" chưa có bằng chứng. (3) Đường lỗi — main().catch gọi restore() mà không xóa cache; chế độ restore thủ công nếu restore() throw thì không tới bước xóa.
- **Sửa (diff 2 file, `git diff d8d7a59 -- src/` rỗng):**
  - `scripts/check-no-internal-settings.ts` (+72/−33): xóa cache chuyển xuống **SAU `restore()`, trong `finally` lồng** ở cả 3 đường — chế độ thường (finally ngoài), chế độ `restore` thủ công (`try/finally`), nhánh `main().catch` (`try/catch/finally`); bỏ lần xóa cũ ngay sau `stopServer` (trước restore). `server3000Up()` từ cảnh báo → **từ chối cứng**: :3000 còn sống thì in `TỪ CHỐI CHẠY` + exit 1 **trước mọi thao tác DB/cache**, áp cho cả 2 chế độ, không tự tắt. Comment đầu file ghi rõ thứ tự mới, hành vi từ chối, và giới hạn còn lại (điểm 2 — xem dưới).
  - `scripts/test-security.mjs` (+54/−14): thêm helper `pidOn3000()` / `stopServer3000()` (PID chính xác từ `ss`, chờ tối đa 5s); khối dừng cuối dùng lại helper này. Chỉ đổi phần quanh bước kiểm, không đổi gì khác.
  - Thiết kế dừng :3000 trong test-security.mjs: thứ tự các bước sau đó là kiểm động → quét live → head-snapshot (đều **cần** :3000) → **dừng :3000 nếu `startedByUs`** → kiểm không lộ settings → kết thúc. **Không bước nào sau bước kiểm còn cần :3000 nên không khởi động lại**; khối dừng cuối giữ làm lưới an toàn (no-op nếu đã dừng). Nếu :3000 do người khác bật → **không tự tắt**, chỉ in cảnh báo; script kiểm từ chối → battery FAIL và báo. Nếu dừng thất bại → bước kiểm từ chối → FAIL ở bước đó. `startedByUs` chỉ đúng khi test-security tự khởi động server (kiểm `serverUp()` trước: đã chạy sẵn thì `startedByUs=false`) — nên không có nguy cơ kill nhầm server của người khác. Đã kiểm chứng: cả 2 battery của worker kiểm chứng của coordinator đều in "dừng server :3000 trước bước kiểm không lộ settings (Ngày 44)" rồi bước kiểm OK.
- **Red-first điểm 1 (thứ tự xóa cache) — ĐỎ với code cũ, XANH với code mới, nhưng chỉ ở cửa đĩa và chỉ khi bộ nhớ :3000 lạnh trong cửa sổ.** Tái hiện bằng harness mô phỏng đúng trình tự script (seed MARK44 → server riêng render 3 trang → dừng → chèn đúng 1 request tới :3000 lạnh) — log `~/workspace/day44-shots/red-cache44.log` (code cũ) và `green-cache44.log` (code mới):
  - Code cũ: A1 cache đĩa còn MARK44 — **ĐỎ** (1 file); A2 :3000 phục vụ marker sau restore — **ĐỎ** (/ và /cart); A3 DB còn MARK44 — sạch (0/16) cả hai.
  - Code mới: A1 — **XANH** (0 file); A2 — vẫn **ĐỎ** (/ và /cart — do bộ nhớ, xem điểm 2); A3 — sạch (0/16).
  - Chạy thêm §R1 (script THẬT code cũ + :3000 **ấm với gốc** + vòng lặp request 50ms suốt lúc chạy) → **không đỏ được**: 0 file MARK42 trên đĩa, HTML không còn MARK42, script PASS exit 0. Request trong cửa sổ được phục vụ từ bộ nhớ (giá trị gốc), không đọc DB marker, không ghi lại đĩa. **Điểm 1 KHÔNG rút, nhưng được thu hẹp có bằng chứng:** cửa sổ thứ tự chỉ cắn khi bộ nhớ :3000 **lạnh** trong cửa sổ (vd :3000 vừa khởi lại giữa chừng). Cách khép hẳn là (b) dừng :3000 + từ chối khi còn sống — không còn cửa sổ nào.
- **Điểm 2 — thực nghiệm, không suy luận: ĐÃ CÓ BẰNG CHỨNG, ĐÚNG** (log `~/workspace/day44-shots/memcache44.log`). :3000 tươi đọc marker (HTML có đủ 5 marker công khai, 0 marker nội bộ, 120787 byte) → `rm -rf` cache đĩa trong lúc chạy → GET / **vẫn phục vụ đủ 5 marker, cùng đúng 120787 byte, thư mục cache thậm chí không được tạo lại** (phục vụ thuần từ bộ nhớ). Khôi phục DB về gốc (0/16 MARK44) + xóa đĩa lần nữa → **vẫn phục vụ marker**. Chỉ restart tiến trình mới hết marker (đối chứng: 117388 byte, 0 marker). Khớp code Next 15.5.29 đã cài: `FileSystemCache.get()` kiểm tra `memoryCache` trước rồi mới đọc đĩa, `set()` ghi cả vào bộ nhớ, `cacheMaxMemorySize` mặc định 50 MB. **Kết luận: câu "xóa cache làm :3000 render lại từ DB" là SAI với server đang chạy — xóa đĩa không đủ; chỉ dừng tiến trình mới hết.** Đây chính là lý do A2 ở trên vẫn đỏ với code mới khi :3000 còn chạy, và là lý do (b) từ chối cứng là cách khép hẳn.
- **Điểm 3 — vá cả hai đường lỗi: XANH cả hai** (log `~/workspace/day44-shots/point3-44.log`). Ép `restore()` throw bằng REVOKE SELECT (như Ngày 43 dùng REVOKE ghi), gieo sentinel vào cache đĩa trước mỗi lần chạy:
  - **Đường 1 — `restore` thủ công:** REVOKE SELECT `site_settings` → exit 1 với 42501, log có 2 lần "đã xóa cache đĩa", sentinel **ĐÃ MẤT**, file gốc **CÒN** (giữ để chạy lại). XANH.
  - **Đường 2 — `main().catch`:** REVOKE SELECT `site_settings` + `products` → product lookup throw 42501 → "lỗi không lường trước" → "đã xóa cache đĩa" có trong log, sentinel **ĐÃ MẤT**, file gốc **CÒN**. XANH. (Lần chạy đầu của đường 2 bị ô nhiễm do server lạ chiếm :3000 nên script từ chối trước khi tới catch — kết luận ĐỎ lúc đó đã rút lại trong log, chạy lại hợp lệ lúc :3000 trống lúc 10:46:50 giờ VN.)
  - Sau mỗi đường: GRANT lại đủ quyền, restore qua script 16/16, file gốc đã xóa, DB khớp gốc 16/16.
- Tét Tơ kiểm độc lập sau sửa: `tsc --noEmit` exit 0 (log `typecheck44.log`); `eslint scripts/check-no-internal-settings.ts scripts/test-security.mjs` exit 0 (log `lint44.log`); phép kiểm HTTP chạy độc lập **PASS, exit 0** — log ghi rõ "restore: 16/16" xuất hiện **trước** "đã xóa cache đĩa" (log `green-regress44.log`); từ chối khi :3000 chạy: exit 1, thông báo rõ, **không ghi DB** (0 MARK42, không có file gốc) — trong `green-cache44.log` §G2; `npm run test:security` đầy đủ **2 lần liên tiếp TẤT CẢ ĐẠT, exit 0** (log `test-security44.log`, `test-security44-run2.log`).
- **Giới hạn còn lại + phát hiện cần báo (ghi rõ, không giấu):**
  1. Thứ tự mới chỉ khép cửa đĩa. Với server :3000 đang chạy mà bộ nhớ đã giữ marker, HTML vẫn phục vụ marker sau restore + xóa đĩa (A2 ở trên). Chỉ dừng tiến trình + từ chối mới khép hẳn — đã làm ở (b).
  2. **Xung đột cổng :3000 với dự án SeeCar Auto (phát hiện trong lúc làm):** lúc 10:32 giờ VN, server Next 14.2.5 tại `~/workspace/seecarauto/frontend` (`next start --port 3000`, PID 48939 → 50765 → 53297, restart nhiều lần) chiếm :3000, làm ô nhiễm lần chạy đầu của đường 2 và chặn battery một thời gian; nó tự dừng lúc ~10:46:39 rồi khởi lại sau đó. Team **không tự tắt** nó. Hệ quả cho vận hành: nếu SeeCar giữ :3000 lúc battery chạy, các bước live sẽ chạy nhầm sang app SeeCar và bước kiểm sẽ từ chối → battery FAIL (đúng thiết kế: dừng lại và báo, nhưng coordinator ghi nhận để chẩn đoán khi thấy FAIL).
  3. `server3000Up()` từ chối với **bất kỳ** server nào trên :3000, kể cả server dự án khác không chia sẻ cache — thận trọng nhưng đúng với đặc tả.
  4. Ghi chú nhỏ: 3 script thực nghiệm từng in lỗi `$(pid3000:-...)` (sai cú pháp hiển thị PID) — chỉ ảnh hưởng dòng in PID, đã đính chính trong log; các bước/kết luận không bị ảnh hưởng (đã kiểm lại trạng thái cuối riêng).

### 6. Battery — 2 lần liên tiếp EXIT=0 — ĐÃ KIỂM

- Tiêu chí đóng (đổi script/test/docs → giữ rc14, cần 2 battery): cả 2 lần đều EXIT=0, chạy liên tiếp trên cùng cây làm việc (HEAD `0d3d3fd`, có thay đổi chưa commit: 2 file script + bản nháp báo cáo này — đầu log ghi đúng HEAD + cây làm việc + hash diff, truy vết Ngày 40-5 hoạt động đúng).
- **Battery 1 (worker kiểm chứng của coordinator — đính chính ở §10.4) — lần đầu bị VM thay giết, chạy lại từ đầu:** lần đầu bắt đầu 10:50:22 giờ VN, chết giữa test-db khi VM bị thay (runtime restart) — `battery-status.sh` báo đúng **PROCESS DEAD** (PID 57071 đã chết, log đứng 6 phút ở bước test-db; log cũ `pi-verify-full44.log` đã bị ghi đè khi chạy lại — lần chết này được ghi lại ở đây, không giấu). Dựng lại VM bằng `rebuild-vm.sh` (lần 1 exit 1 do apt lock PID 820 của runtime replay — PID 820 đã tự hết khi kiểm lại, KHÔNG kill; lần 2 exit 0 PASS — xem Ưu tiên 2). Chạy lại từ đầu (`pi-verify-full44.log`, 11:00:58→11:16:23 giờ VN): **EXIT=0** — typecheck PASS, lint PASS, unit 760/760, test-db 304/304 (0 failing sections, `check-test-db-log: OK`), build PASS, test-security PASS (gồm dòng "dừng server :3000 trước bước kiểm không lộ settings (Ngày 44)" + bước kiểm OK), e2e 164/164 (shop 31 + checkout 16 + admin 50 + totp 13 + quality 54), 418/Hydration 0, SERVER DIED 0, allowIndexing false/false. Poll 4 lần trong cùng lượt làm việc: #1 11:06:01 RUNNING (e2e shop, log đứng 2s), #2 11:11:02 RUNNING (e2e totp, log đứng 48s), #3 11:14:04 RUNNING (e2e quality, log đứng 57s), #4 11:17:xx DONE EXIT=0 (kết thúc thật 11:16:23).
- **Battery 2 (worker kiểm chứng của coordinator)** (`pi-verify-full44-run2.log`, 11:17:11→11:31:55 giờ VN): **EXIT=0** — typecheck PASS, lint PASS, unit 760/760, test-db 304/304 (0 failing sections, `check-test-db-log: OK`), build PASS, test-security PASS (gồm dòng dừng :3000 + bước kiểm OK), e2e 164/164 (31+16+50+13+54), 418/Hydration 0, SERVER DIED 0, allowIndexing false/false. Poll 4 lần trong cùng lượt làm việc: #1 11:22:16 RUNNING (e2e shop, log đứng 2s), #2 11:27:19 RUNNING (e2e quality, log đứng 2s), #3 11:30:22 RUNNING (e2e quality, log đứng 5s), #4 11:33:xx DONE EXIT=0 (kết thúc thật 11:31:55).
- Cả 2 lần đạt: guard "check-test-db-log: OK" chạy mỗi lần; `allowIndexing` trước/sau test-db đều `false`/`false`; mỗi thư mục con có đúng 1 file e2e + log server từng suite + 5 health log; `battery.pid` đã bị xóa sau DONE; baseline sau chạy 21/3/4, allowIndexing=false, không khóa giữ. Không thay VM thêm trong lúc chạy 2 battery này.

### 7. Kiểm sau cùng — ĐÃ KIỂM

- `npm run test:head` exit 0 — **TẤT CẢ ĐẠT** (server standalone :3000 khởi động lại bằng `scripts/start-standalone.sh 3000`, trang chủ 200; 5 PASS + 2 SKIP volatile 404: category-child, news-detail — giống Ngày 37–43). Log `~/workspace/day44-shots/pi-test-head44.log`.
- Live (code d8d7a59 — Ngày 44 không đổi code sản xuất nên live vẫn là bản Ngày 43): smoke 22/22, go-live 6/6, security 24/24; lập chỉ mục TẮT (robots.txt chặn toàn bộ); chuyển khoản TẮT. Log `smoke-live44.log`, `golive-live44.log`, `security-live44.log` (chạy lại trực tiếp Ngày 44, 10:21 giờ VN).

### Ưu tiên 3. Ghi hồ sơ — ĐÃ KIỂM

#### 3.1. Bảng ánh xạ SHA Ngày 43 (local → remote)

| Local | Remote | Nội dung |
|---|---|---|
| `46a5edd` | `dad8330` | Báo cáo + script Ngày 43 |
| `0d3d3fd` | `d8d7a59` | §10 kiểm độc lập Ngày 43 |

- Cả 2 commit remote đã có sẵn local sau `git fetch origin` (kiểm `git cat-file -t` cả 4 đều là `commit`); remote main `d8d7a59bdf2239ec45aead56dfc8685e92fd6293`.
- Tiêu đề 2 cặp commit giống nhau từng cặp (xem log `~/workspace/day44-shots/sha-map44.log`, kiểm lúc ~10:20 giờ VN 03/12).
- Diff `46a5edd` ↔ `dad8330` và `0d3d3fd` ↔ `d8d7a59`: mỗi cặp **chỉ khác `.github/workflows/ci.yml` — 1 file, 256 deletions** (xóa toàn bộ file ở phía remote, y hệt Ngày 42). Hai diff giống hệt nhau. Không có khác biệt nào thêm.
- Remote main hiện KHÔNG có `.github/workflows/ci.yml` (chỉ còn `docs/ci/ci.yml.txt`) — kiểm bằng `git ls-tree -r origin/main`: thư mục `.github/workflows/` rỗng, `.github/` chỉ còn `dependabot.yml`, `docs/ci/` chỉ còn `ci.yml.txt`. CI không chạy trên remote; Henry dán lại qua GitHub web sẽ thêm mới toàn bộ file.
- Ghi chú thêm: `docs/ci/ci.yml.txt` không phải bản sao y hệt file ci.yml đã xóa — nó dài 262 dòng so với 256 dòng, khác đúng 6 dòng đầu là hướng dẫn dán (3 bước qua GitHub web, không cần token), phần còn lại giống hệt file ci.yml cũ. Nội dung CI để dán vẫn nguyên vẹn.

#### 3.2. Hồ sơ sau đẩy Ngày 43 — ĐÃ KIỂM

- Remote main `d8d7a59`, tag `v1.0-rc14` trỏ commit `05e8a44` (kiểm local + `git ls-remote origin refs/tags/v1.0-rc14` → tag object `7cdbaa79df01f67bb6347e2b3a0fc85f9f51976d` trỏ `05e8a44`) — **không tag mới**, vì Ngày 43 chỉ đổi test/script/docs.
- Live `/api/health` trả `{"ok":true,"commit":"d8d7a59"}` khớp remote main (kiểm trực tiếp bằng curl 03/12 10:20:56 giờ VN, Ai Đìa/Đì Zai, log `~/workspace/day44-shots/a-check44.log`).
- Live-check sau đẩy (chạy lại trực tiếp Ngày 44, base `https://flowershop-steel.vercel.app`): home 200, **smoke 22/22, go-live 6/6, security 24/24**, `robots.txt` trả `Disallow: /` (lập chỉ mục vẫn TẮT — kiểm trực tiếp 03/12 10:20:56 giờ VN: `User-Agent: *`, `Disallow: /`, kèm dòng `Sitemap: https://flowershop-steel.vercel.app/sitemap.xml`). Log: `~/workspace/day44-shots/smoke-live44.log` (10:21:05–10:21:21 giờ VN, PASS 22 FAIL 0, EXIT=0), `golive-live44.log` (10:21:21–10:21:24 giờ VN, PASS 6 FAIL 0, EXIT=0), `security-live44.log` (10:21:24–10:21:39 giờ VN, 24 PASS 0 FAIL, EXIT=0). Kết quả khớp hồ sơ sau đẩy Ngày 43 đã ghi — không thay đổi.
- A vẫn CHƯA KIỂM ở vòng làm việc thứ mười lúc đẩy Ngày 43 (cron 503, health/backup `{"ok":false}`); sang Ngày 44 vẫn là vòng thứ mười (xem mục Trạng thái A).

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, vòng làm việc thứ mười liên tiếp (Henry)

- Xem đầu báo cáo: cron 503 (`{"ok":false,"error":"missing-secret-env"}`), health/backup `{"ok":false}` (HTTP 503) cả đầu phiên (10:20:47) lẫn kiểm lại (10:22:19) và kiểm lại của worker kiểm chứng của coordinator sau battery (~11:33), home 200. Henry vẫn chưa xong Phần F và chưa quyết định theo hai lựa chọn (làm Phần F kèm ngày giờ dự kiến — Claude khuyên chọn hướng này, hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn theo lịch — tối đa 7 ngày theo lưu ý của Claude).
- Đây là **vòng làm việc thứ mười liên tiếp** mục này trì hoãn (Ngày 35–44, từ 02/12 đến 03/12 — KHÔNG phải 10 ngày lịch). **Rủi ro nghiêm trọng — production không có bản sao lưu nào chạy được, chưa từng diễn tập khôi phục từ bản live.** **go-live bị chặn bởi A.** Không giả lập, không chặn đóng Ngày 44. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37).

### D. Việc của Henry — CHƯA KIỂM

- **A — Phần F:** làm Phần F với ngày giờ cụ thể (Claude khuyên), hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn theo lịch, tối đa 7 ngày. Tới kiểm lại của worker kiểm chứng của coordinator sau battery (03/12 ~11:33 giờ VN): **chưa quyết định**. Người chịu trách nhiệm: **Henry**.
- **Repo công khai hay riêng tư:** quyết định repo `dinhhuong105/flowershop` công khai hay riêng tư. Theo đặc tả Ngày 44, Claude vừa clone ẩn danh được lần nữa — repo vẫn đang công khai. Các báo cáo trong repo nói rõ production chưa có bản sao lưu. Nếu không chủ ý công khai, nên chuyển sang riêng tư sớm. Người chịu trách nhiệm: **Henry**.
- **10 trường nội bộ:** Henry xem trong 10 trường nội bộ, trường nào đã có giá trị thật trước rc14 — chỉ ghi tên + có/không, team KHÔNG tự tra giá trị thật trong DB live. Người chịu trách nhiệm: **Henry**.
- **npm audit:** chạy `npm audit --omit=dev` ở máy có mạng và dán kết quả (VM bị proxy chặn 403). Nếu có high/critical thì thành mục riêng (báo lại Pi Em để quyết định có cần sửa code/tag rc15 không). Người chịu trách nhiệm: **Henry**.
- **Dán ci.yml:** dán `docs/ci/ci.yml.txt` qua GitHub web vào `.github/workflows/ci.yml` rồi xem CI lần đầu xanh hay đỏ (hướng dẫn 3 bước ở đầu file). Lưu ý: remote main hiện KHÔNG có file này (xem mục 3.1) — dán lại sẽ thêm mới toàn bộ file. Người chịu trách nhiệm: **Henry**.
- **Mật khẩu DB local:** xác nhận mật khẩu DB local "không dùng lại ở Vercel hay nơi khác" hoặc quyết định xoay (verdict Ngày 36). Người chịu trách nhiệm: **Henry**.

### Các mục khác chưa kiểm

- Flake 2 (restore 42501): chỉ theo dõi — giữ nguyên trạng thái từ Ngày 43 (2 battery Ngày 43 đều không tái hiện, test-db 304/304 cả 2 lần, 0 failing sections). Không đào thêm khi chưa có tái hiện.
- Flake "server e2e chết giữa suite": vẫn mở (2 battery Ngày 43 đều không có sự kiện server chết giữa suite trong log — theo dõi tiếp bằng harness chẩn đoán, không retry ngầm).
- Hydration #418: đếm trong log e2e — Ngày 43 đều 0; tiếp tục đếm, chưa phải lỗi chặn.
- CI trên remote chưa từng xanh (cần Henry dán ci.yml) — rủi ro đứng. Remote main hiện không có file ci.yml (xem mục 3.1).
- Nhánh `FAIL-failing-sections` của proof-loop38.sh chưa được kiểm thực nghiệm bằng log test-db fail thật (từ Ngày 40, không thuộc phạm vi Ngày 44).

## §7. Đếm file Ngày 44 + kết luận

- Đếm file (MỘT cách duy nhất, so với remote main `d8d7a59`, bỏ ci.yml): **2 file script + báo cáo này** — `scripts/check-no-internal-settings.ts` (+72/−33: xóa cache sau restore trong finally + từ chối cứng khi :3000 còn sống), `scripts/test-security.mjs` (+54/−14: helper dừng :3000 + dừng trước bước kiểm), `docs/reports/ngay-44.md` (mới: báo cáo này — số dòng và số đếm cuối tính lại sau khi Pi Em viết xong §10, xem §10). `src/` diff = 0 (không đổi code sản xuất).
- Chỉ đổi script/test/docs, không đổi code sản xuất → **giữ v1.0-rc14, không tag mới**.
- Kết luận: lỗ hổng cache marker đã khép hẳn theo đặc tả (thứ tự xóa cache sau restore trong finally ở cả 3 đường; test-security.mjs dừng :3000 trước bước kiểm + script từ chối chạy nếu :3000 còn sống — không tự tắt server người khác; red-first điểm 1: code cũ ĐỎ ở cửa đĩa khi bộ nhớ lạnh, code mới XANH, và R1 chứng minh cửa sổ chỉ cắn khi bộ nhớ lạnh nên điểm 1 KHÔNG rút mà thu hẹp có bằng chứng; điểm 2 đã có bằng chứng thực nghiệm — xóa cache đĩa KHÔNG làm server đang chạy render lại từ DB, chỉ dừng tiến trình mới hết; điểm 3 XANH cả hai đường lỗi); test:security chạy lại 2 lần TẤT CẢ ĐẠT; **2 battery liên tiếp EXIT=0 (760/760 + 304/304 + 164/164, 418=0, SERVER DIED 0)** — battery 1 lần đầu bị VM thay giết giữa test-db (PROCESS DEAD, đã dựng lại VM và chạy lại từ đầu, không giấu); test:head ĐẠT; live 22/22 + 6/6 + 24/24; bảng ánh xạ SHA Ngày 43 khớp (cả hai diff cặp chỉ khác ci.yml — remote xóa toàn bộ file, cần Henry dán lại); hồ sơ sau đẩy Ngày 43 đầy đủ (remote main `d8d7a59`, tag rc14 trỏ `05e8a44` không tag mới, live health khớp `d8d7a59`, live-check 22/22 + 6/6 + 24/24, robots `Disallow: /`); A và D vẫn CHƯA KIỂM (Henry), A là rủi ro nghiêm trọng qua 10 vòng làm việc liên tiếp (không phải 10 ngày lịch).

## §10. Kiểm độc lập của Pi Em (03/12 ~11:36–11:55 giờ VN)

- **Ghi chú về §10 cũ:** bản §10 trong commit `c326bb2` do worker kiểm chứng của coordinator viết, không phải Pi Em (main agent) — cùng loại lỗi ghi sai người kiểm như §10.4 Ngày 42 mà Pi Em đã đính chính ở Ngày 43. Pi Em viết lại §10 này sau khi kiểm độc lập bằng battery riêng + test:head riêng + DB/cache riêng. Các kết luận của worker về log team được Pi Em kiểm lại từng mục (xem 10.2); chỉ những gì Pi Em tự kiểm mới ghi là của Pi Em.

### 10.1. Đọc code — ĐẠT

- `scripts/check-no-internal-settings.ts` (+72/−33 so với d8d7a59): từ chối cứng ở đầu `main()` khi :3000 còn sống (exit 1, trước mọi thao tác DB/cache, áp cho cả 2 chế độ, không tự tắt); chế độ `restore` thủ công: `try/finally` với `clearStandaloneCache()` trong finally; chế độ thường: bỏ lần xóa cũ sau `stopServer`, thêm `clearStandaloneCache()` trong finally lồng sau `restore()`; nhánh `main().catch`: `restore()` trong try, `clearStandaloneCache()` trong finally. Comment đầu file ghi rõ thứ tự mới, hành vi từ chối, và giới hạn còn lại (điểm 2 — xóa đĩa không làm server đang chạy render lại từ DB). `restore()` giữ nguyên logic Ngày 43 (chỉ xóa file gốc khi khớp hết + không lỗi ghi) — diff Ngày 44 không chạm `restore()`.
- `scripts/test-security.mjs` (+54/−14): helper `pidOn3000()` / `stopServer3000()` (PID chính xác từ `ss`, chờ tối đa 5s); dừng :3000 trước bước kiểm khi `startedByUs`, không khởi động lại (không bước nào sau cần :3000); khối dừng cuối dùng lại helper làm lưới an toàn. `startedByUs` chỉ đúng khi test-security tự khởi động server (kiểm `serverUp()` trước — đã chạy sẵn thì `startedByUs=false`) nên không có nguy cơ kill nhầm server của người khác (vd SeeCar).
- `git diff d8d7a59 -- src/` = rỗng (kiểm lại) — không đổi code sản xuất → giữ rc14.

### 10.2. Kiểm log của team — ĐẠT (Pi Em tự grep lại từng log)

- Red-first điểm 1: `red-cache44.log` — code cũ A1 ĐỎ (1 file cache còn MARK44) + A2 ĐỎ (/ và /cart phục vụ marker sau restore), A3 sạch 0/16; `green-cache44.log` — code mới A1 XANH (0 file), A2 vẫn ĐỎ do bộ nhớ, A3 sạch; §G2 từ chối khi :3000 chạy: exit 1, thông báo rõ, không ghi DB (0 MARK42, không có file gốc). §R1 (script thật code cũ + :3000 ấm với gốc + vòng lặp request 50ms) không đỏ được (0 file MARK42, HTML không còn MARK42, PASS exit 0) — điểm 1 KHÔNG rút mà thu hẹp có bằng chứng (chỉ cắn khi bộ nhớ :3000 lạnh trong cửa sổ), đúng như báo cáo.
- Điểm 2: `memcache44.log` — :3000 tươi đọc marker (5 marker công khai, 0 nội bộ, 120787 byte) → `rm -rf` cache đĩa trong lúc chạy → GET / vẫn đủ 5 marker, cùng 120787 byte, thư mục cache thậm chí không được tạo lại; khôi phục DB về gốc + xóa đĩa lần nữa → vẫn phục vụ marker; chỉ restart mới hết (117388 byte, 0 marker). Khớp code Next 15.5.29 (memoryCache trước, `set()` ghi cả bộ nhớ, `cacheMaxMemorySize` mặc định 50 MB). Bằng chứng thực nghiệm đầy đủ.
- Điểm 3: `point3-44.log` — đường 1 XANH (sentinel ĐÃ MẤT, file gốc CÒN, exit 1 với 42501); đường 2 lần đầu bị ô nhiễm do server lạ chiếm :3000 nên script từ chối trước khi tới catch — kết luận ĐỎ lúc đó đã rút lại trong log, chạy lại hợp lệ lúc 10:46:50 XANH (sentinel ĐÃ MẤT, file CÒN, exit 1, DB khớp gốc 16/16). Sau mỗi đường GRANT lại đủ quyền, restore 16/16, file đã xóa.
- `test-security44.log` + `test-security44-run2.log`: cả 2 lần **TẤT CẢ ĐẠT, exit 0**. `typecheck44.log` + `lint44.log`: không lỗi (chỉ warning UNDICI-EHPA có sẵn). `green-regress44.log`: "restore: 16/16" xuất hiện trước "đã xóa cache đĩa", cache 0 file MARK42.
- `a-check44.log` + `sha-map44.log`: A kiểm 2 lần khớp nhau (cron 503, health/backup `{"ok":false}`, home 200, live health `d8d7a59`); SHA map khớp (46a5edd→dad8330, 0d3d3fd→d8d7a59; cả hai diff cặp chỉ khác ci.yml — 256 deletions); hồ sơ sau đẩy Ngày 43 đầy đủ (remote main `d8d7a59`, tag rc14 trỏ `05e8a44`, live health khớp `d8d7a59`, live-check 22/22 + 6/6 + 24/24, robots `Disallow: /`).
- Battery của worker kiểm chứng (`pi-verify-full44.log` + run2): Pi Em kiểm lại từ log + thư mục con — unit 760/760 (`verify-unit.log`), test-db 304/304 (`verify-test-db.log`, 0 failing sections), e2e 164/164 (31+16+50+13+54), EXIT=0 cả 2 lần, 418=0, allowIndexing false/false, baseline đúng. Số đếm khớp báo cáo.

### 10.3. DB + cache kiểm lại độc lập — ĐẠT (có đính chính)

- DB hiện tại (Pi Em tự chạy script `.pi-tmp`, đã xóa sau khi chạy): products 21, orders 3, categories 4; **0 dòng site_settings còn marker**; quyền của role `hoa` trên `site_settings`: INSERT/UPDATE/DELETE/SELECT đều `true`.
- Cache đĩa standalone: **0 file chứa MARK** (grep `.next/standalone/.next/cache/`).
- **Đính chính §10.3 cũ:** §10 cũ ghi "không còn file gốc nào trong `~/workspace/day44-shots/` (markers42/44-originals.json đều không còn)" là **sai** — file `~/workspace/day44-shots/originals44.json` VẪN CÒN. File này do harness thí nghiệm Ngày 44 tự tạo (red/green-cache44, memcache44 restore từ nó), chứa **giá trị gốc** (siteName "Hoa Tươi Demo", bankCode 970405, ...), không chứa marker; DB đã kiểm sạch 0 marker nên đây chỉ là file residue của thí nghiệm, không phải restore dở dang. File gốc thật của script vẫn là `~/workspace/day42-shots/markers42-originals.json` (đường dẫn hardcode, script dòng 84 — tên file gây nhầm, chưa sửa) và file đó hiện không còn (đã xóa sau restore). Các ngày sau trích theo bản đính chính này.

### 10.4. Battery riêng của Pi Em — EXIT=0 (chạy riêng, log mới)

- **Đính chính ghi người kiểm ở §6:** 2 battery trong §6 do **worker kiểm chứng của coordinator** chạy (log `pi-verify-full44.log` + run2 trong `day44-shots`), không phải Pi Em (main agent) — tiêu đề §6 ghi "Battery của Pi Em" là ghi sai người chạy, cùng loại lỗi với §10.4 Ngày 42. Pi Em kiểm lại 2 battery đó từ log (xem 10.2) và chạy battery độc lập riêng dưới đây.
- `pi-verify-full44-main.log` (11:36:28→11:53:02 giờ VN), poll bằng battery-status.sh trong cùng lượt làm việc, 3 lần + kết thúc: #1 11:43:32 RUNNING (e2e admin, log đứng 3s), #2 11:48:34 RUNNING (e2e quality, log đứng 1s), #3 11:52:36 RUNNING (e2e quality, log đứng 139s — vẫn trong ngưỡng bước dài nhất ~6,3 phút), #4 DONE EXIT=0 (kết thúc thật 11:53:02).
- Đầu log ghi đúng HEAD: `c326bb2…`, cây làm việc: sạch (chạy trên cây đã commit) — truy vết Ngày 40-5 hoạt động đúng.
- Typecheck PASS, lint PASS, unit **760/760**, test-db **304/304** (0 failing sections, `check-test-db-log: OK`), build PASS, test-security PASS (39s; log bước con ghi rõ dòng "dừng server :3000 trước bước kiểm không lộ settings (Ngày 44)" + bước kiểm OK + TẤT CẢ ĐẠT); e2e **164/164** (shop 31, checkout 16, admin 50, totp 13, quality 54); đếm 418/Hydration = 0; SERVER DIED 0; allowIndexing trước/sau test-db: false/false; thư mục con `run-2026-12-03_11-36-28` có 17 file (1 file e2e + log server từng suite + 5 health log + 6 log verify); battery.pid đã bị xóa sau DONE; baseline sau chạy 21/3/4, allowIndexing=false, không khóa giữ.

### 10.5. test:head của riêng Pi Em — ĐẠT

- Server standalone khởi động lại bằng `scripts/start-standalone.sh 3000` (trang chủ 200); `npm run test:head` → **TẤT CẢ ĐẠT** (log `~/workspace/day44-pi-shots/pi-test-head44-main.log`, 5 PASS + 2 SKIP volatile category-child + news-detail 404 — giống team).

### 10.6. A kiểm lại — vẫn CHƯA KIỂM (vòng làm việc thứ mười), "chưa quyết định"

- Kiểm lại sau battery (~11:55 giờ VN 03/12): live `GET /api/cron/daily` → **503**, `/api/health/backup` → `{"ok":false}`, home 200; live `/api/health` → `{"ok":true,"commit":"d8d7a59"}` (vẫn bản Ngày 43). Henry vẫn chưa xong Phần F và chưa trả lời hai lựa chọn (làm Phần F kèm ngày giờ dự kiến — Claude khuyên chọn hướng này, hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn theo lịch — tối đa 7 ngày) — ghi rõ **"chưa quyết định"**, không coi im lặng là chấp nhận rủi ro (dòng đầu báo cáo vẫn đúng). `restore-drill.sh` với bản live đầu tiên không chạy được (chưa có bản live nào). **go-live vẫn bị chặn bởi A.**

### 10.7. Chưa kiểm / chưa xác minh

- npm audit --omit=dev (của Henry, VM vẫn bị proxy chặn 403).

### 10.8. Kết luận kiểm độc lập

- Code Ngày 44 đúng đặc tả (xóa cache sau restore trong finally ở cả 3 đường; test-security.mjs dừng :3000 trước bước kiểm + script từ chối chạy nếu :3000 còn sống — không tự tắt server người khác; red-first điểm 1: code cũ ĐỎ ở cửa đĩa khi bộ nhớ lạnh, code mới XANH, R1 không đỏ được khi bộ nhớ ấm nên điểm 1 thu hẹp có bằng chứng, KHÔNG rút; điểm 2 đã có bằng chứng thực nghiệm — xóa cache đĩa không làm server đang chạy render lại từ DB; điểm 3 XANH cả hai đường lỗi; bảng ánh xạ SHA Ngày 43 + hồ sơ sau đẩy Ngày 43 đầy đủ); log team đúng (Pi Em tự grep lại); battery độc lập của Pi Em EXIT=0 đầy đủ (760/760 + 304/304 + 164/164, bước mới chạy xanh trong battery); test:head ĐẠT; DB + cache kiểm lại sạch (0 marker, quyền đủ).
- Đính chính 2 điểm: (1) §6 ghi sai người chạy battery — 2 battery đó do worker kiểm chứng của coordinator chạy, Pi Em chỉ kiểm lại từ log + chạy battery riêng ở §10.4; (2) §10.3 cũ ghi sai về file gốc — originals44.json vẫn còn (chứa giá trị gốc, không marker, chỉ là residue thí nghiệm), file gốc thật của script (markers42-originals.json) thì đã xóa.
- A vẫn CHƯA KIỂM qua 10 vòng làm việc liên tiếp (không phải 10 ngày lịch), "chưa quyết định"; go-live bị chặn bởi A (dòng đầu báo cáo vẫn đúng).
- Đếm file cuối (so với remote main d8d7a59, bỏ ci.yml): 2 file script + báo cáo này — tính lại sau khi viết xong §10 (xem 10.9); chỉ đổi script/test/docs, không đổi code sản xuất → **giữ v1.0-rc14, không tag mới**.

### 10.9. Đếm file cuối (sau §10)

- Báo cáo này tăng 109 → 163 dòng (do §10), nên đếm file cuối so với remote main `d8d7a59` (bỏ ci.yml) là: **3 file, +289/−47** — `docs/reports/ngay-44.md` +163/−0, `scripts/check-no-internal-settings.ts` +72/−33, `scripts/test-security.mjs` +54/−14. Chỉ đổi script/test/docs, không đổi code sản xuất → **giữ v1.0-rc14, không tag mới**.
