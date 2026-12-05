# Báo cáo Ngày 50 — sửa restore-drill + tài liệu Phần F / go-live (giữ rc14)

- Base: remote main `200692c` (sau Ngày 49), local main `d828c1b` (sau commit code + tài liệu), tag `v1.0-rc14` trỏ commit `05e8a44`.
- Tag đích: **GIỮ v1.0-rc14** — code sản xuất và `prisma/` diff = 0; chỉ đổi `scripts/` + `docs/`, liệt kê từng thay đổi trong `scripts/` ở §2.1 (tiêu chí tag của Claude, verdict Ngày 49: giữ rc14 nếu code sản xuất và `prisma/` không đổi, và liệt kê từng thay đổi trong `scripts/`).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM qua 16 vòng làm việc liên tiếp (Ngày 35–50, từ 02/12 đến 04/12 — KHÔNG phải 16 ngày lịch) vì Henry chưa xong Phần F và chưa quyết định (xem mục A). Production hiện chưa có bản sao lưu nào chạy được. Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.
- Verdict Ngày 49 (Claude, chat mới c067be19-1c66-45d2-bfa2-5e964fde4f9f, 04/12 ~20:13 giờ VN): **ĐÓNG, giữ v1.0-rc14, không tag mới**. Go-live vẫn bị chặn bởi A. Log verdict: `~/workspace/ngay-49-verdict-claude.md`. Đặc tả Ngày 50: `~/workspace/ngay-50-dac-ta.md`.

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ mười sáu liên tiếp (Henry) — "chưa quyết định"

