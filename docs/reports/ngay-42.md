# Báo cáo Ngày 42 — test chống hồi quy lộ settings nội bộ (giữ rc14), bảng ánh xạ SHA Ngày 41 + hồ sơ sau đẩy

- Base: remote main `05e8a44` (sau Ngày 41), local main `719bde5`, tag `v1.0-rc14` trỏ commit `05e8a44`.
- Tag đích: **giữ v1.0-rc14, không tag mới** (Ngày 42 chỉ đổi test/script/docs, không đổi code sản xuất; `src/app/layout.tsx` diff cuối = 0 — xem Ưu tiên 2).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM ngày thứ tám liên tiếp vì Henry chưa xong Phần F và chưa quyết định (xem mục A). Production hiện chưa có bản sao lưu nào chạy được. Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.

## Trạng thái A — CHƯA KIỂM, ngày thứ tám (Henry) — "chưa quyết định"

- Kiểm đầu phiên 03/12 ~07:25 giờ VN (coordinator): live `GET /api/cron/daily` → **503**, `/api/health/backup` → **{"ok":false}**, home 200, live `/api/health` → **{"ok":true,"commit":"05e8a44"}**.
- Kiểm lại 03/12 ~07:26 giờ VN (Ai Đìa/Đì Zai, log `~/workspace/day42-shots/a-check42.log`): live `GET /api/cron/daily` → **503**, `/api/health/backup` → **{"ok":false}** (HTTP 503), home 200 — khớp mốc ~07:25.
- Đây là **ngày thứ tám liên tiếp** mục này trì hoãn (Ngày 35, 36, 37, 38, 39, 40, 41, 42). Henry chưa trả lời về hai lựa chọn của đặc tả Ngày 40/41 — (1) làm Phần F kèm ngày giờ dự kiến, hoặc (2) chấp nhận rủi ro bằng văn bản, có ngày hết hạn — ghi rõ **"chưa quyết định"**, không coi im lặng là chấp nhận rủi ro (theo đặc tả). Lựa chọn (2) chỉ ghi nhận rủi ro, không biến A thành ĐÃ KIỂM. **Lưu ý mới của Claude: nếu Henry chọn chấp nhận rủi ro thì ngày hết hạn đề xuất tối đa 7 ngày; lựa chọn này chỉ ghi nhận rủi ro, A vẫn CHƯA KIỂM.** **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 42. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Vì A chưa xong nên **không chạy được** `restore-drill.sh` với bản live đầu tiên (chưa có bản live nào) — đây là kết quả kiểm thứ ba theo đặc tả, không phải thiếu sót của team.
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37). Nếu Henry chọn chấp nhận rủi ro bằng văn bản thì ghi nguyên văn lựa chọn + ngày hết hạn vào báo cáo ngày đó.

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### Ưu tiên 2. Test chống hồi quy lộ settings nội bộ (HTTP) — ĐÃ KIỂM

