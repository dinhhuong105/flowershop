# Báo cáo Ngày 46 — xác nhận thay đổi production + sửa home-og-image (giữ rc14)

- Base: remote main `3a0db31` (sau Ngày 45), local main `3901354`, tag `v1.0-rc14` trỏ commit `05e8a44`.
- Tag đích: **giữ v1.0-rc14, không tag mới** (Ngày 46 chỉ đổi script/test/docs, không đổi code sản xuất; `git diff 3a0db31 -- src/ prisma/` rỗng — xem cuối báo cáo).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM qua 12 vòng làm việc liên tiếp (Ngày 35–46, từ 02/12 đến 03/12 — KHÔNG phải 12 ngày lịch) vì Henry chưa xong Phần F và chưa quyết định (xem mục A). Production hiện chưa có bản sao lưu nào chạy được. Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- **Thêm điều kiện chặn mới (theo tiêu chí đóng Ngày 46):** nếu Ưu tiên 0 vẫn CHƯA XÁC ĐỊNH (chưa biết ai đổi `seo.defaultOgImage` trên production) thì go-live thêm điều kiện chặn này — xem Ưu tiên 0.
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.
- Verdict Ngày 45 (Claude, chat mới 38dfd990-dbf0-46e1-b44e-5b0ade2ad022, 03/12 ~14:03 giờ VN): **ĐÓNG, giữ v1.0-rc14, không tag mới**. Go-live vẫn bị chặn bởi A. Log verdict: `~/workspace/ngay-45-verdict-claude.md`. Đặc tả Ngày 46: `~/workspace/ngay-46-dac-ta.md`.

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ mười hai liên tiếp (Henry) — "chưa quyết định"

- **Đính chính cách đếm "ngày" (Claude, Ngày 43):** "Ngày N" là vòng làm việc liên tiếp, không phải ngày lịch. Sang Ngày 46, A là **vòng làm việc thứ mười hai liên tiếp CHƯA KIỂM (Ngày 35–46, từ 02/12 đến 03/12)**. Mọi hạn ngày (ví dụ hạn 7 ngày khi chấp nhận rủi ro) tính theo **ngày lịch**, không theo "Ngày N".
- Kiểm lại 03/12 14:06:15–14:06:25 giờ VN (log `~/workspace/day46-shots/a-check46.log`): live `GET /api/cron/daily` → **503** (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → **503** (`{"ok":false}`), home 200, live `/api/health` → **{"ok":true,"commit":"3a0db31"}** (khớp remote main 3a0db31), robots.txt `Disallow: /`.
- Đây là **vòng làm việc thứ mười hai liên tiếp** mục này trì hoãn (Ngày 35–46). Henry chưa trả lời về hai lựa chọn — (1) làm Phần F kèm ngày giờ dự kiến (Claude khuyên chọn hướng này), hoặc (2) chấp nhận rủi ro bằng văn bản, hạn tối đa 7 ngày theo lịch — ghi rõ **"chưa quyết định"**, không coi im lặng là chấp nhận rủi ro. Lựa chọn (2) chỉ ghi nhận rủi ro, không biến A thành ĐÃ KIỂM. **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 46. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Vì A chưa xong nên **không chạy được** `restore-drill.sh` với bản live đầu tiên (chưa có bản live nào) — đây là kết quả kiểm, không phải thiếu sót của team.
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37). Nếu Henry chọn chấp nhận rủi ro bằng văn bản thì ghi nguyên văn lựa chọn + ngày hết hạn theo lịch vào báo cáo ngày đó.

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### Ưu tiên 0. Xác nhận thay đổi trên production — CHƯA XÁC ĐỊNH (Henry)

- **Chưa có câu trả lời của Henry nên ghi "CHƯA XÁC ĐỊNH", không suy đoán** (theo đặc tả). Pi Em đang hỏi Henry; team không tự trả lời.
- Những gì đã biết (từ Ngày 45 §10.10, không thêm suy đoán): `seo.defaultOgImage` trong DB live đổi giữa 12:11:28 và ~13:41 ngày 03/12 — lúc team kiểm go-live 12:11:25–12:11:28 trang chủ live KHÔNG có og:image (INFO "chưa đặt ảnh OG", giống Ngày 42, 43); lúc Pi Em kiểm ~13:41 đã có og:image `https://sv2gh55kprjxi3pk.public.blob.vercel-storage.com/uploads/a95a1765c695.jpg`. Seed không đặt `defaultOgImage`; không bước nào của Ngày 45 ghi vào DB live (cron live 503, không chạy). Chỉ Henry có quyền admin live; nhật ký `/admin/activity` chỉ ghi admin nên không tự chứng minh được là ai.
- Henry cần làm (theo đặc tả, làm ngay): mở `/admin/activity`, lọc khu vực SEO, ghi lại giờ đổi `seo.defaultOgImage` và trả lời: "tôi đổi" hoặc "không phải tôi".
- Nếu không phải Henry hoặc không chắc: coi là sự cố — dừng các ưu tiên khác, đổi mật khẩu admin, thu hồi mọi phiên, kiểm 2FA, rà nhật ký xem còn thay đổi nào lạ. Chưa có câu trả lời nên quy trình sự cố CHƯA kích hoạt; các ưu tiên khác vẫn làm tiếp theo đúng đặc tả.
- Nếu tới lúc đóng Ngày 46 vẫn CHƯA XÁC ĐỊNH thì go-live thêm điều kiện chặn này (theo tiêu chí đóng Ngày 46). Người chịu trách nhiệm: **Henry**.