- **Đính chính cách đếm "ngày" (Claude, Ngày 43):** "Ngày N" là vòng làm việc liên tiếp, không phải ngày lịch. Sang Ngày 50, A là **vòng làm việc thứ mười sáu liên tiếp CHƯA KIỂM (Ngày 35–50, từ 02/12 đến 04/12)**. Mọi hạn ngày (ví dụ hạn 7 ngày khi chấp nhận rủi ro) tính theo **ngày lịch**, không theo "Ngày N".
- Kiểm lại 04/12 20:19:11 giờ VN (log `~/workspace/day50-shots/a-check50.log`, giờ bắt đầu IN TRONG LOG): live `GET /api/cron/daily` → **503** (`{"ok":false,"error":"missing-secret-env"}`), `/api/health/backup` → **503** (`{"ok":false}`), home 200, live `/api/health` → **{"ok":true,"commit":"200692c"}** (khớp remote main 200692c), robots.txt `Disallow: /`.
- Đây là **vòng làm việc thứ mười sáu liên tiếp** mục này trì hoãn (Ngày 35–50). Henry chưa trả lời về hai lựa chọn — (1) làm Phần F kèm ngày giờ dự kiến (Claude khuyên chọn hướng này; Claude hỏi thẳng: "Tôi làm Phần F vào ngày ___ lúc ___ giờ."), hoặc (2) chấp nhận rủi ro bằng văn bản, hạn tối đa 7 ngày theo lịch — ghi rõ **"chưa quyết định"**, không coi im lặng là chấp nhận rủi ro. Lựa chọn (2) chỉ ghi nhận rủi ro, không biến A thành ĐÃ KIỂM. **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 50. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md` — đã sửa đúng giờ cron + mã trả về ở Ngày 50).
- Vì A chưa xong nên **không chạy được** `restore-drill.sh` với bản live đầu tiên (chưa có bản live nào) — đây là kết quả kiểm, không phải thiếu sót của team. Script diễn tập đã sửa xong ở Ngày 50 để sẵn sàng cho bản live (xem §2).
- Trong lúc chờ: **hạn chế nhập thêm dữ liệu thật**. Nếu vẫn nhập, tạo nhánh snapshot Neon trước và giữ riêng bản gốc các ảnh tải lên (snapshot Neon chỉ là biện pháp tạm, không bao gồm ảnh trên Blob, không làm A thành ĐÃ KIỂM).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sửa Ngày 50 — xem §2.4 về đính chính câu "script đã sẵn từ Ngày 37"). Nếu Henry chọn chấp nhận rủi ro bằng văn bản thì ghi nguyên văn lựa chọn + ngày hết hạn theo lịch vào báo cáo ngày đó.
- **Mốc của Claude (Ngày 49, chưa ai cam kết):** đóng A vào Chủ nhật 06/12 nếu Henry làm Phần F trong thứ Bảy 05/12; đủ dữ liệu thật/tên miền/gói host 13/12; đơn thử đạt, mở bán, bật lập chỉ mục 14–18/12. **Xong Ngày 50 mà Henry chưa làm gì thì nên tạm dừng các vòng** (Claude, Ngày 49).

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### Ưu tiên 1. Sửa restore-drill — ĐÃ KIỂM (chỉ sửa `scripts/`, red-first)

#### 2.1. Thay đổi code — ĐÃ KIỂM (commit `d828c1b`, `scripts/restore-drill.mts` +151/−24, `scripts/restore-drill.sh` +6/−5)

Liệt kê từng thay đổi trong `scripts/` (theo tiêu chí tag của Claude):

`scripts/restore-drill.mts`:
1. **Hàm `parseArgs()` mới** — parse cờ `--expect-products`, `--expect-orders`, `--expect-categories` (dạng `--flag N` và `--flag=N`); giá trị phải là số nguyên không âm, cờ lạ → FAIL kèm usage; các tham số vị trí còn lại là file sao lưu + tên DB tạm (như cũ).
2. **Hàm `parseHeaderCounts()` mới** — đọc số hàng từng bảng trong header từ output dry-run của `backup-restore.ts` (các dòng `  - <Model>: <n>` do `printHeader` in).
3. **Bước 2b mới** — dry-run `backup:restore` (không `--confirm`, KHÔNG ghi gì) vào DB tạm để đọc header; dry-run lỗi (sai khóa, tệp hỏng, header không đọc được) → FAIL; thiếu Product/Order/Category trong header → FAIL; cảnh báo khi header bản v1 không được xác thực (số header chỉ tham khảo, đối chiếu với số live kỳ vọng mới là kiểm chính).
4. **Bước 4 đổi** — đối chiếu baseline DB tạm (products/orders/categories) với **số trong header** thay vì số ghi cứng 21/3/4.
5. **Bước 5 mới** — nếu có `--expect-*`, đối chiếu thêm với số live kỳ vọng; sai → FAIL.
6. **Thông báo KẾT QUẢ đổi** — in rõ số header đã đối chiếu + có/không đối chiếu số live kỳ vọng.
7. **Comment đầu file + hằng `USAGE` cập nhật** — ghi rõ luồng mới + cách dùng với `--expect-*`.
8. **Đánh số bước lại** — xóa DB tạm thành bước 6 (không đổi logic).

`scripts/restore-drill.sh`:
1. **Comment đầu file + dòng usage cập nhật** — thêm `--expect-products N`, `--expect-orders N`, `--expect-categories N` vào cách dùng (script chỉ chuyển tham số sang `.mts`, không đổi logic).

Không đổi code sản xuất (`src/`, `prisma/`, `e2e/`) — chỉ `scripts/` + `docs/`.

#### 2.2. Vì sao sửa — lỗi Claude phát hiện ở verdict Ngày 49 (không do Ngày 49 gây ra)

- Script cũ ghi cứng kỳ vọng 21 sản phẩm / 3 đơn / 4 danh mục. Bản live có số khác thì script báo FAIL dù khôi phục đúng. Nếu tình cờ trùng số thì PASS cũng không chứng minh là khớp live.
- Bằng chứng phụ (phát hiện khi làm red-first): bản sao lưu tạo từ DB vừa seed chuẩn chỉ có **20 sản phẩm / 0 đơn** — sản phẩm thứ 21 và 3 đơn đến từ `scripts/recreate-test-data.ts`, không phải seed. Tức số ghi cứng 21/3/4 còn sai ngay cả với dữ liệu local chuẩn, không chỉ với live.

#### 2.3. Red-first — ĐÃ KIỂM (log ĐỎ code cũ, log XANH code mới, mỗi lần chạy một log riêng)

Bản sao lưu thử: `~/workspace/day50-shots/backup-24-0-4.bin` (header: Product 24, Order 0, Category 4, tổng 64 hàng — kiểm bằng dry-run `backup-restore.ts` trước khi chạy drill). Tạo từ DB tạm `hoa_shop_drill_red`: migrate + seed chuẩn (20 SP / 0 đơn) + thêm 4 sản phẩm → 24/0/4. DB tạm thử đã xóa sau khi tạo backup xong.

- **ĐỎ code cũ** (`red-drill.log`, 04/12 ~20:1x giờ VN): chạy drill chưa sửa với bản 24/0/4 → **FAIL, exit 1** — `đối chiếu products: FAIL (nhận 24, muốn 21)`, `đối chiếu orders: FAIL (nhận 0, muốn 3)`, categories PASS — dù bước khôi phục đối chiếu header không LỆCH (khôi phục đúng). Đúng lỗi Claude nêu.
- **XANH code mới, không `--expect-*`** (`green-drill.log`): **PASS, exit 0** — đối chiếu với header: products 24/24, orders 0/0, categories 4/4; ghi rõ "(chưa đối chiếu số live — không truyền --expect-*)".
- **XANH code mới, `--expect-*` đúng** (`green-drill-expect.log`, `--expect-products 24 --expect-orders 0 --expect-categories 4`): **PASS, exit 0** — cả 3 đối chiếu với số live kỳ vọng đều PASS.
- **Số kỳ vọng sai phải FAIL** (`green-drill-wrong-expect.log`, `--expect-products 21`): **FAIL, exit 1** — `products = 24, số live kỳ vọng 21`.
- **Khóa sai phải FAIL** (`green-drill-wrong-key.log`, khóa giả 44 ký tự base64 qua biến môi trường): **FAIL, exit 1** — dry-run thất bại ở bước 2b (sai khóa, tệp hỏng, hoặc header không đọc được).
- **Bản chuẩn 21/3/4 vẫn PASS** (`green-drill-std.log`, backup tạo từ DB chính `backup-21-3-4.bin`, `--expect-products 21 --expect-orders 3 --expect-categories 4`): **PASS, exit 0** — header 21/3/4 + kỳ vọng 21/3/4 đều khớp.
- Typecheck **PASS** sau sửa (log `typecheck50.log`).
- Ghi chú chạy thử: các lần thử chạy qua `./node_modules/.bin/tsx --env-file=.env scripts/restore-drill.mts` thay vì qua `restore-drill.sh`, vì wrapper `.sh` yêu cầu `BACKUP_ENCRYPTION_KEY` trong biến môi trường shell trong khi khóa thử local nằm trong `.env` — cùng khóa, cùng code path (`.sh` chỉ chuyển tham số sang `.mts`). Lần thử đầu qua `.sh` không kèm khóa đã exit 2 đúng như thiết kế (thiếu khóa), không tính vào red-first.

#### 2.4. Đính chính câu "script đã sẵn từ Ngày 37"

- Câu này xuất hiện trong các báo cáo Ngày 38–43 (lịch sử, không sửa lại báo cáo cũ). **Đính chính:** script trước Ngày 50 **chưa sẵn sàng cho bản live** (ghi cứng 21/3/4 — xem §2.2). Script chỉ sẵn sàng cho bản live **sau khi sửa ở Ngày 50**. Đính chính đã ghi vào `docs/phan-f-checklist.md` Bước 5 (§3.1) để lần sau ai đọc cũng thấy.

### Ưu tiên 2. Sửa tài liệu — ĐÃ KIỂM (commit `d828c1b`)

#### 3.1. Phần F (`docs/phan-f-checklist.md`, +53/−9)

- **Giờ cron đúng:** cron `0 19 * * *` là giờ **UTC**, tức khoảng **02:00–02:59 giờ VN** — KHÔNG phải 19:00 giờ VN; gói Hobby chỉ bảo đảm cron chạy trong khung một giờ đó. Sửa cả câu cũ "có thể đợi tới 19:00 giờ VN" trong Bước 4.
- **Mã trả về đúng:** không kèm secret → **401** sau khi cấu hình đúng (không bao giờ 200); kèm đúng secret → **200** `{"ok":true}`; **503** = `CRON_SECRET` chưa đặt trên server.
- **Cách chạy tay:** thêm lệnh kích hoạt sao lưu ngay sau redeploy (không chờ tới 02:00 giờ VN): `read -rs CRON_SECRET` rồi `curl -H "Authorization: Bearer $CRON_SECRET" https://flowershop-steel.vercel.app/api/cron/daily` — kết quả cần thấy `{"ok":true}`, rồi `/api/health/backup` cũng `{"ok":true}`.
- **Cách đưa khóa an toàn:** Henry copy khóa từ password manager, dán trực tiếp vào lệnh đang chạy trên máy mình (hoặc đọc qua kênh riêng) — không dán khóa vào chat, file, hay email; khóa chỉ sống trong biến môi trường của đúng phiên chạy đó.
- **Bỏ câu "ngày thứ ba":** đầu file cũ ghi "đang CHƯA KIỂM ngày thứ ba" — đã lỗi thời; sửa thành "đang CHƯA KIỂM vòng làm việc thứ mười sáu liên tiếp (tính đến Ngày 50, 04/12/2026)".
- **Bước 5 cập nhật:** Henry đọc số live lúc tải (SP/đơn/danh mục) và báo cho Pi Em để truyền `--expect-*`; usage drill mới; đính chính "script đã sẵn từ Ngày 37" (xem §2.4).

