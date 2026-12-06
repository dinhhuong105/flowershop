# Báo cáo Ngày 57 — đính chính B9 + tra cứu đơn + voucher + báo cáo doanh thu — (Pi Em quyết định tag sau kiểm độc lập)

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ hai mươi ba liên tiếp (Henry)

- **A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM** vì Henry quyết định 05/12 ~10:22 giờ VN: **"bỏ qua phần này đi, tập trung phát triển các chức năng của dự án"** — bỏ qua xoay khóa (P1 verdict Ngày 52) + diễn tập khôi phục + kiểm cron đêm 05→06/12, tập trung làm chức năng. A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Việc xoay khóa do Pi Em + Henry làm trực tiếp trong ngày 05/12 (ngoài phạm vi team Ngày 57) — không ảnh hưởng trạng thái A (diễn tập vẫn chưa chạy).

## §0. Khảo sát (06/12 ~07:17–07:50 giờ VN)

- Nguồn: verdict Claude chat `daf81f29-633a-46af-a674-4fd9c4013d17`, ~03:00 giờ VN 06/12/2026; đặc tả `~/workspace/ngay-57-dac-ta.md` (lưu nguyên văn verdict Ngày 56 tại `~/workspace/ngay-56-verdict-claude.md`).
- Henry chọn **CẢ 3 chức năng** lúc 07:14 giờ VN 06/12/2026 ("làm cả 3 đi") — team làm theo thứ tự A → B → C.
- Branch làm việc `day57-work`, HEAD team `3ed20b6` (6 commit). Base so sánh: `5339a90` (tag v1.0-rc18).
- **VM bị thay 1 lần trong ca** (~08:24–08:40, uptime 0 min lúc kiểm, Postgres chưa có) — dựng lại NGAY theo quy tắc đứng: `bash scripts/rebuild-vm.sh`, log `~/workspace/day57-shots/pi-rebuild-vm57b.log`: baseline **9/9 PASS** (21/3/4), nhưng **FAIL 2 bước**: cài Chrome thất bại + apt-get thất bại (khóa dpkg do apt replay của runtime đang cài containerd/docker.io — đang chạy thật, có kết nối mạng, nên KHÔNG kill). Sau khi replay xong (khóa trống), cài tay Chrome **158.0.8127.107** từ gói stable của Google (`google-chrome --version` xác nhận). Không bị thay VM thêm sau đó (uptime 35 min lúc battery run 7 xong).
- Điều kiện tag rc19 (đề xuất, Pi Em quyết ở §10): có đổi code + mọi cổng xanh + unit ≥ 785, test-db ≥ 315, e2e ≥ 164, og-image 18, test:head 6+2. V1 LIVE chưa kiểm (chờ Henry) không chặn tag.
- Quy tắc giữ nguyên: không ghi thử vào DB live hay Blob Production; 2FA và email vẫn TẮT; số test không giảm ở cổng nào; chỉ gắn tag mới khi có đổi code và mọi cổng xanh; ngừng siết thêm harness V1 (không đụng blob-v1* — Ngày 57 không chạm file nào trong số đó); mọi kết luận test-db đọc CẢ phần "✖ failing tests:" VÀ exit code; mỗi lần chạy dùng tên log DUY NHẤT trong `~/workspace/day57-shots/`, không ghi đè.

## §1. Đính chính B9 (ghi chú trong báo cáo này — KHÔNG sửa lùi báo cáo cũ, KHÔNG đổi tag)

- Kết luận B9 trong báo cáo Ngày 56 là **SAI**: "harness LIVE chưa có cách né trần 5 lô/giờ, chạy LIVE 8 lô dồn trong 1 giờ sẽ chạm trần".
- Code nói khác: trong `src/lib/admin/blob-v1.db.test.ts`, `runImportCsv` xóa lô bằng `if (run.done) { db.importBatch.delete(...) }`, không phụ thuộc `USE_MOCK_STORE`. Mock và LIVE đi chung đường này, ngay từ commit team `8b82546`. Khi các lô chạy đến DONE và xóa thành công, LIVE không chạm trần do chính suite tạo ra. Không cần lên lịch chia giờ cho lần chạy LIVE vì lý do này.
- Rủi ro còn lại (ghi đúng):
  - Lô không DONE hoặc xóa lỗi thì vẫn được tính cho đến khi `after()` dọn.
  - Lô khác có sẵn trong DB local cũng được tính vào trần giờ và trần ngày (20 lô).

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Tét Tơ kiểm độc lập; log đọc trực tiếp, không tin miệng)

