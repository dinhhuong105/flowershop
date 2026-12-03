# Báo cáo Ngày 43 — sửa lỗi restore() + rủi ro cache marker, bảng ánh xạ SHA Ngày 42 + hồ sơ sau đẩy (giữ rc14)

- Base: remote main `b1ffb07` (sau Ngày 42), local main `18e7b69`, tag `v1.0-rc14` trỏ commit `05e8a44`.
- Tag đích: **giữ v1.0-rc14, không tag mới** (Ngày 43 chỉ đổi test/script/docs, không đổi code sản xuất; `git diff b1ffb07 -- src/` rỗng — xem cuối báo cáo).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM ngày thứ chín liên tiếp vì Henry chưa xong Phần F và chưa quyết định (xem mục A). Production hiện chưa có bản sao lưu nào chạy được. Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.

## Trạng thái A — CHƯA KIỂM, ngày thứ chín (Henry) — "chưa quyết định"

- Kiểm đầu phiên 03/12 ~08:46 giờ VN (Ai Đìa/Đì Zai, log `~/workspace/day43-shots/a-check43.log`): live `GET /api/cron/daily` → **503** (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → **503** (`{"ok":false}`), home 200, live `/api/health` → **{"ok":true,"commit":"b1ffb07"}** (khớp remote main mới sau đẩy Ngày 42).
- Kiểm lại cuối phiên 03/12 ~08:47 giờ VN (Ai Đìa/Đì Zai, cùng log): live `GET /api/cron/daily` → **503** (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → **503** (`{"ok":false}`), home 200, live `/api/health` → **{"ok":true,"commit":"b1ffb07"}** — khớp mốc ~08:46, A vẫn CHƯA KIỂM.
- Đây là **ngày thứ chín liên tiếp** mục này trì hoãn (Ngày 35, 36, 37, 38, 39, 40, 41, 42, 43). Henry chưa trả lời về hai lựa chọn của đặc tả Ngày 43 — (1) làm Phần F kèm ngày giờ dự kiến (Claude khuyên chọn hướng này), hoặc (2) chấp nhận rủi ro bằng văn bản, hạn tối đa 7 ngày — ghi rõ **"chưa quyết định"**, không coi im lặng là chấp nhận rủi ro (theo đặc tả). Lựa chọn (2) chỉ ghi nhận rủi ro, không biến A thành ĐÃ KIỂM. **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 43. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Vì A chưa xong nên **không chạy được** `restore-drill.sh` với bản live đầu tiên (chưa có bản live nào) — đây là kết quả kiểm thứ ba theo đặc tả, không phải thiếu sót của team.
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37). Nếu Henry chọn chấp nhận rủi ro bằng văn bản thì ghi nguyên văn lựa chọn + ngày hết hạn vào báo cáo ngày đó.

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### Ưu tiên 2. Sửa lỗi restore() trong check-no-internal-settings.ts — ĐÃ KIỂM

- **Bối cảnh môi trường:** VM bị thay trong phiên (PostgreSQL down, DB `hoa_shop` + role `hoa` không còn). Nhóm code dựng lại bằng `bash scripts/rebuild-vm.sh` lúc 08:47 giờ VN 03/12 — **EXIT=0, tự kiểm PASS** (baseline 21 sản phẩm / 3 đơn / 4 danh mục, allowIndexing=false). Log `~/workspace/day43-shots/rebuild-vm43.log`. Đây là lần thay VM thứ 5 trong 3 ngày (Ngày 37, 38, 40, 41, 43).
- **Lỗi Claude tìm ra (đọc code):** `restore()` gọi `fs.unlinkSync(ORIGINALS)` vô điều kiện — xóa file gốc cả khi khôi phục chưa khớp (`mismatched` non-empty). Nếu một lệnh ghi lỗi, giá trị gốc bị mất trong khi thông báo lại bảo chạy lại `restore` — mà restore lại không còn file để đọc.
- **Cách ép lỗi ghi (ghi rõ vì gợi ý ban đầu không dùng được):** gợi ý dùng DATABASE_URL cổng chết KHÔNG tái hiện được lỗi này — `findMany()` xác minh trong restore() cũng throw nên restore() thoát trước khi tới `unlinkSync`. Nhóm code ép lỗi đúng đường bằng `REVOKE INSERT, UPDATE, DELETE ON site_settings FROM hoa` (ghi throw 42501 permission-denied, đọc `findMany` vẫn chạy → mismatched đầy). Quyền đã GRANT lại đầy đủ sau green (kiểm tra cuối `t|t|t|t`).
- **Red-first — Đỏ (code CŨ, log `~/workspace/day43-shots/red-restore43.log`, 08:50:50→08:50:52 giờ VN):** seed marker MARK43 vào DB (11/16 trường mang marker), REVOKE quyền ghi, chạy `npx tsx scripts/check-no-internal-settings.ts restore` → restore **1/16 khớp** (chỉ `general.logo` khớp do marker `""` trùng giá trị gốc), 15 trường CHƯA KHỚP, lỗi ghi 42501, exit 1 — và **file gốc ĐÃ MẤT** (bị `unlinkSync` xóa), DB còn 11 marker MARK43. Lỗi chứng minh xong: code cũ xóa file gốc dù restore chưa khớp — giá trị gốc MẤT, không chạy lại restore được.
- **Sửa (diff `scripts/check-no-internal-settings.ts`):** chỉ `unlinkSync` khi `mismatched` rỗng **và** không có lỗi ghi; ngược lại GIỮ file + in rõ hướng dẫn chạy lại `npx tsx scripts/check-no-internal-settings.ts restore`. Mọi hành vi khác giữ nguyên (seed, kiểm HTML/RSC, restore trong try/finally, chế độ `restore` thủ công).
- **Green (code MỚI, log `~/workspace/day43-shots/green-restore43.log`, 08:51:39→08:51:43 giờ VN):** REVOKE vẫn bật, chạy restore → exit 1, 1/16 khớp, **file gốc CÒN** (giữ lại để chạy restore lại được); GRANT lại quyền ghi, chạy lại restore → exit 0, **16/16 khớp giá trị gốc, file gốc đã xóa**, đối chiếu DB với backup gốc 16/16, không còn MARK43 trong DB.
- **Lỗi này có gây hại thực tế ở Ngày 42 không: KHÔNG** — cả 3 lần chạy Ngày 42 đều 16/16 nên `unlinkSync` vô điều kiện chưa từng kích hoạt sai. Hành vi đúng sau sửa: file gốc chỉ xóa khi khôi phục khớp hết và không có lỗi ghi; còn chưa khớp/lỗi thì giữ file để chạy restore lại được.
- Tét Tơ kiểm độc lập sau sửa: `tsc --noEmit` EXIT=0; `eslint scripts/check-no-internal-settings.ts` EXIT=0; phép kiểm HTTP chống hồi quy chạy độc lập **PASS, exit 0** (log `~/workspace/day43-shots/green-regress43.log`, 08:53, baseline 21/3/4 không đổi, restore 16/16, cache 0 file MARK42, DB 0 marker); `npm run test:security` đầy đủ **TẤT CẢ ĐẠT, exit 0** (log `~/workspace/day43-shots/test-security43.log`).

### Ưu tiên 3. Rủi ro cache còn marker — ĐÃ KIỂM (đã tái hiện được)

- **Kết quả tái hiện: ĐÃ TÁI HIỆN ĐƯỢC** (log `~/workspace/day43-shots/cache-repro43.log`, 08:52 giờ VN 03/12). Server riêng render với marker MARK43 (seed 11/16 trường) → cache đĩa `.next/standalone/.next/cache/fetch-cache/` còn **1 file chứa 11 lần xuất hiện MARK43**, kể cả marker nội bộ (`bankCode`, `accountNumber`, `accountName`, `transferNoteTemplate`, `telegramChatId`, `notifyOwnerEmail`) — là object settings đầy đủ do `unstable_cache` ghi. HTML thì không lộ marker nội bộ (bộ lọc vẫn đúng); HTML prerender trong `.next/server` có 0 file chứa marker.
- **Bước tái hiện quyết định:** sau khi khôi phục DB bằng tay (DB sạch 0 marker, cache cố tình để nguyên), bật `:3000` **bằng tay** (`node --env-file=.env .next/standalone/server.js`, không xóa cache): cả 3 trang `/`, `/hoa-tuoi/bo-hong-do-tinh-yeu`, `/cart` đều phục vụ marker công khai cũ (`MARK43-siteName`, `MARK43-hotline`, `MARK43-openHours`, `MARK43-topBarNote`, `MARK43-zalo`) — tức là cache đĩa cũ làm server đang chạy phục vụ dữ liệu marker dù DB đã sạch. Server :3000 không chạy trước khi tái hiện.
- **Đã kiểm thực tế:** server riêng và `:3000` **dùng chung** thư mục cache đĩa (cùng đường dẫn trong `e2e/lib/server.mjs:147` và `scripts/start-standalone.sh:62`).
- **Biện pháp phòng ngừa (trong `scripts/check-no-internal-settings.ts`):**
  - `clearStandaloneCache()` xóa cache đĩa standalone (`.next/standalone/.next/cache`) ngay sau khi dừng server riêng (trong `finally` sau `stopServer`, trước khi restore DB) và khi chạy chế độ `restore` thủ công (lần chạy trước có thể chết giữa chừng sau khi render).
  - Phát hiện `:3000` đang chạy lúc bắt đầu: **cảnh báo rõ ràng, không từ chối chạy** — vì `test:security` luôn có `:3000` chạy ở bước này; từ chối sẽ phá battery. Cảnh báo nêu rõ cache dùng chung, DB mang marker trong lúc kiểm, cache sẽ bị xóa sau khi dừng server riêng, và rủi ro còn lại (request lần đầu tới `:3000` trong lúc kiểm có thể đọc marker) + khuyến nghị không phục vụ traffic thật trong lúc chạy phép kiểm.
  - Xóa cache chung làm `:3000` đang chạy render lại từ DB (đã khôi phục giá trị gốc) — chấp nhận được, đã ghi rõ trong code + comment đầu file.
- **Bằng chứng biện pháp có tác dụng:** sau phép kiểm HTTP xanh (log `green-regress43.log`), cache đĩa còn **0 file MARK42** (trước sửa sẽ còn 1 file như tái hiện); DB 0 marker.
- **Giới hạn còn lại (ghi rõ trong comment đầu file):** cửa sổ rủi ro trong lúc server riêng đang render — request lần đầu tới `:3000` (route chưa có trong cache bộ nhớ của nó) có thể đọc fetch-cache đĩa/DB lúc DB đang mang marker — chỉ khép hẳn khi `:3000` dừng trong lúc kiểm; script hiện chỉ cảnh báo, không ép dừng, để không phá `test:security`. Phép kiểm này chỉ chạy trên DB localhost, không phục vụ traffic thật, nên rủi ro thực tế thấp.

### Ưu tiên 4. Ghi hồ sơ — ĐÃ KIỂM

#### 4.1. Bảng ánh xạ SHA Ngày 42 (local → remote)

| Local | Remote | Nội dung |
|---|---|---|
| `8572bdb` | `1f30124` | Báo cáo + script (test HTTP chống hồi quy, bảng ánh xạ SHA Ngày 41 + hồ sơ sau đẩy) |
| `18e7b69` | `b1ffb07` | §10 của Pi Em |

- Cả 2 commit remote đã có sẵn local sau `git fetch origin` (kiểm `git cat-file -t` cả 2 đều là `commit`); remote main `b1ffb072b1d78c0ad5f78ce951abeac46d9b53d5`.
- Tiêu đề 2 cặp commit giống nhau từng cặp (xem log `~/workspace/day43-shots/sha-map43.log`, kiểm lúc 08:46:59 giờ VN 03/12).
- Diff `8572bdb` ↔ `1f30124` và `18e7b69` ↔ `b1ffb07`: mỗi cặp **chỉ khác `.github/workflows/ci.yml` — 1 file, 256 deletions** (xóa toàn bộ file ở phía remote, y hệt Ngày 42). Remote main hiện KHÔNG có `.github/workflows/ci.yml` (chỉ còn `docs/ci/ci.yml.txt`) — CI không chạy trên remote; Henry dán lại qua GitHub web sẽ thêm mới toàn bộ file.

#### 4.2. Diff `8a603f3..8572bdb` — CHỈ là phần battery thêm vào báo cáo khi amend

- `git diff --stat 8a603f3..8572bdb`: **1 file, +14/−2** — chỉ `docs/reports/ngay-42.md`. `git diff --name-only`: chỉ file báo cáo. **Không có file nào khác.**
- Nội dung diff: thêm mới §6 Battery (2 lần liên tiếp EXIT=0: 760/760 + 304/304 + 164/164, 418=0, SERVER DIED 0) và §7 Kiểm sau cùng (test:head ĐẠT, live 22/22 + 6/6 + 24/24); cập nhật §7 đếm file 457→469 (+96→+108 dòng báo cáo); cập nhật kết luận (thêm 2 battery EXIT=0, bỏ câu "battery Ngày 42 chưa chạy"). Đúng dự kiến "chỉ là phần battery thêm vào báo cáo khi amend" — không có gì khác thêm, không cần báo coordinator. Log đầy đủ: `~/workspace/day43-shots/sha-map43.log`.
- Giải thích vì sao có diff này: battery của team chạy trên `8a603f3` (commit trước khi amend), còn Pi Em chạy battery riêng trên `8572bdb` (commit sau amend, đã gồm §6 + §7).

#### 4.3. Đính chính §10.4 của báo cáo Ngày 42 — ghi vào đây, KHÔNG sửa file báo cáo Ngày 42 đã đẩy

- Tiêu đề §10.4 báo cáo Ngày 42 ghi "Hồ sơ sau đẩy Ngày 41 — Pi Em kiểm lại, ĐẠT" là **ghi sai người kiểm** đối với một phần của mục này. Đính chính như sau:
  - Phép kiểm **10 trường nội bộ = 0 lần xuất hiện trong HTML trang chủ live** (home live 120.515 byte, kiểm lúc ~07:27 giờ VN 03/12) là của **Ai Đìa/Đì Zai**, không phải của Pi Em.
  - Phần **Pi Em kiểm lại lúc ~08:29 giờ VN 03/12** chỉ ghi: live `/api/health` vẫn `{"ok":true,"commit":"05e8a44"}` (vẫn rc14) và mục A (cron 503, health/backup `{"ok":false}`) — xem §10.7 báo cáo Ngày 42.
  - Các phần còn lại của §10.4 (remote main `05e8a44`, tag `v1.0-rc14` trỏ `05e8a44`) là Pi Em kiểm lại, giữ nguyên không đính chính.
- Báo cáo Ngày 42 đã đẩy lên remote thì không sửa lại — đính chính này là hồ sơ chính thức, các ngày sau trích theo bản đính chính.

#### 4.4. Hồ sơ sau đẩy Ngày 42 — ĐÃ KIỂM

- Remote main `b1ffb07`, tag `v1.0-rc14` trỏ commit `05e8a44` (kiểm local + `git ls-remote origin refs/tags/v1.0-rc14` → tag object `7cdbaa79df01f67bb6347e2b3a0fc85f9f51976d` trỏ `05e8a44`) — **không tag mới**, vì Ngày 42 chỉ đổi test/script/docs.
- Live `/api/health` trả `{"ok":true,"commit":"b1ffb07"}` khớp remote main mới (kiểm trực tiếp ~08:46 giờ VN 03/12, Ai Đìa/Đì Zai, log `~/workspace/day43-shots/a-check43.log`) — code giống rc14, chỉ khác test/script/docs.
- Live-check sau đẩy: home 200, **smoke 22/22, go-live 6/6, security 24/24**, `robots.txt` trả `Disallow: /` (lập chỉ mục vẫn TẮT — kiểm lại ~08:46 giờ VN 03/12: `User-Agent: *`, `Disallow: /`, kèm dòng `Sitemap: https://flowershop-steel.vercel.app/sitemap.xml`). **Nguồn số smoke/go-live/security: log của Pi Em ngày 42** (`~/workspace/day42-pi-shots/pi-smoke-live42.log` — PASS 22 FAIL 0; `pi-golive-live42.log` — PASS 6 FAIL 0; `pi-security-live42.log` — 24 PASS 0 FAIL; chạy ~08:29 giờ VN) — Ai Đìa/Đì Zai không bịa lại số này; log team (`~/workspace/day42-shots/smoke-live42.log`, `golive-live42.log`, `security-live42.log`, ~08:11 giờ VN) cùng số đếm. Code live lúc kiểm là rc14, giống hệt b1ffb07 về code sản xuất.
- A vẫn CHƯA KIỂM ngày thứ tám lúc đẩy Ngày 42 (cron 503, health/backup `{"ok":false}`); sang Ngày 43 là ngày thứ chín (xem mục A).

### 6. Battery — 2 lần liên tiếp EXIT=0 — ĐÃ KIỂM

- Tiêu chí đóng (đổi test/script/docs → giữ rc14, cần 2 battery): cả 2 lần đều EXIT=0, chạy liên tiếp trên cùng cây làm việc (HEAD `18e7b69`, có thay đổi chưa commit: script Ưu tiên 2/3 + bản nháp báo cáo này — đầu log ghi đúng HEAD + cây làm việc + hash diff `2fbc969c…` giống nhau cả 2 lần, truy vết Ngày 40-5 hoạt động đúng).
- **Battery 1** (`verify-full43-run1.log`, 08:54:57→09:11:33 giờ VN): **EXIT=0** — typecheck PASS, lint PASS, unit 760/760, test-db 304/304 (0 failing sections, `check-test-db-log: OK`), build PASS, test-security PASS (gồm bước mới `kiểm không lộ settings nội bộ (HTTP) OK` — phép kiểm Ngày 42 với code đã sửa Ngày 43 chạy trong battery và xanh), e2e 164/164 (shop 31 + checkout 16 + admin 50 + totp 13 + quality 54), 418/Hydration 0, không có sự kiện server chết giữa suite trong log, allowIndexing false/false. Poll 5 lần trong cùng lượt làm việc: #1 09:00:00 RUNNING (test-security, log đứng 39s), #2 09:05:03 RUNNING (e2e totp, log đứng 49s), #3 09:08:05 RUNNING (e2e quality, log đứng 58s), #4 09:10:08 RUNNING (e2e quality, log đứng 81s), #5 09:12:xx DONE EXIT=0 (kết thúc thật 09:11:33).
- **Battery 2** (`verify-full43-run2.log`, 09:12:15→09:28:32 giờ VN): **EXIT=0** — typecheck PASS, lint PASS, unit 760/760, test-db 304/304 (0 failing sections, `check-test-db-log: OK`), build PASS, test-security PASS (gồm bước mới OK), e2e 164/164 (31+16+50+13+54), 418/Hydration 0, không có sự kiện server chết giữa suite trong log, allowIndexing false/false. Poll 5 lần trong cùng lượt làm việc: #1 09:17:18 RUNNING (e2e shop, log đứng 1s), #2 09:22:21 RUNNING (e2e quality, log đứng 1s), #3 09:25:24 RUNNING (e2e quality, log đứng 3s), #4 09:28:25 RUNNING (e2e quality, log đứng 158s — vẫn trong ngưỡng bước dài nhất ~6,3 phút), #5 09:30:xx DONE EXIT=0 (kết thúc thật 09:28:32).
- Cả 2 lần đạt: guard "check-test-db-log: OK" chạy mỗi lần; `allowIndexing` trước/sau test-db đều `false`/`false`; mỗi thư mục con có đúng 1 file e2e + log server từng suite + 5 health log; `battery.pid` đã bị xóa sau DONE; đầu log ghi HEAD `18e7b69…` + cây làm việc: có thay đổi chưa commit + hash diff `2fbc969c…`; baseline sau chạy 21/3/4, allowIndexing=false, không khóa giữ. VM đã thay 1 lần trong Ngày 43 (trước khi nhóm code bắt đầu, dựng lại bằng rebuild-vm.sh EXIT=0 — xem Ưu tiên 2); không thay thêm trong lúc chạy battery.

### 7. Kiểm sau cùng — ĐÃ KIỂM

- `npm run test:head` exit 0 — **TẤT CẢ ĐẠT** (server standalone :3000 khởi động lại bằng `scripts/start-standalone.sh 3000`, trang chủ 200; 5 PASS + 2 SKIP volatile 404: category-child, news-detail — giống Ngày 37–42). Log `~/workspace/day43-shots/test-head43.log`.
- Live (code b1ffb07 — Ngày 43 không đổi code sản xuất nên live vẫn là bản Ngày 42): smoke 22/22, go-live 6/6, security 24/24; lập chỉ mục TẮT (robots.txt chặn toàn bộ); chuyển khoản TẮT. Log `smoke-live43.log`, `golive-live43.log`, `security-live43.log`.

## CHƯA KIỂM (có lý do + người chịu trách nhiệm)

### Ưu tiên 2. Sửa lỗi restore() — ĐÃ KIỂM (xem mục ĐÃ KIỂM)

### Ưu tiên 3. Rủi ro cache còn marker — ĐÃ KIỂM (xem mục ĐÃ KIỂM)

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, ngày thứ chín trì hoãn (Henry)

- Xem đầu báo cáo: cron 503 (`{"ok":false,"error":"missing-secret-env"}`), health/backup `{"ok":false}` (HTTP 503) cả đầu phiên (~08:46) lẫn kiểm lại cuối phiên (~08:47), home 200. Henry vẫn chưa xong Phần F và chưa quyết định theo hai lựa chọn (làm Phần F kèm ngày giờ dự kiến — Claude khuyên chọn hướng này, hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn — tối đa 7 ngày theo lưu ý của Claude).
- Đây là **ngày thứ chín liên tiếp** mục này trì hoãn (Ngày 35–43). **Rủi ro nghiêm trọng — production không có bản sao lưu nào chạy được, chưa từng diễn tập khôi phục từ bản live.** **go-live bị chặn bởi A.** Không giả lập, không chặn đóng Ngày 43. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37).