### Ưu tiên 1. A (Phần F) — CHƯA KIỂM, vòng làm việc thứ mười hai (Henry)

- Xem mục Trạng thái A: cron 503, health/backup `{"ok":false}`, home 200, live health `3a0db31`. Henry vẫn chưa xong Phần F và chưa quyết định (xem hai lựa chọn ở mục Trạng thái A).
- Nhánh snapshot Neon (mục A3 trong `docs/go-live-checklist.md`) CHƯA tạo — việc này cần Henry làm trên Neon console; team chỉ ghi nhận. Đây chỉ là biện pháp tạm, không bao gồm ảnh trên Blob và không làm A thành ĐÃ KIỂM.
- **Rủi ro tăng lên (Claude, verdict Ngày 45):** nếu chính Henry đã đổi `seo.defaultOgImage` thì dữ liệu thật đang được nhập vào production khi chưa có bản sao lưu nào chạy được — rủi ro của A vì thế tăng lên. Chờ xác nhận Ưu tiên 0 trước khi nhập thêm dữ liệu thật.
- Người chịu trách nhiệm: **Henry**.

### Ưu tiên 2. Sửa home-og-image trong go-live-check.sh — ĐÃ KIỂM

#### 2.1. Quy tắc mới (theo đặc tả, nguyên văn trong code + comment đầu file)

- PASS URL khi bắt đầu bằng `$BASE/` (như cũ) — nhưng nay cũng phải GET được (xem dưới).
- Hoặc khi có tham số `--image-host <host>` và URL đúng cả ba: https, host bằng chính xác `<host>`, path bắt đầu `/uploads/`.
- Không chấp nhận wildcard `*.blob.vercel-storage.com`, không hard-code host trong script.
- URL hợp lệ còn phải GET được: HTTP 200 và Content-Type là image/jpeg, image/png hoặc image/webp.
- Không có og:image thì giữ INFO.

#### 2.2. Thay đổi code — ĐÃ KIỂM

- `scripts/go-live-check.sh` (+36/−2): thêm cờ `--image-host <host>` vào vòng parse tham số (cùng vòng với `--alt-host`/`--expect-redirect`; thiếu giá trị → exit 2; usage cập nhật); hàm mới `check_og_image()` dùng sẵn `fetch()` của script (GET không theo chuyển hướng, `--max-time 20`, mã HTTP vào `$CODE`, header vào file tạm; kiểm HTTP 200 rồi Content-Type, chuyển chữ thường, bỏ phần sau `;`); nhánh og:image mới: không có og:image → INFO; cùng `$BASE/` → `check_og_image`; hoặc khớp tiền tố chính xác `https://$IMAGE_HOST/uploads/` → `check_og_image`; còn lại → FAIL "og:image sai domain". Khớp tiền tố chính xác chặn `<host>.evil.com` (sau host là `.` chứ không phải `/`), `evil.com/<host>/...` (không bắt đầu bằng `https://<host>/`), `http://` (đòi `https://`), path ngoài `/uploads/`. Quy tắc ghi trong comment đầu file. `bash -n` OK (không có shellcheck trên VM).
- Không hard-code host trong script — host duy nhất xuất hiện là trong file test (dữ liệu test) và trong lệnh kiểm phụ tay (xem 2.4).

#### 2.3. Red-first — ĐÃ KIỂM (log ĐỎ code cũ, log XANH code mới)

- Test mới `scripts/go-live-check-og-image.test.sh` (143 dòng, chạy bằng bash): server giả `python3 -m http.server` trên 127.0.0.1 (cổng ngẫu nhiên) phục vụ home.html từng trường hợp (+ file `/uploads/x.jpg` thật cho trường hợp 10) và curl giả trong PATH (URL local → curl thật; URL ảnh ngoài → mã HTTP + Content-Type giả theo biến môi trường `FAKE_IMG_CODE`/`FAKE_IMG_TYPE`). Test chỉ assert dòng `home-og-image` trong output (các dòng HTTPS sẽ FAIL trên localhost nên không assert).
- **ĐỎ với code cũ (log `~/workspace/day46-shots/red-ogimage46.log`, 03/12 14:07:09 giờ VN): 3/11 đúng kỳ vọng.** Trường hợp 1 ĐỎ (script cũ exit 2 vì không biết `--image-host`, không có dòng home-og-image); các trường hợp 3–9 cũng exit 2 vì dùng `--image-host`; trường hợp 2, 10, 11 đã đúng kỳ vọng ngay trên code cũ (FAIL / PASS / INFO).
- **XANH với code mới (log `~/workspace/day46-shots/green-ogimage46.log`, 03/12 14:07:26 giờ VN): 11/11 đúng kỳ vọng, exit 0.** Trường hợp 1 PASS (`.../uploads/x.jpg (image/jpeg)`); trường hợp 8 FAIL HTTP 404; trường hợp 9 FAIL Content-Type text/html; trường hợp 11 INFO. Toàn bộ 11 trường hợp:

