# Báo cáo Ngày 56 — sửa chốt chặn store + siết V1.1 + dry-run kiểm lại được — (Pi Em quyết định tag sau kiểm độc lập)

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ hai mươi hai liên tiếp (Henry)

- **A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM** vì Henry quyết định 05/12 ~10:22 giờ VN: **"bỏ qua phần này đi, tập trung phát triển các chức năng của dự án"** — bỏ qua xoay khóa (P1 verdict Ngày 52) + diễn tập khôi phục + kiểm cron đêm 05→06/12, tập trung làm chức năng. A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Việc xoay khóa do Pi Em + Henry làm trực tiếp trong ngày 05/12 (ngoài phạm vi team Ngày 56) — xem P3 dưới đây; không ảnh hưởng trạng thái A (diễn tập vẫn chưa chạy).

## §0. Khảo sát (06/12 ~01:43 giờ VN)

- Nguồn: verdict Claude chat `76357dbe-84ab-45bc-bc6f-0eac5101f7e7`, 01:30 giờ VN 06/12/2026; đặc tả `~/workspace/ngay-56-dac-ta.md` (lưu nguyên văn verdict Ngày 55 tại `~/workspace/ngay-55-verdict-claude.md`).
- Branch làm việc `day56-work`, HEAD team `598b48f` (1 commit của Cốt Đơ, 9 files, +715/−156). Base so sánh: `d73e4dd` (Ngày 55: §10.8 đẩy vòng 1 + live sau đẩy).
- VM lúc bắt đầu: uptime 1:07, Postgres 16 online. **Không bị thay VM trong ca kiểm** (uptime 1:07 lúc 01:43 → 1:39 lúc 02:16).
- Điều kiện tag rc18 (theo đặc tả): có đổi code + mọi cổng xanh + unit ≥ 775, test-db ≥ 315, e2e ≥ 164, og-image 18, test:head 6+2. V1 LIVE chưa kiểm (chờ Henry) không chặn tag.
- Quy tắc giữ nguyên: không migration, không sửa code sao lưu/khôi phục/xác thực; không ghi thử vào DB live hay Blob Production; 2FA và email vẫn TẮT; mọi kết luận test-db đọc CẢ phần "✖ failing tests:" VÀ exit code; mỗi lần chạy dùng tên log DUY NHẤT trong `~/workspace/day56-shots/`, không ghi đè.

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Tét Tơ kiểm độc lập; log đọc trực tiếp, không tin miệng)

### §0.1. Diff đọc trực tiếp — khớp báo cáo của Cốt Đơ

- `git diff d73e4dd..598b48f --stat`: **9 files, +715/−156** — đúng như Cốt Đơ báo: `package.json`, `src/lib/admin/blob-cleanup.test.ts`, `blob-mock-store.ts` (mới), `blob-v1-html.test.ts` (mới), `blob-v1-html.ts` (mới), `blob-v1-lifecycle.test.ts` (mới), `blob-v1-lifecycle.ts` (mới), `blob-v1.db.test.ts`, `import-batches.ts`.
- **Không migration** (không file nào dưới `prisma/`), **không sửa code sao lưu/khôi phục/xác thực** (không file nào dưới `src/lib/backup/`, `src/lib/admin/totp*`, `src/app/actions/admin.ts`, cron), **không sửa `scripts/verify.sh`**, `.env` có **0 dòng BLOB** (`grep -c BLOB` = 0).
- Code sản xuất đổi duy nhất ở `src/lib/admin/import-batches.ts`: thêm tham số tùy chọn `blobClient?: BlobClient` cho `fetchRowImages` và `opts?: { blobClient?: BlobClient }` cho `runImportChunk`, truyền xuống `saveImageVariants("product", body, blobClient)` — không truyền thì dùng SDK thật như cũ. `saveImageVariants` vốn đã nhận `blobClient?` từ trước (`src/lib/storage.ts:374`), nên đây chỉ là luồn tham số qua, không đổi hành vi mặc định. `package.json` chỉ thêm 2 test mới vào script `test` và thêm script `test:blob-v1:mock` (`BLOB_V1_MOCK_STORE=1 tsx --test src/lib/admin/blob-v1.db.test.ts`).
- `src/lib/admin/blob-cleanup.test.ts` chỉ bỏ class `MockBlobStore` nội bộ để dùng chung `MockBlobStore` ở `blob-mock-store.ts` (cùng bản harness dry-run dùng) — không đổi assert nào.

