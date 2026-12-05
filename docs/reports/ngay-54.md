# Báo cáo Ngày 54 — P1 sửa 5 điểm verdict Ngày 53: P1.1/P1.2/P1.4 ĐẠT, P1.3/P2 CHƯA KIỂM (chờ Henry) — đề xuất tag v1.0-rc16 (Pi Em quyết định sau kiểm độc lập)

- Base: remote main `2984e01` (sau Ngày 53), tag `v1.0-rc15` trỏ commit `2984e01`.
- Tag đích đề xuất: **v1.0-rc16** (đủ điều kiện: có đổi code sản xuất, mọi cổng kiểm xanh, số test không giảm so với mốc §0; quyết định cuối thuộc về Pi Em sau kiểm độc lập — xem §10).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM qua 20 vòng làm việc liên tiếp (Ngày 35–54, từ 02/12 đến 05/12 — KHÔNG phải 20 ngày lịch) vì Henry quyết định 10:22 05/12: **bỏ qua phần xoay khóa + diễn tập, tập trung phát triển chức năng**. A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.
- Verdict Ngày 53 (Claude, chat 5dda2ac2-05d2-4c7e-88dc-ffcb6f60e2aa, 05/12 ~12:32 giờ VN): **ĐÓNG, giữ v1.0-rc15**. Log verdict: `~/workspace/ngay-53-verdict-claude.md`. Đặc tả Ngày 54 (Claude, từ verdict Ngày 53): `~/workspace/ngay-54-dac-ta.md`.
- **Phạm vi Ngày 54:** P1 sửa 5 điểm phát hiện của verdict Ngày 53 (test đỏ trước khi sửa code); P2 chuẩn bị harness V1 ảnh URL → Blob (không token thì giữ CHƯA KIỂM). Không migration, không sửa code sao lưu/khôi phục/xác thực, không chạy thử ghi trên DB live, giữ 2FA/email TẮT.
- **Sửa lỗi báo cáo (verdict Ngày 53 điểm 5) trong báo cáo này:** tiêu đề không còn `[TAG TBD]` (ghi rõ tag đề xuất + Pi Em quyết định sau); mọi tham chiếu mục trong báo cáo này chỉ trỏ các mục có thật (§0, §6, §8, §10 và các mục con của chúng); §10.8 (phần Pi Em điền sau) phải ghi lần kiểm live ở CẢ commit trước đẩy VÀ commit sau đẩy vòng 2, không chỉ một lần. Báo cáo Ngày 53 đã commit/gửi thì không viết lại lịch sử.

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ hai mươi liên tiếp (Henry) — "đã hoãn theo quyết định của Henry 10:22 05/12"

- **Đính chính cách đếm "ngày" (Claude, Ngày 43):** "Ngày N" là vòng làm việc liên tiếp, không phải ngày lịch. Sang Ngày 54, A là **vòng làm việc thứ hai mươi liên tiếp CHƯA KIỂM (Ngày 35–54, từ 02/12 đến 05/12)**. Mọi hạn ngày (ví dụ hạn 7 ngày khi chấp nhận rủi ro) tính theo **ngày lịch**, không theo "Ngày N".
- Henry quyết định 05/12 ~10:22 giờ VN: **"bỏ qua phần này đi, tập trung phát triển các chức năng của dự án"** — bỏ qua xoay khóa (P1 verdict Ngày 52) + diễn tập khôi phục + kiểm cron đêm 05→06/12, tập trung làm chức năng. Lần sao lưu live đầu tiên 05/12 **không** được tính là đã kiểm khôi phục.
- **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 54. Người chịu trách nhiệm: **Henry** (khi nào quay lại phần này) + team (chạy diễn tập khi Henry gửi file bản sao lưu + 3 số live + đồng ý rõ).
- Việc xoay khóa do Pi Em + Henry làm trực tiếp trong ngày 05/12 (ngoài phạm vi team Ngày 54; xem MEMORY.md của chat) — không ảnh hưởng trạng thái A (diễn tập vẫn chưa chạy).
- Trong lúc chờ: **hạn chế nhập thêm dữ liệu thật**. Nếu vẫn nhập, tạo nhánh snapshot Neon trước và giữ riêng bản gốc các ảnh tải lên (snapshot Neon chỉ là biện pháp tạm, không bao gồm ảnh trên Blob, không làm A thành ĐÃ KIỂM).