### A. Tra cứu đơn hàng cho khách — ĐẠT

- Code đọc trực tiếp: trang public mới `/tra-cuu-don-hang` (`src/app/tra-cuu-don-hang/page.tsx`, `dynamic = "force-dynamic"`, metadata `robots: { index: false }`); `next.config.ts:49-53` thêm `Cache-Control: no-store` + `X-Robots-Tag: noindex` cho route này (như `/order/:code`); link footer "Tra cứu đơn hàng" trong nav "Hỗ trợ khách hàng".
- `src/lib/order-lookup.ts`: `normalizeLookupPhone` (+84/khoảng trắng → 0 đầu), `maskReceiverName` (giữ từ đầu, các từ sau chỉ giữ ký tự đầu + `***`), `lookupOrderByCodeAndPhone` (khớp SĐT người đặt HOẶC người nhận). Chỉ hiện trạng thái, ngày đặt/giao, khu vực, tên người nhận đã che, sản phẩm, tổng tiền — KHÔNG trả địa chỉ, SĐT, email, ghi chú (cả nội bộ lẫn của khách). Sai SĐT → null, không phân biệt sai mã/sai SĐT.
- Server action `src/app/actions/order-lookup.ts`: giới hạn 30 lần/phút/IP bằng module rate-limit chung, fail-closed. `initialLookupState` đặt ở `src/lib/order-lookup-state.ts` (module thường) — bài học Ngày 57: export const từ file `"use server"` thành `undefined` ở client, gây 500 `Cannot read properties of undefined (reading 'code')` (đã gặp và sửa ở build-a-01/02).
- Red-first có thật: `lookup-red-01.log` — **tests 1, pass 0, fail 1** (module chưa tồn tại, exit 1). Xanh sau sửa: `lookup-green-01.log` — **5/5** (db); `lookup-green-02.log` — **11/11** (unit 6 + db 5). Typecheck + build sạch; trang kiểm live trên standalone: 200, có `field-code`, header no-store + noindex đúng.
- **Tét Tơ chạy lại bằng tay, độc lập:** `pi-tet57-lookup.log` — **11/11 pass, fail 0, exit 0**.
- **Kiểm live lại sau khi script test-security dừng server** (xem mục dưới): server khởi lại bằng `start-standalone.sh` (PID 28074, home 200), GET `/tra-cuu-don-hang` **200**, `Cache-Control: no-store`, `X-Robots-Tag: noindex`, body có `field-code` — log `pi-start-standalone57b.log`.

### B. Mã giảm giá / voucher — ĐẠT