### P1. Chốt chặn store: cờ guardPassed — ĐẠT (mock; V1 LIVE chưa chạy, xem giới hạn)

- Code đọc trực tiếp (`src/lib/admin/blob-v1-lifecycle.ts`, module mới tách khỏi `blob-v1.db.test.ts` để test được trong `npm test`):
  - `before()` gọi `assertBlobStoreEmpty(client)` rồi mới bật `passed = true` ngay sau đó; `guardPassed` là getter đọc `passed`.
  - `after(trackedUrls)`: hook `cleanupNonBlob` chạy best-effort trong `try/catch` (lỗi được nuốt — chịu được server/db chưa khởi tạo); **ngay sau đó `if (!passed) return;` trước mọi lần `del`** — kể cả quét tiền tố `uploads/`/`e2e-d53/`; chỉ khi cờ đã bật mới `deleteBlobUrls` rồi quét phần sót.
  - Harness `blob-v1.db.test.ts` gọi đúng module này: `before()` → `lifecycle.before()`, `after()` → `lifecycle.after(createdBlobUrls)`; `server` đổi kiểu `http.Server | undefined`, hook đóng server bắt vào `const srv` và kiểm `if (srv)`; dọn DB trong `after()` có `if (db)` bao quanh.
- Red-first có thật, đọc trực tiếp `~/workspace/day56-shots/blob-guard-red-01.log`: **tests 4, pass 2, fail 2** — 2 fail đúng lỗi gốc: `after() không được gọi del lần nào khi guard chưa qua, thực tế delCalls=2` (2 !== 0) ở cả 2 test guard-từ-chối; đầu log ghi `after(): quét uploads/ thấy 2 file sót, đã xóa best-effort` — bản trung gian (after() đã an toàn với server nhưng chưa có cờ) xóa thật 2 file có sẵn. 2 test guard-qua pass ngay từ đỏ.
- Xanh sau sửa, đọc trực tiếp `~/workspace/day56-shots/blob-guard-green-01.log`: **tests 4, pass 4, fail 0** — guard từ chối → `delCalls=0`, file còn nguyên; guard từ chối + hook dọn ngoài Blob ném `TypeError: Cannot read properties of undefined (reading 'closeAllConnections')` → after() không ném thêm, `delCalls=0`; guard qua → after() xóa URL đã track (cả cặp -d/-t) + quét phần sót, còn 0 file; guard qua + hook ném → vẫn dọn Blob hết.
- **Tét Tơ chạy lại bằng tay, độc lập:** `pi-guard-rerun-01.log` — **4/4 pass, fail 0, exit 0**. Và **tái tạo lại bản trung gian đỏ bằng tay** (xóa tạm dòng `if (!passed) return;` trong `blob-v1-lifecycle.ts`, chạy test, khôi phục bằng bản sao lưu rồi xác minh `git diff` sạch): `pi-guard-red-rerun-01.log` — **tests 4, pass 2, fail 2, exit 1, delCalls=2** đúng lỗi gốc; sau khôi phục chạy lại **4/4 xanh**. Red-first không chỉ tin log của Cốt Đơ.
- Lệch nhỏ (chỉ là comment, không ảnh hưởng code): dòng 22 `blob-v1-lifecycle.ts` ghi `c�� guardPassed` — ký tự "cờ" bị lỗi mã hóa (byte đầu E1 thành EF). Ghi nhận để team sửa khi tiện, không chặn.

### P2. Siết V1.1: URL phải nằm trong src của thẻ <img> — ĐẠT (mock + dry-run mock; V1 LIVE chưa chạy, xem giới hạn)

