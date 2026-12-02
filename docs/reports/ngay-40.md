# Báo cáo Ngày 40 — HUNG + PID gắn đúng log, truy vết battery, sửa proof-loop38.sh, đối chiếu số dòng (giữ v1.0-rc13)

- Base: v1.0-rc13 (tag `dcd1373`), remote main `dcd1373` (sau Ngày 39; `aa5572b` là remote main TRƯỚC Ngày 39 — mốc so sánh số đếm file của Ngày 39).
- Tag đích: **giữ v1.0-rc13, không tag mới** (Ngày 40 chỉ sửa script/test/docs, không đổi code sản xuất; theo đặc tả, cần 1 battery EXIT=0).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM ngày thứ sáu liên tiếp vì Henry chưa xong Phần F và chưa quyết định (xem mục A). Production hiện chưa có bản sao lưu nào chạy được. Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.

## Trạng thái A — CHƯA KIỂM, ngày thứ sáu (Henry) — "chưa quyết định"

- Kiểm đầu phiên 03/12 ~04:41 giờ VN: live `GET /api/cron/daily` → **503**, `/api/health/backup` → `{"ok":false}`, home 200.
- Kiểm lại cuối phiên 03/12 ~05:28 giờ VN: live `GET /api/cron/daily` → **503**, `/api/health/backup` → `{"ok":false}`, home 200.
- Đây là **ngày thứ sáu liên tiếp** mục này trì hoãn (Ngày 35, 36, 37, 38, 39, 40). Henry chưa trả lời về hai lựa chọn của đặc tả Ngày 40 — ghi rõ **"chưa quyết định"**, không coi im lặng là chấp nhận rủi ro (theo đặc tả). **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 40. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Vì A chưa xong nên **không chạy được** `restore-drill.sh` với bản live đầu tiên (chưa có bản live nào) — đây là kết quả kiểm thứ ba theo đặc tả, không phải thiếu sót của team.
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37). Nếu Henry chọn chấp nhận rủi ro bằng văn bản thì ghi nguyên văn lựa chọn + ngày hết hạn vào báo cáo ngày đó.

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### 1. Xác nhận deployment production — CHƯA KIỂM (xem mục CHƯA KIỂM bên dưới)

- Kết quả điều tra đầy đủ ở mục "Ưu tiên 1" bên dưới — tóm tắt: không có cách nào chứng minh live đang chạy đúng `dcd1373` mà không cần đăng nhập. Ghi CHƯA KIỂM theo đúng tiêu chí đặc tả.

### 2. Sửa battery-status.sh (HUNG + PID gắn đúng log) — ĐÃ KIỂM

- `scripts/battery-status.sh` (+63/−27 theo `git diff --numstat dcd1373` — xem đính chính ở mục 4; worker báo +90/−27 là SAI, xem 10.2): thêm trạng thái thứ năm **HUNG** và đổi cách đọc PID.
  - **HUNG:** PID còn sống (`pid_alive` như cũ — `kill -0` + dòng lệnh chứa `run-battery`/`verify:full`) nhưng log đứng **≥900s (15 phút)** mà chưa có `EXIT=` → in `HUNG — …`, exit 1. Chỉ xét trong nhánh log đã đứng ≥300s như cũ.
  - **PID gắn với đúng log:** ưu tiên đọc PID từ dòng đầu log `== PID battery: <pid> (file: …) ==` (run-battery.sh ghi từ Ngày 39); chỉ khi log không có dòng này mới fallback sang `battery.pid` cạnh log. Nếu cả hai tồn tại mà khác nhau thì PID trong log thắng. `battery.pid` được GIỮ làm fallback (không bỏ): log trước Ngày 39 không có dòng PID trong log — bỏ thì các log đó mất khả năng phân biệt PROCESS DEAD với STALLED; với log có dòng PID thì fallback không bao giờ chạy nên không còn nguy cơ đọc nhầm PID của lần chạy mới. Lý do đã ghi trong comment đầu file.
  - Comment đầu file cập nhật: 5 trạng thái, ngưỡng 15 phút + lý do, cách đọc PID, mã thoát giữ nguyên (0 = DONE EXIT=0; 1 = RUNNING/STALLED/PROCESS DEAD/HUNG/DONE EXIT≠0; 2 = không có log).
  - **Lý do chọn ngưỡng 15 phút + đính chính số liệu đặc tả:** đo lại cả 2 lần chạy Ngày 39 (`verify-full39-run1.log`, `verify-full39-run2.log`): bước đơn lẻ dài nhất là **e2e quality 378–379s ≈ 6,3 phút**, test-db 110s ≈ 1,8 phút. Đặc tả ghi "e2e quality ~12 phút" là **sai so với log thực** — đã ghi đính chính trong comment đầu `battery-status.sh`. 15 phút = >2× bước dài nhất đo được (6,3 phút), đủ biên cho máy chậm hơn, mà vẫn bắt kẹt thật. Tổng battery Ngày 39 ~16 phút nên ngưỡng 15 phút cũng nhỏ hơn một lần chạy đầy đủ — log đứng 15 phút trong khi PID sống gần như chắc chắn là kẹt.