| Trường hợp | Kỳ vọng | Kết quả code mới |
|---|---|---|
| Đúng host Blob, có --image-host, ảnh 200 | PASS | PASS |
| Đúng host Blob, không có --image-host | FAIL | FAIL |
| Store Blob khác | FAIL | FAIL |
| `<host>.evil.com` | FAIL | FAIL |
| `https://evil.com/<host>/uploads/x.jpg` | FAIL | FAIL |
| `http://` trên host Blob | FAIL | FAIL |
| Đúng host, path ngoài `/uploads/` | FAIL | FAIL |
| Đúng host, ảnh 404 | FAIL | FAIL |
| Đúng host, 200 nhưng text/html | FAIL | FAIL |
| Ảnh cùng `$BASE`, 200 | PASS | PASS |
| Không có og:image | INFO | INFO |

#### 2.4. Kiểm phụ bằng base URL thật — ĐÃ KIỂM

- Không `--image-host`: `home-og-image` FAIL (`og:image sai domain: https://sv2gh55kprjxi3pk.public.blob.vercel-storage.com/uploads/a95a1765c695.jpg`), tổng 6 PASS / 1 FAIL, exit 1 — đúng vì Henry chưa xác nhận host.
- Có `--image-host sv2gh55kprjxi3pk.public.blob.vercel-storage.com`: `home-og-image` PASS (`.../uploads/a95a1765c695.jpg (image/jpeg)`, GET thật 200), tổng 7 PASS / 0 FAIL, exit 0 — script không vỡ ở cả hai cách gọi. Host thật chỉ xuất hiện trong lệnh kiểm phụ tay này, không hard-code trong script.
- Kết quả live chính thức vẫn ghi FAIL cho tới khi Henry xác nhận host trong Vercel Storage (xem mục D) — lúc đó mới ghi lệnh đầy đủ có `--image-host` vào bước 4 của checklist (hiện chỉ ghi lệnh mẫu với placeholder, xem 3.4).

### Ưu tiên 3. Đồng bộ hồ sơ — ĐÃ KIỂM

#### 3.1. Sửa dòng 60 của ngay-45.md — ĐÃ KIỂM

- Dòng 60 cũ: "A vẫn CHƯA KIỂM ở vòng làm việc thứ mười một lúc đẩy Ngày 44 (cron 503, health/backup `{"ok":false}`); sang Ngày 45 vẫn là vòng thứ mười một (xem mục Trạng thái A)." → sửa đúng một cụm "vòng làm việc thứ mười một lúc đẩy Ngày 44" thành "vòng làm việc thứ mười lúc đẩy Ngày 44", giữ nguyên mọi chữ khác. Đúng là vòng thứ mười (Ngày 35–44, ngay-44.md cũng ghi vậy) — phát hiện của Claude trong verdict Ngày 45. Sửa bằng commit mới trên main (commit Ngày 46, xem §8), không sửa lịch sử đã đẩy.

#### 3.2. Bảng ánh xạ SHA Ngày 45 + hồ sơ sau đẩy — ĐÃ KIỂM (nay nằm trong file đã commit)

- Bảng ánh xạ SHA Ngày 45 (local → remote), trước đây chỉ có ở phần "Thông tin đẩy" khi gửi Claude, nay đưa vào báo cáo này:

| Local | Remote | Nội dung |
|---|---|---|
| `2e5a121` | `0d5ee8d` | Fixup 5 dòng ghi sai người kiểm trong ngay-44.md |
| `185695e` | `4427b90` | Ngày 45: đồng bộ hồ sơ Ngày 44 + battery cổng riêng 3443 |
| `55378da` | `2d50ab1` | Ngày 45: §10 kiểm độc lập của Pi Em |
| `3901354` | `3a0db31` | Ngày 45: §10.10 addendum (kiểm live sau đẩy, go-live 6/7) |

- Chuỗi remote: `3d7b447` → `0d5ee8d` → `4427b90` → `2d50ab1` → `3a0db31` (remote main hiện tại `3a0db31`). Tag `v1.0-rc14` trỏ commit `05e8a44`, không tag mới.
- Hồ sơ sau đẩy Ngày 45: live `/api/health` trả `{"ok":true,"commit":"2d50ab1"}` lúc Pi Em kiểm ~13:41 giờ VN 03/12 (trước follow-up `3a0db31`, chỉ đổi báo cáo nên live không đổi code); sau follow-up, live `/api/health` trả `{"ok":true,"commit":"3a0db31"}` lúc kiểm 03/12 14:06:15–14:06:25 giờ VN (log `a-check46.log` — bằng chứng "/api/health sau 3a0db31" theo đặc tả). Live-check sau đẩy Ngày 45: home 200, smoke 22/22, security 24/24, go-live 6/7 (1 FAIL home-og-image — xem Ngày 45 §10.10), robots.txt `Disallow: /`.
- `docs/reports/ngay-45.md` tại `3a0db31` có sha256 `976656debdfb8d4d603d31f4dbcdcec9c29687d6dfbf4cfce40a5f0b5a66c065` (Pi Em kiểm, khớp đúng hash Claude nêu trong verdict Ngày 45).

#### 3.3. Sửa 4 comment "cmdline" — ĐÃ KIỂM