- Code đọc trực tiếp (`src/lib/admin/blob-v1-html.ts`, mới): `extractImgSrcs` bỏ nội dung trong `<!-- -->` và `<script>/<style>` rồi quét thẻ `<img>` và thuộc tính `src` (nháy kép/đơn/không nháy, không phân biệt hoa thường, giải mã `&amp;`... trong query); `isImageShownInImgTag` chỉ so `src`; `assertImageShownInImgTag` ném lỗi rõ ràng, thông báo chỉ ghi host (không lộ URL Blob đầy đủ — có test assert không chứa `abcdef123456`). Giới hạn đã ghi trong comment của code: giá trị thuộc tính chứa dấu `>` sẽ cắt thẻ sớm — HTML trang sản phẩm thật không có trường hợp này.
- Harness `blob-v1.db.test.ts` (V1.1) đã thay `html.includes(u)` bằng `assertImageShownInImgTag(html, u, ...)` cho từng URL ảnh của 3 SP.
- Test đối chứng đọc trực tiếp (`src/lib/admin/blob-v1-html.test.ts`, 6 test): URL trong src `<img>` chuẩn → tìm thấy; **meta-only, JSON-LD-only, link-only, text-only đều FAIL** (đồng thời assert `html.includes()` cũ vẫn xanh cho cả 4 — ghi nhận đúng lỗ hổng); **srcset-only (không có src) → FAIL**; URL trong `<!-- -->` hay `<script>` thường → không tính; trích src đủ dạng nháy/hoa/khoảng trắng/`&amp;`; assert ném lỗi chỉ ghi host.
- Log Cốt Đơ đọc trực tiếp `~/workspace/day56-shots/blob-img-assert-01.log`: **tests 6, pass 6, fail 0**.
- **Tét Tơ chạy lại bằng tay:** `pi-img-rerun-01.log` — **6/6 pass, fail 0, exit 0**.

### P3. Dry-run kiểm lại được: harness chạy với store giả trong repo — ĐẠT (mock; V1 LIVE chưa chạy, xem giới hạn)

- Store giả `src/lib/admin/blob-mock-store.ts` (mới, trong bộ nhớ, không token, không mạng): `MockBlobStore` với `list` phân trang theo cursor, `del` (đếm `delCalls`), `put`, `head` (ném khi URL không còn), `failDel`; `mockBlobStoreClient` cho guard/dọn dẹp, `mockStorageBlobClient` cho adapter upload của pipeline. URL giả dùng host `mock-store.blob.vercel-storage.com` để assert "ảnh phải là URL Blob" của harness vẫn đúng.
- Harness `blob-v1.db.test.ts` ở chế độ `BLOB_V1_MOCK_STORE=1`: `harnessBlob` trỏ vào `mockStore` cho mọi lần chạm Blob (guard/list/del, probe V1.8, head V1.9); `runImportChunk` nhận `mockStorageClient`; ở V1.1, bước GET công khai URL Blob được thay bằng tra trực tiếp `mockStore.getByUrl(u)` + kiểm `contentType` — xem giới hạn mock ở dưới. Chạy bằng lệnh trong repo: `npm run test:blob-v1:mock`. Nhánh SKIP không token giữ nguyên (thêm gợi ý chạy mock).
- **Không còn script ngoài repo:** trong `~/workspace` chỉ có `day56-shots/` (toàn log) + `ngay-56-dac-ta.md` cho Ngày 56; không có file `.mjs`/`.sh` dry-run/probe nào của Ngày 56 ngoài repo (các file `.mjs` cũ ở `~/workspace/` là của Ngày 14/15, không liên quan). Mọi dry-run/probe của Ngày 56 đều nằm trong repo và chạy được bằng lệnh trong repo.
- Log Cốt Đơ đọc trực tiếp:
  - `blob-v1-mock-01.log`: **tests 9, pass 7, fail 2** — V1.6 và V1.7 fail đúng lỗi B9 `Đã đủ 5 lô trong 1 giờ — thử lại sau` (xem mục B9 dưới đây). Đây là lần chạy TRƯỚC khi sửa harness B9.
  - `blob-v1-mock-02.log`: **tests 9, pass 9, fail 0** — sau sửa B9. V1.1: 3 SP tạo, 6 URL Blob tra thấy trong store giả, cả 3 trang `/hoa-tuoi/<slug>` đều 200 và chứa URL ảnh Blob trong src của `<img>`; V1.6: `created=2 errors=1`; V1.7: lần 1 `created=1`, lần 2 `updated=1` — KHÔNG TẠO SẢN PHẨM TRÙNG; V1.9: đã xóa 1 file probe + 6 URL Blob pipeline (cả -d lẫn -t), liệt kê lại `uploads/` còn 0 và `e2e-d53/` còn 0, `head()` từng URL đều báo không còn.
  - `blob-v1-skip-01.log`: **tests 1, pass 1, fail 0** — nhánh SKIP không token, exit 0.
  - `blob-mock-shared-01.log`: **tests 19, pass 19, fail 0** — `blob-cleanup.test.ts` (9) + `blob-v1-html.test.ts` (6) + `blob-v1-lifecycle.test.ts` (4) chạy chung sau khi dùng chung `MockBlobStore`.
  - `blob-import-db-01.log`: **tests 25, pass 25, fail 0** — import-batches DB sau đổi (luồn `blobClient`).
  - `blob-unit-full-01.log`: **tests 785, pass 785, fail 0**.
  - `blob-typecheck-01.log` có **3 lỗi TS18048** (`'server' is possibly 'undefined'` ở `blob-v1.db.test.ts:219,220,325` — bản trung gian trước khi sửa kiểu `server`); `blob-typecheck-02.log` và `blob-typecheck-03.log` sạch (chỉ còn header npm, không lỗi). `blob-lint-01.log` và `blob-lint-02.log` **rỗng 0 byte** — không ghi lệnh, không ghi exit code, nên 2 log này không tự chứng minh được lint; lint được chứng minh lại bằng battery §6 (lint PASS cả 2 lần).