### D. Việc của Henry — CHƯA KIỂM

- Henry xem trong 10 trường nội bộ, trường nào đã có giá trị thật trước rc14 — chỉ ghi tên + có/không, team KHÔNG tự tra giá trị thật trong DB live. Người chịu trách nhiệm: **Henry**.
- Quyết định repo `dinhhuong105/flowershop` công khai hay riêng tư. Claude đã xác nhận repo **ĐANG CÔNG KHAI, clone ẩn danh được**. Nếu không chủ ý công khai thì chuyển sang riêng tư — việc này không xóa được các bản đã bị sao chép trước đó. Người chịu trách nhiệm: **Henry**.
- Chạy `npm audit --omit=dev` ở máy có mạng và dán kết quả (VM bị proxy chặn 403). Nếu có high/critical thì thành mục riêng (báo lại Pi Em để quyết định có cần sửa code/tag rc15 không). Người chịu trách nhiệm: **Henry**.
- Dán `docs/ci/ci.yml.txt` qua GitHub web vào `.github/workflows/ci.yml` rồi xem CI lần đầu xanh hay đỏ (hướng dẫn 3 bước ở đầu file). Lưu ý: remote main hiện KHÔNG có file này (xem mục 4.1) — dán lại sẽ thêm mới toàn bộ file. Người chịu trách nhiệm: **Henry**.
- Xác nhận mật khẩu DB local "không dùng lại ở Vercel hay nơi khác" hoặc quyết định xoay (verdict Ngày 36). Người chịu trách nhiệm: **Henry**.