- Vấn đề Claude chỉ ra ở verdict Ngày 41: nếu ai đó sửa `layout.tsx` về lại `settings={settings}` thì vẫn compile được (ShopSettings là kiểu con hợp lệ của PublicSettings — kiểu cấu trúc), unit test chỉ kiểm `toPublicSettings`, không có phép kiểm HTML nào. Phép kiểm mới bắt đúng lỗ hổng này: kiểm HTML/RSC thật mà trình duyệt nhận.
- File mới `scripts/check-no-internal-settings.ts` (349 dòng, trong repo): seed marker giả vào 10 trường nội bộ của `site_settings` (`bankCode`, `accountNumber`, `accountName`, `transferNoteTemplate`, `bankEnabled`, `telegramChatId`, `telegramEnabled`, `notifyEnabled`, `notifyOwnerEmail`, `notifySendCustomerConfirmation`) + 6 trường công khai, khởi server standalone RIÊNG trên cổng trống, tải `/`, một trang sản phẩm thật (`/hoa-tuoi/bo-hong-do-tinh-yeu`, slug thật đã kiểm DB) và `/cart`, assert KHÔNG có marker nội bộ và KHÔNG có tên trường nội bộ trong HTML/RSC, đồng thời 3 trường công khai (`siteName`, `hotline`, `topBarNote`) PHẢI vẫn hiện. Sau đó trả marker về giá trị gốc.
- Vì sao KHÔNG dùng lại server :3000 của battery: `getSettings()` đọc qua `unstable_cache` (tag `site-settings`, không TTL) nên seed marker sau khi server đã chạy sẽ KHÔNG làm mất hiệu lực cache — kiểm trên :3000 sẽ xanh giả. Server riêng khởi động với cache đĩa đã xóa nên đọc đúng marker vừa seed (giống `check-home-no-internal41.mjs` Ngày 41). Vì bước này xóa cache đĩa của standalone khi khởi server riêng, nó chạy CUỐI trong nhóm kiểm động của `test:security`, và server :3000 được dừng ngay sau đó khi do battery khởi động.
- Tích hợp: `scripts/test-security.mjs` (+12/−0) thêm bước cuối nhóm kiểm động: `runStep("kiểm không lộ settings nội bộ (HTTP)", npxBin, ["tsx", "scripts/check-no-internal-settings.ts"])` — tức là nếu ai đó sửa `layout.tsx` về lại `settings={settings}` thì battery PHẢI FAIL ở đây.
- Red-first — Đỏ (log `~/workspace/day42-shots/red-regress42.log`, exit 1): tạm đổi Header thành `settings={settings}`, build lại (compile được — đúng lỗ hổng kiểu cấu trúc), chạy kiểm → **48 dòng FAIL** (16/trang × 3 trang: 6 marker chuỗi + 10 tên key đều lọt ra HTML/RSC), 3 marker công khai vẫn hiện (không xanh/đỏ giả). Xanh (log `~/workspace/day42-shots/green-regress42.log`, exit 0): khôi phục `toPublicSettings`, build lại → **57 dòng PASS** (19/trang × 3 trang).
- Marker khôi phục cả khi test FAIL: khôi phục trong `try/finally`, đối chiếu lại từng trường (chỉ in số trường khớp, KHÔNG in giá trị thật). Cả 3 lần chạy (đỏ, xanh, trong battery) đều in `restore: 16/16 trường khớp giá trị gốc`, file `markers42-originals.json` tự xóa sau mỗi lần (đã kiểm `ls` = không còn). Đối chiếu độc lập bằng hash SHA-256 của 16 trường (script `/tmp/snap42.ts`, không in giá trị thật): hash `0479a807e1c4d51d` giống hệt ở cả 4 lần chụp (trước-đỏ, sau-đỏ, sau-xanh, cuối-cùng) — gồm cả sau lần chạy đỏ (test FAIL). Baseline sau cùng vẫn **21 sản phẩm / 3 đơn / 4 danh mục, allowIndexing=false**. An toàn thêm: chỉ chạy khi `DATABASE_URL` là localhost (từ chối remote); file gốc đã tồn tại thì script từ chối seed (chống ghi đè gốc); có chế độ `restore` để khôi phục thủ công nếu process chết giữa chừng.
- Tét Tơ kiểm độc lập: `npm run test:security` lần 1 có 1 bước FAIL giả ở S4 (`log server không ghi lý do chặn Origin`) — nguyên nhân: server :3000 cũ (PID 21078, từ 00:11, do ca Ngày 41 để lại) vẫn chạy trong lúc build đỏ/xanh → build xóa `.next/standalone-server.log`, server ghi tiếp vào inode đã xóa (đúng bẫy đã ghi trong `verify.sh`). Khắc phục: kill đúng PID 21078, chạy lại. Lần 2 (log `~/workspace/day42-shots/test-security42-run2.log`): **exit 0, TẤT CẢ ĐẠT — cả 8 bước OK**, gồm bước mới `kiểm không lộ settings nội bộ (HTTP) OK`. `npm run typecheck` exit 0; `npm run lint` exit 0, 4 warning có sẵn (2× `<img>` ở Header/SettingsImageField, `ctx`/`sleep` không dùng) — script mới không còn warning nào. Unit settings: `tsx --test src/lib/settings.test.ts` → **34 pass / 0 fail** (suite `toPublicSettings` vẫn đủ; không chạy full `npm test` vì không đổi file nào trong `src/`).
- `src/app/layout.tsx` diff cuối = 0 (chỉ tạm đổi cho red-first rồi khôi phục nguyên văn — kiểm bằng `git diff 719bde5 -- src/app/layout.tsx` = rỗng). Không migration, không dependency mới, không đổi code sản xuất. Unit test `toPublicSettings` (5 test Ngày 41) giữ nguyên — phép kiểm HTTP KHÔNG thay thế unit test (ghi rõ trong comment đầu file): unit test kiểm hàm lọc, phép kiểm này kiểm HTML/RSC thật.
- GIỚI HẠN (ghi rõ trong comment đầu file): phép kiểm này KHÔNG áp cho trang đơn chuyển khoản (`/order/[code]`): STK/tên chủ TK hiển thị có chủ đích ở đó cho chính khách đặt đơn, không phải lộ qua layout.
- Vấp 1 lần khi viết script (ghi lại, không giấu): file `.ts` trong repo chạy dạng CJS qua tsx (package.json không có `"type": "module"`) nên top-level await bị lỗi transform — đã sửa theo mẫu `security-live-check.ts`/`check-migrate-diff.ts` (import động trong `main()`); log lỗi transform lần đầu đã bị ghi đè bởi lần đỏ thật trong cùng file `red-regress42.log`.