- **Tét Tơ chạy lại bằng tay, độc lập:** `pi-mock-rerun-01.log` — **`npm run test:blob-v1:mock`: tests 9, pass 9, fail 0, exit 0**; V1.1 thấy `<img>` thật trên cả 3 trang, V1.9 còn 0 file cả 2 tiền tố. `pi-skip-rerun-01.log` — **nhánh SKIP không token: tests 1, pass 1, fail 0, exit 0**.

### Phát hiện thêm của Cốt Đơ — giới hạn B9 (5 lô import trong 1 giờ): ĐÃ KIỂM, sửa đúng chỉ chạm harness

- (a) **Sửa đúng chỉ chạm harness, không đụng code production:** giới hạn B9 nằm ở production `src/lib/admin/import-batches.ts:63-64` (`IMPORT_MAX_BATCHES_PER_HOUR = 5`) và `:656-675` (đếm hàng `import_batches` còn tồn tại trong 1 giờ, lỗi `Đã đủ 5 lô trong 1 giờ — thử lại sau`) — **`git diff d73e4dd..598b48f` không chạm dòng nào trong các đoạn này** (grep chuỗi lỗi trong diff = 0 dòng). Sửa nằm duy nhất trong file test `src/lib/admin/blob-v1.db.test.ts` (hàm `runImportCsv`): sau mỗi lần `runImportChunk` DONE thì `db.importBatch.delete({ where: { id: created.batchId } })` ngay, kèm comment giải thích (suite tạo 8 lô, V1.7 chạy 2 lần, giữ lô lại sẽ chạm trần ở V1.6). Chỉ xóa khi DONE để lô chưa chạy hết vẫn chạy tiếp được; xóa lỗi thì chỉ log cảnh báo, không fail.
- (b) **Sau sửa, DB sạch lô v1- và SP V1-:** Tét Tơ kiểm trực tiếp sau lần mock chạy lại: `import_batches` có `fileName` bắt đầu `v1-` = **0**, `product` có `source=import` và `sku` bắt đầu `V1-` = **0**. (Lưu ý cơ chế: xóa lô đặt `importBatchId` của SP thành null theo `SetNull`, nhưng `after()` của harness vốn đã xóa mọi SP V1- theo SKU nên trạng thái cuối vẫn sạch — đã xác minh bằng đếm trực tiếp 0/0.)
- (c) **Ghi rõ để lần kiểm LIVE sau này biết:** giới hạn B9 là toàn cục, đếm theo hàng `import_batches` còn tồn tại — chạy V1 LIVE (hoặc bất kỳ suite import nào) quá 5 lô trong 1 giờ sẽ fail với `Đã đủ 5 lô trong 1 giờ`. Harness mock đã né bằng cách xóa lô DONE sau mỗi lần chạy; **harness LIVE không có cách né này trong code hiện tại** — nếu lần chạy V1 LIVE tạo >5 lô trong 1 giờ (suite tạo 8 lô), nó sẽ chạm trần y như `blob-v1-mock-01.log`, trừ khi chờ qua giờ hoặc xóa lô thủ công. Đây là giới hạn cần nhớ khi lên lịch chạy LIVE, không phải lỗi code.