### Các mục khác chưa kiểm

- Flake 2 (restore 42501): chỉ theo dõi — giữ nguyên trạng thái từ Ngày 42 (2 battery Ngày 42 đều không tái hiện, test-db 304/304 cả 2 lần, 0 failing sections). Không đào thêm khi chưa có tái hiện.
- Flake "server e2e chết giữa suite": vẫn mở (2 battery Ngày 42 đều không SERVER DIED — theo dõi tiếp bằng harness chẩn đoán, không retry ngầm).
- Hydration #418: đếm trong log e2e — Ngày 42 đều 0; tiếp tục đếm, chưa phải lỗi chặn.
- CI trên remote chưa từng xanh (cần Henry dán ci.yml) — rủi ro đứng. Remote main hiện không có file ci.yml (xem mục 4.1).
- Nhánh `FAIL-failing-sections` của proof-loop38.sh chưa được kiểm thực nghiệm bằng log test-db fail thật (từ Ngày 40, không thuộc phạm vi Ngày 43).

## §7. Đếm file Ngày 43 + kết luận

- Đếm file (MỘT cách duy nhất, so với remote main `b1ffb07`, bỏ ci.yml): **2 file, +80/−8 + báo cáo này** — `scripts/check-no-internal-settings.ts` (+80/−8: sửa lỗi restore() + xóa cache standalone + cảnh báo :3000), `docs/reports/ngay-43.md` (mới: báo cáo này — số dòng và số đếm cuối tính lại sau khi Pi Em viết xong §10, xem §10). `src/` diff = 0 (không đổi code sản xuất).
- Chỉ đổi test/script/docs, không đổi code sản xuất → **giữ v1.0-rc14, không tag mới**.
- Kết luận: lỗi restore() đã sửa đúng đặc tả (red-first: code cũ xóa mất file gốc khi ép lỗi ghi bằng REVOKE 42501 — restore 1/16, exit 1, file ĐÃ MẤT, DB còn 11 marker MARK43; code mới giữ file khi lỗi, chạy lại sau GRANT thì 16/16, file đã xóa, DB sạch; lỗi này không gây hại thực tế ở Ngày 42 vì cả 3 lần đều 16/16); rủi ro cache còn marker đã TÁI HIỆN ĐƯỢC (1 file fetch-cache chứa 11 marker MARK43 kể cả nội bộ; :3000 bật tay sau restore vẫn phục vụ marker công khai cũ trên cả 3 trang) và đã vá (xóa cache đĩa standalone sau khi dừng server riêng + khi chạy `restore` thủ công; cảnh báo rõ khi :3000 đang chạy, không từ chối chạy để khỏi phá test:security; sau phép kiểm xanh cache còn 0 file MARK42); test:security chạy lại TẤT CẢ ĐẠT (gồm bước mới); **2 battery liên tiếp EXIT=0 (760/760 + 304/304 + 164/164, 418=0, không có sự kiện server chết giữa suite)**; test:head ĐẠT; live 22/22 + 6/6 + 24/24; bảng ánh xạ SHA Ngày 42 khớp (cả hai diff cặp chỉ khác ci.yml — remote xóa toàn bộ file, cần Henry dán lại); diff `8a603f3..8572bdb` đúng dự kiến (+14/−2, chỉ báo cáo); đính chính §10.4 đã ghi đúng người kiểm; hồ sơ sau đẩy Ngày 42 đầy đủ (remote main `b1ffb07`, tag rc14 trỏ `05e8a44` không tag mới, live health khớp `b1ffb07`, live-check 22/22 + 6/6 + 24/24, robots `Disallow: /`); A và D vẫn CHƯA KIỂM (Henry), A là rủi ro nghiêm trọng ngày thứ chín.