- **Migration duy nhất `20261206002527_add_vouchers`** (tạo bằng `prisma migrate dev --create-only`, rồi `migrate deploy` + `prisma generate` riêng — `migrate dev` treo trên VM; KHÔNG truyền DATABASE_URL thật làm `--shadow-database-url`). Chỉ tạo 2 bảng mới + enum `VoucherType`, KHÔNG sửa bảng cũ: `Voucher` (code unique viết hoa, type PERCENT/FIXED, value, minOrder, maxUses null = không giới hạn, usedCount, expiresAt, isActive) và `VoucherRedemption` (voucherId, orderId unique, code snapshot, discountAmount; FK Restrict voucher / Cascade order). `Order.redemption` là relation ngược.
- `src/lib/voucher.ts` (thuần): `normalizeVoucherCode`, `computeVoucherDiscount` (PERCENT làm tròn xuống, FIXED min(value, subtotal), không vượt tiền hàng), `validateVoucher` (không tồn tại / đã tắt / hết hạn / hết lượt / chưa đủ đơn tối thiểu / giảm = 0).
- `createOrder` (`src/lib/order.ts`): nhận `voucherCode?`; trong giao dịch kiểm lại mã, tăng `usedCount` CÓ ĐIỀU KIỆN (`updateMany` với `OR: [{maxUses: null}, {usedCount: {lt: maxUses}}]`, 0 dòng → `VoucherError`), ghi redemption cùng giao dịch; `total = subtotal + shippingFee + deliverySurcharge − discountAmount`. `CreatedOrder` thêm `discountAmount`. `placeOrder` nhận `voucherCode` từ form, map `VoucherError` → lỗi ô mã.
- Checkout UI: `previewVoucherAction` (xem trước mức giảm theo tiền hàng giỏ hiện tại; chỉ hiển thị, `placeOrder` kiểm lại) + ô nhập mã trong `CheckoutForm` (nút Áp dụng/Bỏ mã; tắt JS thì gửi thẳng mã kèm đơn, máy chủ vẫn kiểm) + dòng "Giảm giá (mã X)" trong `OrderSummary` (cả mobile + desktop, trừ vào tổng). `voucherCode` thêm vào `CheckoutFormValues` + `emptyCheckoutValues`.
- Admin: `src/lib/admin/vouchers.ts` (validation thuần + CRUD; xóa chỉ khi chưa có lượt dùng), actions `src/app/actions/admin-vouchers.ts` (create/update/toggle/delete, đều `requireAdmin`; bọc form `toggleVoucherFormAction`/`deleteVoucherFormAction` trả void vì prop `action` của `<form>` chỉ nhận void — và bọc cũng `requireAdmin` trực tiếp để quét tĩnh nhận diện), trang `/admin/vouchers` (bảng + bật/tắt + xóa), `/new`, `/[id]` (dùng chung `VoucherForm.tsx`), link nav "Mã giảm giá" (mục sales, icon ICON_TAG).
- Nhất quán 4 nơi: đơn (`order.total` đã trừ giảm) → CSV → phiếu. CSV giữ **11 cột** (không thêm cột giảm giá); `ExportOrderRow` thêm `discountAmount` nội bộ (không phải cột CSV) để test đối chiếu `total = subtotal + shippingFee − discountAmount`; export SELECT thêm `LEFT JOIN voucher_redemptions`. Phiếu in (`/admin/orders/[code]/print`) thêm dòng "Giảm giá (mã X): −N" khi có mã; `getAdminOrder`/`AdminOrderDetail` thêm `discountAmount` + `voucherCode` từ redemption.
- Red-first có thật: `voucher-red-01.log` — **tests 1, pass 0, fail 1**. Xanh sau sửa: `voucher-green-01.log` — **9/9** (unit); `voucher-green-02.log` — **20/20** (unit 9 + validation admin 5 + db 6). Build pass (route `/admin/vouchers`, `/[id]`, `/new`, `/checkout`, `/tra-cuu-don-hang` đều có trong build).
- **Tét Tơ chạy lại bằng tay, độc lập:** `pi-tet57-voucher.log` — **20/20 pass, fail 0, exit 0**. Tét Tơ đọc code trực tiếp: `updateMany` có điều kiện ở `src/lib/order.ts:184-189`, 0 dòng → `VoucherError` (`:191-193`), `voucherRedemption.create` cùng giao dịch (`:266-276`).
- **3 fix sau B (xem mục riêng dưới đây):** `a4ac718` (DMMF backup), `3ae9c43` (tên migration trong test sao lưu), `3ed20b6` (quét security).

### C. Báo cáo doanh thu theo kỳ trong admin — ĐẠT

- `src/lib/admin/revenue-report.ts`: `aggregateRevenueReport` thuần + `getRevenueReport(from?, to?)` + `parseRevenueRange` (mặc định 30 ngày gần nhất tới hôm nay VN; tối đa 92 ngày như xuất CSV) + `vnDayOf` (ngày VN qua `Intl en-CA` + `Asia/Ho_Chi_Minh`).
  - Doanh thu theo ngày: đơn HOÀN TẤT trong khoảng, theo ngày hoàn tất (giờ VN), cộng theo ĐƠN — đơn hoàn tất nhiều lần chỉ tính 1 lần, vào ngày hoàn tất ĐẦU TIÊN (như dashboard Ngày 9); ngày trống = 0.
  - Đơn theo trạng thái: đơn TẠO trong khoảng, đủ 6 trạng thái (thứ tự NEW, CONFIRMED, PREPARING, DELIVERING, COMPLETED, CANCELLED), 0 khi trống.
  - Top SP: doanh thu dòng đơn của đơn hoàn tất trong khoảng (SQL `EXISTS` sự kiện hoàn tất — tránh trùng khi 1 đơn có 2 sự kiện), tối đa 10, xếp giảm dần.