- Red-first — ca HUNG: tiến trình giả có dòng lệnh chứa `run-battery` (PID 43189, còn sống) + log giả đứng 16 phút (960s), không `EXIT=`. **RED** (code cũ = HEAD, log `~/workspace/day40-shots/hung-red.log`): báo `RUNNING — log đứng 966s … tiến trình battery còn sống (PID 43189)` — sai. **GREEN** (code mới, log `hung-green.log`): báo `HUNG — log đứng yên 16 phút (≥15 phút) mà chưa có EXIT=, nhưng tiến trình battery (PID 43189, nguồn: dòng đầu log) vẫn còn sống` — exit 1, đúng. Biên kiểm thêm: đứng 899s → RUNNING, đúng 900s → HUNG (log `status-regression.log`).
- Red-first — ca PIDBIND: log giả có dòng đầu `PID battery: 43278` (PID đã chết) nhưng `battery.pid` cạnh log chứa PID 43189 của "lần chạy mới" đang sống; log đứng 6 phút. **RED** (log `pidbind-red.log`): code cũ đọc `battery.pid` → `RUNNING … PID 43189` — sai. **GREEN** (log `pidbind-green.log`): code mới đọc PID trong log → `PROCESS DEAD — … tiến trình battery (PID 43278) đã chết` — exit 1, đúng.
- Hồi quy 8 ca (log `status-regression.log`) đều đúng: RUNNING tươi, DONE EXIT=0 (exit 0), DONE EXIT=3 (exit 1), STALLED (log cũ không PID, đứng 11 phút), fallback `battery.pid` PID sống → RUNNING / PID chết → PROCESS DEAD, biên HUNG 899s/900s, không có log → exit 2. (Lưu ý: lần thử STALLED đầu tiên đặt nhầm file vào thư mục đã có `battery.pid` nên ra RUNNING; đã làm lại ở thư mục riêng không có pid file → STALLED đúng, ghi trong log.)
- **Bằng chứng sống trong ngày (xem mục 6):** poll lúc 04:57:07 cho battery #1 (chết do VM thay, xem mục 6) báo đúng `PROCESS DEAD` thay vì `RUNNING` như code cũ — code cũ chỉ báo STALLED sau 10 phút, còn lúc đó log mới đứng 6 phút nên sẽ báo RUNNING nhầm.

### 3. Sửa proof-loop38.sh — ĐÃ KIỂM (SỬA, không bỏ)

- File ngoài repo `~/workspace/day38-shots/proof-loop38.sh` (bản gốc 2214 bytes, md5 `b31eaad7…`, bản lưu tại `~/workspace/day40-shots/proof-loop38.sh.orig`).
- Cơ chế nuốt lỗi (bản cũ), cả 3 chỗ đều trong `run_one()` + phần cuối script:
  - Dòng `before=…` / `after=…`: `before="$(./node_modules/.bin/tsx --env-file=.env .pi-tmp-allowset38.mts "$start" 2>/dev/null | tail -1)"` — khi file `.pi-tmp-allowset38.mts` đã bị xóa, tsx exit 1 (`ERR_MODULE_NOT_FOUND`, đã kiểm riêng), nhưng stderr bị `2>/dev/null` nuốt, stdout rỗng, và không ai kiểm `$?` sau phép gán (pipe sang `tail` càng che mã thoát). Tương tự cho `after=…`.
  - Không có cờ lỗi tổng: `code=$?` của `npm run test:db` và `failing=$(grep -c … || true)` được ghi ra log nhưng không bao giờ được kiểm tra; `grep … || true` còn tự nuốt lỗi grep.
  - Luôn exit 0: không có `set -e`; lệnh cuối `echo "PROOF DONE"` luôn thành công nên script luôn exit 0. Summary chỉ là chuỗi `start= exit=0 failing_sections=0 end=` rỗng.
