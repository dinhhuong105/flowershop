# Báo cáo Ngày 47 — ghi hồ sơ "tôi đổi đó" + siết og:image đoạn . / .. (giữ rc14)

- Base: remote main `fe274d4` (sau Ngày 46), local main `fb819b0`, tag `v1.0-rc14` trỏ commit `05e8a44`.
- Tag đích: **giữ v1.0-rc14, không tag mới** (Ngày 47 chỉ đổi script/test/docs, không đổi code sản xuất; `git diff fe274d4 -- src/ prisma/` rỗng — xem cuối báo cáo).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM qua 13 vòng làm việc liên tiếp (Ngày 35–47, từ 02/12 đến 03/12 — KHÔNG phải 13 ngày lịch) vì Henry chưa xong Phần F và chưa quyết định (xem mục A). Production hiện chưa có bản sao lưu nào chạy được. Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- **Điều kiện chặn B đã được gỡ (Ưu tiên 0):** Henry xác nhận chính Henry đã đổi `seo.defaultOgImage` trên production — nguyên văn "tôi đổi đó", lúc 16:53 ngày 03/12. Go-live nay chỉ còn bị chặn bởi A. Câu "tôi đổi đó" KHÔNG phải là chấp nhận rủi ro của A.
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.
- Verdict Ngày 46 (Claude, chat mới 6a415138-519c-40f3-8e8b-9aacab3763b5, 03/12 ~16:56 giờ VN): **ĐÓNG, giữ v1.0-rc14, không tag mới**. Go-live vẫn bị chặn bởi A (lúc đó còn thêm B; B đã gỡ sau tin bổ sung của Henry — xem Ưu tiên 0). Log verdict: `~/workspace/ngay-46-verdict-claude.md`. Đặc tả Ngày 47: `~/workspace/ngay-47-dac-ta.md`.

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ mười ba liên tiếp (Henry) — "chưa quyết định"

- **Đính chính cách đếm "ngày" (Claude, Ngày 43):** "Ngày N" là vòng làm việc liên tiếp, không phải ngày lịch. Sang Ngày 47, A là **vòng làm việc thứ mười ba liên tiếp CHƯA KIỂM (Ngày 35–47, từ 02/12 đến 03/12)**. Mọi hạn ngày (ví dụ hạn 7 ngày khi chấp nhận rủi ro) tính theo **ngày lịch**, không theo "Ngày N".
- Kiểm lại 03/12 16:59:47–17:00:07 giờ VN (log `~/workspace/day47-shots/a-check47.log`): live `GET /api/cron/daily` → **503** (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → **503** (`{"ok":false}`), home 200, live `/api/health` → **{"ok":true,"commit":"fe274d4"}** (khớp remote main fe274d4), robots.txt `Disallow: /`.
- Đây là **vòng làm việc thứ mười ba liên tiếp** mục này trì hoãn (Ngày 35–47). Henry chưa trả lời về hai lựa chọn — (1) làm Phần F kèm ngày giờ dự kiến (Claude khuyên chọn hướng này), hoặc (2) chấp nhận rủi ro bằng văn bản, hạn tối đa 7 ngày theo lịch — ghi rõ **"chưa quyết định"**, không coi im lặng là chấp nhận rủi ro. Câu "tôi đổi đó" (16:53 ngày 03/12) KHÔNG phải là chấp nhận rủi ro. Lựa chọn (2) chỉ ghi nhận rủi ro, không biến A thành ĐÃ KIỂM. **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 47. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Vì A chưa xong nên **không chạy được** `restore-drill.sh` với bản live đầu tiên (chưa có bản live nào) — đây là kết quả kiểm, không phải thiếu sót của team.
- Trong lúc chờ: **hạn chế nhập thêm dữ liệu thật**. Nếu vẫn nhập, tạo nhánh snapshot Neon trước và giữ riêng bản gốc các ảnh tải lên (snapshot Neon chỉ là biện pháp tạm, không bao gồm ảnh trên Blob, không làm A thành ĐÃ KIỂM).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37). Nếu Henry chọn chấp nhận rủi ro bằng văn bản thì ghi nguyên văn lựa chọn + ngày hết hạn theo lịch vào báo cáo ngày đó.

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### Ưu tiên 0. Ghi hồ sơ "tôi đổi đó" — ĐÃ KIỂM (Henry đã trả lời; team chỉ ghi hồ sơ)

- Ghi nguyên văn câu trả lời của Henry: **"tôi đổi đó"**, mốc **16:53 ngày 03/12** giờ VN — Henry xác nhận chính Henry đã đổi `seo.defaultOgImage` trên production (tin bổ sung gửi lúc 16:54 trong cùng chat verdict Ngày 46, sau khi verdict Ngày 46 bản đầu đã đóng).
- Việc gỡ điều kiện chặn B: theo verdict cập nhật của Claude (Phần 2, `~/workspace/ngay-46-verdict-claude.md`), Ưu tiên 0 đã xác định là Henry đổi, không phải sự cố, không cần kích hoạt quy trình sự cố; **điều kiện chặn B được gỡ; go-live nay chỉ còn bị chặn bởi A**. Lập chỉ mục và chuyển khoản tiếp tục TẮT.
- Giờ đổi chính xác theo `/admin/activity` vẫn **CHƯA KIỂM** (chờ Henry bổ sung — việc này KHÔNG mở lại B). Báo cáo hiện chỉ có khoảng 12:11 đến ~13:41 ngày 03/12 (lúc team kiểm go-live 12:11:25–12:11:28 trang chủ live chưa có og:image; lúc Pi Em kiểm ~13:41 đã có og:image `https://sv2gh55kprjxi3pk.public.blob.vercel-storage.com/uploads/a95a1765c695.jpg`).
- Rủi ro của A nay thực tế hơn (Claude, verdict cập nhật Ngày 46): Henry đã thay đổi dữ liệu trên production trong khi chưa có bản sao lưu nào chạy được (theo lần kiểm gần nhất trong báo cáo, 16:42 ngày 03/12; kiểm lại Ngày 47 lúc 16:59:47 vẫn cron 503 / backup 503 — xem mục A).
- Không sửa lịch sử đã đẩy: báo cáo Ngày 46 đã đẩy vẫn giữ nguyên câu "CHƯA XÁC ĐỊNH" ở thời điểm đó; việc xác định này chỉ ghi vào báo cáo Ngày 47. Người chịu trách nhiệm ghi hồ sơ: **team**; người trả lời: **Henry**.