- Trang `/admin/revenue` (form GET từ/đến, 3 thẻ tổng, 3 bảng) + link nav "Báo cáo doanh thu" (mục sales, icon `ICON_CHART` mới thêm vào `AdminNav.tsx`). Chỉ admin xem (layout `requireAdmin` + đầu trang).
- Red-first có thật: `revenue-red-01.log` — **tests 1, pass 0, fail 1**. Xanh sau sửa: `revenue-green-01.log` — **4/4** (unit); `revenue-green-02.log` — **6/6** (unit 4 + db 2 chạy chung).
- **Đính chính số đếm:** ghi chú làm việc trước đó viết "`revenue-report.db.test.ts` 6/6" — con số 6 đó là **tổng chạy chung** (unit 4 + db 2), không phải riêng file db. Đếm trực tiếp trong file: `revenue-report.test.ts` có 4 `it(`, `revenue-report.db.test.ts` có 2 `it(` (khoảng 3 ngày: doanh thu = 2 đơn hoàn tất trong khoảng; khoảng ngày sai → lỗi rõ). **Tổng C = 6 test, tất cả xanh, không test nào bị mất hay skip.** Tét Tơ là người phát hiện lệch kỳ vọng 10/10 (do tôi cộng nhầm 4+6 khi giao việc) và đã chạy riêng từng file xác nhận 4 + 2.
- **Tét Tơ chạy lại bằng tay, độc lập:** `pi-tet57-revenue.log` — **6/6 pass, fail 0, exit 0**. Tét Tơ đọc code trực tiếp: `countedOrderIds` (`revenue-report.ts:139`), đơn đã đếm thì `continue` (`:142-146`), sự kiện hoàn tất lấy theo `createdAt` tăng dần nên lần đầu = ngày hoàn tất sớm nhất, ngày tính bằng `vnDayOf` (giờ VN).
- Typecheck + build sạch.

### Sửa sau battery đỏ — 3 commit fix, đều có log

- **`a4ac718` — DMMF backup (sau battery run 1 đỏ unit 808/809):** test canh DMMF (`backup.test.ts`) bắt mọi model Prisma phải nằm trong `EXPORTED_MODELS` hoặc `EXCLUDED_MODELS`. Thêm `"Voucher"` + `"VoucherRedemption"` vào `EXPORTED_MODELS` (`src/lib/backup/index.ts`, VoucherRedemption đứng sau cả Voucher lẫn Order vì tham chiếu cả hai). Restore dùng chung danh sách nên tự gồm cả hai. Log `backup-fix-01.log`: **21/21 xanh**. Đây là điểm mở rộng đã định sẵn của hệ sao lưu, không phải sửa hành vi sao lưu/khôi phục.
- **`3ae9c43` — tên migration trong test sao lưu (sau battery run 1b đỏ test-db 326/328):** 2 test sao lưu ghi cứng tên migration cũ `20261130170000_day26_d_policy_drafts`: `backup.db.test.ts:71` (assert migration mới nhất) và `restore.db.test.ts:541` (khôi phục bản đóng dấu migration cũ → từ chối đúng luật). Cập nhật tên migration mới `20261206002527_add_vouchers` ở 6 file (8 chỗ): `backup.db.test.ts`, `backup.test.ts`, `restore.db.test.ts` (cả ca 361 rollback trùng slug — trước đó test này vẫn xanh vì từ chối do sai migration, nay đóng dấu mới để từ chối đúng lý do trùng slug), `index.ts`, `restore.ts`, `FORMAT.md` (comment/ví dụ).
- **`3ed20b6` — quét security (sau battery run 2 đỏ test-security 98 ok/4 FAIL):** quét tĩnh `scripts/security-scan.mjs` bắt mọi hàm export trong file `"use server"` phải gọi `requireAdmin()` trừ ngoại lệ: (1) đăng ký `lookupOrderAction` + `previewVoucherAction` vào `SERVER_ACTION_PUBLIC` (cơ chế ngoại lệ có sẵn, kèm comment lý do); (2) thêm `await requireAdmin()` trực tiếp vào 2 bọc form voucher. Log `security-fix-01.log`: **102 ok, 0 FAIL** (security-live-check 74 PASS, scan-live 23 PASS). **Tét Tơ chạy lại:** `pi-tet57-security.log` — **102 ok, 0 FAIL, exit 0** (3 lần chữ "FAIL" trong log đều là chuỗi `0 FAIL`).

### Hai lần battery không đạt liên tiếp — ghi rõ, không giấu