- Quyết định **SỬA, không bỏ**: Ngày 38 đã chứng minh 6/6 xong, nhưng vòng proof là harness duy nhất để chạy lại test-db khi `allowIndexing`/test-db thay đổi; xóa thì mất, sửa thì nhỏ và kiểm được. Bản sửa (4249 bytes, md5 mới `fd47c98d…`, `bash -n` OK, quyền thực thi giữ nguyên): giữ mã thoát tsx (không pipe, không `/dev/null` — stderr ghi file `.before.err`/`.after.err` riêng, xóa nếu rỗng), đánh `status=FAIL-…` từng vòng khi tsx lỗi, start/end rỗng, end ≠ start, npm exit≠0, hoặc có failing sections; chạy hết 6 vòng rồi exit 1 + `PROOF FAILED`. Chỉ exit 0 + toàn `OK` mới là bằng chứng hợp lệ. Logic đối số, `next_round()`, đặt tên log theo vòng giữ nguyên.
- Red-first (đều dùng npm giả `/tmp/batt39/fakebin/npm`, exit 0):
  - RED, script cũ, `.mts` đã xóa, vòng r98 (log `red-proof-loop38-r98.log`): **BUG tái hiện: exit=0**, 6 dòng `start= … end=` rỗng, `PROOF DONE`.
  - GREEN-fail, script mới, cùng điều kiện r98 (log `green-fail-tsx-missing-r98.log`): **PASS: exit=1**, 6 dòng `status=FAIL-empty-end`, `PROOF FAILED`, 12 file `.err` giữ nguyên stderr tsx.
  - GREEN-normal, script mới + stub `.mts` tạm (đặt/in giá trị), vòng r99 (log `green-normal-r99.log`): **PASS: exit=0**, đủ 7 file `proof-r99-*` (6 log + summary), 6 dòng `status=OK`, `PROOF DONE`, không có file `.err`.
  - GREEN-fail-npm, script mới + stub, npm giả exit 3, vòng r97 (log `green-fail-npm-r97.log`): **PASS: exit=1**, 6 dòng `status=FAIL-testdb-exit:3`, `PROOF FAILED`.
  - GREEN-bad-args (log `green-bad-args.log`): **PASS: `bogus` → exit 2 + usage; 2 đối số → exit 2 + usage**.
- Log vòng 1 không bị ghi đè: md5 `proof-T1.log` `52860d0f…` và `proof-summary.log` `fe0e0323…` giống hệt baseline trước/sau. Các file vòng thử r97/r98/r99 đã xóa sau mỗi ca để `next_round()` vẫn trả `r2`.
- Sự cố trong lúc thử (worker tự báo, không giấu): ca thứ 3 của bad-args dùng `r2extra` — nhưng mẫu `r[0-9]*` có sẵn từ bản gốc chấp nhận mọi chuỗi bắt đầu `r`+số, nên nó được coi là vòng hợp lệ và script đã chạy **thật 1 vòng test-db (T1: exit=0, status=OK)** rồi bị worker kill khi đang chuẩn bị T2 (chưa có T2.log). Đã ghi addendum trong `green-bad-args.log`, xóa hết file `proof-r2extra-*`, stub và state. Đây là lần duy nhất chạy test-db thật trong phần này; không chạy battery đầy đủ, không chạy vòng proof thật trọn vẹn.
- Hạn chế nhỏ (worker ghi rõ): khi nhiều kiểm tra cùng fail trong một vòng, `status=` chỉ giữ nhãn của kiểm tra fail cuối cùng (vd tsx-missing hiện `FAIL-empty-end` thay vì `FAIL-tsx-before`) — vẫn FAIL + exit 1, và file `.err` giữ nguyên nhân gốc. Mẫu `r[0-9]*` chấp nhận `r2extra` (hành vi gốc, giữ nguyên, ngoài phạm vi đặc tả). Nhánh `FAIL-failing-sections` chưa được kiểm thực nghiệm bằng log test-db fail thật (chỉ kiểm logic `grep -c`), vì không chạy test-db fail thật.

### 4. Đối chiếu số dòng — ĐÃ KIỂM (đính chính)

- Chạy `git diff --numstat aa5572b dcd1373` (mốc Ngày 39):

| File | Đúng | §7 Ngày 39 ghi | §2 Ngày 39 ghi |
|------|------|---------------|---------------|
| `docs/reports/ngay-39.md` | +276/−0 | +269/−0 (trước §10) / +276 sau §10 | — |
| `src/lib/settings.ts` | +13/−2 | +13/−2 | +13/−2 |
| `src/lib/settings.test.ts` | +9/−2 | +9/−2 | +9/−2 |
| `src/lib/settings.db.test.ts` | +2/−0 | +2/−0 | +2/−0 |
| `scripts/battery-status.sh` | **+51/−3** | +51/−3 | **+54/−5 — SAI** |
| `scripts/run-battery.sh` | +12/−0 | +12/−0 | +12/−0 |
| **Tổng Ngày 39** | **+363/−7** | +363/−7 (sau §10) | +192/−7 (trước §10, chưa kể §10) |