### Giới hạn của mock (ghi rõ, không nói quá phạm vi kiểm)

- **Bước GET công khai URL Blob ở V1.1 được thay bằng tra trực tiếp store giả** — ghi rõ trong code: header `blob-v1.db.test.ts` ("riêng bước GET công khai URL Blob ở V1.1 thì tra trực tiếp store giả (mock không chứng minh phục vụ CDN công khai)") và comment ngay tại vòng lặp V1.1 ("URL trỏ store giả trong bộ nhớ nên tra trực tiếp thay vì fetch qua mạng — mock không chứng minh phục vụ CDN công khai, chỉ chứng minh pipeline ghi đúng"). **Mock chứng minh pipeline ghi đúng URL vào store + trang sản phẩm render đúng URL trong `<img>`, KHÔNG chứng minh Blob thật phục vụ được qua CDN công khai.** Chỉ lần chạy V1 LIVE với token thật mới chứng minh được điều đó.
- **Nhánh LIVE V1 chưa chạy:** không có token Blob thật — `.env` local có **0 dòng BLOB**; nhánh SKIP 1/1 vẫn ghi `V1 GIỮ NGUYÊN CHƯA KIỂM — chờ Henry đồng ý dùng store riêng + tự đặt token vào .env local`. Mọi "ĐẠT" của harness P1/P2/P3 ở trên là **mock + dry-run với store giả trong bộ nhớ**.
- **P1.3/P2/A chờ Henry** — xem mục CHƯA KIỂM dưới đây.

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### P1.3 (Ngày 54). SĐT trong CSV — CHƯA KIỂM (Henry)

- Chờ Henry mở CSV mẫu `~/workspace/day54-shots/pi-phone-sample54.csv` bằng đúng phần mềm shop dùng và trả lời 3 ý theo `pi-phone-check54.md`.

### P2 (Ngày 54). V1 ảnh URL → Blob thật — CHƯA KIỂM (Henry + team)

- Chờ Henry đồng ý dùng store Blob riêng và tự đặt token vào `.env` local. V1 LIVE nay chờ thêm P1 và P2 của Ngày 56 — cả hai đã ĐẠT ở mức mock/dry-run trong báo cáo này (xem giới hạn mock ở trên); còn chờ Henry đặt token. Lưu ý B9 khi chạy LIVE: suite tạo 8 lô, chạm trần 5 lô/giờ nếu chạy dồn trong 1 giờ (xem mục B9).

### B. Các mục khác chưa kiểm

- **A (diễn tập khôi phục): vẫn CHƯA KIỂM, vòng 22** — chặn go-live, lập chỉ mục và chuyển khoản. Khi diễn tập, dùng một bản sao lưu mã hóa bằng khóa mới, và giữ bản cũ cho đến khi bản mới được xác minh.
- **Khóa:** trước go-live xoay lại một lần nữa, Henry tự đặt, không dán giá trị vào chat. (Cả 3 khóa đã xoay tối 05/12 nhưng đã đi qua chat nên vẫn tính là đã lộ theo chuẩn Claude.)
- **V1.1 LIVE + V1.2–V1.9 LIVE** với token thật: chưa chạy (xem giới hạn ở trên).