## §10. Kiểm độc lập của Pi Em (03/12 ~09:33–09:50 giờ VN)

### 10.1. Đọc code — ĐẠT

- `scripts/check-no-internal-settings.ts` (+80/−8 so với b1ffb07): `restore()` giờ chỉ `unlinkSync(ORIGINALS)` khi `mismatched.length === 0 && errors.length === 0`; còn chưa khớp/lỗi thì GIỮ file + in rõ hướng dẫn chạy lại `npx tsx scripts/check-no-internal-settings.ts restore` — đúng lỗi Claude nêu. `clearStandaloneCache()` xóa đệ quy `.next/standalone/.next/cache` (force, có cảnh báo nếu xóa lỗi nhưng không fail phép kiểm); gọi trong `finally` sau `stopServer` (trước khi restore DB) và trong chế độ `restore` thủ công. `server3000Up()` phát hiện :3000 đang chạy → cảnh báo rõ về cache dùng chung + rủi ro còn lại, KHÔNG từ chối chạy (đúng — test:security luôn có :3000 chạy ở bước này). Comment đầu file ghi rõ giới hạn còn lại (cửa sổ rủi ro trong lúc server riêng đang render; chỉ khép hẳn khi :3000 dừng trong lúc kiểm; script chỉ cảnh báo, không ép dừng để khỏi phá test:security).
- Lưu ý nhỏ (không phải lỗi): trong chế độ `restore` thủ công, `clearStandaloneCache()` chạy cả khi restore chưa khớp — đúng, vì xóa cache không liên quan tới việc giữ file gốc; và `errors.length === 0` là thừa an toàn (lỗi ghi nào cũng làm trường đó mismatched), nhưng vô hại.
- `git diff b1ffb07 -- src/` = rỗng (kiểm lại) — không đổi code sản xuất → giữ rc14.