- **Đính chính:** số đúng của `scripts/battery-status.sh` trong Ngày 39 là **+51/−3** (Pi Em đã tự chạy numstat ở Ngày 39, chạy lại ở Ngày 40 vẫn +51/−3). §2 của báo cáo Ngày 39 ghi **+54/−5 là SAI** (số này do team viết tay từ đầu, không khớp numstat). §7 và §10.8 ghi +51/−3 là đúng. Tổng Ngày 39 sau §10: **6 file, +363/−7**.
- Đính chính thêm cho chính Ngày 40 (xem 10.2): worker Ưu tiên 2 báo `battery-status.sh` là **+90/−27 — SAI**; numstat thật là **+63/−27** (chạy 2 lần, khớp nhau). Số +90 không rõ nguồn gốc (có thể đếm nhầm).

### 5. Truy vết battery — ĐÃ KIỂM

- `scripts/run-battery.sh` (+45/−0): đầu log ghi thêm `== HEAD: <sha> ==` và `== cây làm việc: sạch | có thay đổi chưa commit ==`; cây bẩn thì ghi toàn bộ `git status --porcelain` + `== hash diff (gồm file mới chưa commit): <sha256> ==`. Hash = sha256 của `git diff HEAD` (tracked, cả staged lẫn unstaged) CỘNG nội dung từng file mới chưa commit (`git ls-files --others`, mỗi file kèm đường dẫn + sha256 nội dung). Cố tình không dùng `git add --intent-to-add` (sẽ sửa index). Không phải repo git thì ghi `(không xác định)` thay vì nhận vơ là sạch. `verify.sh` **không sửa** — log từng bước đã nằm trong thư mục run của battery, đầu log chính đủ truy vết.
- Kiểm bằng chạy THẬT `run-battery.sh` với npm stub (log `traceability-run.log`, log chính `verify-full40-trace.log`): stub `npm` tại `day40-shots/stub-bin/npm` chỉ `sleep 3` + in giả lập, không chạy `verify:full` thật; kết quả `battery xong: EXIT=0`, `battery-status.sh` đọc lại log → `DONE EXIT=0`, exit 0. Đầu log ghi đủ: `HEAD: 690fc94c00a9e86b98ca20d46848469a892174e7`, `cây làm việc: có thay đổi chưa commit`, liệt kê `M scripts/battery-status.sh`, `M scripts/run-battery.sh`, `?? .day40-trace-probe` (file mới chưa commit tạo riêng để thử), và `hash diff: c56b6de7118c833ff0f1bacb28bef187c1c1fd7e608fd5d6197e9396a1f881a7`.
- Kiểm hash độc lập: tính lại y hệt code trong script (còn probe) → **khớp `c56b6de7…`**; xóa probe, tính lại → `2c8f5863…` (**khác** — chứng minh file mới chưa commit được tính vào hash). Nhánh cây sạch kiểm trên repo tạm `/tmp/day40-clean` → `TREE_STATE=sạch` đúng. File probe đã xóa; repo hiện chỉ còn đúng 2 file sửa. `battery.pid` đã bị xóa sau `EXIT=` như thiết kế.
- Hạn chế (worker ghi rõ): hash chỉ định danh, không tái tạo được cây — log lưu hash của diff chứ không lưu nội dung diff; đủ để đối chiếu "battery này chạy trên cây nào" nếu giữ được diff ở nơi khác, nhưng không thể checkout lại cây từ hash. Đặc tả chỉ yêu cầu hash nên làm đúng đặc tả; nếu muốn tái tạo thì cần ghi thêm diff vào log (làm log phình).
- Kiểm lại trong battery thật Ngày 40 (xem mục 6): đầu log `pi-verify-full40c.log` ghi đúng `HEAD: 690fc94…`, `cây làm việc: có thay đổi chưa commit`, liệt kê 2 file sửa, `hash diff: 2c8f5863…` — khớp hash tính độc lập sau khi xóa probe ở trên.

### 6. Battery — 1 lần EXIT=0 (giữ rc13) — ĐÃ KIỂM