- Claude (verdict Ngày 45) chỉ ra comment lệch code có 4 chỗ, không phải 3 như Pi Em ghi ở Ngày 45 §10.1. Đã sửa cả 4, mô tả đúng code (đối chiếu cwd + tên tiến trình bắt đầu bằng `next-server`):
  - `scripts/start-standalone.sh` dòng 76–77 (trong khối comment bước 1): "(cwd là $ROOT/.next/standalone + tên tiến trình bắt đầu bằng "next-server" — chống PID bị hệ điều hành tái sử dụng cho tiến trình khác)."
  - `scripts/verify.sh` dòng 14–15: "cwd là .next/standalone của repo + tên tiến trình bắt đầu bằng "next-server"."
  - `scripts/test-security.mjs` dòng 123–124: "(b) cwd của PID đó phải là <repo>/.next/standalone và tên tiến trình phải bắt đầu bằng "next-server"."
  - `scripts/test-security.mjs` dòng 214–215: "+ cwd là <repo>/.next/standalone và tên tiến trình bắt đầu bằng "next-server" (server do battery lần trước để lại)."
- Không đổi logic code. Grep lại `cmdline` trong 3 file sau khi sửa còn 11 chỗ, tất cả đều đúng nghĩa khác, không còn comment lệch nào: comment giải thích cmdline KHÔNG còn chứa đường dẫn server.js (đã kiểm thực tế Ngày 45), và code đọc `/proc/<pid>/cmdline` chỉ để kiểm tên tiến trình bắt đầu bằng `next-server` (không đối chiếu đường dẫn server.js).

#### 3.4. Checklist bước 4 + cách gửi Claude — ĐÃ KIỂM

- `docs/go-live-checklist.md` bước 4 (+4 dòng): thêm lệnh mẫu `bash scripts/go-live-check.sh https://<tên-miền-chính> --image-host <host-ảnh>` với placeholder, ghi rõ chỉ thêm `--image-host` khi host ảnh đã xác nhận; host Blob của dự án chưa được Henry xác nhận nên chạy live lúc này vẫn FAIL ở mục `home-og-image` nếu og:image trỏ sang Blob. Không đổi nội dung khác của checklist.
- Cách gửi Claude (theo đặc tả — Pi Em thực hiện khi gửi): xuất bằng `git show <sha>:docs/reports/ngay-46.md`, đính kèm nguyên file, kèm SHA commit và sha256sum. Không chép lại, không viết gọn. (Bài học verdict Ngày 45: bản gửi Ngày 45 vẫn không nguyên văn — browser task dán thành nhiều phần và gộp/viết gọn một số đoạn: bảng fixup thành 1 câu, mất PID, số dòng log, tên script tái hiện; số và SHA không sai, chỉ thiếu.)
- Ghi nhận, không cần đào thêm (Claude, verdict Ngày 45): fail-closed khi thiếu `ss` chỉ đúng với hai file TS/mjs — `stop_server_on_port()` trong `verify.sh` sẽ coi cổng là trống. Đã ghi nhận, không mở hướng sửa trong Ngày 46.

### 6. Battery — 2 lần liên tiếp EXIT=0 — ĐÃ KIỂM

- Tiêu chí đóng (đổi script/test/docs → giữ rc14, cần 2 battery): cả 2 lần đều EXIT=0, chạy liên tiếp trên cùng cây làm việc (HEAD `432e89f`, cây làm việc sạch — đầu log ghi đúng HEAD + cây làm việc + hash diff). Battery dùng cổng riêng **3443** (không phải 3000 nữa).
- **Battery 1** (`verify-full46.log`, 14:08:25→14:24:23 giờ VN, ~16 phút): **EXIT=0** — typecheck PASS, lint PASS, unit 760/760 (33s), test-db 304/304 (109s, 0 failing sections, `check-test-db-log: OK`), build PASS, test-security PASS, e2e 164/164 (shop 31 + checkout 16 + admin 50 + totp 13 + quality 54, 678s), 418/Hydration 0, SERVER DIED 0, allowIndexing false/false, baseline sau chạy 21/3/4, allowIndexing=false, không khóa giữ. Thư mục con `run-2026-12-03_14-08-25` có 17 file.
- **Battery 2** (`verify-full46-run2.log`, 14:25:33→14:40:21 giờ VN, ~15 phút): **EXIT=0** — typecheck PASS, lint PASS, unit 760/760 (30s), test-db 304/304 (109s, 0 failing sections, `check-test-db-log: OK`), build PASS, test-security PASS, e2e 164/164 (31+16+50+13+54, 608s), allowIndexing false/false, baseline sau chạy 21/3/4, allowIndexing=false, không khóa giữ. Thư mục con `run-2026-12-03_14-25-33` có 17 file.
- **Đếm 418/Hydration battery 2 = 1 — DƯƠNG TÍNH GIẢ, không phải lỗi thật.** Dòng duy nhất khớp là dòng 45: `e2e: server lên tại http://localhost:3321 (PID 41802)` — chuỗi "418" nằm trong PID 41802, không có HTTP 418 hay lỗi Hydration nào. e2e vẫn `TẤT CẢ PASS`, 164/164. (Battery 1 đếm = 0 vì PID server lần đó không chứa "418".) Ghi nhận: bộ đếm grep "418" thô dễ dương tính giả khi PID hoặc số mili-giây chứa 418 (vd `7.141852ms`, `0.418618ms` trong log test) — để ngày sau xử lý nếu cần, không sửa trong Ngày 46.
- **Server leftover PID 23385 (Ngày 45):** verify.sh battery 1 đã dừng đúng quy tắc — log dòng 17: "verify: dừng server standalone của mình (PID 23385, khớp file PID) trên cổng 3443 trước khi build...". Cơ chế đối chiếu PID tiếp tục hoạt động đúng trên server thật còn sót lại.
- Không VM thay trong lúc chạy battery (không cần `rebuild-vm.sh`, không gián đoạn).
- Log: `~/workspace/day46-shots/verify-full46.log`, `~/workspace/day46-shots/verify-full46-run2.log`.