## §0. Khảo sát (05/12 ~22:16 giờ VN)

- Tag hiện tại `v1.0-rc15`; baseline test lấy từ battery độc lập của Pi Em Ngày 53: unit 765/765, og-image 18/18, test-db 310/310, test-security PASS, e2e 164/164, test:head 6+2.
- P1.1: `bulkToggleProductsAction` (`src/app/actions/admin.ts:227`) mở đầu bằng `await requireAdmin()`; UI dùng `useActionState` với hidden `productIds` + `isActive`. Test cũ Ngày 53 (`bulk-hide.db.test.ts`) chỉ POST form thường tới `/admin/products`, không có mã server action nên action không được gọi.
- P1.2: `exportOrders` (`src/lib/admin/export.ts`) chỉ SELECT `shippingFee`, bỏ qua `deliverySurcharge`; tổng tính ở `src/lib/order.ts:152`: `total = subtotal + shippingFee + deliverySurcharge`.
- P1.3: `formatPhoneCell` (SĐT `0...` → thêm `'`) và `neutralizeFormulaCell` (ô bắt đầu `= + - @` tab CR → thêm `'`) đều trong `src/lib/admin/export.ts`.
- P1.4: phiếu in A6 đã có từ Ngày 53 (`src/app/admin/orders/[code]/print/page.tsx`, `@page { size: 105mm 148mm }`); đơn 6 SP in 2 trang, đơn ngắn chưa vừa 1 trang.
- P2: pipeline ảnh `src/lib/admin/import-batches.ts:1354` `fetchRowImages` → `safeFetch(url, {kind:"image"})` → `saveImageVariants` → `src/lib/storage.ts` `createBlobAdapter` (tiền tố `uploads/` cố định, không nhận tiền tố tùy chọn — harness ghi danh sách URL đã tạo và xóa đúng danh sách đó; riêng file probe trực tiếp dùng `e2e-d53/`).
- **VM bị thay 2 lần trong lúc làm Ngày 54** (boot ~21:00 và ~22:34 giờ VN; lần sau ngay giữa lúc worker P1.1 chạy test). Rebuild của team `pi-rebuild-vm54-team.log` PASS (baseline 21/3/4). Trong lúc làm, rebuild `pi-rebuild-vm54b-team.log` FAIL toàn bộ 9 bước do apt lock bị process apt-get khác (PID 2327) giữ — không kill tiến trình đó, chạy lại sau khi lock hết: `pi-rebuild-vm54c-team.log` TỰ KIỂM: PASS.

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### P1.1. Test quyền ẩn/hiện bằng request server action thật — ĐẠT

- Mới `src/lib/admin/bulk-toggle-auth.db.test.ts` (4 test, 4/4 xanh, chạy lại lần 2 vẫn 4/4): tự spawn server standalone, tự mint phiên admin trong DB test, tự lấy mã action từ chunk JS của build đang kiểm (không hardcode), rồi replay đúng dạng trình duyệt gửi (multipart `_1_productIds` / `_1_isActive` / `0`=prevState, header `Next-Action`).
- Bằng chứng bắt request thật bằng CDP (Chrome headless, cookie admin, tick 1 SP → "Ẩn 1 sản phẩm" → xác nhận): `POST /admin/products?q=Auth 54`, header `Next-Action: 603f3a3768f96eb76fa7531ca56cf0f3c750cb4a4f` (42 ký tự hex). Log `~/workspace/day54-shots/pi-cdp-capture54.log`.
- Kết quả replay: không cookie → status 303, DB giữ nguyên `isActive=true`; có cookie → status 200, body `"updated":1`, DB đổi `true→false`; đối chứng âm POST form thường có cookie nhưng không header `Next-Action` (đúng dạng test cũ Ngày 53) → status 500, DB giữ nguyên — chứng minh request cũ không bao giờ dispatch action. Nhạy với mã action: mã giả + cookie → 404, DB giữ nguyên (log `pi-bogus-id54.log`).
- Log đỏ `pi-red-auth54.log` (0/4 lần đầu: regex test sai — tưởng mã action 40 ký tự hex, thực tế 42; lỗi của test, không phải lỗi code), xanh `pi-green-auth54.log` + `pi-green-auth54-run2.log` (4/4, exit 0). **Ghi trung thực:** hành vi kiểm quyền đúng ngay từ đầu (`requireAdmin` chặn); test đỏ lần đầu do lỗi của chính test, không phải lỗi code.
- **Giới hạn của test này (ghi theo yêu cầu đặc tả — điểm 1 verdict Ngày 53):** (1) mã action trong test tự động được đọc từ chunk JS **trên đĩa** (`.next/static`), không phải bắt live từ cú click trình duyệt — cú bắt live bằng CDP chỉ là bằng chứng tay (`pi-cdp-capture54.log`); (2) replay dùng `fetch`, không phải click thật trên trình duyệt; (3) chỉ cover `bulkToggleProductsAction`, không chứng minh cho các server action admin khác; (4) khối HTTP bỏ qua khi chưa có build (`.next/standalone/server.js` vắng mặt) — mẫu theo `bulk-hide.db.test.ts`.
- **Sửa sau handoff worker (điều phối viên, xem §6):** test ban đầu tải chunk qua HTTP từ server standalone và fail trong battery 1 (chunk 404 vì `npm run build` không copy `.next/static` vào standalone — bước copy thuộc `start-standalone.sh`). Đổi sang đọc chunk từ đĩa; chạy lại file đơn lẻ **4/4 pass, exit 0** khi standalone chưa có static (log `pi-green-auth54-fix.log`). Không đổi logic replay hay assert nào.