- **Battery run 4 (08:08:52–08:24:18, EXIT=1):** mọi cổng verify PASS (typecheck, lint, unit 809/809, og 18/18, build, test-db 328/328, test-security), chỉ e2e rớt 1 check: `shop: không lỗi console/exception — console.error: Error: Connection closed.` (stack trỏ chunk minified `1255-…js`, xuất hiện sau test shop cuối cùng, trong lúc đóng suite). Cùng code đó run 3 xanh 31/31 shop và run 6/7 xanh lại 31/31 — không có đổi code nào của Ngày 57 chạm đường fetch client của trang shop (A là trang mới, B chạm checkout/admin, C chạm admin). Kết luận: **flake do đóng trình duyệt/cuộn suite, không phải lỗi sản phẩm** — ghi nhận, không sửa code để chạy battery, đếm lại từ đầu.
- **Battery run 5 (bắt đầu 08:24:42, KHÔNG HOÀN THÀNH):** bị **VM thay giết giữa chừng** (SIGTERM sau ~15,6 phút, đang chạy suite quality — log tail vẫn PASS từng test quality). Lúc đó mọi cổng verify đã PASS (typecheck, lint, unit, og, build, test-db, test-security). Không tính là pass hay fail — dựng lại VM rồi chạy lại từ đầu.

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### P1.3 (Ngày 54). SĐT trong CSV — CHƯA KIỂM (Henry)

- Chờ Henry mở CSV mẫu `~/workspace/day54-shots/pi-phone-sample54.csv` bằng đúng phần mềm shop dùng và trả lời 3 ý theo `pi-phone-check54.md`.

### P2 (Ngày 54). V1 ảnh URL → Blob thật — CHƯA KIỂM (Henry + team)

- Chờ Henry đồng ý dùng store Blob riêng và tự đặt token vào `.env` local. V1 LIVE nay chờ thêm P1 và P2 của Ngày 56 — cả hai đã ĐẠT ở mức mock/dry-run (báo cáo Ngày 56); còn chờ Henry đặt token. Lưu ý B9 khi chạy LIVE: xem §1 — không cần chia giờ vì lý do cũ nữa, nhưng lô không DONE/xóa lỗi và lô khác sẵn trong DB vẫn tính vào trần.
- Lưu ý của Claude (verdict Ngày 56): assert `<img>` vẫn tính đạt cả khi ảnh nằm trong `<noscript>`/`<template>` hoặc có `hidden` — khi chạy LIVE nên mở trang nhìn tận mắt hoặc kiểm `naturalWidth > 0` bằng Playwright.

### B. Các mục khác chưa kiểm

- **A (diễn tập khôi phục): vẫn CHƯA KIỂM, vòng 23** — chặn go-live, lập chỉ mục và chuyển khoản. Khi diễn tập, dùng một bản sao lưu mã hóa bằng khóa mới, và giữ bản cũ cho đến khi bản mới được xác minh.
- **Khóa:** trước go-live xoay lại một lần nữa, Henry tự đặt, không dán giá trị vào chat. (Cả 3 khóa đã xoay tối 05/12 nhưng đã đi qua chat nên vẫn tính là đã lộ theo chuẩn Claude.)
- **V1.1 LIVE + V1.2–V1.9 LIVE** với token thật: chưa chạy (xem giới hạn ở trên).
- **Giới hạn kiểm Ngày 57:** 3 chức năng mới được kiểm bằng unit/db test + đọc code + live GET (chỉ A); chưa bấm thử bằng tay trên trình duyệt các luồng: tra cứu sai SĐT, áp voucher ở checkout thật, đổi khoảng ngày ở `/admin/revenue`. E2E suite hiện có không phủ 3 trang/luồng mới này. Admin voucher/revenue chỉ kiểm bằng test + đọc code, chưa mở trang admin trên trình duyệt.

## §6. Mức kiểm tối thiểu — battery đầy đủ (Tét Tơ kiểm độc lập, 06/12)