### Ưu tiên 1. A (Phần F) — CHƯA KIỂM, vòng làm việc thứ mười ba (Henry)

- Xem mục Trạng thái A: cron 503, health/backup `{"ok":false}`, home 200, live health `fe274d4`. Henry vẫn chưa xong Phần F và chưa quyết định (xem hai lựa chọn ở mục Trạng thái A).
- Nhánh snapshot Neon (mục A3 trong `docs/go-live-checklist.md`) CHƯA tạo — việc này cần Henry làm trên Neon console; team chỉ ghi nhận. Đây chỉ là biện pháp tạm, không bao gồm ảnh trên Blob và không làm A thành ĐÃ KIỂM.
- Người chịu trách nhiệm: **Henry**.

### Ưu tiên 2. Siết og:image: từ chối đoạn . hoặc .. (kể cả %2e) — ĐÃ KIỂM

#### 2.1. Quy tắc mới (theo đặc tả; nguyên văn trong comment đầu file `scripts/go-live-check.sh`)

- Từ chối URL og:image có đoạn `.` hoặc `..` trong path, kể cả dạng mã hóa `%2e` (không phân biệt hoa/thường) — áp dụng cho cả hai nhánh og:image (cùng `$BASE` và `--image-host`), vì cả hai đều gọi `check_og_image()`.
- Lý do: curl rút gọn `/uploads/../other/` thành `/other/` trước khi tải nên kiểm sau fetch là quá muộn — `check_og_image()` từ chối TRƯỚC KHI fetch.
- Cách kiểm: chuẩn hóa `%2e` → `.` (sau khi chuyển path về chữ thường), rồi kiểm từng đoạn tách bằng `/` (đoạn `.` là `/./` hoặc `/.` cuối path, đoạn `..` là `/../` hoặc `/..` cuối path). URL vi phạm → FAIL "og:image chứa đoạn . hoặc ..: <url>".
- Đây là sửa cho phát hiện 1 của Claude (verdict Ngày 46): quy tắc `/uploads/` lách được bằng `/uploads/../other/x.jpg` (curl rút gọn thành `/other/x.jpg`; host vẫn bị khóa đúng nên mức thấp, nhưng trái quy tắc "path bắt đầu /uploads/").

#### 2.2. Thay đổi code — ĐÃ KIỂM (commit `e2a2349`)

- `scripts/go-live-check.sh` (+25/−3): thêm khối từ chối đoạn `.`/`..` vào đầu `check_og_image()` (tách path từ URL, chuyển chữ thường, thay `%2e` → `.`, khớp mẫu `*/./*|*/.|*/../*|*/..`); comment đầu file cập nhật quy tắc ("Ngày 46, siết Ngày 47"). Không đổi logic nào khác, không hard-code host.
- `scripts/go-live-check-og-image.test.sh` (+6/−2): thêm trường hợp 12 (`/uploads/../other/x.jpg` → FAIL) và 13 (`/uploads/%2e%2e/other/x.jpg` → FAIL); tổng nay 13 trường hợp, thông điệp tổng cập nhật 11 → 13.
- `scripts/verify.sh` (+4/−1): gắn test og-image vào battery — bước mới `og-image` (`bash scripts/go-live-check-og-image.test.sh`) chạy ngay sau `unit`, trước `test-db`; comment đầu file cập nhật thứ tự "typecheck → lint → unit → og-image → test:db → build → test:security". Đây là sửa cho phát hiện 2 của Claude (verdict Ngày 46): test mới trước đây chưa gắn vào verify.sh hay package.json nên hai battery không chạy nó.
- `bash -n` OK cho cả ba file sửa (không có shellcheck trên VM).

#### 2.3. Red-first — ĐÃ KIỂM (log ĐỎ code cũ, log XANH code mới)

- **ĐỎ với code cũ (log `~/workspace/day47-shots/red-dotseg47.log`, 03/12 17:00:06 giờ VN): 11/13 đúng kỳ vọng.** Trường hợp 12 và 13 MISMATCH — code cũ PASS cả hai URL chứa `..`/`%2e%2e` (đúng là lỗ hổng cần sửa); 11 trường hợp cũ đều đúng kỳ vọng.
- **XANH với code mới (log `~/workspace/day47-shots/green-dotseg47.log`, 03/12 17:00:35 giờ VN): 13/13 đúng kỳ vọng, exit 0.** Trường hợp 12 FAIL ("og:image chứa đoạn . hoặc ..: .../uploads/../other/x.jpg"); trường hợp 13 FAIL ("og:image chứa đoạn . hoặc ..: .../uploads/%2e%2e/other/x.jpg"); 11 trường hợp cũ giữ nguyên kết quả (1 PASS, 2–9 FAIL, 10 PASS, 11 INFO).

#### 2.4. Kiểm live với script mới — ĐÃ KIỂM (xem §7)