#### 3.2. Go-live (`docs/go-live-checklist.md`, +20/−24)

- **Bước 3:** thêm `CRON_SECRET`, `BACKUP_ENCRYPTION_KEY`, `AUTH_ENCRYPTION_KEY` vào danh sách biến Production bắt buộc, kèm chú thích từng biến dùng cho việc gì (cron sao lưu / 2FA).
- **Bước 5:** sửa mâu thuẫn với bước 6 — cũ ghi "Ngân hàng đã cấu hình + bật"; mới ghi "Ngân hàng đã cấu hình — **công tắc chuyển khoản vẫn TẮT ở bước này, chỉ bật ở bước 6 sau khi đã bật 2FA**".
- **Bảng sẵn sàng cũ từ 29/11:** xóa bảng (đã lỗi thời) và thay bằng mục trỏ tới trang mới `docs/viec-cua-henry.md`.

#### 3.3. Trang "việc của Henry" mới (`docs/viec-cua-henry.md`, mới, +105/−0)

- Thay bảng sẵn sàng cũ từ 29/11: 8 việc của Henry theo thứ tự của Claude (Phần F, snapshot Neon, gói Vercel, tên miền/SITE_URL/env, dữ liệu thật, 2FA→chuyển khoản, đơn COD thử, lập chỉ mục+sitemap) + mục "Nên làm sớm" (repo riêng tư, Blob host, npm audit, ci.yml, mật khẩu DB local, 10 trường nội bộ).
- Mỗi việc gắn với mục kiểm trên trang `/admin/readiness` trên live (nguồn trạng thái mới nhất — mở trang đó để xem số hiện tại) kèm trạng thái mới nhất đã biết + ngày + nguồn. Không bịa giá trị: chỗ nào chỉ có bằng chứng cũ (29/11) thì ghi rõ nguồn 29/11; chỗ nào chưa kiểm live gần đây thì ghi rõ.
- Ghi mốc đề xuất của Claude (06/12, 13/12, 14–18/12 — chưa ai cam kết) + câu "Thêm vòng kiểm thử không làm ngày đó gần hơn" + lưu ý "xong Ngày 50 mà Henry chưa làm gì thì nên tạm dừng các vòng".