### P1.2. CSV phụ phí gộp vào cột "Phí ship" — ĐẠT

- `src/lib/admin/export.ts` (+22/−3): SELECT thêm `o."deliverySurcharge"`; khi map hàng xuất, `shippingFee = r.shippingFee + r.deliverySurcharge` (kèm chú thích Ngày 54 P1.2); `deliverySurcharge` không lọt ra `ExportOrderRow`. Không thêm cột — vẫn đúng 11 cột, header không đổi.
- Test mới trong `src/lib/admin/export.db.test.ts` (+30 dòng, dùng đơn CODE_B có sẵn: `deliverySurcharge` 5000, `shippingFee` 25000): assert ở cả 2 tầng — hàng `ExportOrderRow` (`subtotal + shippingFee === total`, `shippingFee === 30000`) và dòng CSV thực tế (tách cột có tôn trọng ngoặc kép, đúng 11 cột, cột 9 + cột 10 = cột 11, cột phí ship = 30000).
- Log đỏ `pi-red-csv54.log` (exit 1): test mới FAIL trước khi sửa, `826000 !== 831000` (lệch đúng 5000 = phụ phí). Đơn test B: tiền hàng 801000, phí ship 25000, phụ phí 5000, tổng 831000. Log xanh `pi-green-csv54.log` (exit 0): toàn file `export.db.test.ts` **17/17 pass**. Liên quan `pi-green-csv54-related.log`: `export.test.ts` + `orders.db.test.ts` + `orders.test.ts` = **51/51 pass**. Đơn phụ phí 0 (CODE_A) vẫn đúng như trước.

### P1.4. Phiếu A6: đơn ngắn 1 trang, đơn dài trang nào cũng có mã đơn — ĐẠT