### 10.2. Kiểm log của team — ĐẠT

- Đếm file tự chạy: 2 file, +208/−8 (báo cáo +128/−0, script +80/−8) — khớp §7.
- Red-first restore: `red-restore43.log` (code CŨ, 08:50) — restore **1/16 khớp** (chỉ `general.logo` do marker `""` trùng gốc), 15 trường CHƯA KHỚP, lỗi ghi 42501, exit 1, **file gốc ĐÃ MẤT**, DB còn 11 marker MARK43 — lỗi chứng minh xong. `green-restore43.log` (code MỚI, 08:51) — REVOKE vẫn bật → exit 1, 1/16 khớp, **file gốc CÒN**; GRANT lại rồi chạy lại → exit 0, **16/16 khớp, file đã xóa**, DB không còn MARK43. Gợi ý dùng DATABASE_URL cổng chết không tái hiện được lỗi này (findMany xác minh cũng throw nên restore thoát trước khi tới unlinkSync) — team ghi rõ lý do trong log, đúng.
- Cache: `cache-repro43.log` (08:52) — server riêng render marker MARK43 → cache đĩa còn 1 file chứa 11 lần MARK43 kể cả marker nội bộ; HTML không lộ marker nội bộ (bộ lọc đúng); sau khi khôi phục DB bằng tay (DB sạch 0 marker, cache để nguyên), bật `:3000` bằng tay không xóa cache → cả 3 trang đều phục vụ marker công khai cũ — **rủi ro tái hiện được, không chỉ suy luận**. `green-regress43.log` (08:53) — phép kiểm HTTP xanh sau vá, cache đĩa còn **0 file MARK42**. Server riêng và :3000 dùng chung thư mục cache — đã kiểm thực tế (`e2e/lib/server.mjs:147` và `scripts/start-standalone.sh:62` cùng đường dẫn).
- `rebuild-vm43.log`: dựng lại sau VM thay lúc 08:47 — **EXIT=0, tự kiểm PASS** (baseline 21/3/4, allowIndexing=false). Đây là lần thay VM thứ 5 trong 3 ngày.
- `sha-map43.log`: diff `8a603f3..8572bdb` — kiểm lại: **1 file, +14/−2**, chỉ `docs/reports/ngay-42.md` — đúng dự kiến (thêm §6 Battery + §7 Kiểm sau cùng, đếm file 457→469). Bảng ánh xạ SHA Ngày 42 khớp (8572bdb→1f30124, 18e7b69→b1ffb07; cả hai diff cặp chỉ khác ci.yml — 256 deletions, remote không có file).
- Battery 1 của team (`verify-full43-run1.log`, 08:54:57→09:11:33, 5 poll): EXIT=0 — unit 760/760, test-db 304/304 (0 failing sections, `check-test-db-log: OK`), build PASS, test-security PASS (gồm bước mới OK), e2e 164/164 (31+16+50+13+54), 418/Hydration 0, không có sự kiện server chết giữa suite, allowIndexing false/false, đầu log HEAD `18e7b69…` + cây làm việc: có thay đổi chưa commit + hash diff `2fbc969c…`, battery.pid đã xóa sau DONE, baseline ĐÚNG.
- Battery 2 của team (`verify-full43-run2.log`, 09:12:15→09:28:32, 5 poll): EXIT=0 — cùng số đếm (760/760 + 304/304 + 164/164, 418=0, allowIndexing false/false). Kiểm lại từ thư mục con: unit `ℹ pass 760, fail 0`; test-db `ℹ pass 304, fail 0` (cả 2 lần).
- test:head của team (`test-head43.log`): TẤT CẢ ĐẠT (5 PASS + 2 SKIP volatile). Live-check của team (b1ffb07): smoke 22/22, go-live 6/6, security 24/24; lập chỉ mục TẮT; chuyển khoản TẮT.