### §4. Ghi chép (Ưu tiên 3) — ĐÃ KIỂM

- **VM #16 (Claude yêu cầu một dòng nếu tìm ra):** Postgres khởi động lại lúc **20:02:41 giờ VN 04/12** trên VM #16; log ghi "database system was shut down at 19:17:26 giờ VN" — tức cluster `/var/lib/postgresql` **còn nguyên sau khi máy thay**, DB `hoa_shop` giữ đúng baseline 21/3/4, không ai phải dựng lại DB. Ai ra lệnh start thì không rõ trong log (chỉ có dòng start) — không mở điều tra thêm, theo đúng yêu cầu của Claude.
- **Hồ sơ live cho remote main mới (200692c):** kiểm live trước đẩy Ngày 50 (xem §7) ghi health `200692c`, smoke 22/22, go-live 6/7, security 24/24 — bù cho hồ sơ còn thiếu mà Claude nêu ở verdict Ngày 49 ("Live sau lần đẩy vòng 2 (200692c) cũng chưa có trong hồ sơ"). Hồ sơ live cho remote main mới sau lần đẩy Ngày 50 sẽ do Pi Em ghi ở §10.11 sau khi đẩy.

### §6. Battery — ĐÃ ĐẠT: 2 battery liên tiếp EXIT=0 (trên commit code + tài liệu `d828c1b`)

- **Run 1** (`~/workspace/day50-shots/verify-full50-run1.log`, 20:19:04→20:34:33 giờ VN, ~15 phút): **EXIT=0**. Unit **760/760** (45s); og-image **18/18** (6s); test-db **304/304** (122s, `check-test-db-log: OK`, allowIndexing trước/sau đều false); test-security **PASS** (48s); e2e **164/164** (shop 31 + checkout 16 + admin 50 + totp 13 + quality 54, 0 FAIL); 418/Hydration **0**; baseline sau chạy **21/3/4 ĐÚNG** (allowIndexing=false). Thư mục từng bước `run-2026-12-04_20-19-04` (18 file).
- **Run 2** (`~/workspace/day50-shots/verify-full50-run2.log`, 20:35:57→20:51:11 giờ VN, ~15 phút): **EXIT=0**. Unit **760/760** (31s); og-image **18/18** (6s); test-db **304/304** (118s, `check-test-db-log: OK`, allowIndexing false/false); test-security **PASS** (42s); e2e **164/164** (31+16+50+13+54); 418=0; baseline **21/3/4 ĐÚNG**. Thư mục từng bước `run-2026-12-04_20-35-57` (18 file).
- Cả hai lần đều truyền log bằng tham số `$1`, log chính nằm đúng `day50-shots/`. Team đọc log trực tiếp theo §8.1 trong lúc chạy (kiểm log mỗi ~2 phút, không chờ handoff).

### §7. Kiểm sau cùng (test:head + live trước đẩy)

- **test:head** (`~/workspace/day50-shots/test-head50.log`): server standalone cổng 3443 khởi động bằng `scripts/start-standalone.sh 3443`, PID 38822, trang chủ 200. `npm run test:head` exit 0 — **TẤT CẢ ĐẠT, 6 PASS + 2 SKIP** (volatile 404: category-child, news-detail).
- **Live trước đẩy** (~20:19:11–20:20:01 giờ VN; A-check bắt đầu 20:19:11 IN TRONG LOG `a-check50.log`; smoke mtime 20:19:41, go-live 20:19:44, security 20:20:01): live `/api/health` → **{"ok":true,"commit":"200692c"}**; smoke **22/22** (exit 0, `smoke-live50.log`); go-live **6/7** (exit 1 — FAIL đúng 1 dòng `home-og-image`, og:image Blob, Henry chưa xác nhận host nên không dùng `--image-host`, đúng kỳ vọng, `golive-live50.log`); security **24/24** (exit 0, `security-live50.log`). Robots.txt `Disallow: /`. Lập chỉ mục TẮT, chuyển khoản TẮT.

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, vòng làm việc thứ mười sáu liên tiếp (Henry)

- Xem mục A ở đầu báo cáo. Chưa có bản live nào nên chưa chạy được diễn tập với bản live. Script đã sửa xong ở Ngày 50 (§2) và đã chứng minh đúng trên bản thử 24/0/4 + bản chuẩn 21/3/4. Người chịu trách nhiệm: **Henry** (Phần F) + team (chạy diễn tập khi có bản live đầu tiên).

### D. Việc của Henry — CHƯA KIỂM