### 6. Battery — 2 lần liên tiếp EXIT=0 — ĐÃ KIỂM

- Tiêu chí đóng (đổi test/script/docs → giữ rc14, cần 2 battery): cả 2 lần đều EXIT=0, chạy liên tiếp trên cùng commit `8a603f3`, cây sạch.
- **Battery 1** (`verify-full42-run1.log`, 07:35:50→07:52:02 giờ VN): **EXIT=0** — typecheck PASS, lint PASS, unit 760/760, test-db 304/304 (0 failing sections, `check-test-db-log: OK`), build PASS, test-security PASS (gồm bước mới `kiểm không lộ settings nội bộ (HTTP) OK` — phép kiểm Ngày 42 chạy trong battery và xanh), e2e 164/164 (31+16+50+13+54), 418/Hydration 0, SERVER DIED 0. Poll 5 lần trong cùng lượt làm việc: #1 07:40:53 RUNNING (e2e shop, log đứng 3s), #2 07:45:56 RUNNING (e2e quality, log đứng 1s), #3 07:48:57 RUNNING (e2e quality, log đứng 2s), #4 07:51:59 RUNNING (e2e quality, log đứng 1s), #5 07:53:xx DONE EXIT=0 (kết thúc thật 07:52:02).
- **Battery 2** (`verify-full42-run2.log`, 07:54:07→08:08:49 giờ VN): **EXIT=0** — typecheck PASS, lint PASS, unit 760/760, test-db 304/304 (0 failing sections, `check-test-db-log: OK`), build PASS, test-security PASS (gồm bước mới `kiểm không lộ settings nội bộ (HTTP) OK`), e2e 164/164, 418/Hydration 0, SERVER DIED 0. Poll 4 lần trong cùng lượt làm việc: #1 07:59:10 RUNNING (e2e shop, log đứng 1s), #2 08:04:13 RUNNING (e2e quality, log đứng 13s), #3 08:07:14 RUNNING (e2e quality, log đứng 1s), #4 08:09:xx DONE EXIT=0 (kết thúc thật 08:08:49).
- Cả 2 lần đạt: guard "check-test-db-log: OK" chạy mỗi lần; `allowIndexing` trước/sau test-db đều `false`/`false`; mỗi thư mục con có đúng 1 file e2e + log server từng suite + 5 health log; `battery.pid` đã bị xóa sau DONE; đầu log ghi HEAD `8a603f3…` + cây làm việc: sạch; baseline sau chạy 21/3/4, allowIndexing=false, không khóa giữ. Không có VM thay trong Ngày 42.

### 7. Kiểm sau cùng — ĐÃ KIỂM

- `npm run test:head` exit 0 — **TẤT CẢ ĐẠT** (server standalone :3000, trang chủ 200; 5 PASS + 2 SKIP volatile 404: category-child, news-detail — giống Ngày 37–41). Log `~/workspace/day42-shots/test-head42.log`.
- Live (code rc14 — Ngày 42 không đổi code sản xuất nên live vẫn là rc14): smoke 22/22, go-live 6/6, security 24/24; lập chỉ mục TẮT (robots.txt chặn toàn bộ); chuyển khoản TẮT. Log `smoke-live42.log`, `golive-live42.log`, `security-live42.log`.

### Ưu tiên 3. Bảng ánh xạ SHA Ngày 41 (local → remote) + hồ sơ sau đẩy — ĐÃ KIỂM

#### 3.1. Bảng ánh xạ SHA

| Local | Remote | Nội dung |
|---|---|---|
| `2925386` | `9839c09` | Chỉ file báo cáo — lưu ý tiêu đề commit `9839c09` nhắc cả phần sửa code nhưng nội dung chỉ có file báo cáo, code nằm ở `4f23908` |
| `d2d1e1f` | `4f23908` | Code 9 file |
| `719bde5` | `05e8a44` | §10 của Pi Em |