## §6. Mức kiểm tối thiểu — battery đầy đủ (Tét Tơ kiểm độc lập, 06/12)

- **Battery lần 1: EXIT=0** (01:45:11–02:01:25 giờ VN, log `~/workspace/day56-shots/pi-battery56-run1.log` + `run-2026-12-06_01-45-11/`; HEAD `598b48f`, cây làm việc chỉ có `.github/workflows/` untracked). verify:full: typecheck PASS (6s), lint PASS (15s), unit **785/785 PASS** (31s), og-image **18/18** (5s), build PASS (89s), test-db **315/315 PASS** (125s), test-security PASS (36s; unit 251/251), không có dòng `✖ failing tests:` (`check-test-db-log: OK — không có mục 'failing tests'.`). e2e **164/164 PASS** (shop 31, checkout 16, admin 50, totp 13, quality 54), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false.
- **Battery lần 2: EXIT=0** (02:01:39–02:16:54 giờ VN, log `~/workspace/day56-shots/pi-battery56-run2.log` + `run-2026-12-06_02-01-39/`). verify:full: typecheck PASS, lint PASS, unit **785/785 PASS**, og-image **18/18**, build PASS (81s), test-db **315/315 PASS**, test-security PASS (unit 251/251), không có dòng `✖ failing tests:`. e2e **164/164 PASS** (shop 31, checkout 16, admin 50, totp 13, quality 54), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false.
- test:head (chạy riêng sau khi khởi server standalone bằng `bash scripts/start-standalone.sh 3443` — PID 48270, home 200, log `~/workspace/day56-shots/pi-start-standalone56.log`): **6 PASS + 2 SKIP, exit 0**, log `~/workspace/day56-shots/pi-test-head56.log` (2 SKIP là trang volatile 404 — cần fixture trong DB, giống mốc Ngày 54/55).
- So với mốc rc18 (unit ≥ 775, test-db ≥ 315, e2e ≥ 164, og-image 18, test:head 6+2): unit 785 (+10 so với mốc, +10 so với Ngày 55 — đúng 10 test mới: lifecycle 4 + html 6), test-db 315 (=), e2e 164 (=), og-image 18 (=), test:head 6+2 (=) — **số test không giảm ở cổng nào**, đủ điều kiện tag theo §0 (quyết định tag ở §10).
- Không có lần battery nào lỗi do nguyên nhân ngoài code trong ca này; không cần chạy lại retry, không sửa code để chạy battery. Không bị thay VM trong ca kiểm.

## §8. Đếm file Ngày 56 + kết luận

- Diff so với `d73e4dd` (1 commit team `598b48f` + báo cáo này): **10 file, +816/−156** (9 file team +715/−156; báo cáo này +101 dòng).
- Báo cáo này: 101 dòng, sha256 `680749b22325c73ae59d80fb8123dd2a3b4d051f93984504d0a81184ed12ab50` (tại commit `0554e09`; commit §8 này chỉ thay placeholder sha256, số dòng không đổi).
- Kết luận: P1 chốt chặn store ĐẠT (mock; red-first có thật — đỏ 2 fail delCalls=2, xanh 4/4, Tét Tơ tái tạo đỏ độc lập), P2 assert `<img>` src ĐẠT (mock + dry-run mock; meta/JSON-LD/link/text/srcset-only/comment đều FAIL), P3 dry-run với store giả trong repo ĐẠT (mock 9/9, SKIP 1/1, không còn script ngoài repo); B9 đã kiểm — sửa chỉ chạm harness, DB sạch 0 lô v1- / 0 SP V1-, giới hạn 5 lô/giờ ghi rõ cho lần LIVE; mock không chứng minh phục vụ CDN công khai; P1.3 CHƯA KIỂM (chờ Henry mở CSV), P2 LIVE CHƯA KIỂM (chờ Henry đồng ý store + đặt token), A vẫn CHƯA KIỂM (vòng 22); battery 2 lần EXIT=0, số test không giảm; tag theo §0 do Pi Em quyết định ở §10.

## §10. Kiểm độc lập của Pi Em (02:18–02:34 giờ VN, 06/12/2026)