- **Battery run 3: EXIT=0** (07:50:11–08:07:32 giờ VN, log `~/workspace/day57-shots/pi-battery57-run3.log` + `run-2026-12-06_07-50-11/`; HEAD `3ed20b6`). verify: typecheck PASS (5s), lint PASS (15s), unit **809/809 PASS** (34s), og-image **18/18** (6s), build PASS (82s), test-db **328/328 PASS** (161s), test-security PASS (43s; unit 251/251), không có dòng `✖ failing tests:`. e2e **164/164 PASS** (shop 31, checkout 16, admin 50, totp 13, quality 54), đếm 418/Hydration = **1** — 1 này là PID `41808` trong dòng cảnh báo Node `(node:41808) [UNDICI-EHPA] Warning`, không phải lỗi 418/Hydration thật, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false.
- **Battery run 6: EXIT=0** (08:44:01–08:59:46 giờ VN, log `~/workspace/day57-shots/pi-battery57-run6.log` + `run-2026-12-06_08-44-01/`; HEAD `3ed20b6`, sau dựng lại VM + cài Chrome 158). verify: typecheck PASS (6s), lint PASS (17s), unit **809/809 PASS** (40s), og-image **18/18** (5s), build PASS (85s), test-db **328/328 PASS** (140s), test-security PASS (38s; unit 251/251), không có dòng `✖ failing tests:`. e2e **164/164 PASS** (shop 31, checkout 16, admin 50, totp 13, quality 54), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false.
- **Battery run 7: EXIT=0** (08:59:50–09:15:25 giờ VN, log `~/workspace/day57-shots/pi-battery57-run7.log` + `run-2026-12-06_08-59-50/`; HEAD `3ed20b6`). verify: typecheck PASS (7s), lint PASS (18s), unit **809/809 PASS** (39s), og-image **18/18** (6s), build PASS (90s), test-db **328/328 PASS** (136s), test-security PASS (38s; unit 251/251), không có dòng `✖ failing tests:`. e2e **164/164 PASS** (shop 31, checkout 16, admin 50, totp 13, quality 54), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false.
- test:head (chạy riêng sau khi khởi server standalone bằng `bash scripts/start-standalone.sh 3443` — PID 25721, home 200, log `~/workspace/day57-shots/pi-start-standalone57.log`): **6 PASS + 2 SKIP, exit 0**, log `~/workspace/day57-shots/pi-test-head57.log` (2 SKIP là trang volatile 404 — cần fixture trong DB, giống mốc Ngày 54/55/56).
- So với mốc rc19 (unit ≥ 785, test-db ≥ 315, e2e ≥ 164, og-image 18, test:head 6+2): unit 809 (+24 so với mốc, +24 so với Ngày 56), test-db 328 (+13 so với mốc, +13 so với Ngày 56), e2e 164 (=), og-image 18 (=), test:head 6+2 (=) — **số test không giảm ở cổng nào**, đủ điều kiện tag theo §0 (quyết định tag ở §10).
- Ghi chú đếm test mới: unit (script `test`) tăng 785 → 809 = **+24** (lookup 6 + voucher 9 + vouchers-admin 5 + revenue-report 4); test-db tăng 315 → 328 = **+13** (lookup-db 5 + voucher-db 6 + revenue-db 2). Tổng test mới của Ngày 57 = **37** (11 A + 20 B + 6 C).
- Lưu ý tác dụng phụ: script `test-security.mjs` tự dừng server cổng battery 3443 (PID 25721) trước bước kiểm không lộ settings rồi không khởi lại — Tét Tơ gặp server tắt khi kiểm live GET; tôi đã khởi lại bằng `start-standalone.sh` (PID 28074) và kiểm GET xong (xem mục A).
- Không sửa code để chạy battery (3 fix commit đều sửa lỗi thật do battery chỉ ra, không phải nới test). Không bị thay VM trong 2 lần battery đạt liên tiếp (run 6 + run 7).

## §8. Đếm file Ngày 57 + kết luận

- Diff so với `5339a90` (6 commit team + báo cáo này): **45 file, +2730/−17** (44 file team +2622/−17; báo cáo này +108 dòng).
- Báo cáo này: 108 dòng, sha256 `6771a539bb77515e5a5e3abe14801d1c5904ae91e4fb20d5de903c8a2a2bb2d1` (tại commit `f732307`; commit §8 này chỉ thay placeholder sha256, số dòng không đổi).
- Kết luận: §1 đính chính B9 đã ghi (LIVE không chạm trần do chính suite tạo ra khi lô DONE và xóa thành công; rủi ro còn lại là lô không DONE/xóa lỗi và lô khác sẵn trong DB); A tra cứu đơn ĐẠT (11/11, Tét Tơ chạy lại 11/11, live GET 200 + no-store + noindex); B voucher ĐẠT (20/20, Tét Tơ chạy lại 20/20, migration chỉ thêm 2 bảng mới, nhất quán đơn → CSV 11 cột → phiếu); C báo cáo doanh thu ĐẠT (6 test — 4 unit + 2 db — Tét Tơ chạy lại 6/6, cộng theo đơn không trùng); 3 fix sau battery đỏ đều có log (DMMF 21/21, migration string, security 102 ok); battery 2 lần liên tiếp EXIT=0 (run 6 + run 7) + test:head 6+2, số test không giảm; P1.3 CHƯA KIỂM (chờ Henry mở CSV), P2 LIVE CHƯA KIỂM (chờ Henry đồng ý store + đặt token), A vẫn CHƯA KIỂM (vòng 23); tag rc19 theo §0 do Pi Em quyết định ở §10.