- Chỉ sửa `src/app/admin/orders/[code]/print/page.tsx` (diff 41+/20−): (1) bọc nội dung phiếu trong `<table>`, tiêu đề (tên shop + "Phiếu giao hàng" + mã đơn + ngày đặt) vào `<thead class="print:table-header-group">` → Chrome lặp lại ở MỌI trang in; (2) thu gọn **chỉ khi in** (`print:`): `dl`/`ul`/đoạn cuối `text-sm → print:text-xs`, khoảng cách `mt-4/5 → print:mt-2`, `space-y-2 → print:space-y-1`, `h1 → print:text-xl`, hàng Tổng/Thu hộ `text-base → print:text-sm`. Màn hình không đổi (đo section cao 701px, y hệt trước sửa). Giữ nguyên `@page { size: 105mm 148mm; margin: 10mm }` (mm tường minh), `break-inside-avoid` cho dòng SP và khối tổng tiền.
- Kiểm bằng PDF thật (headless Chrome `printToPDF`, `preferCSSPageSize`, server standalone cổng 3454): đơn ngắn 3 SP, địa chỉ + ghi chú ngắn (`54PRT00001`) — trước sửa **2 trang**, mã đơn chỉ trang 1; sau sửa **1 trang A6**, mã đơn trang 1. Đơn dài 6 SP (`54PRT00002`) — trước sửa 2 trang, trang 2 **không có mã đơn**; sau sửa **2 trang, mã đơn có ở cả 2 trang** (trang 2 có đủ tiêu đề lặp "Hoa Tươi Demo / Phiếu giao hàng / Mã đơn: 54PRT00002 / Ngày đặt" + dòng cuối phiếu; trang 1 đủ 6 SP + toàn bộ khối tổng tiền, không cắt dòng). Khổ giấy cả hai lần: 298.08 × 420 pts = đúng A6.
- Log đỏ `pi-red-slip54.log`, xanh `pi-green-slip54.log`; PDF đỏ `pi-slip54-short-RED.pdf` / `pi-slip54-long-RED.pdf`, PDF xanh `pi-slip54-short.pdf` (1 trang) / `pi-slip54-long.pdf` (2 trang); ảnh màn hình sau sửa `pi-slip54-screen.png` (layout nguyên vẹn). Script probe/đo: `pi-slip54-probe.mts`, `pi-slip54-measure.mts`, `pi-slip54-shot.mts`.
- Test liên quan: `delivery-slip.test.ts` **5/5 pass**, `delivery-slip.db.test.ts` **2/2 pass** (exit 0); `npm run build` exit 0.
- **Sự cố đã khai:** lần chạy "xanh" đầu tiên vô tình chạy trên server build cũ (PID 19340, file PID bị mất sau build nên `start-standalone.sh` từ chối kill) — đã kill đúng PID 19340, khởi động lại server build mới (PID 24063) rồi chạy lại probe; log xanh hiện tại là của build mới. Đơn test `54PRT00001/00002/00003/00004` + phiên admin mint tạm đã xóa hết (kiểm lại count `54PRT*` = 0); token admin chỉ ở bộ nhớ, không ghi đĩa.
- Ghi chú nhỏ (không thuộc đặc tả): trang 2 của đơn dài chỉ còn tiêu đề lặp + 1 dòng "Thanh toán khi nhận hàng (COD)." — đúng đặc tả nhưng hơi phí giấy; có thể cân nhắc giữ dòng cuối kèm khối tổng tiền ở kỳ sau.

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### P1.3. SĐT trong CSV — CHƯA KIỂM (Henry)

- Henry phải mở file mẫu bằng **đúng phần mềm shop dùng**. Nếu thấy dấu `'`, thử định dạng `0900 000 054` và chỉ nhận khi số 0 đầu còn nguyên. Ô bắt đầu bằng ký tự công thức vẫn phải bị vô hiệu.
- Team đã chuẩn bị: file mẫu `~/workspace/day54-shots/pi-phone-sample54.csv` (676 bytes, xuất **thật** bằng đúng hàm production `exportOrders` + `buildExportOrdersCsv` trên DB test, BOM `EF BB BF`, 4 dòng CRLF, tiêu đề đúng 11 cột; 3 đơn mẫu `SMP5400001/0002/0003`, đã xóa khỏi DB sau khi xuất) — dòng 2 SĐT gốc `+84900000054` → CSV `'+84900000054`; dòng 3 SĐT gốc `=2+5+cmd` → CSV `'=2+5+cmd` (đã vô hiệu); dòng 4 SĐT gốc `0900000054` → CSV `'0900000054` (số 0 đầu giữ bằng 1 dấu `'`).
- Hướng dẫn kiểm chính xác cho Henry: `~/workspace/day54-shots/pi-phone-check54.md` (tiếng Việt, đủ 5 ý: mở bằng đúng phần mềm shop dùng; nhìn cột Điện thoại: có thấy `'` không, số 0 đầu còn không; nếu thấy `'` thì thử `0900 000 054` và chỉ nhận khi số 0 đầu còn nguyên; ô `=2+5+cmd` phải hiện chữ, không chạy thành công thức; trả lời đúng 3 ý: thấy `'` không / số 0 còn không / ô công thức an toàn không).
- Kiểm chống công thức (code, không cần Henry): thêm 1 test vào `src/lib/admin/export.test.ts` — SĐT `=2+5+cmd`, `-0900000054`, `@SUM(A1:A2)`, tab, CR đều thành `'<giá trị>` và không còn dạng thô `,<giá trị>`; SĐT `0900000054` chỉ một dấu `'`. Chạy file đó: **21/21 pass, exit 0** (log `pi-green-phone54.log`). Đối chứng đỏ-trước: mô phỏng ô CSV chỉ trích dẫn mà không neutralize thì cả 3 SĐT độc hại còn nguyên dạng công thức thô → test mới sẽ ĐỎ nếu `neutralizeFormulaCell` bị gỡ. Không sửa code production (chống công thức không hỏng).
- Lưu ý trung thực: file mẫu xuất qua hàm production trên DB test, không qua route HTTP `/api/admin/orders/export` trên server standalone (route đó cần nhập lại mật khẩu admin + TOTP); các byte CSV là do đúng `buildExportOrdersCsv` production sinh ra nên định dạng là định dạng production thật.
- Người chịu trách nhiệm: **Henry** (mở file mẫu + trả lời 3 ý). Chỉ khi đó mới biết dấu `'` có hiện khi mở bằng phần mềm thật không, và định dạng `0900 000 054` có được nhận hay không.