- Toàn bộ danh sách ở `docs/viec-cua-henry.md` (8 việc + 6 việc nên làm sớm) — trạng thái mới nhất xem tại `/admin/readiness` trên live. Chưa có việc nào xong trong Ngày 50.

### Các mục khác chưa kiểm

- Live sau lần đẩy Ngày 50 (chưa đẩy — Pi Em kiểm sau khi đẩy, ghi ở §10.11).
- `npm audit --omit=dev` (cần máy có mạng; VM proxy chặn 403) — việc của Henry (xem `docs/viec-cua-henry.md`).
- Repo public/private — Henry chưa quyết định (repo đang PUBLIC).
- Blob host chưa xác nhận; ci.yml chưa dán; mật khẩu DB local + 10 trường nội bộ chưa trả lời (xem `docs/viec-cua-henry.md`).

## §8. Đếm file Ngày 50 + kết luận

- Đếm (so với remote main `200692c`, bỏ ci.yml untracked): code + tài liệu **5 file, +335/−62** — `scripts/restore-drill.mts` (+151/−24), `scripts/restore-drill.sh` (+6/−5), `docs/phan-f-checklist.md` (+53/−9), `docs/go-live-checklist.md` (+20/−24), `docs/viec-cua-henry.md` (+105/−0, mới). **Tính cả báo cáo này: 6 file, +460/−62 — báo cáo này 125 dòng** (+125/−0). `prisma/` diff = 0; **code sản xuất diff = 0**; thay đổi trong `scripts/` đã liệt kê từng dòng ở §2.1 (tiêu chí tag của Claude).
- **Phán xét tag của team: GIỮ v1.0-rc14.** Code sản xuất và `prisma/` không đổi; thay đổi duy nhất ngoài docs là `scripts/` (đã liệt kê từng dòng). 2 battery team đều EXIT=0.
- Kết luận: A vẫn CHƯA KIỂM vòng làm việc thứ mười sáu (Henry chưa quyết định Phần F — Claude hỏi thẳng ngày giờ); restore-drill đã sửa đúng lỗi Claude nêu (bỏ số ghi cứng, đối chiếu header + số live `--expect-*`; red-first: ĐỎ code cũ FAIL trên bản 24/0/4 dù khôi phục đúng, XANH code mới PASS cả không-expect lẫn expect đúng, expect sai/khóa sai đều FAIL, bản chuẩn 21/3/4 vẫn PASS); tài liệu Phần F + go-live đã sửa đúng (giờ cron UTC ~02:00–02:59 giờ VN, mã 401/200, chạy tay, khóa an toàn, bỏ "ngày thứ ba", bước 3 thêm 3 biến, bước 5 hết mâu thuẫn bước 6); trang "việc của Henry" mới thay bảng 29/11; test:head ĐẠT (6+2); live trước đẩy smoke 22/22, go-live 6/7, security 24/24. **Ngày 50: xong phần team, chờ Pi Em kiểm độc lập (§10) rồi đẩy.**

## §10. Kiểm độc lập của Pi Em

### §10.1. Battery riêng của Pi Em — EXIT=0

- Chạy `bash scripts/run-battery.sh ~/workspace/day50-pi-shots/pi-verify-full50-main.log` (truyền đường dẫn làm `$1`, không redirect stdout): **EXIT=0**, 20:53:21→21:10:02 giờ VN ngày 04/12 (~17 phút), HEAD `d17310b` (đã gồm commit code + tài liệu + báo cáo), cây làm việc chỉ có `?? .github/workflows/` untracked (ci.yml local-only).
- Unit **760/760** (30s); bước `og-image` **PASS (5s, 18/18)**; test-db **304/304** (120s, 0 dòng "failing tests", `check-test-db-log: OK`, allowIndexing trước/sau đều false); test-security **PASS (41s)**; e2e **164/164** (702s); 418/Hydration **0** (dòng duy nhất chứa "418" trong log là chính dòng bộ đếm); baseline sau chạy **21/3/4 ĐÚNG** (allowIndexing=false). Số unit/test-db Pi Em đối chiếu từ thư mục từng bước `run-2026-12-04_20-53-21` (`ℹ pass 760`, `ℹ pass 304`), không chỉ tin dòng tóm tắt.
- Log: `~/workspace/day50-pi-shots/pi-verify-full50-main.log`.

### §10.2. Handoff battery mất lần thứ 8 + VM thay 3 lần nữa — nhưng lần này Pi Em tự đọc log

- Battery trên xong 21:10:02 nhưng **không có handoff hoàn thành nào tới** (lần thứ 8). Khác với lần 7, Pi Em phát hiện bằng cách **tự mở log ra đọc lúc 22:28** khi Henry nhắn (đúng quy tắc §8.1) — không ngồi chờ tới 4 tiếng như Ngày 49. Quy tắc đứng mới (AGENTS.md, 04/12 ~17:56) có tác dụng.
- VM thay: **#17 ~21:21** (04/12), **#18 ~22:53** (04/12, theo chat SeeCar), **#19 ~05:36** (05/12 — uptime 2:04 lúc Pi Em kiểm 07:40). Tổng 19 lần trong 5 ngày. Sau VM #17, role DB `hoa` lại không xác thực được (cùng mẫu như #9/#12): server standalone Pi Em khởi động lúc 22:28 không trả 200 vì Prisma báo `Authentication failed ... credentials for 'hoa' are not valid`. Pi Em chạy NGAY `scripts/rebuild-vm.sh` — **PASS** (log `pi-rebuild-vm50.log`, baseline 21/3/4 đúng), rồi mới kiểm test:head + DB. Các số liệu §10.1/§10.7/§10.8 đều đo trên VM #17 sau khi dựng lại xong.