- Cả 3 commit remote đã có sẵn local sau `git fetch origin` (kiểm `git cat-file -t` cả 3 đều là `commit`); remote main `05e8a44c2057d90bebc7aba6c207e562da6e27b1`.
- Tiêu đề 3 cặp commit giống nhau từng cặp (xem log `~/workspace/day42-shots/sha-map42.log`).

#### 3.2. Diff `d2d1e1f` ↔ `4f23908` (code 9 file) — CHỈ khác ci.yml

- `git diff --stat d2d1e1f 4f23908`: **1 file, 256 deletions** — `.github/workflows/ci.yml`.
- `git diff --name-only d2d1e1f 4f23908`: chỉ `.github/workflows/ci.yml`. **Không có file nào khác.**
- Nội dung diff: toàn bộ 256 dòng của `ci.yml` bị **XÓA** ở phía remote (`deleted file mode 100644`, `--- a/.github/workflows/ci.yml` → `/dev/null`). Không phải sửa nội dung — remote `4f23908` **không có file ci.yml**.
- Kiểm thêm: `ci.yml` CÓ trong cả 3 commit local (`2925386`, `d2d1e1f`, `719bde5`) và KHÔNG có trong cả 3 commit remote (`9839c09`, `4f23908`, `05e8a44`). Nghĩa là **remote main hiện tại không có `.github/workflows/ci.yml`** — CI không chạy trên remote (khớp mục "CI chưa xanh" ở "Các mục khác chưa kiểm"). Đây là khác biệt về hướng (xóa toàn bộ file), không phải khác thêm file — vẫn trong dự kiến "chỉ khác ci.yml", nhưng ghi rõ để coordinator/Henry quyết: dán lại ci.yml qua GitHub web (mục D) sẽ thêm lại file này.

#### 3.3. Diff `719bde5` ↔ `05e8a44` (§10 của Pi Em) — CHỈ khác ci.yml

- `git diff --stat 719bde5 05e8a44`: **1 file, 256 deletions** — `.github/workflows/ci.yml` (xóa toàn bộ, y hệt mục 3.2).
- `git diff --name-only 719bde5 05e8a44`: chỉ `.github/workflows/ci.yml`. **Không có file nào khác.**
- Log đầy đủ cả hai diff: `~/workspace/day42-shots/sha-map42.log` (kiểm lúc 07:26:15 giờ VN 03/12).

#### 3.4. Hồ sơ sau đẩy Ngày 41 — ĐÃ KIỂM

- Remote main `05e8a44`, tag `v1.0-rc14` trỏ commit `05e8a44` (kiểm local + `git ls-remote origin refs/tags/v1.0-rc14` → `7cdbaa79df01f67bb6347e2b3a0fc85f9f51976d` trỏ `05e8a44`).
- Live `/api/health` trả `{"ok":true,"commit":"05e8a44"}` khớp remote main (kiểm lúc ~07:16 giờ VN 03/12, coordinator; kiểm lại ~07:26:35 giờ VN 03/12, Ai Đìa/Đì Zai, log `~/workspace/day42-shots/live-health42.log` — khớp).
- **10/10 tên trường nội bộ = 0 lần xuất hiện trong HTML trang chủ live** (`bankCode`, `accountNumber`, `accountName`, `transferNoteTemplate`, `bankEnabled`, `telegramChatId`, `telegramEnabled`, `notifyEnabled`, `notifyOwnerEmail`, `notifySendCustomerConfirmation`) — kiểm lúc ~07:16 giờ VN 03/12 (coordinator); kiểm độc lập lại ~07:27 giờ VN 03/12 (Ai Đìa/Đì Zai): home live 120.515 byte, cả 10 trường đều 0 lần. Chỉ ghi TÊN trường, không chép giá trị thật.
- Live-check sau đẩy: home 200, **smoke 22/22, go-live 6/6, security 24/24**, `robots.txt` trả `Disallow: /` (lập chỉ mục vẫn TẮT — kiểm lại ~07:26:35 giờ VN 03/12: `User-Agent: *`, `Disallow: /`).
- Lần kiểm đầu sau đẩy ~90s vẫn là rc13 cũ (Vercel chưa deploy xong), kiểm lại sau 120s thì đúng rc14.

## CHƯA KIỂM (có lý do + người chịu trách nhiệm)

### Ưu tiên 2. Test chống hồi quy lộ settings — ĐÃ KIỂM (xem mục ĐÃ KIỂM)

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, ngày thứ tám trì hoãn (Henry)