- Chạy go-live bằng script mới tại commit `e2a2349`, KHÔNG dùng `--image-host`: **6/7** (exit 1 — FAIL đúng 1 dòng `home-og-image`, og:image Blob — xem §7). Kỳ vọng 6/7 vì Henry chưa xác nhận host nên không dùng `--image-host`.
- Host ảnh `sv2gh55kprjxi3pk.public.blob.vercel-storage.com` vẫn CHƯA được Henry xác nhận trong Vercel Storage → kết quả live vẫn ghi FAIL ở `home-og-image`; **KHÔNG tự ghi lệnh đầy đủ có `--image-host` vào checklist** (chỉ giữ lệnh mẫu với placeholder như Ngày 46). Khi Henry xác nhận xong: ghi lệnh đầy đủ vào checklist và chạy lại live với `--image-host`, kỳ vọng 7/7.

### Ưu tiên 3. Đồng bộ hồ sơ — ĐÃ KIỂM

#### 3.1. Hồ sơ live cho fe274d4 — ĐÃ KIỂM

- Live `/api/health` của remote main `fe274d4`: kiểm NGAY lúc 16:59:39 giờ VN ngày 03/12 → **`{"ok":true,"commit":"fe274d4"}`**, HTTP 200 (log riêng `~/workspace/day47-shots/live-health-fe274d4-47.log`). Đây là hồ sơ live cho fe274d4 mà phát hiện 6 của Claude (verdict Ngày 46) yêu cầu — lần kiểm cuối trong báo cáo Ngày 46 là ở `6064432`.
- Kiểm lại trong A-check 16:59:47–17:00:07 giờ VN (log `a-check47.log`): live health vẫn `{"ok":true,"commit":"fe274d4"}`.

#### 3.2. Đính chính câu "DB/cache sạch" (phát hiện 3 của Claude, verdict Ngày 46) — ĐÃ KIỂM

- Câu cần đính chính: Ngày 46 §10.7 kết luận "DB/cache sạch".
- Đính chính đúng mức: §10.4 Ngày 46 kiểm DB đã dựng lại sau VM thay (baseline 21/3/4, allowIndexing false, 0 marker rows) và disk cache 0 file MARK trên máy mới — đó là trạng thái của DB/cache **tại thời điểm kiểm sau khi dựng lại**, không chứng minh trạng thái **sau battery**. Bằng chứng cho trạng thái sau battery chỉ là dòng baseline trong log battery (baseline sau chạy 21/3/4, allowIndexing=false). Vì vậy câu "DB/cache sạch" ở §10.7 nói quá: nó đúng ở mức "DB dựng lại đúng baseline và cache trống tại thời điểm kiểm", nhưng không phải là bằng chứng độc lập về trạng thái sau battery.
- Không nói quá theo hướng ngược lại: không có bằng chứng nào cho thấy DB/cache bẩn sau battery — chỉ là bằng chứng nêu ra không đủ để kết luận như câu cũ. Từ Ngày 47, kết luận về DB/cache sau battery chỉ ghi đúng những gì log battery và lần kiểm trực tiếp chứng minh.

#### 3.3. Mỗi lần chạy dùng tên log riêng, không ghi đè — ĐÃ KIỂM

- Mọi lần chạy Ngày 47 đều dùng tên log RIÊNG trong `~/workspace/day47-shots/`, không ghi đè log cũ (bài học từ 2 lần ghi đè ở Ngày 46: smoke-live của team, test:head lần 1 của Pi Em): `live-health-fe274d4-47.log`, `a-check47.log`, `smoke-live47.log`, `security-live47.log`, `golive-live47.log`, `test-head47.log`, `red-dotseg47.log`, `green-dotseg47.log`, `rebuild-vm47.log`.
- Sửa bằng commit mới, không sửa lịch sử đã đẩy.

### 6. Battery — 2 lần liên tiếp EXIT=0 — ĐÃ KIỂM