## §10. Kiểm độc lập của Pi Em (09:20–09:37 giờ VN, 06/12/2026)

- VM lúc kiểm: uptime 40 min lúc 09:20, Postgres online; không bị thay VM trong ca kiểm. Branch làm việc `day57-work`, HEAD `6b108a5`; local main vẫn `5339a90`.

### §10.1. Diff đọc trực tiếp — khớp báo cáo

- `git diff 5339a90..6b108a5 --stat`: **45 file, +2730/−17** — khớp §8 (44 file team +2622/−17; báo cáo +108 dòng). Không có diff ở `scripts/verify.sh`. `.github/workflows/` vẫn untracked, không chạm.
- Migration duy nhất `20261206002527_add_vouchers` (2 bảng mới + enum, không sửa bảng cũ) + `prisma/schema.prisma`.
- Diff ở `src/lib/backup/` chỉ là cơ học: tên migration mới trong test/docs (6 file, 8 chỗ) + thêm `"Voucher"`/`"VoucherRedemption"` vào `EXPORTED_MODELS` (`src/lib/backup/index.ts`) — không đổi logic sao lưu/khôi phục. Không sửa code xác thực (totp) hay cron.

### §10.2. Code đọc trực tiếp — đúng đặc tả

- A: `/tra-cuu-don-hang` (`force-dynamic`, `robots: { index: false }`); `next.config.ts` thêm `no-store` + `X-Robots-Tag: noindex` cho route này; `lookupOrderByCodeAndPhone` khớp SĐT người đặt HOẶC người nhận, sai SĐT → null, không phân biệt sai mã/sai SĐT; chỉ hiện trạng thái/ngày/khu vực/tên đã che/sản phẩm/tổng tiền — không trả địa chỉ, SĐT, email, ghi chú.
- B: `updateMany` tăng `usedCount` có điều kiện (`OR: [{maxUses: null}, {usedCount: {lt: maxUses}}]`) trong giao dịch, 0 dòng → `VoucherError`; redemption ghi cùng giao dịch; `total = subtotal + shippingFee + deliverySurcharge − discountAmount`; CSV giữ 11 cột.
- C: `aggregateRevenueReport` cộng theo ĐƠN (đơn hoàn tất nhiều lần chỉ tính 1 lần, ngày hoàn tất đầu tiên, giờ VN), 6 trạng thái, top 10.

### §10.3. Log đỏ/xanh đọc trực tiếp — red-first có thật

- A: đỏ `lookup-red-01.log` (1 test, 0 pass, 1 fail) → xanh `lookup-green-01.log` (5/5 db) → `lookup-green-02.log` (11/11); Tét Tơ chạy lại `pi-tet57-lookup.log` (11/11, exit 0).
- B: đỏ `voucher-red-01.log` (1/0/1) → xanh `voucher-green-01.log` (9/9) → `voucher-green-02.log` (20/20); Tét Tơ chạy lại `pi-tet57-voucher.log` (20/20, exit 0).
- C: đỏ `revenue-red-01.log` (1/0/1) → xanh `revenue-green-01.log` (4/4) → `revenue-green-02.log` (6/6); Tét Tơ chạy lại `pi-tet57-revenue.log` (6/6, exit 0). Đếm trực tiếp trong file: unit 4 `it(`, db 2 `it(` — tổng C = 6, khớp đính chính trong báo cáo.
- Fix sau battery đỏ: `backup-fix-01.log` (21/21); `security-fix-01.log` ghi `security-scan: 102 ok, 0 FAIL` (Tét Tơ chạy lại `pi-tet57-security.log` — cùng dòng 102 ok, 0 FAIL).
- Battery team: run 6 + run 7 đều EXIT=0 (unit 809/809, test-db 328/328, e2e 164/164, og 18/18, 418=0, 0 dòng `✖ failing tests:`) — đọc trực tiếp từ log, không tin miệng. Run 4 EXIT=1 (flake e2e "Connection closed" lúc đóng suite, cùng code run 3/6/7 xanh 31/31 shop) và run 5 bị VM thay giết giữa chừng đã được ghi rõ trong báo cáo, không giấu.