- Xem đầu báo cáo: cron 503, health/backup `{"ok":false}` cả đầu phiên (~07:25) lẫn kiểm lại (~07:26), home 200. Henry vẫn chưa xong Phần F và chưa quyết định theo hai lựa chọn (làm Phần F kèm ngày giờ dự kiến, hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn — tối đa 7 ngày theo lưu ý mới của Claude).
- Đây là **ngày thứ tám liên tiếp** mục này trì hoãn (Ngày 35–42). **Rủi ro nghiêm trọng — production không có bản sao lưu nào chạy được, chưa từng diễn tập khôi phục từ bản live.** **go-live bị chặn bởi A.** Không giả lập, không chặn đóng Ngày 42. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37).

### D. Việc của Henry — CHƯA KIỂM

- Henry xem trong 10 trường nội bộ, trường nào đã có giá trị thật trước rc14 — chỉ ghi tên + có/không, team KHÔNG tự tra giá trị thật trong DB live. Người chịu trách nhiệm: **Henry**.
- Xác nhận repo `dinhhuong105/flowershop` công khai hay riêng tư bằng cửa sổ ẩn danh. Người chịu trách nhiệm: **Henry**.
- Chạy `npm audit --omit=dev` ở máy có mạng và dán kết quả (VM bị proxy chặn 403). Nếu có high/critical thì thành mục riêng (báo lại Pi Em để quyết định có cần sửa code/tag rc15 không). Người chịu trách nhiệm: **Henry**.
- Dán `docs/ci/ci.yml.txt` qua GitHub web vào `.github/workflows/ci.yml` rồi xem CI lần đầu xanh hay đỏ (hướng dẫn 3 bước ở đầu file). Lưu ý: remote main hiện KHÔNG có file này (xem mục 3.2) — dán lại sẽ thêm mới toàn bộ file. Người chịu trách nhiệm: **Henry**.
- Xác nhận mật khẩu DB local "không dùng lại ở Vercel hay nơi khác" hoặc quyết định xoay (verdict Ngày 36). Người chịu trách nhiệm: **Henry**.

### Các mục khác chưa kiểm

- Flake 2 (restore 42501): chỉ theo dõi — giữ nguyên trạng thái từ Ngày 41 (2 battery Ngày 41 đều không tái hiện, test-db 304/304 cả 2 lần, 0 failing sections). Không đào thêm khi chưa có tái hiện.
- Flake "server e2e chết giữa suite": vẫn mở (2 battery Ngày 41 đều không SERVER DIED — theo dõi tiếp bằng harness chẩn đoán, không retry ngầm).
- Hydration #418: đếm trong log e2e — Ngày 41 đều 0; tiếp tục đếm, chưa phải lỗi chặn.
- CI trên remote chưa từng xanh (cần Henry dán ci.yml) — rủi ro đứng. Remote main hiện không có file ci.yml (xem mục 3.2).
- Nhánh `FAIL-failing-sections` của proof-loop38.sh chưa được kiểm thực nghiệm bằng log test-db fail thật (từ Ngày 40, không thuộc phạm vi Ngày 42).

## §7. Đếm file Ngày 42 + kết luận

- Đếm file (MỘT cách duy nhất, so với remote main `05e8a44`, bỏ ci.yml): **3 file, +469/−0** — `docs/reports/ngay-42.md` (mới, +108/−0: báo cáo này, 108 dòng, chưa kể §10 của Pi Em — §10 sẽ làm số đếm tăng thêm khi Pi Em kiểm độc lập xong), `scripts/check-no-internal-settings.ts` (mới, +349/−0: phép kiểm HTTP chống hồi quy), `scripts/test-security.mjs` (+12/−0: thêm bước kiểm vào test:security). `src/app/layout.tsx` diff cuối = 0 (chỉ tạm đổi cho red-first rồi khôi phục).
- Chỉ đổi test/script/docs, không đổi code sản xuất → **giữ v1.0-rc14, không tag mới**.
- Kết luận: phép kiểm HTTP chống hồi quy đã vào repo + test:security (red-first: revert `settings={settings}` → 48 dòng FAIL; khôi phục `toPublicSettings` → 57 dòng PASS; marker khôi phục 16/16 cả khi test FAIL, hash SHA-256 `0479a807e1c4d51d` giống hệt 4 lần chụp, baseline 21/3/4); test:security chạy lại TẤT CẢ ĐẠT (8/8 bước, gồm bước mới); **2 battery liên tiếp EXIT=0 (760/760 + 304/304 + 164/164, 418=0, SERVER DIED 0)**; test:head ĐẠT; live 22/22 + 6/6 + 24/24; bảng ánh xạ SHA Ngày 41 khớp (cả hai diff chỉ khác ci.yml — remote xóa toàn bộ file, cần Henry dán lại); hồ sơ sau đẩy Ngày 41 đầy đủ (live health khớp rc14, 10/10 trường nội bộ 0 lần trên home live, smoke 22/22 + go-live 6/6 + security 24/24, robots Disallow: /); A và D vẫn CHƯA KIỂM (Henry), A là rủi ro nghiêm trọng ngày thứ tám.