### P2. V1 ảnh URL → Blob thật — CHƯA KIỂM (Henry + team)

- Henry chưa đồng ý dùng Blob store riêng để thử, chưa tự đặt token của store đó vào `.env` local. `.env` local kiểm lại: **0 dòng BLOB** (chỉ đếm bằng `grep -c BLOB .env` = 0, không in giá trị nào). Token chỉ có trên Vercel Production. Theo đặc tả: **không hỏi Henry gửi token qua chat, không dùng token Production, không chạy ghi thử vào Blob thật**.
- Team đã chuẩn bị harness: mới `src/lib/admin/blob-v1.db.test.ts` — (a) không token → SKIP sạch (1 test pass ghi rõ lý do, exit 0, không import module DB/import, không ghi gì lên Blob hay DB); (b) có token → đủ 9 test LIVE (V1.1–V1.9, ánh xạ đủ 7 ca đặc tả Ngày 53: JPG/PNG/WebP hợp lệ → Blob + hiện ở trang SP; localhost/IP nội bộ/`169.254.169.254` bị chặn; redirect sang IP nội bộ bị chặn; quá dung lượng; HTML giả `.jpg`; 404/timeout — dòng lỗi, dòng khác vẫn xử lý; chạy lại cùng file import — ghi nhận trùng hay không), import wizard thật trên DB test localhost (máy chủ ảnh giả 127.0.0.1 + cờ loopback test-only `SAFE_FETCH_ALLOW_LOOPBACK` đã có sẵn trong code production, ảnh sinh bằng sharp), kiểm URL Blob + GET 200 `image/*`; probe `e2e-d53/`; test cuối xóa sạch (del từng URL + `list({prefix:"e2e-d53/"})` assert 0 + `head()` từng URL pipeline phải báo không còn); `after()` dọn best-effort nếu fail giữa chừng. (c) An toàn token: không hardcode, không đọc token Production, không in/ghi token (log chỉ ghi số lượng URL + host); comment đầu file ghi rõ phạm vi: kết quả trên store thử CHƯA chứng minh cấu hình Production.
- Chạy harness khi chưa có token: log `pi-v1-harness54.log` — **exit 0, tests 1, pass 1, fail 0**; `tsc --noEmit` exit 0. Harness KHÔNG wiring vào `npm test` mặc định (cố ý — để điều phối viên quyết; nếu có token trong `.env` thì battery mặc định sẽ chạy ghi thật lên Blob, nên chỉ chạy tay theo runbook).
- Runbook: `~/workspace/day54-shots/pi-v1-runbook54.md` — điều kiện chạy (Henry đồng ý store riêng + tự đặt token vào `.env`), lệnh chạy (`npx tsx --test src/lib/admin/blob-v1.db.test.ts`), bảng ánh xạ 9 ca, cách xác nhận xóa sạch (kèm lệnh `list` thủ công), phạm vi kết quả.
- Người chịu trách nhiệm: **Henry** (đồng ý store riêng + tự đặt token) + team (chạy harness khi đủ điều kiện).

### B. Các mục khác chưa kiểm