- Tiêu chí đóng (đổi script/test/docs → giữ rc14, cần 2 battery): cả 2 lần đều EXIT=0, chạy liên tiếp. Battery dùng cổng riêng **3443** (không phải 3000 nữa). Bước og-image mới (gắn vào verify.sh Ngày 47) chạy trong cả 2 battery.
- **Battery 1** (17:03:00→17:18:19 giờ VN, ~15 phút): **EXIT=0** — HEAD `e2a2349` (commit code Ưu tiên 2; worker kiểm git log + cây sạch trước khi chạy — dòng HEAD trong log chính đã mất cùng log chính, xem sự cố log bên dưới; mốc giờ corroborates: battery 1 bắt đầu 17:03:00, trước commit báo cáo `08f3482` lúc 17:03:46 nên HEAD lúc bắt đầu chỉ có thể là `e2a2349`). Unit 760/760, test-db 304/304 (fail 0, 0 dòng "failing tests" trong log từng bước — kiểm trực tiếp từ `verify-test-db.log`), og-image 13/13, test-security TẤT CẢ ĐẠT, e2e 164/164 (shop 31 + checkout 16 + admin 50 + totp 13 + quality 54, 609s), 418/Hydration 0, baseline sau chạy 21/3/4 (allowIndexing=false, backupHold=false — ĐÚNG; dòng này còn trong log e2e từng bước). Thư mục từng bước `run1-2026-12-03_17-03-01` có 18 file (bản sao y hệt thư mục gốc, đã đối chiếu bằng diff -r).
- **Battery 2** (17:18:21→17:33:25 giờ VN, ~15 phút): **EXIT=0** — HEAD `08f3482` (commit báo cáo; cây làm việc sạch — ghi trong log chính), diff vs `e2a2349` chỉ là file báo cáo docs (126 dòng thêm), `src/`/`prisma/` không đổi. Unit 760/760 (30s), og-image 13/13 (4s), test-db 304/304 (111s, 0 failing sections, `check-test-db-log: OK`, allowIndexing trước/sau đều false), test-security PASS (39s), e2e 164/164 (31+16+50+13+54, 622s), 418/Hydration 0, baseline sau chạy 21/3/4 (allowIndexing=false, backupHold=false — ĐÚNG), không khóa giữ, cổng 3443 trống sau chạy. Thư mục từng bước `run2-2026-12-03_17-18-23` có 18 file.
- **Sự cố log (lỗi thao tác của worker battery — khai báo đầy đủ, cùng loại với phát hiện 4 Ngày 46):** worker gọi `./scripts/run-battery.sh > ~/workspace/day47-shots/verify-full47.log` (redirect stdout) thay vì truyền đường dẫn log làm tham số `$1` như mọi ngày trước, nên log chi tiết của script đi về mặc định `~/workspace/day36-shots/verify-full36.log` — và lần 2 đã **ghi đè log đầy đủ của lần 1** tại đó. Hai file `verify-full47.log` / `verify-full47-run2.log` vì thế mỗi file chỉ có 1 dòng tóm tắt (`battery xong: EXIT=0 — log: .../day36-shots/verify-full36.log — log từng bước: ...`). Đã khắc phục bằng chứng: log từng bước của cả 2 lần được script giữ riêng theo `run-<timestamp>/` (không bị ghi đè) và đã sao nguyên cả 2 thư mục + bản đầy đủ lần 2 sang `day47-shots` (đối chiếu diff -r: giống hệt bản gốc). **Không khôi phục được:** log chính của lần 1 (dòng HEAD, các dòng PASS từng bước kèm thời gian, `allowIndexing` trước/sau test-db, dòng `check-test-db-log: OK`). Bằng chứng thay thế cho lần 1 vẫn đủ để kết luận: log từng bước (unit 760, test-db 304/304 fail 0 với 0 dòng "failing tests", og-image 13/13, test-security TẤT CẢ ĐẠT, e2e 164/164 + dòng baseline cuối 21/3/4 ĐÚNG), dòng tóm tắt EXIT=0 của chính run-battery.sh, và mốc giờ bắt đầu (17:03:00, trước commit báo cáo 17:03:46) corroborates HEAD `e2a2349`. Kết luận EXIT=0 của lần 1 vẫn đứng vững, nhưng hồ sơ lần 1 không đầy đủ như lần 2 — ghi rõ để Pi Em và Claude biết. (Lỗi này là lỗi quy trình chạy log, không phải lỗi battery: cả 2 battery đều chạy đúng và EXIT=0.)
- Không VM thay trong lúc chạy battery (Postgres 16 main online suốt); không kill PID nào ngoài PID battery của chính worker; không flake.
- Log: `~/workspace/day47-shots/verify-full47.log`, `verify-full47-run2.log`, `verify-full47-run2-full.log` (bản đầy đủ lần 2, 403 dòng), `run1-2026-12-03_17-03-01/`, `run2-2026-12-03_17-18-23/`.

### 7. Kiểm sau cùng

- `npm run test:head` exit 0 — **TẤT CẢ ĐẠT** (server standalone cổng 3443 khởi động lại bằng `scripts/start-standalone.sh 3443`, PID 12429, trang chủ 200 lúc 17:02:10 giờ VN; **6 PASS + 2 SKIP** volatile 404: category-child, news-detail — đúng đính chính Ngày 45). Log `~/workspace/day47-shots/test-head47.log`. Chạy SAU KHI rebuild-vm PASS (xem dưới).
- **VM thay lần thứ 9 trong 4 ngày:** VM bị thay khoảng 16:52 giờ VN ngày 03/12; PostgreSQL đã được khởi động lại nhưng role `hoa` chưa hợp lệ nên coordinator chạy lại `scripts/rebuild-vm.sh` (log `~/workspace/day47-shots/rebuild-vm47.log`) → **KẾT QUẢ: PASS** — VM đã dựng xong, baseline đúng. test:head chỉ chạy sau khi đọc log rebuild tới dòng "KẾT QUẢ: PASS".
- Live-check trước đẩy (base `https://flowershop-steel.vercel.app`, 03/12 17:00:12–17:02:25 giờ VN): smoke **22/22** (exit 0, log `smoke-live47.log`, 17:00:12–17:01:20), go-live **6/7** (exit 1 — FAIL đúng 1 dòng `home-og-image` như dự kiến, vì Henry chưa xác nhận host nên không dùng `--image-host`; script mới tại commit `e2a2349`, log `golive-live47.log`, 17:02:22–17:02:25), security **24/24** (exit 0, log `security-live47.log`, 17:01:23–17:02:08); lập chỉ mục TẮT (robots.txt chặn toàn bộ); chuyển khoản TẮT.
- `npm run test:security` chạy trong battery (xem §6 — coordinator điền).

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, vòng làm việc thứ mười ba liên tiếp (Henry)