## §10. Kiểm độc lập của Pi Em (03/12 ~08:12–08:29 giờ VN)

### 10.1. Đọc code — ĐẠT

- `scripts/check-no-internal-settings.ts` (mới, 349 dòng): seed marker giả vào 10 trường nội bộ + 6 trường công khai; khởi server standalone RIÊNG trên cổng trống (từ 3442); tải `/`, `/hoa-tuoi/bo-hong-do-tinh-yeu` (slug thật — script kiểm slug trong DB trước để không xanh giả trên trang 404), `/cart`; assert KHÔNG có marker nội bộ (6 trường chuỗi) và KHÔNG có tên key nội bộ (cả 10 trường) trong HTML/RSC, đồng thời 3 trường công khai (`siteName`, `hotline`, `topBarNote`) PHẢI vẫn hiện. Khôi phục trong `try/finally` + `main().catch` (cố khôi phục lần cuối nếu crash trước khối finally) — marker được trả về gốc kể cả khi test FAIL; đối chiếu lại từng trường sau restore (chỉ in số trường khớp, KHÔNG in giá trị thật). An toàn: chỉ chạy khi `DATABASE_URL` là localhost (từ chối remote); file gốc đã tồn tại thì từ chối seed (chống ghi đè gốc); có chế độ `restore` thủ công; đếm baseline products/orders/categories trước và sau. Tích hợp: `scripts/test-security.mjs` (+12/−0) thêm bước cuối nhóm kiểm động — nếu ai đó sửa `layout.tsx` về lại `settings={settings}` thì battery PHẢI FAIL ở đây. Comment đầu file ghi rõ: KHÔNG thay thế unit test `toPublicSettings` (vẫn giữ); KHÔNG áp cho trang đơn chuyển khoản (STK hiển thị có chủ đích).
- Lý do dùng server riêng thay vì :3000: `getSettings()` đọc qua `unstable_cache` (tag `site-settings`, không TTL) nên seed sau khi server chạy sẽ không làm mất hiệu lực cache — kiểm trên :3000 sẽ xanh giả. Server riêng khởi động với cache đĩa đã xóa nên đọc đúng marker vừa seed. Bước chạy CUỐI nhóm kiểm động vì nó xóa cache đĩa của standalone khi khởi server riêng — đúng.
- Lưu ý nhỏ (không phải lỗi, ghi để ngày sau xem xét): đường dẫn file gốc `markers42-originals.json` ghi cứng vào `~/workspace/day42-shots/` — nếu ngày sau dùng lại script này thì file vẫn nằm ở thư mục ngày 42 (vô hại nhưng tên gây nhầm). Ngoài ra 4 trường boolean nội bộ seed giá trị chuỗi `"true"` — chỉ kiểm bằng tên key (đúng, vì `"true"` xuất hiện khắp HTML nên không kiểm marker được).
- `src/app/layout.tsx` diff cuối = 0 (kiểm lại: `git diff 719bde5 -- src/app/layout.tsx` = rỗng) — chỉ tạm đổi cho red-first rồi khôi phục nguyên văn. Không đổi code sản xuất → giữ rc14.

### 10.2. Kiểm log của team — ĐẠT