### 10.3. DB + cache kiểm lại độc lập — ĐẠT

- DB hiện tại (kiểm lại sau khi team xong): products 21, orders 3, categories 4; **0 dòng site_settings còn marker** (MARK4); quyền của role `hoa` trên `site_settings`: INSERT/UPDATE/DELETE/SELECT đều `true` — quyền REVOKE lúc red-first đã GRANT lại đầy đủ.
- Cache đĩa standalone: **0 file chứa MARK** (grep `.next/standalone/.next/cache/`).

### 10.4. Đính chính §10.4 báo cáo Ngày 42 (Pi Em nhận lỗi)

- Tiêu đề §10.4 báo cáo Ngày 42 ghi "Pi Em kiểm lại" là **ghi sai người kiểm** đối với phép kiểm 10 trường nội bộ = 0 lần trên home live lúc ~07:27 giờ VN 03/12 — phép kiểm đó là của **Ai Đìa/Đì Zai**, không phải của Pi Em. Phần Pi Em kiểm lại lúc ~08:29 chỉ ghi live health `{"ok":true,"commit":"05e8a44"}` và mục A. Các phần còn lại của §10.4 (remote main `05e8a44`, tag `v1.0-rc14` trỏ `05e8a44`) là Pi Em kiểm lại, giữ nguyên. Đính chính này (đã ghi trong báo cáo Ngày 43 §4.3) là hồ sơ chính thức; các ngày sau trích theo bản đính chính.