- Chỉ sửa script/test/docs, không đổi code sản xuất → **giữ rc13, không tag mới, cần 1 battery EXIT=0** (theo đặc tả). Battery đạt là lần chạy thứ ba trong ngày (xem toàn bộ diễn biến bên dưới — 2 lần chạy trước chết vì VM thay + DB sập, không tính).
- **Battery #3 (lần đạt):** `pi-verify-full40c.log` (05:10:30→05:26:32 giờ VN), poll bằng `scripts/battery-status.sh` mỗi ~5 phút trong cùng lượt làm việc, 5 lần: #1 05:10:45 RUNNING (lint), #2 05:15:27 RUNNING (e2e shop), #3 05:20:10 RUNNING (e2e totp: 13 PASS, 0 FAIL), #4 05:24:13 RUNNING (e2e quality), #5 ~05:28 DONE EXIT=0 (kết thúc thật 05:26:32).

| Bước | Kết quả |
|------|---------|
| typecheck | PASS (6s) |
| lint | PASS (13s) |
| unit | 755/755 |
| test-db | 304/304, failing sections 0 |
| build | PASS (74s) |
| test-security | PASS (35s) |
| e2e | 164/164 (shop 31 + checkout 16 + admin 50 + totp 13 + quality 54) |
| 418/Hydration | 0 |
| SERVER DIED | 0 (server sống qua cả 5 suite) |
| Baseline sau chạy | ĐÚNG (21 SP / 3 đơn / 4 danh mục, allowIndexing=false) |