- Xem đầu báo cáo: cron 503 (`{"ok":false,"error":"missing-secret-env"}`), health/backup `{"ok":false}` (HTTP 503) lúc kiểm 16:59:47–17:00:07, home 200. Henry vẫn chưa xong Phần F và chưa quyết định theo hai lựa chọn (làm Phần F kèm ngày giờ dự kiến — Claude khuyên chọn hướng này, hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn theo lịch — tối đa 7 ngày theo lưu ý của Claude). Câu "tôi đổi đó" KHÔNG phải là chấp nhận rủi ro.
- Đây là **vòng làm việc thứ mười ba liên tiếp** mục này trì hoãn (Ngày 35–47, từ 02/12 đến 03/12 — KHÔNG phải 13 ngày lịch). **Rủi ro nghiêm trọng — production không có bản sao lưu nào chạy được, chưa từng diễn tập khôi phục từ bản live; rủi ro tăng lên vì dữ liệu thật đang được nhập (Henry đã đổi ảnh OG trên production lúc 16:53 trong khi chưa có bản sao lưu — xem Ưu tiên 0).** **go-live bị chặn bởi A.** Không giả lập, không chặn đóng Ngày 47. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37).

### D. Việc của Henry — CHƯA KIỂM

- **Giờ đổi theo /admin/activity:** xem giờ đổi `seo.defaultOgImage` trong `/admin/activity` (lọc khu vực SEO) và bổ sung vào hồ sơ. Việc này KHÔNG mở lại B. Người chịu trách nhiệm: **Henry**.
- **Xác nhận host Blob trong Vercel Storage:** xác nhận `sv2gh55kprjxi3pk.public.blob.vercel-storage.com` là store của dự án, sau đó ghi lệnh đầy đủ có `--image-host` vào bước 4 của `docs/go-live-checklist.md` và chạy lại live, kỳ vọng 7/7. Chưa xác nhận thì kết quả live vẫn ghi FAIL ở `home-og-image`. Người chịu trách nhiệm: **Henry**.
- **Tạo nhánh snapshot Neon (mục A3 go-live-checklist.md)** trước khi nhập thêm dữ liệu thật — chỉ là biện pháp tạm, không bao gồm ảnh trên Blob, không làm A thành ĐÃ KIỂM. Người chịu trách nhiệm: **Henry**.
- **A — Phần F:** làm Phần F với ngày giờ cụ thể (Claude khuyên), hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn theo lịch, tối đa 7 ngày. Tới lúc team xong: **chưa quyết định**. Người chịu trách nhiệm: **Henry**.
- **Repo công khai hay riêng tư:** quyết định repo `dinhhuong105/flowershop` công khai hay riêng tư. Claude vừa clone ẩn danh được lần nữa (verdict Ngày 45) — repo vẫn đang công khai; các báo cáo trong repo nói rõ production chưa có bản sao lưu. Claude khuyên chuyển sang riêng tư, sau khi kiểm việc này không làm hỏng deploy Vercel. Người chịu trách nhiệm: **Henry**.
- **10 trường nội bộ:** Henry xem trong 10 trường nội bộ, trường nào đã có giá trị thật trước rc14 — chỉ ghi tên + có/không, team KHÔNG tự tra giá trị thật trong DB live. Người chịu trách nhiệm: **Henry**.
- **npm audit:** chạy `npm audit --omit=dev` ở máy có mạng và dán kết quả (VM bị proxy chặn 403). Nếu có high/critical thì thành mục riêng (báo lại Pi Em để quyết định có cần sửa code/tag rc15 không). Người chịu trách nhiệm: **Henry**.
- **Dán ci.yml:** dán `docs/ci/ci.yml.txt` qua GitHub web vào `.github/workflows/ci.yml` rồi xem CI lần đầu xanh hay đỏ (hướng dẫn 3 bước ở đầu file). Lưu ý: remote main hiện KHÔNG có file này (xem Ngày 45 §2.2) — dán lại sẽ thêm mới toàn bộ file. Người chịu trách nhiệm: **Henry**.
- **Mật khẩu DB local:** xác nhận mật khẩu DB local "không dùng lại ở Vercel hay nơi khác" hoặc quyết định xoay (verdict Ngày 36). Người chịu trách nhiệm: **Henry**.

### Các mục khác chưa kiểm

- Flake 2 (restore 42501): chỉ theo dõi — giữ nguyên trạng thái từ Ngày 44 (2 battery Ngày 44 đều không tái hiện, test-db 304/304 cả 2 lần, 0 failing sections; 2 battery Ngày 46 cũng 304/304, 0 failing sections). Không đào thêm khi chưa có tái hiện.
- Flake "server e2e chết giữa suite": vẫn mở (2 battery Ngày 46 đều không có sự kiện server chết giữa suite trong log — theo dõi tiếp bằng harness chẩn đoán, không retry ngầm).
- Hydration #418: đếm trong log e2e — Ngày 46 battery 1 đếm 0, battery 2 đếm 1 nhưng là dương tính giả (PID 41802, xem Ngày 46 §6); tiếp tục đếm, chưa phải lỗi chặn. Bộ đếm grep "418" thô dễ dương tính giả (PID, số mili-giây) — ghi nhận để ngày sau xử lý nếu cần.
- CI trên remote chưa từng xanh (cần Henry dán ci.yml) — rủi ro đứng. Remote main hiện không có file ci.yml.
- Nhánh `FAIL-failing-sections` của proof-loop38.sh chưa được kiểm thực nghiệm bằng log test-db fail thật (từ Ngày 40, không thuộc phạm vi Ngày 47).
- Fail-closed khi thiếu `ss` chỉ đúng với hai file TS/mjs — `stop_server_on_port()` trong `verify.sh` sẽ coi cổng là trống (Claude, verdict Ngày 45 — ghi nhận, không cần đào thêm).

## §8. Đếm file Ngày 47 + kết luận