### 7. Kiểm sau cùng

- `npm run test:head` exit 0 — **TẤT CẢ ĐẠT** (server standalone cổng 3443 khởi động lại bằng `scripts/start-standalone.sh 3443`, PID 43727, trang chủ 200 lúc 14:41:57 giờ VN; **6 PASS + 2 SKIP** volatile 404: category-child, news-detail — đúng đính chính Ngày 45). Log `~/workspace/day46-shots/test-head46.log`.
- Live-check trước đẩy (base `https://flowershop-steel.vercel.app`, 03/12 14:06:31–14:07:07 giờ VN): smoke **22/22** (exit 0), go-live **6/7** (exit 1 — FAIL đúng 1 dòng `home-og-image` như dự kiến, vì Henry chưa xác nhận host nên không dùng `--image-host`; xem Ưu tiên 2.4), security **24/24** (exit 0); lập chỉ mục TẮT (robots.txt chặn toàn bộ); chuyển khoản TẮT. Log `~/workspace/day46-shots/smoke-live46.log`, `golive-live46.log`, `security-live46.log`. Lưu ý minh bạch: lần chạy đầu `smoke-live.sh` không tham số trả EXIT=2 (script bắt buộc có `<base-url>` theo usage trong file); đã chạy lại đúng với base-url và ghi đè log bằng kết quả đúng.
- `npm run test:security` đã chạy trong cả 2 battery (PASS) — xem §6.

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### Ưu tiên 0. Ai đổi seo.defaultOgImage trên production — CHƯA XÁC ĐỊNH (Henry)

- Xem mục Ưu tiên 0 ở trên: Henry chưa trả lời "tôi đổi" hay "không phải tôi". Chưa có câu trả lời thì ghi "CHƯA XÁC ĐỊNH", không suy đoán. Nếu tới lúc đóng Ngày 46 vẫn CHƯA XÁC ĐỊNH thì go-live thêm điều kiện chặn này. Người chịu trách nhiệm: **Henry**.

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, vòng làm việc thứ mười hai liên tiếp (Henry)

- Xem đầu báo cáo: cron 503 (`{"ok":false,"error":"missing-secret-env"}`), health/backup `{"ok":false}` (HTTP 503) lúc kiểm 14:06, home 200. Henry vẫn chưa xong Phần F và chưa quyết định theo hai lựa chọn (làm Phần F kèm ngày giờ dự kiến — Claude khuyên chọn hướng này, hoặc chấp nhận rủi ro bằng văn bản có ngày hết hạn theo lịch — tối đa 7 ngày theo lưu ý của Claude).
- Đây là **vòng làm việc thứ mười hai liên tiếp** mục này trì hoãn (Ngày 35–46, từ 02/12 đến 03/12 — KHÔNG phải 12 ngày lịch). **Rủi ro nghiêm trọng — production không có bản sao lưu nào chạy được, chưa từng diễn tập khôi phục từ bản live; rủi ro tăng lên nếu dữ liệu thật đang được nhập (xem Ưu tiên 1).** **go-live bị chặn bởi A.** Không giả lập, không chặn đóng Ngày 46. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37).

### D. Việc của Henry — CHƯA KIỂM

- **Ưu tiên 0 — xác nhận thay đổi production:** mở `/admin/activity`, lọc khu vực SEO, ghi lại giờ đổi `seo.defaultOgImage`, trả lời "tôi đổi" hoặc "không phải tôi". Tới lúc team xong: **CHƯA XÁC ĐỊNH**. Người chịu trách nhiệm: **Henry**.
- **Xác nhận host Blob trong Vercel Storage:** xác nhận `sv2gh55kprjxi3pk.public.blob.vercel-storage.com` là store của dự án, sau đó ghi lệnh đầy đủ có `--image-host` vào bước 4 của `docs/go-live-checklist.md`. Chưa xác nhận thì kết quả live vẫn ghi FAIL ở `home-og-image`. Người chịu trách nhiệm: **Henry**.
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
- Hydration #418: đếm trong log e2e — Ngày 46 battery 1 đếm 0, battery 2 đếm 1 nhưng là dương tính giả (PID 41802, xem §6); tiếp tục đếm, chưa phải lỗi chặn. Bộ đếm grep "418" thô dễ dương tính giả (PID, số mili-giây) — ghi nhận để ngày sau xử lý nếu cần.
- CI trên remote chưa từng xanh (cần Henry dán ci.yml) — rủi ro đứng. Remote main hiện không có file ci.yml.
- Nhánh `FAIL-failing-sections` của proof-loop38.sh chưa được kiểm thực nghiệm bằng log test-db fail thật (từ Ngày 40, không thuộc phạm vi Ngày 46).
- Fail-closed khi thiếu `ss` chỉ đúng với hai file TS/mjs — `stop_server_on_port()` trong `verify.sh` sẽ coi cổng là trống (Claude, verdict Ngày 45 — ghi nhận, không cần đào thêm).

## §8. Đếm file Ngày 46 + kết luận