- Đếm file tự chạy: 3 file, +469/−0 (báo cáo +108/−0, check-no-internal-settings.ts +349/−0, test-security.mjs +12/−0) — khớp §7.
- Red-first: `red-regress42.log` — đếm lại: **48 dòng FAIL** (16/trang × 3 trang: 6 marker chuỗi + 10 tên key), kết thúc `check-no-internal-settings: FAIL`, baseline sau kiểm 21/3/4 không đổi. `green-regress42.log` — đếm lại: **57 dòng PASS** (19/trang × 3 trang), kết thúc `check-no-internal-settings: PASS`. Revert `settings={settings}` compile được — đúng lỗ hổng kiểu cấu trúc Claude chỉ ra (không phải lỗi build).
- Marker khôi phục: hash SHA-256 `0479a807e1c4d51d` giống hệt ở cả 4 lần chụp (`snap-*.log`: trước-đỏ, sau-đỏ, sau-xanh, cuối-cùng) — gồm cả sau lần chạy đỏ (test FAIL). File `markers42-originals.json` không còn (đã xóa sau restore — kiểm lại: không còn file). Baseline sau cùng 21/3/4, allowIndexing=false.
- `test-security42-run2.log`: **exit 0, TẤT CẢ ĐẠT — cả 8 bước OK**, gồm bước mới `kiểm không lộ settings nội bộ (HTTP) OK`; `restore: 16/16 trường khớp giá trị gốc`. Lần 1 FAIL giả ở S4 do server :3000 cũ (PID 21078, do ca Ngày 41 để lại) vẫn chạy khi build xóa `.next/standalone-server.log` — đúng bẫy đã ghi trong `verify.sh`; đã kill đúng PID 21078 rồi chạy lại — xử lý đúng, không giấu.
- Battery 1 của team (`verify-full42-run1.log`, 07:35:50→07:52:02, 5 poll): EXIT=0 — unit 760/760, test-db 304/304 (0 failing sections, `check-test-db-log: OK`), build PASS, test-security PASS (gồm bước mới OK), e2e 164/164 (31+16+50+13+54), 418/Hydration 0, SERVER DIED 0, allowIndexing false/false, đầu log HEAD `8a603f3…` + cây làm việc: sạch, battery.pid đã xóa sau DONE, baseline ĐÚNG.
- Battery 2 của team (`verify-full42-run2.log`, 07:54:07→08:08:49, 4 poll): EXIT=0 — cùng số đếm (760/760 + 304/304 + 164/164, 418=0, SERVER DIED 0, allowIndexing false/false). Kiểm lại từ thư mục con: unit `ℹ pass 760, fail 0`; test-db `ℹ pass 304, fail 0` (cả 2 lần).
- test:head của team (`test-head42.log`): TẤT CẢ ĐẠT (5 PASS + 2 SKIP volatile). Live-check của team (rc14): smoke 22/22, go-live 6/6, security 24/24; lập chỉ mục TẮT; chuyển khoản TẮT.

### 10.3. Bảng ánh xạ SHA Ngày 41 — Pi Em kiểm lại, ĐẠT

- `git diff d2d1e1f 4f23908` (tự chạy lại): **1 file, 256 deletions** — chỉ `.github/workflows/ci.yml` (xóa toàn bộ). `git diff 719bde5 05e8a44`: y hệt — 1 file, 256 deletions, chỉ ci.yml.
- `git ls-tree -r origin/main --name-only | grep ci.yml`: chỉ `docs/ci/ci.yml.txt` — **remote main hiện KHÔNG có `.github/workflows/ci.yml`** (đúng như báo cáo). Local HEAD có cả `.github/workflows/ci.yml` + `docs/ci/ci.yml.txt`. Nghĩa là CI không chạy trên remote — khớp mục "CI chưa xanh". Henry dán lại qua GitHub web sẽ thêm mới toàn bộ file (không phải cập nhật).
- Bảng ánh xạ khớp: 2925386→9839c09 (chỉ file báo cáo — tiêu đề nhắc cả phần sửa code nhưng nội dung chỉ có file báo cáo, code nằm ở 4f23908), d2d1e1f→4f23908 (code 9 file), 719bde5→05e8a44 (§10). Tiêu đề 3 cặp commit giống nhau từng cặp.

### 10.4. Hồ sơ sau đẩy Ngày 41 — Pi Em kiểm lại, ĐẠT

- Remote main `05e8a44`, tag `v1.0-rc14` trỏ commit `05e8a44` (kiểm local + ls-remote: tag object `7cdbaa79…` trỏ `05e8a44`).
- Live `/api/health` trả `{"ok":true,"commit":"05e8a44"}` khớp remote main (kiểm lại ~08:29 giờ VN 03/12 — vẫn rc14, xem 10.7).
- 10/10 tên trường nội bộ = 0 lần trong HTML trang chủ live (kiểm độc lập lại ~07:27 giờ VN 03/12 bởi Ai Đìa/Đì Zai: home live 120.515 byte, cả 10 trường đều 0 lần; Pi Em kiểm lại ~08:29: live health vẫn `commit 05e8a44`, xem 10.7). Chỉ ghi TÊN trường, không chép giá trị thật.