- Guard "failing tests" chạy (log chính có 1 dòng "check-test-db-log: OK"); `allowIndexing` trước/sau test-db đều `false`/`false`; thư mục con `run-2026-12-03_05-10-30` có đúng 1 file e2e + log server từng suite + 5 health log; `battery.pid` đã bị xóa sau DONE; đầu log ghi HEAD + trạng thái cây đúng như mục 5.
- **Diễn biến 2 lần chạy trước (ghi đầy đủ, không giấu):**
  - **Battery #1** (`pi-verify-full40.log`, 04:49:55→chết ~04:52): typecheck PASS (5s), lint PASS (13s), unit PASS (31s), đang chạy test-db thì **VM thay/reboot** (uptime chỉ 15 phút lúc kiểm 05:07; boot ~04:52). Poll #1 04:50:10 RUNNING (lint); lệnh sleep+poll tiếp theo bị gián đoạn vì service restart đi kèm VM thay; poll #2 04:52:24 RUNNING (test-db, log đứng 97s — lúc đó log mới đứng <300s nên chưa tra PID); poll #3 04:57:07 báo đúng **PROCESS DEAD — log đứng yên 6 phút mà chưa có EXIT=, tiến trình battery (PID 48544) đã chết** (log `pi-verify-full40.log` chỉ 1102 bytes, dừng ở dòng `verify: allowIndexing trước test-db: false`). Code cũ Ngày 39 lúc đó sẽ báo RUNNING nhầm (log đứng 6 phút < ngưỡng STALLED 10 phút) — đây là bằng chứng sống cho mục 2. Không có tiến trình battery nào còn sống sau đó; cổng 3000 trống.
  - **VM thay lần này đã xóa sạch dữ liệu PostgreSQL:** chỉ còn `postgres`, `template0`, `template1` — không có DB `hoa`, không có role `hoa` (kiểm bằng `sudo -u postgres psql \l` + `\du`). Đây là lần thay VM thứ 3 trong 2 ngày (Ngày 37 ~00:32, Ngày 38 ~02:52, Ngày 40 ~04:52).
  - **Dọn tiến trình mồ côi từ Ngày 38 (trước battery #1):** phát hiện `bash scripts/verify.sh` (PID 2567, PPID 1) + `npm run test:db` (PID 4384) + tsx (PID 4397) đã chạy **1h50, CPU 0**, không còn tiến trình cha — rất có thể là con mồ côi của battery #2 Ngày 38 của Pi Em (bắt đầu 02:57, Pi Em kill sau lint nhưng con verify.sh sống sót). Kiểm `pg_stat_activity`: **không có backend nào trên DB test, không có lock chưa cấp** — tiến trình mồ côi không giữ kết nối DB nào. Đã kill cả cây (2567, 4384, 4396, 4397), xác nhận không còn tiến trình nào. Ghi lại để Pi Em biết.
  - **Dựng lại VM:** `bash scripts/rebuild-vm.sh` (log `pi-rebuild-vm40.log`) exit 1 — **chỉ bước 2/9 cài Chrome thất bại**; các bước 3–9 đều PASS, tự kiểm baseline 9/9 PASS (21/3/4, allowIndexing=false, 2 khóa sao lưu không tồn tại). Chrome cài tay ngay sau đó thành công: `google-chrome --version` → **158.0.8127.107** (đúng bản mong muốn). Nguyên nhân bước Chrome trong script chưa rõ (output của `dpkg -i` bị nuốt trong script; tải lại `.deb` bằng curl thì được ngay 152 MB trong ~5s, `dpkg -i` tay xong trong 15s) — ghi là chưa rõ nguyên nhân, không phải do mạng (apt update trong script đã tải 36 MB bình thường).
  - **Battery #2** (`pi-verify-full40b.log`, 04:57:23→bị kill ~05:08): typecheck/lint/unit PASS, nhưng test-db kẹt 0 CPU vì **PostgreSQL chưa được khởi động lại sau VM thay** (cluster `down`; probe tsx báo `Can't reach database server at localhost:5432`). Poll #1 04:57:38 RUNNING (lint); #2 05:02:24 RUNNING (test-db, log đứng 244s); #3 05:07:12 RUNNING — log đứng 532s (>5 phút) nhưng tiến trình battery còn sống (PID 2334) — đúng hành vi mới (PID đọc từ dòng đầu log; <900s nên chưa HUNG). Log ghi `verify: allowIndexing trước test-db: (không đọc được)` — đúng fallback theo thiết kế của `verify.sh` (đọc qua `tsx e2e/lib/e2e-db.ts baseline`, lỗi thì in "(không đọc được)", không làm rớt bước). Sau khi chẩn đoán DB sập, đã kill cây battery #2 (PID 2334, 2429, 4133, 4145, 4146) rồi mới dựng lại VM (xem trên) và chạy battery #3. Sau khi DB lên lại, kiểm lại tiến trình test-db cũ vẫn 0 CPU sau 60s — không tự hồi phục, kill là đúng.

### 7. Kiểm sau cùng — ĐÃ KIỂM

- `npm run test:head` exit 0 — **TẤT CẢ ĐẠT** (server PID 17849, cổng 3000; 5 PASS + 2 SKIP volatile 404: category-child, news-detail — giống Ngày 37, 38, 39). Log `~/workspace/day40-shots/pi-test-head40.log`.
- Live (code Ngày 39, rc13 — chưa đẩy Ngày 40 vì chưa có verdict): smoke 22/22, go-live 6/6, security 24/24; lập chỉ mục TẮT (robots.txt chặn toàn bộ); chuyển khoản TẮT. Log `pi-smoke-live40.log`, `pi-golive-live40.log`, `pi-security-live40.log` (trong `~/workspace/day40-shots/`).

## CHƯA KIỂM (có lý do + người chịu trách nhiệm)

### Ưu tiên 1. Xác nhận deployment production — CHƯA KIỂM

- **Kết luận: không chứng minh được live đang chạy đúng `dcd1373` (rc13) mà không cần đăng nhập.** Mọi dấu hiệu live quan sát được đều cho kết quả như nhau ở cả hai bản rc12 (`aa5572b`) và rc13 (`dcd1373`).
- Bằng chứng code đã push thì có (chỉ chứng minh code đã push, không chứng minh Vercel đã deploy): `git ls-remote origin main` → `dcd1373… refs/heads/main`; `git ls-remote origin refs/tags/v1.0-rc13` → cùng SHA; `git show -s dcd1373`: author-date 2026-12-02 21:35:28 +0000, subject "Ngày 39: §10 kiểm độc lập của Pi Em…"; trang commit GitHub trả HTTP 200, nội dung đúng commit Ngày 39. GitHub REST API không token bị rate-limit IP chia sẻ (`API rate limit exceeded for 104.29.197.140…`, thử lại lần 2 vẫn vậy) — bằng chứng push lấy từ `git ls-remote` + trang commit thay thế.
- Vì sao không phân biệt được rc12 với rc13 từ hành vi live: `git diff --numstat aa5572b dcd1373` chỉ 6 file; **file code sản xuất duy nhất là `src/lib/settings.ts` (+13/−2)** — `DEFAULT_SETTINGS.allowIndexing: true → false` và `validateSeoValues`: `?? true → ?? false`. Cả hai thay đổi chỉ có hiệu lực khi **DB trống/thiếu trường** (dùng default) hoặc khi **admin lưu form SEO thiếu trường** (đường gọi duy nhất là `saveSeoSettingsAction`, cần đăng nhập admin). DB live đã có dòng `allowIndexing=false` riêng, nên cả hai bản đều cho cùng hành vi. `src/app/robots.ts` đọc `getSettings()` từ DB, không dùng default khi DB đã có dòng → `robots.txt` `Disallow: /` ở cả hai bản. `sitemap.ts` không phụ thuộc `allowIndexing`.
- Các cách đã thử (đầy đủ):
  1. Header HTTP live (`curl -sI`): `/`, `/robots.txt`, `/api/health`, `/admin` đều trả `Server: Vercel`, `X-Vercel-Cache: MISS`, `X-Matched-Path`, và `X-Vercel-Id` dạng `pdx1::sin1::c4q8d-1796247751462-0f0b1f82c092`. Không header nào chứa commit SHA hay deployment id. `X-Vercel-Id` **đổi mỗi request** (3 lần fetch `/` liên tiếp cho 3 giá trị khác nhau) → đây là request id theo vùng, không phải deployment id. Không có `x-vercel-deployment-id` hay tương tự.
  2. Endpoint lộ version/SHA — không có endpoint công khai nào: `/api/health` → `{"ok":true}`; `/api/health/backup` → `{"ok":false}` HTTP 503 (body chỉ `{ok:…}`, không lộ chi tiết). Grep toàn `src/` (trừ test): không endpoint nào expose version/commit. Chỉ có 3 chỗ nhắc `VERCEL_GIT_COMMIT_SHA`: `src/lib/backup/index.ts:36,173,306` — SHA được ghi vào **header của file backup mã hoá** (`commit: process.env.VERCEL_GIT_COMMIT_SHA ?? ""`), nhưng file này chỉ lấy được qua `POST /api/admin/backup/download`, yêu cầu session admin + nhập lại mật khẩu admin (không session → 401). Không truy cập được nếu không đăng nhập; hơn nữa production chưa có bản sao lưu nào chạy được (Part F chưa xong) nên đường này hiện cũng không có dữ liệu để đối chiếu.
  3. `next.config.ts` không có `generateBuildId` tuỳ chỉnh; Next 15.5.29 dùng fallback `nanoid` → buildId ngẫu nhiên mỗi lần build, không suy ra được commit ngay cả khi thấy nó. HTML trang chủ **không chứa chuỗi `buildId`** nào; URL chunk `/_next/static/chunks/…` không có đoạn buildId. Chunk hash live ổn định qua 2 lần fetch (vd `page-a285abb5fc417839.js`, `layout-a2332f712669c26e.js`, `0e14d7c2b55122a7.css`) nhưng **không có baseline rc12 để so sánh** — báo cáo Ngày 38/39 không ghi chunk hash hay buildId nào. Hơn nữa `settings.ts` là code server-side, không đổi chunk client, nên hash client gần như chắc chắn giống hệt nhau giữa hai bản build rc12/rc13.
  4. Phân biệt qua hành vi live — không có tín hiệu nào: `/robots.txt` live: `User-Agent: * / Disallow: /` + sitemap — đúng như dự kiến ở cả hai bản. Trang chủ live: `<meta name="robots" content="noindex, nofollow"/>` — từ DB, giống nhau ở cả hai bản. HTML trang chủ có nhúng toàn bộ settings hiệu dụng (qua props `settings` truyền cho `Header`, lấy từ `getSettings()` = DB merge trên default) với `"allowIndexing":false` — nhưng giá trị này là **giá trị DB**, rc12 đọc DB cũng ra `false`, nên không phân biệt được.
  5. Vercel Deployment API không token — bị chặn: `GET https://api.vercel.com/v6/deployments` → HTTP 403 `{"error":{"code":"forbidden","message":"The request is missing an authentication token","missingToken":true}}`; `GET https://api.vercel.com/v2/deployments?limit=1` → 403 tương tự. Ngoài ra không có `projectId` để gọi API: repo không có thư mục `.vercel/` (không có `.vercel/project.json`), `vercel.json` chỉ chứa crons + regions. Không đọc file chứa secret nào; không có file `.env` nào được mở.
- Cái gì WOULD chứng minh được (cần quyền mà team không có): Vercel Dashboard → Deployments → deployment Production trạng thái **Ready** kèm commit `dcd1373` (hoặc Deployment Details ghi commit SHA); hoặc Vercel REST API **có token**: `GET /v6/deployments?projectId=<id>&target=production` rồi đối chiếu `meta.githubCommitSha`; hoặc (gián tiếp, sau khi Part F xong) tải một bản backup live qua admin và đọc trường `commit` trong header — nhưng hiện chưa có bản backup live nào.
- Ghi chú ngoài lề (không thuộc Ưu tiên 1, để Pi Em xem xét riêng): HTML trang chủ serialize toàn bộ object settings ra client, gồm cả các trường nhạy cảm của shop — đáng để team xem lại riêng, không thuộc phạm vi Ngày 40. Không trích giá trị cụ thể ra đây.

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, ngày thứ sáu trì hoãn (Henry)

- Xem đầu báo cáo: cron 503, health/backup `{"ok":false}` cả đầu phiên (~04:41) lẫn cuối phiên (~05:28), home 200. Henry vẫn chưa xong Phần F và chưa quyết định theo hai lựa chọn của đặc tả Ngày 40.
- Đây là **ngày thứ sáu liên tiếp** mục này trì hoãn (Ngày 35–40). **Rủi ro nghiêm trọng — production không có bản sao lưu nào chạy được, chưa từng diễn tập khôi phục từ bản live.** **go-live bị chặn bởi A.** Không giả lập, không chặn đóng Ngày 40. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37).