- Đếm file (MỘT cách duy nhất, so với remote main `3a0db31`, bỏ ci.yml): **8 file, +363/−10** — `docs/reports/ngay-45.md` (+1/−1: sửa dòng 60 "mười một" → "mười" lúc đẩy Ngày 44), `docs/go-live-checklist.md` (+4/−0: bước 4 thêm lệnh mẫu `--image-host`), `scripts/go-live-check.sh` (+36/−2: cờ `--image-host` + kiểm GET 200 + Content-Type ảnh), `scripts/go-live-check-og-image.test.sh` (mới, +143/−0: test red-first 11 trường hợp), `scripts/start-standalone.sh` (+3/−2: sửa comment cmdline), `scripts/test-security.mjs` (+6/−4: sửa 2 comment cmdline), `scripts/verify.sh` (+2/−1: sửa comment cmdline), `docs/reports/ngay-46.md` (+168/−0: báo cáo này, đã gồm §10 để trống — số đếm cuối tính lại sau khi Pi Em viết xong §10, xem §10.9). `src/` và `prisma/` diff = 0 (không đổi code sản xuất, không đổi schema).
- Chỉ đổi script/test/docs, không đổi code sản xuất → **giữ v1.0-rc14, không tag mới**.
- Kết luận: thay đổi trên production vẫn CHƯA XÁC ĐỊNH ai làm (Henry chưa trả lời; team không suy đoán); A vẫn CHƯA KIỂM vòng làm việc thứ mười hai (Henry chưa xong Phần F, chưa quyết định); home-og-image đã sửa theo đặc tả (quy tắc mới + `--image-host`, red-first 11/11 ĐỎ code cũ / XANH code mới, kiểm phụ bằng base URL thật PASS khi có `--image-host` với host Blob, FAIL khi không có — kết quả live chính thức vẫn FAIL cho tới khi Henry xác nhận host); hồ sơ đã đồng bộ (sửa dòng 60 ngay-45.md, bảng SHA Ngày 45 + hồ sơ sau đẩy nay nằm trong file đã commit, sửa 4 comment cmdline, checklist bước 4 thêm lệnh mẫu); **2 battery liên tiếp EXIT=0 (760/760 + 304/304 + 164/164)** — battery 2 đếm 418 = 1 là dương tính giả (PID 41802), không phải lỗi thật; test:head ĐẠT trên cổng mới 3443 (6 PASS + 2 SKIP); live trước đẩy smoke 22/22, go-live 6/7 (og-image FAIL như dự kiến), security 24/24; lập chỉ mục TẮT, chuyển khoản TẮT. Không mở thêm hướng kiểm cổng hay cache marker theo đặc tả.

## §10. Kiểm độc lập của Pi Em

### 10.1. Những gì Pi Em đọc và đối chiếu

- Đọc nguyên văn đặc tả Ngày 46 (`~/workspace/ngay-46-dac-ta.md`) và verdict Ngày 45 trước khi kiểm.
- Đọc toàn bộ báo cáo Ngày 46 (168 dòng trước §10) + diff 8 file vs remote main `3a0db31`: numstat `+363/−10`, khớp đúng báo cáo; `src/` và `prisma/` diff = 0.
- Đọc `scripts/go-live-check-og-image.test.sh` (143 dòng): đủ đúng 11 trường hợp trong đặc tả, đúng thứ tự và kỳ vọng (1 PASS có `--image-host` + ảnh 200; 2 FAIL không `--image-host`; 3 store khác; 4 `<host>.evil.com`; 5 `evil.com/<host>/...`; 6 `http://`; 7 path ngoài `/uploads/`; 8 ảnh 404; 9 200 nhưng text/html; 10 ảnh cùng `$BASE`; 11 không có og:image → INFO). Curl giả chỉ giả URL ảnh ngoài, URL local chuyển cho curl thật — đúng thiết kế.
- Đọc `red-ogimage46.log` (3/11: case 1 + 3–9 MISMATCH vì script cũ exit 2 không biết `--image-host`, không in dòng home-og-image; case 2/10/11 đã đúng trên code cũ) và `green-ogimage46.log` (11/11, exit 0; case 8 FAIL HTTP 404, case 9 FAIL Content-Type text/html — đúng kỳ vọng).
- Kiểm log battery team: battery 1 + run2 đều EXIT=0; unit 760, test-db 304/304 (`check-test-db-log: OK`, 0 failing sections), e2e 164/164 (678s / 608s), 418 battery 1 = 0, battery 2 = 1. Dòng khớp duy nhất trong log e2e battery 2 là `e2e: server lên tại http://localhost:3321 (PID 41802)` — chuỗi "418" nằm trong PID, không có HTTP 418 hay lỗi Hydration thật → dương tính giả, đúng như báo cáo. (Ghi chú thêm: grep "418" thô còn khớp cả số mili-giây trong log test-db/unit, vd `7.141852ms`, `0.418618ms` — bộ đếm chỉ tính log e2e nên không ảnh hưởng kết quả.)
- Kiểm log test:head team bằng grep: đúng 6 PASS + 2 SKIP (`category-child`, `news-detail` — volatile 404).
- Kiểm log live team: `smoke-live46.log` 22/22 (14:06:31–14:06:48), `golive-live46.log` 6/7 (FAIL đúng 1 dòng home-og-image, og:image Blob), `security-live46.log` 24/24, `a-check46.log` cron 503 / health/backup `{"ok":false}` / home 200 / health `3a0db31`.
- Kiểm sửa dòng 60 `ngay-45.md` (nay ghi "vòng làm việc thứ mười lúc đẩy Ngày 44") và 4 comment cmdline: diff cho thấy đúng 4 chỗ đã sửa (start-standalone.sh:76–77, verify.sh:14–15, test-security.mjs:123–124 và 214–215); grep lại còn 11 chỗ `cmdline` trong 3 file, tất cả đều đúng nghĩa khác (giải thích cmdline KHÔNG còn chứa đường dẫn server.js, hoặc code đọc `/proc/<pid>/cmdline` chỉ để kiểm tên tiến trình bắt đầu bằng `next-server`).
- Kiểm `ngay-45.md` tại `3a0db31` có sha256 `976656debdfb8d4d603d31f4dbcdcec9c29687d6dfbf4cfce40a5f0b5a66c065` — khớp đúng hash Claude nêu trong verdict Ngày 45 (đã kiểm trước khi team xong).
- Lưu ý minh bạch: lần chạy đầu `smoke-live.sh` không tham số trả EXIT=2 (script bắt buộc có `<base-url>`); team đã chạy lại đúng và ghi đè log bằng kết quả đúng — log hiện tại là lần chạy đúng (22/22). Pi Em ghi nhận, không tính là lỗi.