### 10.5. Battery riêng của Pi Em — EXIT=0 đầy đủ

- `pi-verify-full42.log` (08:12:04→08:26:24 giờ VN), poll bằng battery-status.sh trong cùng lượt làm việc, 4 lần: #1 08:17:14 RUNNING (e2e shop, log đứng 0s), #2 08:22:16 RUNNING (e2e quality, log đứng 16s), #3 08:25:19 RUNNING (e2e quality, log đứng 2s), #4 08:28:21 DONE EXIT=0 (kết thúc thật 08:26:24).
- Đầu log ghi đúng HEAD: `8572bdb…`, cây làm việc: sạch (chạy trên cây đã commit) — truy vết Ngày 40-5 hoạt động đúng.
- Typecheck PASS, lint PASS, unit **760/760**, test-db **304/304** (0 failing sections), build PASS, test-security PASS (gồm bước mới `kiểm không lộ settings nội bộ (HTTP) OK` — phép kiểm Ngày 42 chạy trong battery của Pi Em và xanh); e2e **164/164** (shop 31, checkout 16, admin 50, totp 13, quality 54); đếm 418/Hydration = 0; SERVER DIED 0; guard "check-test-db-log: OK" chạy 1 lần; allowIndexing trước/sau test-db: false/false; thư mục con `run-2026-12-03_08-12-04` có đúng 1 file e2e + log server từng suite + 5 health log; battery.pid đã bị xóa sau DONE; baseline sau chạy 21/3/4, allowIndexing=false, không khóa giữ.

### 10.6. test:head của riêng Pi Em — ĐẠT

- Server standalone khởi động lại bằng `scripts/start-standalone.sh 3000` (trang chủ 200); `npm run test:head` → **TẤT CẢ ĐẠT** (log `~/workspace/day42-pi-shots/pi-test-head42.log`, 5 PASS + 2 SKIP volatile category-child + news-detail 404 — giống team).

### 10.7. A kiểm lại — vẫn CHƯA KIỂM (ngày thứ tám), "chưa quyết định"

- Kiểm lại sau battery (~08:29 giờ VN 03/12): live `GET /api/cron/daily` → **503**, `/api/health/backup` → `{"ok":false}`, home 200; live `/api/health` → `{"ok":true,"commit":"05e8a44"}` (vẫn rc14). Henry vẫn chưa xong Phần F và chưa trả lời hai lựa chọn (làm Phần F kèm ngày giờ dự kiến, hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn — tối đa 7 ngày theo lưu ý mới của Claude) — ghi rõ **"chưa quyết định"**, không coi im lặng là chấp nhận rủi ro (dòng đầu báo cáo vẫn đúng). `restore-drill.sh` với bản live đầu tiên không chạy được (chưa có bản live nào). **go-live vẫn bị chặn bởi A.**

### 10.8. Chưa kiểm / chưa xác minh

- npm audit --omit=dev (của Henry, VM vẫn bị proxy chặn 403).

### 10.9. Kết luận kiểm độc lập

- Code Ngày 42 đúng đặc tả (phép kiểm HTTP chống hồi quy vào repo + test:security, red-first 48 FAIL/57 PASS, marker khôi phục 16/16 cả khi FAIL, bảng ánh xạ SHA + diff chỉ khác ci.yml đã kiểm lại, hồ sơ sau đẩy Ngày 41 đầy đủ); log team đúng; battery của Pi Em EXIT=0 đầy đủ (760/760 + 304/304 + 164/164, bước mới chạy xanh trong battery); test:head ĐẠT.
- A vẫn CHƯA KIỂM ngày thứ tám, "chưa quyết định"; go-live bị chặn bởi A (dòng đầu báo cáo vẫn đúng).
- Đếm file cuối (so với remote main 05e8a44, bỏ ci.yml): 3 file, +469/−0 + §10 này — tính lại sau khi viết xong §10 (xem 10.10); chỉ đổi test/script/docs, không đổi code sản xuất → **giữ v1.0-rc14, không tag mới**.

### 10.10. Đếm file cuối (sau §10)

- Báo cáo này tăng 108 → 167 dòng (do §10), nên đếm file cuối so với remote main `05e8a44` (bỏ ci.yml) là: **3 file, +528/−0** — `docs/reports/ngay-42.md` +167/−0, `scripts/check-no-internal-settings.ts` +349/−0, `scripts/test-security.mjs` +12/−0. Chỉ đổi test/script/docs, không đổi code sản xuất → **giữ v1.0-rc14, không tag mới**.