- Real e2e CI — CHƯA KIỂM (chờ Henry dán ci.yml; `.github/workflows/ci.yml` chỉ có local, chưa commit — token GitHub thiếu quyền `workflow`).
- Logo/favicon/OG upload khi tắt JS; gửi SMTP Gmail thật (cần app password của Henry; email đang TẮT); giới hạn 200 email/ngày theo ngày VN (làm cùng lần bật email); `isBackupConfigured` thiếu khóa AUTH + thông báo PASS của diễn tập khi xóa DB tạm lỗi (để sau khi A đóng, đổi code → rc sau); xoay khóa + diễn tập + kiểm cron đêm 05→06/12 (Henry đã hoãn 10:22 05/12; việc xoay khóa làm riêng trong ngày 05/12, ngoài phạm vi team).
- Việc của Henry (xem `docs/viec-cua-henry.md`): xác nhận Blob host, quyết định public/private repo, quyết định gói Vercel, npm audit, dán ci.yml, 2FA, dữ liệu thật, 10 trường nội bộ cũ, câu hỏi mật khẩu DB — cộng thêm 2 việc mới Ngày 54: mở CSV kiểm SĐT (P1.3) và đồng ý store Blob riêng + tự đặt token (P2).

## §6. Mức kiểm tối thiểu — battery đầy đủ

- **Battery lần 1: EXIT=1** (22:47:30–22:50:52 giờ VN, log `~/workspace/day54-shots/pi-battery54-run1.log` + thư mục từng bước `run-2026-12-05_22-47-30/`). typecheck PASS, lint PASS, unit PASS, og-image PASS, **test-db FAIL (137s)** — lỗi duy nhất: `bulk-toggle-auth.db.test.ts` 4 test bị cancelled vì hook `before` fail: `không tải được chunk /_next/static/chunks/app/admin/products/page-48d01ffa4a60dc8b.js`. Nguyên nhân (xác minh trực tiếp): `npm run build` tạo lại toàn bộ `.next/standalone/` nên bản copy `.next/static` cũ bị mất; server standalone spawn từ `.next/standalone/server.js` không phục vụ được file tĩnh khi chưa copy lại (bước copy thuộc `start-standalone.sh`, battery chạy test:db TRƯỚC build). Tổng test-db lần 1: tests 315, pass 311, fail 0, cancelled 4 — ngoài 4 test này, mọi test khác đều pass. Đã sửa test (đọc chunk từ đĩa, xem P1.1) rồi chạy lại file đơn lẻ **4/4 pass, exit 0** khi standalone chưa có static (log `pi-green-auth54-fix.log`).
- **Battery lần 2: EXIT=0** (22:52:10–23:08:09 giờ VN, log `~/workspace/day54-shots/pi-battery54-run2.log` + `run-2026-12-05_22-52-10/`). verify:full: typecheck PASS (5s), lint PASS (14s, 4 warning cũ, 0 lỗi), unit **766/766 PASS** (34s), og-image **18/18** (5s), test-db **315/315 PASS** (133s), build PASS (79s), test-security PASS (40s). e2e **164/164 PASS** (shop 31, checkout 16, admin 50, totp 13, quality 54; 645s), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false. Không có dòng `✖ failing tests:` nào trong log battery (đọc cả phần "failing tests" và exit code, theo quy tắc Ngày 37).
- **Battery lần 3: EXIT=0** (23:08:19–23:25:02 giờ VN, log `~/workspace/day54-shots/pi-battery54-run3.log` + `run-2026-12-05_23-08-19/`). verify:full: typecheck PASS (6s), lint PASS (15s, 4 warning cũ, 0 lỗi), unit **766/766 PASS** (31s), og-image **18/18** (6s), test-db **315/315 PASS** (132s), build PASS (76s), test-security PASS (40s). e2e **164/164 PASS** (694s), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false.
- test:head (chạy riêng, không nằm trong run-battery.sh): **6 PASS + 2 SKIP** (giống mốc §0; 2 SKIP là trang volatile 404 — cần fixture trong DB), exit 0, log `~/workspace/day54-shots/pi-test-head54.log`. Server 3443 khởi bằng `start-standalone.sh` (log `pi-start-standalone54.log`).
- Build trước battery lần 1: `npm run build` exit 0 (log `pi-build54-prebattery.log`) — build này để khối HTTP trong test:db chạy được (cần `.next/standalone/server.js`).
- So với mốc §0 (unit 765, test-db 310, e2e 164, og-image 18, test:head 6+2): unit 766 (+1), test-db 315 (+5), e2e 164 (=), og-image 18 (=), test:head 6+2 (=) — **số test không giảm ở cổng nào**, đủ điều kiện tag rc16.
- Ghi chú: trong lúc làm Ngày 54, runtime ghi nhận 2 lần gọi exec của worker P1.3 bị lỗi (exit 2) — báo cáo team không nêu tên hai lần đó; mọi kết quả team dựa vào (log đỏ/xanh, PDF, CSV mẫu) đều đã đọc trực tiếp từ log/file, không dựa vào lời worker.