### 10.2. Battery riêng của Pi Em — EXIT=0

- Log `~/workspace/day46-pi-shots/pi-verify-full46-main.log`, 14:44:08→14:59:44 giờ VN (~16 phút), HEAD `a95ad43`, cây làm việc sạch, thư mục con `run-2026-12-03_14-44-08` (17 file). Typecheck PASS (8s), lint PASS (15s), unit 760/760 (33s), test-db 304/304 (142s, 0 failing sections, `check-test-db-log: OK`), build PASS, test-security PASS (39s), e2e 164/164 (shop 31 + checkout 16 + admin 50 + totp 13 + quality 54, 624s), 418/Hydration 0, SERVER DIED 0, allowIndexing false/false, baseline sau chạy 21/3/4.
- **Sự cố VM thay lần thứ 8 trong 4 ngày:** battery xong 14:59:44 nhưng KHÔNG có handoff hoàn thành nào tới Pi Em. VM bị thay khoảng 15:05 giờ VN (uptime lúc Pi Em kiểm 15:56 chỉ 51 phút) — giết luôn việc giao handoff và PostgreSQL trên máy cũ. Pi Em chỉ biết battery xong khi Henry hỏi lúc 15:54 ("giờ bạn đang làm gì? có đang làm tiếp không?") và đọc log trực tiếp (`battery-status.sh`: DONE EXIT=0). Đây là lần mất handoff thứ 5 trong dự án (sau Ngày 33, 36 và 45) — quy tắc §8.1 (đọc log sau 5 phút, không chỉ chờ handoff) vẫn là cách phát hiện duy nhất khi handoff mất.
- Sau VM thay: chạy `bash scripts/rebuild-vm.sh` → PASS, 9/9 tự kiểm, baseline 21/3/4, allowIndexing false, backupHold false, backupCountsConfirmedAt false (log `~/workspace/day46-pi-shots/pi-rebuild-vm46.log`). Không cần chạy lại battery: battery đã chạy xong trên đúng HEAD `a95ad43` trước khi VM thay; DB dựng lại từ migration + seed cho cùng baseline (xem 10.4).

### 10.3. test:head riêng của Pi Em — TẤT CẢ ĐẠT (sau 1 lần FAIL do DB sập, không phải lỗi code)

- Lần 1 (~15:56, ngay sau VM thay): FAIL 8 mục — `start-standalone.sh 3443` báo lỗi vì PostgreSQL chưa được cài lại trên máy mới (`PrismaClientInitializationError: Can't reach database server at localhost:5432`, server PID 6697 không trả 200 sau 30 giây; log `pi-start-standalone46.log`). Không phải lỗi code Ngày 46.
- Lần 2 (sau rebuild, ~16:41): server 3443 lên (PID 15196), home 200, `npm run test:head` exit 0 — **TẤT CẢ ĐẠT, 6 PASS + 2 SKIP** (`category-child`, `news-detail` — volatile 404, đúng đính chính Ngày 45). Log `pi-test-head46-main.log` là lần chạy đúng (ghi chú minh bạch: log lần 1 đã bị ghi đè khi chạy lại; bằng chứng lần FAIL còn ở `pi-start-standalone46.log`).

### 10.4. DB/cache riêng của Pi Em — ĐẠT (DB dựng lại sau VM thay)

- Script `.pi-tmp/pi-db-check46.mts` (đã xóa sau khi chạy, theo quy tắc), log `~/workspace/day46-pi-shots/pi-db-check46.log`: products 21 / orders 3 / categories 4 / pages 4 / email_outbox 0 / admin_sessions 0 / order_items 5 / site_settings 28 / shipping_zones 4 / import_mappings 0 / settings_audit 0; `seo.allowIndexing=false`; notify.enabled=false, notify.ownerEmail="", notify.sendCustomerConfirmation=false; các khóa backup (`backup.lastAutoSuccessAt`, `backup.lastAttempt`, `backup.hold`, `backup.countsConfirmedAt`) vắng; **0 marker rows**; 4 pages đều `isPublished=false`; role `hoa` đủ quyền SELECT/INSERT/UPDATE/DELETE trên site_settings.
- `import_mappings` 0 và `settings_audit` 0 (Ngày 45 ghi 6 và 106): khác biệt do DB dựng lại từ migration + seed sau VM thay — seed không tạo import_mappings, settings_audit chỉ tích lũy từ thao tác admin. Baseline mà rebuild-vm tự kiểm (21/3/4, allowIndexing false) khớp đúng.
- Disk cache: 0 file MARK.