- VM lúc kiểm: uptime 1:42 lúc 02:18, Postgres online; không bị thay VM trong ca kiểm. Branch làm việc `day56-work`, HEAD `229f476`; local main vẫn `d73e4dd`.

### §10.1. Diff đọc trực tiếp — khớp báo cáo

- `git diff d73e4dd..229f476 --stat`: **10 file, +816/−156** — khớp §8 (9 file team +715/−156; báo cáo +101 dòng). `package.json` chỉ thêm `blob-v1-html.test.ts` + `blob-v1-lifecycle.test.ts` vào script `test` và thêm script `test:blob-v1:mock`. Không có diff ở `prisma/`, `src/lib/backup/`, auth (totp), cron, `scripts/verify.sh`. `.github/workflows/` vẫn untracked, không chạm.
- Code sản xuất đổi duy nhất ở `src/lib/admin/import-batches.ts`: thêm tham số tùy chọn `blobClient?: BlobClient` cho `fetchRowImages` và `opts?: { blobClient?: BlobClient }` cho `runImportChunk`, truyền xuống `saveImageVariants` (vốn đã nhận `blobClient?` từ trước) — không đổi hành vi mặc định khi không truyền. `blob-mock-store.ts`, `blob-v1-html.ts`, `blob-v1-lifecycle.ts` là helper/test, không phải đường code production.

### §10.2. Code đọc trực tiếp — đúng đặc tả

- `src/lib/admin/blob-v1-lifecycle.ts` (mới): `before()` gọi `assertBlobStoreEmpty` rồi mới bật `passed = true`; `guardPassed` là getter đọc `passed`; `after()` chạy hook dọn ngoài Blob best-effort trong `try/catch`, rồi **`if (!passed) return;` trước mọi lần `del`** — kể cả quét tiền tố `uploads/`/`e2e-d53/`; hook đóng server bắt vào `const srv` và kiểm `if (srv)`; dọn DB có `if (db)` bao quanh.
- `src/lib/admin/blob-v1-html.ts` (mới): `assertImageShownInImgTag` parse `<img src>` (bỏ comment/script/style, giải mã `&amp;`); thông báo lỗi chỉ ghi host, không lộ URL Blob đầy đủ.
- Harness `blob-v1.db.test.ts` gọi đúng module lifecycle (`before()` → `lifecycle.before()`, `after()` → `lifecycle.after(createdBlobUrls)`) và dùng `assertImageShownInImgTag` thay `html.includes(u)` ở V1.1.
- B9: `git diff d73e4dd..229f476 -- src/lib/admin/import-batches.ts` không chạm dòng nào của giới hạn `IMPORT_MAX_BATCHES_PER_HOUR = 5` (grep chuỗi lỗi trong diff = 0 dòng) — sửa chỉ ở file test (xóa lô DONE sau mỗi lần chạy).

### §10.3. Log đỏ/xanh đọc trực tiếp — red-first có thật

- Chốt chặn: đỏ `blob-guard-red-01.log` (tests 4, pass 2, fail 2 — `after() không được gọi del lần nào khi guard chưa qua, thực tế delCalls=2`); xanh `blob-guard-green-01.log` (4/4); Tét Tơ chạy lại `pi-guard-rerun-01.log` (4/4) và tái tạo đỏ độc lập `pi-guard-red-rerun-01.log` (tests 4, pass 2, fail 2, delCalls=2) sau khi xóa tạm dòng `if (!passed) return;`.
- Assert `<img>`: `blob-img-assert-01.log` (6/6) và Tét Tơ chạy lại `pi-img-rerun-01.log` (6/6).
- Mock: `blob-v1-mock-01.log` (tests 9, pass 7, fail 2 — V1.6/V1.7 fail đúng lỗi B9) → `blob-v1-mock-02.log` (9/9); Tét Tơ chạy lại `pi-mock-rerun-01.log` (9/9). SKIP không token: `blob-v1-skip-01.log` + `pi-skip-rerun-01.log` (1/1 cả hai).
- Lệch nhỏ đã ghi: `blob-lint-01.log` và `blob-lint-02.log` của Cốt Đơ rỗng 0 byte (không tự chứng minh được lint) — lint được chứng minh lại bằng battery của Pi Em (PASS, xem §10.5). Comment dòng 22 `blob-v1-lifecycle.ts` lỗi mã hóa (`c�� guardPassed`) — chỉ là comment, không chặn.
- Không còn script Ngày 56 ngoài repo: `find ~/workspace -maxdepth 1 -newer ngay-56-dac-ta.md (*.mjs|*.sh)` = rỗng.