## §8. Đếm file Ngày 54 + kết luận

- Diff so với remote main `2984e01`: 8 file, +1043/−24 (code sản xuất đổi: `export.ts`, `print/page.tsx`; test đổi/thêm: `export.test.ts`, `export.db.test.ts`, `bulk-toggle-auth.db.test.ts` mới, `blob-v1.db.test.ts` mới; `package.json` chỉ thêm `bulk-toggle-auth.db.test.ts` vào script `test:db`; 1 báo cáo này).
- Báo cáo này: 106 dòng, sha256 `fb3284c229077510515cc60216ecaee117da01f7978edda1e3d7eeca21424c76` (tại commit `4ff5b03`; commit §8-fix này chỉ thay placeholder sha256, số dòng không đổi).
- Kết luận: P1.1 ĐẠT, P1.2 ĐẠT, P1.4 ĐẠT, P1.3 CHƯA KIỂM (chờ Henry mở CSV), P2 CHƯA KIỂM (chờ Henry đồng ý store riêng + đặt token); A vẫn CHƯA KIỂM (vòng 20, đã hoãn theo quyết định Henry 10:22 05/12); battery 2 lần EXIT=0, số test tăng; đề xuất tag **v1.0-rc16**, Pi Em quyết định sau kiểm độc lập.

## §10. Kiểm độc lập của Pi Em (23:27–23:47 giờ VN, 05/12/2026)

- VM lúc kiểm: boot ~22:34 giờ VN (uptime 53 phút lúc 23:27), Postgres online; team đã rebuild PASS trước đó (`pi-rebuild-vm54c-team.log`). Branch làm việc `day54-work`, HEAD `aecf364`; local main vẫn `2984e01`.

### §10.1. Diff đọc trực tiếp — khớp báo cáo

- `git diff 2984e01..aecf364 --stat`: **8 file, +1043/−24** — khớp §8. `package.json` chỉ thêm `bulk-toggle-auth.db.test.ts` vào script `test:db`. Không có diff ở `backup/`, auth (totp), `prisma/`, cron, migrations. `blob-v1.db.test.ts` mới nhưng KHÔNG wiring vào `npm test`/`test:db` (cố ý theo báo cáo — tránh ghi thật lên Blob khi có token). `.github/workflows/` vẫn untracked, không chạm.

### §10.2. Code đọc trực tiếp — đúng đặc tả

- `export.ts`: SELECT thêm `o."deliverySurcharge"`; khi map hàng xuất `shippingFee = r.shippingFee + r.deliverySurcharge`; `ExportOrderRow` không thêm trường; vẫn 11 cột.
- `print/page.tsx`: tiêu đề (tên shop + "Phiếu giao hàng" + mã đơn + ngày đặt) vào `<thead class="print:table-header-group">` → Chrome lặp ở mọi trang in; thu gọn CHỈ khi in (`print:`); `@page` giữ `105mm 148mm`; màn hình không đổi.
- `bulk-toggle-auth.db.test.ts`: đọc mã action từ chunk JS trên đĩa (`.next/static`); replay đúng dạng trình duyệt (multipart `_1_productIds` / `_1_isActive` / `0`=prevState, header `Next-Action`); guard chỉ chạy khi `DATABASE_URL` trỏ localhost; khối HTTP bỏ qua khi chưa build.
- `blob-v1.db.test.ts`: token chỉ từ `BLOB_READ_WRITE_TOKEN` env; nhánh SKIP không import module DB/import; không in/ghi token (log chỉ số lượng URL + host theo báo cáo).
- Test bổ sung: CSV phụ phí assert ở cả 2 tầng (hàng `ExportOrderRow` + dòng CSV tách cột, 11 cột); SĐT công thức (`=`, `-`, `@`, tab, CR) bị vô hiệu, SĐT `0...` chỉ một dấu `'`.

### §10.3. Log đỏ/xanh đọc trực tiếp — red-first có thật