### 10.5. A re-check của Pi Em — 16:42:25 giờ VN

- Live `GET /api/cron/daily` → 503 (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → 503 (`{"ok":false}`), home 200, live `/api/health` → `{"ok":true,"commit":"3a0db31"}`, robots.txt `Disallow: /`. Giống hệt team kiểm 14:06. A vẫn CHƯA KIỂM, vòng làm việc thứ mười hai; Ưu tiên 0 vẫn CHƯA XÁC ĐỊNH (Henry chưa trả lời).

### 10.6. Đính chính / ghi nhận thêm

- (a) test:head lần 1 FAIL 8 mục do PostgreSQL sập sau VM thay — không phải lỗi code (xem 10.3). Pi Em không giấu lần FAIL này.
- (b) Bộ đếm 418 của battery 2 team (= 1) là dương tính giả (PID 41802) — Pi Em kiểm lại từ log e2e, đúng; battery riêng của Pi Em đếm 0.
- (c) Lần mất handoff thứ 5 (xem 10.2): battery xong 14:59:44 nhưng Pi Em chỉ biết khi Henry hỏi lúc 15:54. Bài học: sau mỗi battery dài, Pi Em phải tự đọc log theo §8.1 thay vì chờ handoff — lần này chính Henry là người phát hiện.

### 10.7. Kết luận kiểm độc lập

- Code Ngày 46 đúng đặc tả: red-first thật (ĐỎ code cũ 3/11, XANH code mới 11/11), quy tắc `--image-host` chặn đúng các trường hợp giả mạo host, 2 battery team + 1 battery Pi Em đều EXIT=0 (760/760 + 304/304 + 164/164), test:head ĐẠT (6 PASS + 2 SKIP), DB/cache sạch, live trước đẩy smoke 22/22, go-live 6/7 (og-image FAIL như dự kiến vì Henry chưa xác nhận host), security 24/24.
- Ưu tiên 0 CHƯA XÁC ĐỊNH (Henry chưa trả lời) và A CHƯA KIỂM vòng thứ mười hai — hai mục này không chặn đóng Ngày 46 theo tiêu chí, nhưng go-live thêm điều kiện chặn từ Ưu tiên 0.
- **Giữ v1.0-rc14, không tag mới** (`src/` + `prisma/` diff = 0).

### 10.10. Addendum sau đẩy (Pi Em)

- Đẩy lần 1: remote main `3a0db31` → `6064432` (cherry-pick 3 commit, askpass #207, diff local main vs branch chỉ có ci.yml 256 dòng xóa). Tag v1.0-rc14 vẫn trỏ `05e8a44`.
- Bảng SHA Ngày 46 (local → remote):

| Local | Remote | Nội dung |
|---|---|---|
| `432e89f` | `da573a7` | Ngày 46: sửa home-og-image + đồng bộ hồ sơ |
| `a95ad43` | `37734f7` | Ngày 46: báo cáo |
| `8d54bfa` | `6064432` | Ngày 46: §10 kiểm độc lập của Pi Em |

- Live sau đẩy (kiểm 16:47:16 giờ VN, ~3,5 phút sau đẩy): `/api/health` → `{"ok":true,"commit":"6064432"}`; smoke 22/22 (exit 0); go-live 6/7 (exit 1 — FAIL đúng 1 dòng home-og-image, og:image Blob, Henry chưa xác nhận host nên không dùng `--image-host`); security 24/24 (exit 0); robots.txt `Disallow: /`.
- Lưu ý minh bạch: lần chạy live-check đầu sau đẩy bị lỗi exit 127 vì chạy sai thư mục làm việc (thiếu `cd` vào repo, script không tìm thấy file) — đã chạy lại đúng ngay sau đó, log hiện tại là lần chạy đúng. Health check và robots ở lần chạy đầu vẫn đúng (curl dùng URL tuyệt đối).
- Đếm file cuối sau §10.10: **8 file, +429/−10** — báo cáo Ngày 46 nay 234 dòng (223 dòng sau §10 + 15 dòng §10.10 − 4 dòng placeholder §10.8 đã xóa).

### 10.9. Đếm file cuối (sau khi viết §10 — trước §10.10)

- Đếm file (MỘT cách duy nhất, so với remote main `3a0db31`, bỏ ci.yml): **8 file, +418/−10** — báo cáo Ngày 46 lúc đó 223 dòng (168 dòng trước §10 + 55 dòng §10): `docs/reports/ngay-45.md` (+1/−1), `docs/go-live-checklist.md` (+4/−0), `scripts/go-live-check.sh` (+36/−2), `scripts/go-live-check-og-image.test.sh` (mới, +143/−0), `scripts/start-standalone.sh` (+3/−2), `scripts/test-security.mjs` (+6/−4), `scripts/verify.sh` (+2/−1), `docs/reports/ngay-46.md` (+223/−0). `src/` và `prisma/` diff = 0. Số đếm cuối cùng sau §10.10 xem §10.10.