### §10.3. Kiểm battery của team — 2 battery EXIT=0 đứng vững

- Pi Em đọc trực tiếp log chính run1 (`verify-full50-run1.log`, 20:19:04→20:34:33) và run2 (`verify-full50-run2.log`, 20:35:57→20:51:11): cả hai **EXIT=0**, HEAD `d828c1b`; unit 760/760, og-image 18/18, test-db 304/304 (`check-test-db-log: OK`, allowIndexing false/false), test-security PASS (48s/42s), e2e 164/164 (595s/612s), 418=0, baseline 21/3/4 ĐÚNG. Số unit/test-db Pi Em đối chiếu từ thư mục từng bước run1 (`ℹ pass 760`, `ℹ pass 304`, `ℹ fail 0`).

### §10.4. Red-first của restore-drill — Pi Em đọc trực tiếp cả 6 log

- **ĐỎ code cũ** (`red-drill.log`): bản thử 24/0/4 → **FAIL exit 1** — `products = 24, muốn 21; orders = 0, muốn 3` — dù bước khôi phục đối chiếu header không LỆCH (khôi phục đúng). Đúng lỗi Claude nêu.
- **XANH code mới, không `--expect-*`** (`green-drill.log`): **PASS** — đối chiếu header 24/0/4, ghi rõ "(chưa đối chiếu số live — không truyền --expect-*)".
- **XANH code mới, `--expect-*` đúng 24/0/4** (`green-drill-expect.log`): **PASS**.
- **Số kỳ vọng sai** (`green-drill-wrong-expect.log`, expect products 21): **FAIL exit 1** — `products = 24, số live kỳ vọng 21`.
- **Khóa sai** (`green-drill-wrong-key.log`): **FAIL exit 1** — dry-run thất bại (sai khóa/tệp hỏng/header không đọc được).
- **Bản chuẩn 21/3/4 + expect đúng** (`green-drill-std.log`): **PASS**.
- Ghi chú (đã ghi trong báo cáo §2.3, Pi Em chấp nhận): các lần thử chạy qua `tsx --env-file=.env scripts/restore-drill.mts` thay vì qua `.sh`, vì wrapper `.sh` đòi khóa trong biến môi trường shell trong khi khóa thử local nằm trong `.env` — cùng khóa, cùng code path (`.sh` chỉ chuyển tham số sang `.mts`). Lần thử đầu qua `.sh` không kèm khóa đã exit 2 đúng như thiết kế (thiếu khóa), không tính vào red-first.

### §10.5. Tài liệu — Pi Em đọc trực tiếp file

- `docs/phan-f-checklist.md`: Pi Em đọc trực tiếp lúc 20:22 (khi Henry hỏi về Phần F) — file lúc đó ĐÃ chứa các sửa đúng: giờ cron UTC ≈ 02:00–02:59 giờ VN, mã trả về (không secret → 401, đúng secret → 200, 503 = thiếu secret), cách chạy tay (`read -rs` + curl Bearer, không dán secret vào chat), cách đưa khóa an toàn, bỏ câu "ngày thứ ba", Bước 5 usage drill mới + đính chính "script đã sẵn từ Ngày 37" (script chỉ sẵn cho live sau sửa Ngày 50).
- `docs/go-live-checklist.md`: bước 3 có đủ `CRON_SECRET`, `BACKUP_ENCRYPTION_KEY`, `AUTH_ENCRYPTION_KEY` kèm chú thích; bước 5 đã sửa — "ngân hàng đã cấu hình — công tắc chuyển khoản vẫn TẮT ở bước này, chỉ bật ở bước 6 sau khi đã bật 2FA"; bảng 29/11 đã xóa, trỏ tới trang mới.
- `docs/viec-cua-henry.md` (mới, 105 dòng): 8 việc của Henry theo thứ tự Claude + 6 việc nên làm sớm, mỗi việc gắn mục `/admin/readiness` + trạng thái mới nhất đã biết kèm ngày + nguồn; mốc Claude 06/12, 13/12, 14–18/12 ghi rõ chưa cam kết.

### §10.6. VM #16 — ghi một dòng theo yêu cầu Claude

- Team tìm ra (báo cáo §4): Postgres khởi động lại lúc **20:02:41 giờ VN 04/12** trên VM #16; log ghi "database system was shut down at 19:17:26 giờ VN" — cluster `/var/lib/postgresql` **còn nguyên sau khi máy thay**, DB giữ đúng baseline 21/3/4, không ai phải dựng lại DB. Ai ra lệnh start thì không rõ trong log — không mở điều tra thêm, đúng yêu cầu của Claude.