- Đếm file (MỘT cách duy nhất, so với remote main `fe274d4`, bỏ ci.yml): **4 file, +166/−6** — `scripts/go-live-check.sh` (+25/−3: từ chối đoạn `.`/`..` kể cả `%2e` trước khi fetch), `scripts/go-live-check-og-image.test.sh` (+6/−2: thêm trường hợp 12–13), `scripts/verify.sh` (+4/−1: gắn test og-image vào battery sau unit), `docs/reports/ngay-47.md` (+131/−0: báo cáo này, đã gồm §6 battery + §10 để trống — số đếm cuối tính lại sau khi Pi Em viết xong §10, xem §10). `src/` và `prisma/` diff = 0 (không đổi code sản xuất, không đổi schema).
- Chỉ đổi script/test/docs, không đổi code sản xuất → **giữ v1.0-rc14, không tag mới**.
- Kết luận: Henry đã xác nhận chính Henry đổi `seo.defaultOgImage` trên production — nguyên văn "tôi đổi đó", 16:53 ngày 03/12 — điều kiện chặn B đã gỡ, go-live nay chỉ còn bị chặn bởi A; giờ đổi chính xác theo `/admin/activity` vẫn CHƯA KIỂM (không mở lại B); A vẫn CHƯA KIỂM vòng làm việc thứ mười ba (Henry chưa xong Phần F, chưa quyết định — câu "tôi đổi đó" không phải là chấp nhận rủi ro); og:image đã siết thêm (từ chối đoạn `.`/`..` kể cả `%2e`, red-first 11/13 ĐỎ code cũ / 13/13 XANH code mới, test đã gắn vào verify.sh); hồ sơ đã đồng bộ (live health fe274d4 `{"ok":true,"commit":"fe274d4"}` lúc 16:59:39, đính chính câu "DB/cache sạch" theo phát hiện 3, mỗi lần chạy dùng log riêng không ghi đè); test:head ĐẠT trên cổng 3443 (6 PASS + 2 SKIP) sau khi rebuild-vm PASS (VM thay lần thứ 9); live trước đẩy smoke 22/22, go-live 6/7 (og-image FAIL như dự kiến — Henry chưa xác nhận host), security 24/24; lập chỉ mục TẮT, chuyển khoản TẮT. **Số đếm §8 sẽ được Pi Em cập nhật lại ở §10 sau khi §10 viết xong.** Không mở thêm hướng công cụ mới theo đặc tả.

## §10. Kiểm độc lập của Pi Em

### §10.1. Battery riêng của Pi Em — EXIT=0

- Chạy `bash scripts/run-battery.sh ~/workspace/day47-pi-shots/pi-verify-full47-main.log` (truyền đường dẫn làm `$1`, không redirect stdout — đúng quy tắc sau sự cố log của team): **EXIT=0**, 17:36:24→17:51:23 giờ VN ngày 03/12 (~15 phút), HEAD `a37b930` (commit §6 của team), cây sạch — ghi trong log chính.
- Unit **760/760** (33s); bước mới `og-image` **PASS (4s, 13/13)** — đã chạy trong battery của Pi Em; test-db **304/304** (113s, 0 dòng "failing tests", `check-test-db-log: OK`, allowIndexing trước/sau đều false); test-security **PASS (41s, TẤT CẢ ĐẠT)**; e2e **164/164** (610s); 418/Hydration **0** (dòng duy nhất chứa "418" trong log e2e là chính dòng bộ đếm); baseline sau chạy **21/3/4 ĐÚNG** (allowIndexing=false). Thư mục từng bước `run-2026-12-03_17-36-24` có 18 file.
- Log: `~/workspace/day47-pi-shots/pi-verify-full47-main.log`.

### §10.2. Mất handoff lần thứ 6 + 3 lần VM thay trong một đêm

- Battery riêng xong 17:51:23 nhưng **không có handoff hoàn thành** — Pi Em chỉ biết khi Henry nói "tiếp tục đi" lúc 21:00 và đọc trực tiếp log (`battery-status.sh`: DONE EXIT=0). Đây là lần mất handoff thứ 6 (sau các lần Ngày 35, 36, 44, 45, 46). Quy tắc §8.1 (đọc log sau 5 phút) vẫn chưa được áp dụng kịp vì Pi Em đã kết thúc lượt sau khi giao battery — ghi nhận để rút kinh nghiệm, không đổ lỗi cho handoff.
- **VM thay lần thứ 10 trong 4 ngày** (~20:58 ngày 03/12): PostgreSQL biến mất. **Lần thứ 11** (~00:40 ngày 04/12): lần dựng lúc 21:09 đã PASS nhưng mất theo máy cũ. **Lần thứ 12** (~07:09 ngày 04/12): máy mới có PostgreSQL chạy nhưng role `hoa` không hợp lệ (lỗi xác thực khi Pi Em kiểm DB lúc 08:46) — cùng dạng với lần thay thứ 9 (Ngày 47, team đã xử lý bằng rebuild-vm.sh).
- Lần dựng 1 của Pi Em (21:00, log `pi-rebuild-vm47.log`): **FAIL** — khóa apt do tiến trình `apt-get update` của runtime replay (PID 833) giữ, PostgreSQL chưa cài được nên các bước sau rớt dây chuyền (`sudo: unknown user postgres`, migrate/seed/recreate đều không tới được DB). Khóa tự hết lúc 21:09 (PID 833 biến mất, `/var/lib/apt/lists` có 39 file). Lần dựng 2 (21:09, log `pi-rebuild-vm47b.log`): **PASS** — nhưng mất theo VM thay lần 11. Lần dựng 3 (00:51, log `pi-rebuild-vm47c.log`): **PASS** (00:54) — mất theo VM thay lần 12. Lần dựng 4 (08:46, log `pi-rebuild-vm47d.log`): **PASS** — máy hiện tại, baseline đúng. Ba lần dựng PASS liên tiếp đều đúng quy trình; việc mất là do VM thay, không phải do script.