### D. Việc của Henry — CHƯA KIỂM

- Chạy `npm audit --omit=dev` ở máy có mạng và dán kết quả (VM bị proxy chặn 403). Nếu có high/critical thì thành mục riêng (báo lại Pi Em để quyết định có cần sửa code/tag rc14 không). Người chịu trách nhiệm: **Henry**.
- Dán `docs/ci/ci.yml.txt` qua GitHub web vào `.github/workflows/ci.yml` rồi xem CI lần đầu xanh hay đỏ (hướng dẫn 3 bước ở đầu file). Người chịu trách nhiệm: **Henry**.
- Xác nhận mật khẩu DB local "không dùng lại ở Vercel hay nơi khác" hoặc quyết định xoay (verdict Ngày 36). Người chịu trách nhiệm: **Henry**.

### Các mục khác chưa kiểm

- Flake 2 (restore 42501): chỉ theo dõi — battery Ngày 40 không tái hiện (test-db 304/304, 0 failing sections). Không đào thêm khi chưa có tái hiện.
- Flake "server e2e chết giữa suite": vẫn mở (battery Ngày 40 không SERVER DIED, server sống qua cả 5 suite — theo dõi tiếp bằng harness chẩn đoán, không retry ngầm).
- Hydration #418: đếm trong log e2e battery #3 — 0; tiếp tục đếm, chưa phải lỗi chặn.
- CI trên remote chưa từng xanh (cần Henry dán ci.yml) — rủi ro đứng.
- Nhánh `FAIL-failing-sections` của proof-loop38.sh chưa được kiểm thực nghiệm bằng log test-db fail thật (xem mục 3).
- HUNG có thể báo nhầm nếu một bước hợp lệ trong tương lai im lặng >15 phút (hiện bước dài nhất 6,3 phút, rủi ro thấp; nếu battery sau này có bước mới dài hơn, cần rà lại ngưỡng — xem mục 2).
- `pid_alive` vẫn dựa vào dòng lệnh chứa `run-battery`/`verify:full` như Ngày 39 — PID bị tái sử dụng bởi tiến trình khác trùng tên vẫn có thể đánh lừa, xác suất thấp, ngoài phạm vi Ngày 40.