### §10.7. test:head riêng của Pi Em — TẤT CẢ ĐẠT (trên VM #17 đã dựng lại)

- Lần đầu (22:28) FAIL vì role DB `hoa` không xác thực được sau VM #17 (xem §10.2) — Pi Em dựng lại máy xong mới chạy lại: server standalone cổng 3443 khởi động bằng `scripts/start-standalone.sh 3443`, PID 17743, trang chủ 200. `npm run test:head` exit 0 — **TẤT CẢ ĐẠT, 6 PASS + 2 SKIP** (volatile 404: category-child, news-detail). Log: `~/workspace/day50-pi-shots/pi-test-head50.log`, `pi-start-standalone50.log`.

### §10.8. DB/cache riêng của Pi Em — đúng baseline (trạng thái dựng lại mới)

- Kiểm trực tiếp bằng script `.pi-tmp/pi-db-check50.mts` (đã xóa sau khi dùng; log `pi-db-check50.log`): products **21** / orders **3** / categories **4** / pages **4** / email_outbox **0** / admin_sessions **0** / order_items **5** / site_settings **28** / shipping_zones **4** / import_mappings **0** / settings_audit **0**; `seo.allowIndexing=false`; **0 marker rows**.
- import_mappings 0 / settings_audit 0 là trạng thái **DB vừa dựng lại từ migrations+seed sau khi VM thay** (khác với 6/106 ở trạng thái sau battery — xem §10.5 Ngày 48). Nói đúng mức theo đính chính §3.2 Ngày 47: đây là trạng thái DB/cache tại thời điểm kiểm sau khi dựng lại máy, không phải bằng chứng độc lập về trạng thái sau battery — bằng chứng cho trạng thái sau battery chỉ là dòng baseline trong log battery của Pi Em (21/3/4 ĐÚNG, allowIndexing=false).

### §10.9. A kiểm lại (Pi Em) + tiến độ Phần F của Henry — vẫn CHƯA KIỂM, nhưng đã có bước tiến thật

- **22:33 + 22:37 giờ VN 04/12:** live `GET /api/cron/daily` (không secret) → **503** (`missing-secret-env`) — Henry đã thêm 2 khóa + redeploy nhưng scope vẫn là Development (ô Environments trong ảnh Henry gửi hiện "Development"). Pi Em đã chỉ rõ phải đổi sang Production.
- **22:39:30 giờ VN 04/12** (sau khi Henry sửa scope + redeploy lại): cron không secret → **401** (`bad-secret`) — **ĐÚNG**, nghĩa là `CRON_SECRET` đã có trên live và route cron đang sống. `/api/health/backup` vẫn **503** (`{"ok":false}`) — chưa có bản sao lưu nào, đúng kỳ vọng (chưa chạy cron/chạy tay lần nào).
- **07:37:45 giờ VN 05/12:** cron không secret vẫn **401**; `/api/health/backup` vẫn **503** — cron tự động đêm qua (khung 02:00–02:59 giờ VN) **chưa tạo được bản sao lưu thành công**. Chưa rõ cron không chạy hay chạy rồi nhưng sao lưu lỗi — Pi Em chưa có log Vercel để phân biệt; lệnh chạy tay (read -rs + curl Bearer) vẫn là cách kiểm nhanh nhất.
- **Henry làm mất cả 2 khóa đã tạo** (chạy lệnh tạo key xong đóng terminal, không lưu; khóa chỉ còn trên Vercel dạng Secret — không xem lại được). **Không mất mát gì:** chưa có bản sao lưu nào tồn tại (health/backup vẫn 503 tới sáng 05/12), nên xoay cả 2 khóa không làm mất bản nào. Cách xử lý (Pi Em đã hướng dẫn Henry): tạo 2 khóa MỚI, **lưu vào password manager TRƯỚC** rồi mới dán lên Vercel (Production), redeploy lại, kiểm lại 401, rồi chạy tay lệnh kích hoạt để có bản sao lưu đầu tiên ngay.
- A vẫn **CHƯA KIỂM, vòng làm việc thứ mười sáu liên tiếp**. Diễn tập khôi phục với bản live đầu tiên vẫn chưa chạy được (chưa có bản live nào) — script đã sửa xong ở Ngày 50 và chứng minh đúng trên bản thử.

### §10.10. Kiểm live trước đẩy (team) — ĐÃ KIỂM (Pi Em đọc log)

- Live trước đẩy Ngày 50 (~20:19:11–20:20:01 giờ VN, log `smoke-live50.log`, `golive-live50.log`, `security-live50.log`): live `/api/health` → `{"ok":true,"commit":"200692c"}`; smoke **22/22** (exit 0); go-live **6/7** (exit 1 — FAIL đúng 1 dòng `home-og-image`, og:image Blob, Henry chưa xác nhận host nên không dùng `--image-host`, đúng kỳ vọng); security **24/24** (exit 0). Robots.txt `Disallow: /`. Lập chỉ mục TẮT, chuyển khoản TẮT. Đây là hồ sơ live cho `200692c` mà Claude nêu thiếu ở verdict Ngày 49.

### §10.11. Đếm cuối + kết luận