### §10.4. P1.3/P2/A CHƯA KIỂM — xác nhận độc lập

- `.env` local: không có token Blob mới (Ngày 57 không chạm `.env`). Nhánh LIVE V1 chưa chạy; P1.3 chờ Henry mở CSV; P2 chờ Henry đồng ý store riêng + tự đặt token.
- Giới hạn kiểm Ngày 57 (ghi rõ trong báo cáo, Pi Em đồng ý): 3 chức năng mới chưa được bấm thử bằng tay trên trình duyệt (tra cứu sai SĐT, áp voucher ở checkout thật, đổi khoảng ngày ở `/admin/revenue`); e2e hiện có không phủ 3 luồng mới; trang admin voucher/revenue chưa mở trên trình duyệt.

### §10.5. Battery độc lập của Pi Em — EXIT=0

- Log `~/workspace/day57-pi-shots/pi-verify-full57-main.log` + `run-2026-12-06_09-20-28/`, **09:20:28→09:36:17 giờ VN, EXIT=0**: typecheck PASS, lint PASS, unit **809/809**, og-image **18/18**, build PASS (88s, chạy TRƯỚC test-db theo thứ tự mới), test-db **328/328**, test-security **251/251**, e2e **164/164** (31+16+50+13+54), đếm 418/Hydration = **0**, baseline 21/3/4, **0 dòng `✖ failing tests:`**.
- test:head: server 3443 khởi bằng `start-standalone.sh` (PID 37419, home 200), **6 PASS + 2 SKIP, exit 0** (log `pi-test-head57.log`).

### §10.6. A kiểm lại (live, 09:20 giờ VN)

- Cron không secret **401**; `/api/health/backup` `{"ok":true}` **200**; home **200**; `/api/health` commit `5339a90`. A vẫn **CHƯA KIỂM** (vòng 23).

### §10.7. Kết luận tag: v1.0-rc19

- Đủ điều kiện tag **v1.0-rc19**: có đổi code (kể cả migration), mọi cổng xanh, số test không giảm (unit 809 ≥ 785, test-db 328 ≥ 315, e2e 164, og-image 18, test:head 6+2). V1 LIVE chưa kiểm không chặn tag (theo đặc tả).

### §10.8. Đẩy + live sau đẩy

- **Đẩy vòng 1 (askpass #233):** `5339a90` → **`e5a62ae`**. SHA map: `dc9d5e8`→`dfc024d` (A), `dc6b1cb`→`8e279d7` (B), `18ce364`→`8fe1ffa` (C), `a4ac718`→`2c9c25c`, `3ae9c43`→`25592c1`, `3ed20b6`→`79640eb`, `f732307`→`72ab7f5`, `6b108a5`→`604ebe3`, `785546c`→`e5a62ae`. Diff `day57-work` vs branch đẩy = rỗng (chỉ `.github/workflows/` untracked, không commit).
- **Live tại commit trước đẩy `5339a90` (§10.6, 09:20 giờ VN):** `/api/health` commit `5339a90`; cron không secret 401; `/api/health/backup` `{"ok":true}`; home 200.
- **Live sau đẩy vòng 1 (bắt đầu 09:39 giờ VN, log `~/workspace/day57-pi-shots/pi-live-after-push57.log`):** `/api/health` commit `e5a62ae`; smoke **22/22**; go-live script **6/7** — chỉ FAIL `home-og-image` đã biết (og:image sai domain, chờ Henry xác nhận Blob host); security **24/24**; cron không secret **401**; `/api/health/backup` `{"ok":true}`; trang mới `/tra-cuu-don-hang` **200** (deploy gồm migration `add_vouchers` chạy xong, không lỗi build).
- **Đẩy vòng 2:** commit §10.8 này → main (askpass #234). Sau đẩy vòng 2, kiểm live lại ở commit cuối (health commit, smoke, go-live, security, cron, health/backup), ghi kết quả vào log `pi-live-after-push57-round2.log` và nêu trong tin nhắn gửi Claude; tag **v1.0-rc19** đặt trên commit sau đẩy vòng 2.