### 10.5. Battery riêng của Pi Em — EXIT=0 đầy đủ

- `pi-verify-full43.log` (09:33:38→09:48:26 giờ VN), poll bằng battery-status.sh trong cùng lượt làm việc, 4 lần: #1 09:38:47 RUNNING (e2e shop, log đứng 2s), #2 09:43:50 RUNNING (e2e quality, log đứng 2s), #3 09:46:51 RUNNING (e2e quality, log đứng 74s — vẫn trong ngưỡng bước dài nhất ~6,3 phút), #4 09:49:55 DONE EXIT=0 (kết thúc thật 09:48:26).
- Đầu log ghi đúng HEAD: `46a5edd…`, cây làm việc: sạch (chạy trên cây đã commit) — truy vết Ngày 40-5 hoạt động đúng.
- Typecheck PASS, lint PASS, unit **760/760**, test-db **304/304** (0 failing sections), build PASS, test-security PASS (gồm bước mới `kiểm không lộ settings nội bộ (HTTP) OK` — phép kiểm Ngày 42 với code đã sửa Ngày 43 chạy trong battery của Pi Em và xanh); e2e **164/164** (shop 31, checkout 16, admin 50, totp 13, quality 54); đếm 418/Hydration = 0; SERVER DIED 0; guard "check-test-db-log: OK" chạy 1 lần; allowIndexing trước/sau test-db: false/false; thư mục con `run-2026-12-03_09-33-38` có đúng 1 file e2e + log server từng suite + 5 health log; battery.pid đã bị xóa sau DONE; baseline sau chạy 21/3/4, allowIndexing=false, không khóa giữ.