## §7. Đếm file Ngày 40 + kết luận

- Đếm file (MỘT cách duy nhất, so với remote main `dcd1373`, bỏ ci.yml): **3 file, +259/−27** — `docs/reports/ngay-40.md` (mới, +151/−0: báo cáo này, 151 dòng, chưa kể §10 của Pi Em — §10 sẽ làm số đếm tăng thêm khi Pi Em kiểm độc lập xong), `scripts/battery-status.sh` (+63/−27: trạng thái HUNG + PID gắn đúng log), `scripts/run-battery.sh` (+45/−0: đầu log ghi HEAD + trạng thái cây). `proof-loop38.sh` nằm ngoài repo nên không nằm trong đếm file.
- Không đổi code sản xuất → **giữ v1.0-rc13, không tag mới**.
- Kết luận: battery-status.sh có thêm HUNG (red-first 2 ca + hồi quy 8 ca, bằng chứng sống khi VM thay giết battery #1); PID gắn đúng log (fallback battery.pid giữ lại có lý do); proof-loop38.sh sửa xong nuốt lỗi (red-first 5 ca); truy vết battery ghi HEAD + hash diff (kiểm độc lập khớp); deployment production CHƯA KIỂM (không có cách chứng minh không cần đăng nhập); 1 battery EXIT=0 (755/755 + 304/304 + 164/164); test:head ĐẠT; live 22/22 + 6/6 + 24/24; A và D vẫn CHƯA KIỂM (Henry), A là rủi ro nghiêm trọng ngày thứ sáu; VM thay lần 3 trong 2 ngày, đã dựng lại (Chrome cài tay).