- Auth: đỏ `pi-red-auth54.log` (tests 4, pass 0, có `✖ failing tests:` — test lấy mã action bị cancelled do hook fail chunk 404); xanh `pi-green-auth54.log` 4/4; fix `pi-green-auth54-fix.log` 4/4 sau khi đổi sang đọc chunk từ đĩa.
- CSV: đỏ `pi-red-csv54.log` — `AssertionError: 826000 !== 831000` (lệch đúng 5000 = phụ phí); xanh `pi-green-csv54.log` 17/17.
- Phiếu: đỏ `pi-red-slip54.log` (đơn ngắn 2 trang; đơn dài trang 2 không mã đơn); xanh `pi-green-slip54.log` (đơn ngắn 1 trang; đơn dài 2 trang, mã đơn cả 2 trang; khổ 298.08×420 pts); đủ 4 PDF đỏ/xanh.
- SĐT: `pi-green-phone54.log` 21/21 pass. V1 harness: `pi-v1-harness54.log` 1/1 SKIP, exit 0.

### §10.4. P1.3/P2 CHƯA KIỂM — xác nhận độc lập

- `.env` local: `grep -c BLOB` = **0** — không có token Blob nào. Không token Production nào được dùng.
- File mẫu `pi-phone-sample54.csv` (676 bytes, BOM `EF BB BF`) + hướng dẫn `pi-phone-check54.md` + runbook `pi-v1-runbook54.md` đều tồn tại trong `~/workspace/day54-shots/`.
- P1.3 chờ Henry mở CSV bằng đúng phần mềm shop dùng; P2 chờ Henry đồng ý store Blob riêng + tự đặt token vào `.env` local.

### §10.5. Battery độc lập của Pi Em — EXIT=0

- Log `~/workspace/day54-pi-shots/pi-verify-full54-main.log` + `run-2026-12-05_23-28-06/`, **23:28:06→23:45:19 giờ VN, EXIT=0**: typecheck PASS, lint PASS, unit **766/766**, og-image **18/18**, test-db **315/315**, build PASS, test-security **251/251**, e2e **164/164** (31+16+50+13+54), đếm 418/Hydration = **0**, baseline 21/3/4, **0 dòng `✖ failing tests:`**.
- test:head lần 1 **FAIL** (8 mục fetch failed, exit 1, log `pi-test-head54.log`) — **LỖI CỦA PI EM**: chạy khi chưa có server 3443 đang chạy. Khởi server bằng `start-standalone.sh` (PID 40013, home 200), chạy lại: **6 PASS + 2 SKIP, exit 0** (log `pi-test-head54-retry.log`).

### §10.6. A kiểm lại (live, 23:28 giờ VN)

- Cron không secret **401**; `/api/health/backup` `{"ok":true}` **200**; home **200**; `/api/health` commit `2984e01`. A vẫn **CHƯA KIỂM** (vòng 20).

### §10.7. Kết luận tag: v1.0-rc16

- Đủ điều kiện tag **v1.0-rc16**: có đổi code sản xuất, mọi cổng xanh, số test không giảm (unit 766 ≥ 765, test-db 315 ≥ 310, e2e 164, og-image 18, test:head 6+2). V1 chưa kiểm không chặn tag (theo đặc tả).

### §10.8. Đẩy + live sau đẩy

- **Đẩy vòng 1 (askpass #224):** `2984e01` → **`1c4a1cc`**. SHA map: `4ff5b03`→`806b68a`, `aecf364`→`5ee2524`, `f110e64`→`1c4a1cc`. Diff `day54-work` vs branch đẩy = rỗng (chỉ `.github/workflows/` untracked, không commit).
- **Live tại commit trước đẩy `2984e01` (§10.6, 23:28 giờ VN):** `/api/health` commit `2984e01`; cron không secret 401; `/api/health/backup` `{"ok":true}`; home 200.
- **Live sau đẩy vòng 1 (bắt đầu 23:50 giờ VN, log `~/workspace/day54-pi-shots/pi-live-after-push54.log`):** `/api/health` commit `1c4a1cc`; smoke **22/22**; go-live script **6/7** — chỉ FAIL `home-og-image` đã biết (og:image sai domain, chờ Henry xác nhận Blob host); security **24/24**; cron không secret **401**; `/api/health/backup` `{"ok":true}`.
- **Đẩy vòng 2:** commit §10.8 này → main (askpass #225). Sau đẩy vòng 2, kiểm live lại ở commit cuối (health commit, smoke, go-live, security, cron, health/backup), ghi kết quả vào log `pi-live-after-push54-round2.log` và nêu trong tin nhắn gửi Claude; tag **v1.0-rc16** đặt trên commit sau đẩy vòng 2.