- Đếm cuối (MỘT cách duy nhất, so với remote main `200692c`, bỏ ci.yml): **6 file, +526/−62** — báo cáo này **191 dòng** (+191/−0), `scripts/restore-drill.mts` (+151/−24), `scripts/restore-drill.sh` (+6/−5), `docs/phan-f-checklist.md` (+53/−9), `docs/go-live-checklist.md` (+20/−24), `docs/viec-cua-henry.md` (+105/−0, mới). `prisma/` diff = 0; **code sản xuất diff = 0**; thay đổi trong `scripts/` đã liệt kê từng dòng ở §2.1 (tiêu chí tag của Claude).
- **Phán xét tag của Pi Em: GIỮ v1.0-rc14.** Code sản xuất và `prisma/` không đổi; thay đổi duy nhất ngoài docs là `scripts/` (đã liệt kê từng dòng); 2 battery team + 1 battery Pi Em đều EXIT=0. Đủ tiêu chí giữ rc14 theo tiêu chí tag của Claude (verdict Ngày 49).
- Kết luận: A vẫn CHƯA KIỂM vòng làm việc thứ mười sáu (Henry đã thêm 2 khóa lên Vercel Production + redeploy — cron đã trả 401 đúng; còn thiếu: xoay lại 2 khóa đã mất, chạy tay kích hoạt sao lưu, tải bản live đầu tiên + đọc 3 số live, chạy diễn tập khôi phục); restore-drill đã sửa đúng lỗi Claude nêu (bỏ số ghi cứng, đối chiếu header + số live `--expect-*`; red-first: ĐỎ code cũ FAIL trên bản 24/0/4 dù khôi phục đúng, XANH code mới PASS cả không-expect lẫn expect đúng, expect sai/khóa sai đều FAIL, bản chuẩn 21/3/4 vẫn PASS); tài liệu Phần F + go-live đã sửa đúng (giờ cron UTC ~02:00–02:59 giờ VN, mã 401/200, chạy tay, khóa an toàn, bỏ "ngày thứ ba", bước 3 thêm 3 biến, bước 5 hết mâu thuẫn bước 6); trang "việc của Henry" mới thay bảng 29/11; test:head ĐẠT (team 6+2, Pi Em 6+2); live trước đẩy smoke 22/22, go-live 6/7, security 24/24. **Ngày 50: ĐÓNG (theo phán xét của Pi Em), giữ v1.0-rc14 — chờ Claude quyết cuối về tag.** Có 1 handoff battery bị mất (lần thứ 8, §10.2 — lần này Pi Em tự đọc log nên không ngồi chờ) + VM thay 3 lần (#17/#18/#19) — đều khai báo đầy đủ, không giấu.

### §10.12. Đẩy + live sau đẩy (Pi Em)

- **Đẩy vòng 1** (askpass #215, token qua tham số env, script xóa sau khi đẩy): remote main `200692c` → **`680e4b8`**. SHA map Ngày 50 (local → remote): d828c1b→d43433f, 247e2af→9443fc8, d17310b→69c50f9, ee39465→680e4b8.
- **Kiểm diff trước đẩy:** `git diff main day50-push` TRỐNG — không có dòng xóa ci.yml (ci.yml chỉ tồn tại local dưới dạng untracked, chưa từng commit trong clone này). Vòng đẩy chứa đúng 4 commit Ngày 50, 6 file, +526/−62.
- **Live sau đẩy** (bắt đầu **07:45:21** giờ VN ngày 05/12 — giờ này IN TRONG LOG `~/workspace/day50-pi-shots/pi-live-after-push50.log`, không phải ước lượng hay mtime; bài học phát hiện 1 Ngày 48): live `/api/health` → **`{"ok":true,"commit":"680e4b8"}`** (đúng remote main mới); smoke **22/22** (exit 0); go-live **6/7** (exit 1 — FAIL đúng 1 dòng `home-og-image`, og:image Blob, Henry chưa xác nhận host); security **24/24** (exit 0); robots.txt `Disallow: /`. Lập chỉ mục TẮT, chuyển khoản TẮT. Cron không secret → **401** (`bad-secret`, secret đã đặt đúng); `/api/health/backup` vẫn **503** (`{"ok":false}` — chưa có bản sao lưu nào; Henry đang xoay lại 2 khóa đã mất rồi mới chạy tay kích hoạt). Đây là hồ sơ live cho remote main mới.
- **Số cuối:** tại `680e4b8` (trước §10.12), báo cáo này 191 dòng, sha256 **`8ddaa065fb470b6d1e735a99e2fe08f8ec05139ecf62d7a2fd167751a9f8bd9b`**. Sau khi viết §10.12, báo cáo này dài **196 dòng** (Pi Em đếm trước khi commit — sửa con số tại chỗ nên không đổi số dòng; diff cuối vs `200692c` là 6 file, +531/−62). Vòng đẩy 2 (chỉ commit §10.12 này) sẽ đẩy sau — remote SHA vòng 2 + sha256 cuối ghi trong tin gửi Claude (file không thể chứa sha256 của chính nó mà vẫn đúng — bài học §10.10 Ngày 48).