### §10.3. Kiểm battery của team — EXIT=0 đứng vững trên bằng chứng thay thế, nhưng hồ sơ lần 1 không đầy đủ

- Pi Em đọc trực tiếp log từng bước của cả 2 lần (bản sao trong `day47-shots` đối chiếu `diff -r` **giống hệt** bản gốc trong `day36-shots/run-2026-12-03_17-03-01` và `..._17-18-23`): lần 1 unit 760/760, test-db 304/304 (0 dòng "failing tests"), og-image 13/13, test-security TẤT CẢ ĐẠT, e2e 164/164 (609s), baseline cuối 21/3/4 ĐÚNG (allowIndexing=false); lần 2 có log chính đầy đủ 403 dòng (`verify-full47-run2-full.log`, HEAD `08f3482`, cây sạch, og-image PASS 4s, allowIndexing false/false, `check-test-db-log: OK`, EXIT=0 lúc 17:33:25). Hai file tóm tắt 1 dòng đều ghi EXIT=0. Đếm 418 lần 1 = 0 (dòng duy nhất chứa "418" là dòng bộ đếm).
- HEAD của lần 1 được củng cố bằng mốc giờ commit: `e2a2349` lúc 17:01:04 < battery 1 bắt đầu 17:03:00 < commit báo cáo `08f3482` lúc 17:03:46 — lúc bắt đầu HEAD chỉ có thể là `e2a2349`. **Không xác minh được** tuyên bố "cây sạch trước khi chạy" của worker (log chính đã mất) — và commit báo cáo `08f3482` được tạo GIỮA lúc battery 1 đang chạy (17:03:46), nên cây không sạch suốt cả lần chạy. Điều này không ảnh hưởng kết quả kiểm: commit giữa chừng chỉ thêm file báo cáo (docs), không tác động tới bất kỳ bước test nào.
- **Kết luận:** EXIT=0 của cả 2 battery team đứng vững. Nhưng hồ sơ lần 1 vĩnh viễn thiếu log chính (dòng HEAD, các dòng PASS từng bước kèm giờ, `allowIndexing` trước/sau test-db, dòng `check-test-db-log: OK`) — không khôi phục được, ghi rõ để Claude biết. Đây là lỗi quy trình chạy log, không phải lỗi battery.
- **Đính chính §3.3 của báo cáo này:** câu "Mọi lần chạy Ngày 47 đều dùng tên log RIÊNG... không ghi đè log cũ" **không đúng với log chính của battery** — lần 2 đã ghi đè log đầy đủ của lần 1 tại `day36-shots/verify-full36.log` (file đó hiện là log lần 2; bản gốc Ngày 36 ở đó đã mất từ trước). §3.3 chỉ đúng với các log live-check/red-green/test-head/rebuild được liệt kê trong đó; §6 đã khai báo đầy đủ sự cố battery nên đây là câu chữ quá rộng, không phải giấu giếm.

### §10.4. Diffs + code Ưu tiên 2 — ĐÃ KIỂM

- `git diff --numstat fe274d4` (bỏ ci.yml): **4 file, +166/−6** — `docs/reports/ngay-47.md` (+131/−0, trước §10), `scripts/go-live-check-og-image.test.sh` (+6/−2), `scripts/go-live-check.sh` (+25/−3), `scripts/verify.sh` (+4/−1). `src/` + `prisma/` diff = **0**.
- Đọc code từ chối đoạn `.`/`..`: tách path từ URL, chuyển chữ thường, thay `%2e` → `.`, khớp mẫu `*/./*|*/.|*/../*|*/..` — chặn đúng `.`, `..`, `%2e`, `%2E` (nhờ chuyển thường trước), áp dụng cho cả hai nhánh vì cùng gọi `check_og_image()`, và chặn TRƯỚC KHI fetch. Không chặn nhầm `/uploads/my.file.jpg` (không có đoạn `/./` hay `/../`). `%252e` mã hóa kép không bị chặn (ngoài phạm vi đặc tả — ghi nhận, không đào thêm); query string không xét (đúng kỹ thuật — path mới quyết định đường tải).
- **Ghi chú nhỏ (không chặn):** không có test case riêng cho đoạn `.` đơn (`/uploads/./x.jpg`) và cho `%2E` hoa — code xử lý cả hai qua cùng một nhánh `case` (Pi Em đọc code, không chạy thử thêm). Đặc tả yêu cầu test red-first "cho cả hai dạng" — hai trường hợp mới (12: `..` thường, 13: `%2e%2e`) đã đủ hai dạng đó; hai dạng chưa có test chỉ là thiếu bao phủ, không phải thiếu tính năng.
- Red/green đọc trực tiếp: ĐỎ code cũ **11/13** (trường hợp 12+13 MISMATCH — code cũ PASS cả hai URL chứa `..`/`%2e%2e`, đúng là lỗ hổng cần sửa); XANH code mới **13/13, exit 0**.
- `verify.sh`: bước `og-image` chạy ngay sau `unit`, trước `test-db` — đúng phát hiện 2 Ngày 46; đã chạy trong cả 2 battery team lẫn battery riêng của Pi Em (13/13, ~4s).

### §10.5. test:head riêng của Pi Em — TẤT CẢ ĐẠT

- Server standalone cổng 3443 khởi động bằng `scripts/start-standalone.sh 3443`, PID 21971, trang chủ 200. `npm run test:head` exit 0 — **TẤT CẢ ĐẠT, 6 PASS + 2 SKIP** (volatile 404: category-child, news-detail). Log: `~/workspace/day47-pi-shots/pi-test-head47.log`, `pi-start-standalone47.log`. Chạy SAU KHI rebuild-vm lần 4 PASS (không lặp lại lỗi Ngày 46: chạy test:head khi DB chưa có).