### 10.6. test:head của riêng Pi Em — ĐẠT

- Server standalone khởi động lại bằng `scripts/start-standalone.sh 3000` (trang chủ 200); `npm run test:head` → **TẤT CẢ ĐẠT** (log `~/workspace/day43-pi-shots/pi-test-head43.log`, 5 PASS + 2 SKIP volatile category-child + news-detail 404 — giống team).

### 10.7. A kiểm lại — vẫn CHƯA KIỂM (ngày thứ chín), "chưa quyết định"

- Kiểm lại sau battery (~09:50 giờ VN 03/12): live `GET /api/cron/daily` → **503**, `/api/health/backup` → `{"ok":false}`, home 200; live `/api/health` → `{"ok":true,"commit":"b1ffb07"}` (vẫn bản Ngày 42). Henry vẫn chưa xong Phần F và chưa trả lời hai lựa chọn (làm Phần F kèm ngày giờ dự kiến — Claude khuyên chọn hướng này, hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn — tối đa 7 ngày theo lưu ý của Claude) — ghi rõ **"chưa quyết định"**, không coi im lặng là chấp nhận rủi ro (dòng đầu báo cáo vẫn đúng). `restore-drill.sh` với bản live đầu tiên không chạy được (chưa có bản live nào). **go-live vẫn bị chặn bởi A.**

### 10.8. Chưa kiểm / chưa xác minh

- npm audit --omit=dev (của Henry, VM vẫn bị proxy chặn 403).

### 10.9. Kết luận kiểm độc lập

- Code Ngày 43 đúng đặc tả (sửa lỗi restore() chỉ xóa file gốc khi khớp hết + không lỗi ghi, red-first 1/16 mất file → giữ file → 16/16; rủi ro cache marker đã tái hiện được và đã vá bằng xóa cache đĩa sau khi dừng server riêng + cảnh báo :3000; bảng ánh xạ SHA Ngày 42 + diff 8a603f3..8572bdb đã kiểm lại; đính chính §10.4 đã ghi đúng người kiểm; hồ sơ sau đẩy Ngày 42 đầy đủ); log team đúng; battery của Pi Em EXIT=0 đầy đủ (760/760 + 304/304 + 164/164, bước mới chạy xanh trong battery); test:head ĐẠT; DB + cache kiểm lại sạch (0 marker, quyền đã GRANT lại đầy đủ).
- A vẫn CHƯA KIỂM ngày thứ chín, "chưa quyết định"; go-live bị chặn bởi A (dòng đầu báo cáo vẫn đúng).
- Đếm file cuối (so với remote main b1ffb07, bỏ ci.yml): 2 file, +208/−8 + §10 này — tính lại sau khi viết xong §10 (xem 10.10); chỉ đổi test/script/docs, không đổi code sản xuất → **giữ v1.0-rc14, không tag mới**.

### 10.10. Đếm file cuối (sau §10)

- Báo cáo này tăng 128 → 176 dòng (do §10), nên đếm file cuối so với remote main `b1ffb07` (bỏ ci.yml) là: **2 file, +256/−8** — `docs/reports/ngay-43.md` +176/−0, `scripts/check-no-internal-settings.ts` +80/−8. Chỉ đổi test/script/docs, không đổi code sản xuất → **giữ v1.0-rc14, không tag mới**.