### §10.4. P1.3/P2/A CHƯA KIỂM — xác nhận độc lập

- `.env` local: `grep -c BLOB` = **0** — không có token Blob nào. Nhánh LIVE V1 chưa chạy; mọi "ĐẠT" của harness là mock + dry-run với store giả trong bộ nhớ.
- Mock KHÔNG chứng minh phục vụ CDN công khai (bước GET công khai URL Blob ở V1.1 được thay bằng tra trực tiếp store giả — team đã ghi rõ trong code + báo cáo).
- P1.3 chờ Henry mở CSV; P2 chờ Henry đồng ý store riêng + tự đặt token (nay chờ thêm P1 + P2 Ngày 56 — điều kiện team đã đủ).

### §10.5. Battery độc lập của Pi Em — EXIT=0

- Log `~/workspace/day56-pi-shots/pi-verify-full56-main.log` + `run-2026-12-06_02-18-48/`, **02:18:48→02:33:49 giờ VN, EXIT=0**: typecheck PASS, lint PASS, unit **785/785**, og-image **18/18**, build PASS (74s, chạy TRƯỚC test-db theo thứ tự mới), test-db **315/315**, test-security **251/251**, e2e **164/164** (31+16+50+13+54), đếm 418/Hydration = **0**, baseline 21/3/4, **0 dòng `✖ failing tests:`**.
- test:head: server 3443 khởi bằng `start-standalone.sh` (PID 56732, home 200), **6 PASS + 2 SKIP, exit 0** (log `pi-test-head56.log`).

### §10.6. A kiểm lại (live, 02:18 giờ VN)

- Cron không secret **401**; `/api/health/backup` `{"ok":true}` **200**; home **200**; `/api/health` commit `d73e4dd`. A vẫn **CHƯA KIỂM** (vòng 22).

### §10.7. Kết luận tag: v1.0-rc18

- Đủ điều kiện tag **v1.0-rc18**: có đổi code sản xuất, mọi cổng xanh, số test không giảm (unit 785 ≥ 775, test-db 315, e2e 164, og-image 18, test:head 6+2). V1 LIVE chưa kiểm không chặn tag (theo đặc tả).

### §10.8. Đẩy + live sau đẩy

- **Đẩy vòng 1 (askpass #230):** `d73e4dd` → **`651d891`**. SHA map: `598b48f`→`8b82546`, `0554e09`→`d37be69`, `229f476`→`b91d1cc`, `072773d`→`651d891`. Diff `day56-work` vs branch đẩy = rỗng (chỉ `.github/workflows/` untracked, không commit).
- **Live tại commit trước đẩy `d73e4dd` (§10.6, 02:18 giờ VN):** `/api/health` commit `d73e4dd`; cron không secret 401; `/api/health/backup` `{"ok":true}`; home 200.
- **Live sau đẩy vòng 1 (bắt đầu 02:37 giờ VN, log `~/workspace/day56-pi-shots/pi-live-after-push56.log`):** `/api/health` commit `651d891`; smoke **22/22**; go-live script **6/7** — chỉ FAIL `home-og-image` đã biết (og:image sai domain, chờ Henry xác nhận Blob host); security **24/24**; cron không secret **401**; `/api/health/backup` `{"ok":true}`.
- **Đẩy vòng 2:** commit §10.8 này → main (askpass #231). Sau đẩy vòng 2, kiểm live lại ở commit cuối (health commit, smoke, go-live, security, cron, health/backup), ghi kết quả vào log `pi-live-after-push56-round2.log` và nêu trong tin nhắn gửi Claude; tag **v1.0-rc18** đặt trên commit sau đẩy vòng 2.