### §10.6. DB/cache riêng của Pi Em — đúng baseline tại thời điểm kiểm sau dựng lại

- Kiểm trực tiếp bằng script `.pi-tmp/pi-db-check47.mts` (đã xóa sau khi dùng; log `pi-db-check47.log`): products **21** / orders **3** / categories **4** / pages **4** / email_outbox **0** / admin_sessions **0** / order_items **5** / site_settings **28** / shipping_zones **4** / import_mappings **0** / settings_audit **0**; `seo.allowIndexing=false`; **0 marker rows**; 4 trang policy đều `isPublished=false`; disk cache **0 file MARK**. (settings_audit/import_mappings = 0 vì DB vừa dựng lại từ migrations+seed — đúng như Ngày 46.)
- Nói đúng mức theo đính chính §3.2: đây là trạng thái DB/cache **tại thời điểm kiểm sau khi dựng lại**, không phải bằng chứng độc lập về trạng thái sau battery. Bằng chứng cho trạng thái sau battery chỉ là dòng baseline trong log battery của Pi Em (21/3/4 ĐÚNG, allowIndexing=false).

### §10.7. A kiểm lại (Pi Em) — vẫn CHƯA KIỂM

- Kiểm lại 08:54:09 giờ VN ngày 04/12 (log `~/workspace/day47-pi-shots/pi-a-check47.log`): live `GET /api/cron/daily` → **503** (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → **503** (`{"ok":false}`), home **200**, live `/api/health` → **`{"ok":true,"commit":"fe274d4"}`**, robots.txt `Disallow: /`. A vẫn CHƯA KIỂM, vòng làm việc thứ mười ba liên tiếp; Henry vẫn chưa quyết định Phần F; câu "tôi đổi đó" không phải là chấp nhận rủi ro. go-live vẫn bị chặn bởi A.

### §10.8. Kiểm live trước đẩy (team) — ĐÃ KIỂM (Pi Em đọc log)

- Smoke **22/22** (log `smoke-live47.log`), go-live **6/7** (FAIL đúng 1 dòng `home-og-image` — og:image Blob, Henry chưa xác nhận host nên không dùng `--image-host`, đúng kỳ vọng), security **24/24** (log `security-live47.log`). Live health `fe274d4` lúc 16:59:39 `{"ok":true,"commit":"fe274d4"}` HTTP 200 — đúng phát hiện 6 Ngày 46. Lập chỉ mục TẮT, chuyển khoản TẮT.

### §10.9. Đếm cuối + kết luận

- Đếm cuối (MỘT cách duy nhất, so với remote main `fe274d4`, bỏ ci.yml): **4 file, +217/−6** — báo cáo này **182 dòng** (+182/−0), `scripts/go-live-check.sh` (+25/−3), `scripts/go-live-check-og-image.test.sh` (+6/−2), `scripts/verify.sh` (+4/−1). `src/` + `prisma/` diff = 0 → **giữ v1.0-rc14, không tag mới**.
- Kết luận: Ưu tiên 0 đã ghi hồ sơ đầy đủ ("tôi đổi đó", 16:53 03/12, B gỡ — giờ đổi chính xác theo `/admin/activity` vẫn CHƯA KIỂM, không mở lại B); A vẫn CHƯA KIỂM vòng thứ mười ba (Henry chưa quyết định Phần F); og:image đã siết đúng đặc tả (red-first 11/13 ĐỎ / 13/13 XANH, test đã gắn vào verify.sh và chạy trong 3 battery EXIT=0: 2 team + 1 Pi Em); hồ sơ đã đồng bộ (live health fe274d4, đính chính "DB/cache sạch", log riêng — trừ log chính battery lần 1 của team đã mất không khôi phục được, xem §10.3); test:head ĐẠT (team 6+2, Pi Em 6+2); live trước đẩy smoke 22/22, go-live 6/7, security 24/24. **Ngày 47: ĐÓNG, giữ v1.0-rc14.**

### §10.10. Đẩy + live sau đẩy

- Đẩy (askpass #209): branch từ remote main `fe274d4`, cherry-pick 4 commit Ngày 47 theo thứ tự — `e2a2349`→`3e28aa9`, `08f3482`→`43c1720`, `a37b930`→`1307580`, `c2ab3cc`→`2aac212`. Diff local main vs branch trước đẩy chỉ là xóa ci.yml (256 dòng — token không có scope `workflow`, ci.yml vẫn chỉ local). Remote main: `fe274d4` → **`2aac212`**. Tag v1.0-rc14 vẫn trỏ `05e8a44`, không tag mới.
- Live sau đẩy (08:58:56 giờ VN 04/12, ~4 phút sau đẩy — log `~/workspace/day47-pi-shots/pi-live-after-push47.log`): `/api/health` → **`{"ok":true,"commit":"2aac212"}`}** (deploy mới đã lên); smoke **22/22** (exit 0); go-live **6/7** (exit 1 — FAIL đúng 1 dòng `home-og-image`, og:image Blob, Henry chưa xác nhận host); security **24/24** (exit 0); robots.txt `Disallow: /`. Lập chỉ mục TẮT, chuyển khoản TẮT.
- SHA map Ngày 47: e2a2349→3e28aa9, 08f3482→43c1720, a37b930→1307580, c2ab3cc→2aac212. Báo cáo này: 182 dòng (trước §10.10), sha256 tại `2aac212` sẽ điền sau khi commit §10.10 và đẩy vòng 2 (xem dưới).
