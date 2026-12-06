# Báo cáo Ngày 64 — Kiểm kê đường ghi isActive + ghim hàng rào hoãn + quét sleep() e2e + diễn tập runbook + trang chờ Henry — (Pi Em quyết định tag sau kiểm độc lập)

## Trạng thái A — TẠM HOÃN theo quyết định của Henry (06/12 ~20:24 giờ VN), đã có P4 theo dõi trong admin

- **Mục A (diễn tập khôi phục từ bản live đầu tiên) TẠM HOÃN** theo quyết định của Henry 06/12 ~20:24. Mục A là mục đầu tiên trong "Mục đang hoãn" trên `/admin` (Ngày 61 P4), ghi rõ hoãn từ 05/12, chặn go-live/lập chỉ mục/chuyển khoản, điều kiện làm lại. Mục A vẫn là điều kiện chặn mọi quyết định go-live (theo verdict Ngày 36) — hoãn không có nghĩa là bỏ.
- Vòng chưa kiểm của mục A: **27** (Ngày 35–64). Khi Henry quay lại: tải bản sao lưu MỚI (mã hóa bằng khóa sao lưu MỚI — bản cron mới nhất, tạo sau khi migration P4 lên live) + đọc 3 số live cùng thời điểm + đồng ý rõ chạy trên VM của Pi Em.

## §0. Khảo sát (07/12 ~04:48–06:00 giờ VN)

- Nguồn: verdict Claude chat `19e8938d-bf96-46a4-8f29-77cadf96639a`, ~04:47 giờ VN 07/12/2026 (Ngày 63 ĐÓNG, giữ tag v1.0-rc25, kèm 3 điểm làm rõ đã ghi vào đặc tả); đặc tả `~/workspace/ngay-64-dac-ta.md` (đã đọc nguyên văn trước khi làm).
- **Ngày 63 ĐÓNG HẲN, giữ tag v1.0-rc25** (điều kiện đóng đã xác minh: tag rc25 → `19827c1` = HEAD = origin/main; battery Pi Em EXIT=0 cùng số team).
- Branch làm việc `day64-work`, base `19827c1` (tag v1.0-rc25). **KHÔNG ĐẨY trong ca này** — Pi Em kiểm độc lập (§10) rồi mới đẩy.
- **Thứ tự thực tế: P0 → P1 → P2 → P3 → P4 → P5** (đúng đặc tả).
- **VM bị thay 1 lần trong ca:** ~22:05 giờ VN 06/12, giữa lúc chạy totp 3 lần (uptime còn 8 phút, Postgres down — lần chạy totp đầu 0 PASS/0 FAIL do không tới được DB, KHÔNG TÍNH) — rebuild NGAY theo quy tắc đứng (`~/workspace/day64-shots/rebuild-vm-2206.log`, PASS, baseline 21/3/4, allowIndexing=false), rồi chạy lại totp 3 lần từ đầu.
- Điều kiện tag (đề xuất, Pi Em quyết ở §10): **giữ rc25** — chỉ đổi test + tài liệu, KHÔNG đổi code production (P1 không phát hiện đường lọt, xem dưới); mốc số test: unit ≥ 868, test-db ≥ 360, e2e ≥ 257 cộng test mới, og-image 18, test:head 6+2, battery 2 lần liên tiếp EXIT=0. Tag rc26 chỉ gắn nếu P1 phát hiện đường lọt và phải sửa code production — đã xác nhận KHÔNG có.
- Quy tắc giữ nguyên: không ghi thử vào DB live hay Blob Production; 2FA và email vẫn TẮT; số test không giảm ở cổng nào; mọi kết luận test-db đọc CẢ phần "✖ failing tests:" VÀ exit code; mỗi lần chạy dùng tên log DUY NHẤT trong `~/workspace/day64-shots/`, không ghi đè; mỗi lần chạy battery kèm kiểm cổng 3443 và Postgres trước.

## ĐÃ KIỂM (có bằng chứng — log đọc trực tiếp, không tin miệng)

### P0. Kiểm đóng Ngày 63 — ĐÃ XÁC MINH

- `git rev-parse 'v1.0-rc25^{commit}'` = `19827c1` = HEAD = origin/main lúc bắt đầu ca (07/12 ~04:48). Khớp đúng kết quả Pi Em kiểm lúc 04:45 (live đã lên đúng bản Ngày 63, smoke 22/22).
- `git diff 96ca9f1 19827c1` RỖNG — cây battery Ngày 63 (commit `96ca9f1`) chính là cây đã đẩy/tag, không file code nào khác (ci.yml local-only không tính). Tag rc25 đã được battery bao phủ.
- **Độ phủ test-db cho hoàn tác lô đã duyệt/đã hiện (điểm làm rõ 1 của verdict):** test cũ chỉ phủ SP đã duyệt nhưng còn ẩn (`isActive=false`). Đã bổ sung test-db mới trong `src/lib/admin/import-batches.db.test.ts` — "P0 Ngày 64: hoàn tác lô đã duyệt + ĐÃ HIỆN — giữ SP, không ẩn lại": bật hiện bằng cờ trực tiếp ở DB (hàng rào P1 chặn alsoShow=true nên không bật qua lib được); undo lô 3 đã ROLLED_BACK vẫn chạy đúng (chỉ chặn lô RUNNING); trả lại `isActive=false` cuối test. File chạy lẻ **19/19 PASS, exit 0** (log `pi-p0-undo-shown-db64.log`).
- **Số e2e 257−246=11 (điểm làm rõ 3 của verdict):** suite admin 50 (log battery Ngày 62) → 54 (log battery Ngày 63) = **+4**; suite day62reviewqueue 25 → 32 = **+7**; 7+4=11 khớp. (Grep tĩnh `checks.check(` trong admin: 52→56, cũng +4; 2 check tĩnh không chạy ở cả hai lần.)

### P1. Kiểm kê mọi đường ghi Product.isActive — ĐẠT, KHÔNG phát hiện đường lọt

- **Bảng kiểm kê (đọc code trực tiếp, không tin miệng):**
  - `createAdminProduct` (`products.ts:384`, source="manual" cứng — không tạo được SP import).
  - `updateAdminProduct` (`products.ts:507`, có chặn ẩn→hiện).
  - `setProductActive` (`products.ts:550`, có chặn).
  - `setProductsActiveBulk` (`products.ts:602`, có chặn).
  - `approveImportedProducts` (`import-batches.ts:1919/1932`, có chặn bulk + activation).
  - `runImportChunk` tạo mới luôn `isActive:false` (`:1744`); cập nhật priceOnly chỉ đổi giá (`:1754`); cập nhật full dùng `data` không có `isActive` (`:1716/1772`).
  - Mọi action admin (create/update/toggle/bulkToggleProductAction) đều qua các hàm lib trên; không có API route nào ghi product; EdenGift import lib không ghi trực tiếp (qua `createImportBatchFromRows` → `runImportChunk`); `isActive` của ShippingZone/Voucher không phải Product.
- **Restore (`src/lib/backup/restore.ts:346`, `createMany` generic theo EXPORTED_MODELS) là đường duy nhất không qua hàng rào — đã phán là KHÔNG phải đường lọt tới được live, không sửa:** chỉ chạy CLI, DB đích phải trống hoàn toàn, backup live không thể chứa SP import đang hiện (chưa từng nhập lên live trước khi có hàng rào Ngày 63); sửa restore thành không trung thực với bản sao lưu thì tệ hơn. Ghi rõ trong script + báo cáo để Claude chất vấn.
- **Test cấu trúc mới `scripts/check-isactive-writes.mjs`** (allowlist đúng 2 file `products.ts`, `import-batches.ts` kèm lý do; quét 331 file src/, trừ file test; file nào vừa có lời gọi ghi product vừa có chữ `isActive` mà ngoài allowlist thì FAIL) + npm `test:isactive-writes` + bước `test-isactive-writes` trong `scripts/verify.sh` (sau `test-registration`, trước `unit`).
- **Red-first có thật:** file giả `fake-isactive-leak.ts` → FAIL exit 1 (log `pi-p1-red64.log`); xóa → PASS exit 0 (log `pi-p1-green64.log`).
- **Kết luận P1: KHÔNG đổi code production** — đây là cơ sở đề xuất giữ tag rc25.

### P2. Ghim các mục đang hoãn vẫn đang khóa — ĐẠT

- Test mới trong `src/lib/admin/import-gates.test.ts` — "P2 Ngày 64: các mục đang hoãn hiện tại vẫn đang khóa — không gỡ mục để 'cho test xanh'": ghim `edengift-image-rights` còn trong DEFERRED_ITEMS với `blocksImportActivation=true` và `edengift-promo-price` với `blocksBulkApprove=true`; `getImportGates()` mặc định chặn cả hai + cả hai assert đều ném `ImportGateError`. Mục đích (theo nguyên văn verdict): chặn việc gỡ mục chỉ để test xanh.
- **Red-first có thật:** tạm lật `blocksImportActivation: true` → `false` thì 4 test rớt (test mới + 3 test cũ phụ thuộc hàng rào mặc định đóng, log `pi-p2-red64.log`); khôi phục → **8/8 PASS** (log `pi-p2-green64.log`).
- Runbook `docs/runbook-nhap-sp-live.md` mục 0 đã thêm: gỡ mục khỏi DEFERRED_ITEMS phải kèm quyết định bằng văn bản của Henry (ghi rõ mục, quyết định, ngày); gỡ mà không cập nhật test thì battery FAIL, cập nhật test mà không có quyết định của Henry là vi phạm quy trình.

### P3. Quét sleep() cố định trong e2e, thay bằng chờ có điều kiện — ĐẠT

- Tổng **76 điểm trong 9 suite** (admin 31, checkout 12, totp 9, day58 8, shop 6, quality 4, day59 3, day62 2, day60 1; day61 0 — đã quét, không cần sửa).
- **Giữ lại (chờ thời gian thật, không có điều kiện DOM thay thế):** totp `waitNextStep()` (chờ bước TOTP 30 giây); checkout `sleep(6500ms)` (chờ toast hết hạn thì giỏ mới trống). **Giữ các vòng poll đã có điều kiện:** admin :128 (tiến độ tải ảnh), checkout :62/:69 (poll toast), quality :68/:104 (poll CLS), shop :169 (poll sticky-buy-bar).
- **Mỗi suite chạy 3 lần liên tiếp đều xanh trên code cuối:**
  - admin **54/54** ×3 (log `p3-admin-r1/2/3.log`, 73s/lần).
  - checkout **16/16** ×3 (log `p3-checkout-r1/2/3.log`, 29s/lần).
  - totp **13/13** ×3 (log `p3-totp-r1/2/3.log`, 82–91s/lần; lần chạy trước VM thay 0/0 do DB chết, không tính).
  - day58 **19/19** ×3, day59voucher **9/9** ×3, day60ratelimit **15/15** ×3, day62reviewqueue **32/32** ×3.
  - quality **54/54** ×3 (log `p3-quality-r7/8/9.log`, 98s/lần).
  - shop **31/31** ×3 liên tiếp trên code cuối (log `p3-shop-r5/6/7.log`; lần 4 rớt 1 check console flake "Connection closed" — xem dưới).
- **Lỗi thật tìm thấy khi chạy (đã sửa đúng nguyên nhân, không sửa test để cho qua):**
  - admin undo: chờ `/Hoàn tác|đã hoàn tác/i` là chờ sai — nút "Hoàn tác lô" trên trang cũng khớp nên qua ngay trước khi action chạy xong → nav sang hàng chờ khi lô A chưa xóa xong, hết giờ chờ "SP lô A biến khỏi hàng chờ" (lần 1–2: 32 PASS/1 FAIL). **Sửa:** chờ đúng thông báo kết quả `Đã hoàn tác: xóa …` (timeout 30s), cả lô C và lô A.
  - admin hotline: lúc thay sleep bằng waitFor đã làm mất dòng `const savedHotline = ...` → `ReferenceError: savedHotline is not defined` (lần 3: 37 PASS/1 FAIL). **Sửa:** thêm lại dòng đọc giá trị sau waitFor.
  - shop sort: `ctx.waitUrl("sx=gia-tang")` không bao giờ đúng — `waitUrl` chỉ kiểm `location.pathname`, còn `sx=` là query param (lần 1–2 rớt). **Sửa:** chờ `location.href.includes('sx=gia-tang')`.
  - quality LCP: `performance.getEntriesByType('largest-contentful-paint')` trả [] ở Chrome headless này (lần 1 rớt). **Chứng minh bằng probe trực tiếp** trên Chrome đang chạy: trang `/` đã tải xong, `window.__lcp.ms` vẫn null VÀ timeline rỗng — LCP không ghi được ở đây dù observer đã arm. **Sửa:** chờ nội dung hiện (`innerText.length > 100`); vòng ổn định CLS phía dưới mới là điều kiện lắng thực sự (và vòng đó cũng sửa: đọc `window.__cls` thay vì `getEntriesByType('layout-shift').length` vốn luôn 0 nên thoát ngay).
  - quality no-JS: `document.body` null ngay sau navigate → `evaljs` ném TypeError, catch ngoài đánh FAIL ngay (lần 1 rớt `/`). **Sửa:** đọc có guard `document.body ? ... : ''` + nuốt lỗi từng vòng poll.
  - shop lần 4 (sau khi code đã đúng): rớt duy nhất check console cuối — `console.error: Error: Connection closed` — 30/31, mọi check chức năng đều xanh; lần 3 và lần 5–7 đều 31/31 trên cùng code. **Kết luận: flake console, không phải lỗi code** (không sửa gì thêm; chuỗi 3 lần liên tiếp xanh r5+r6+r7 đã đủ).

### P4. Diễn tập runbook nhập SP trên DB local — ĐẠT (chỉ tài liệu + SP test, không chạm live)

- Diễn tập bằng script tạm `.pi-tmp/p4-drill-64.mts` (đã xóa sau khi xong; log `~/workspace/day64-shots/p4-drill.log`): baseline 21/3/4 → nhập lô test P4-DRILL-64 (2 SP) → kiểm → duyệt lẻ → hoàn tác → dọn về baseline. **Kết quả: ALL PASS, exit 0.**
  - §1 (chiều âm): cả 2 mục vẫn chặn (`activationBlocked=true`, `bulkApproveBlocked=true`); kích hoạt SP import ném `ImportGateError`.
  - §2: sao lưu thủ công qua lib xong, byteSize **13.973**, header products=21, migration `20261206082924_voucher_redemption_refund`. `getLastAutoBackupAt` null trước VÀ sau sao lưu thủ công.
  - §3: `runImportChunk` processed=2 created=2 errors=0; cả 2 SP `isActive=false`, `needsReview=true`, source=`import`.
  - §4: tổng SP 21→23, số đang bán giữ nguyên 21.
  - §5 (chiều chặn): duyệt kèm hiện 1 SP bị chặn; duyệt lẻ (không hiện) được, SP vẫn ẩn; bật hiện bị chặn.
  - §6: undo xóa 1 SP còn chờ duyệt, giữ 1 SP đã duyệt (vẫn ẩn, lý do "đã duyệt").
  - Dọn xong DB về baseline 21/3/4, admin_sessions 0.
- **Hai lần chạy đầu rớt do script diễn tập sai (không phải runbook):** lần 1 `raw={}` nên ánh xạ cột rỗng → hàng lỗi hết (created=0); lần 2 thiếu `categoryMapping` → lỗi "chưa ánh xạ danh mục Hoa Tươi". Đã sửa script (raw = bản ghi CSV gốc; ánh xạ danh mục như bước 2 wizard) + dọn lô 19/20 trước khi chạy lại.
- **Kiểm UI bổ sung (server standalone cổng 3450, phiên admin mint tạm, đã xóa sau):** trang `/admin/products?source=review` trả 200, banner `import-gate-banner` hiện đủ 2 mục chặn (`import-gate-blocker-edengift-image-rights`, `import-gate-blocker-edengift-promo-price`); `/api/health` `{"ok":true}`; `/api/health/backup` `{"ok":false}` — khớp với phát hiện §2.3 dưới đây.
- **Runbook đã sửa theo diễn tập (`docs/runbook-nhap-sp-live.md`):**
  - **§2.3 cũ SAI — đã sửa:** `/api/health/backup` chỉ phản ánh sao lưu **tự động** gần nhất <36h (mốc `backup.lastAutoSuccessAt`, chỉ cron ngày ghi); sao lưu thủ công KHÔNG đổi mốc đó. Diễn tập chứng minh: sau backup thủ công byteSize 13.973, endpoint vẫn `{"ok":false}`. Nay kiểm bản thủ công bằng byteSize > 0 + số SP trong header khớp số live; endpoint chỉ để biết cron auto còn chạy không.
  - §2.2 (mơ hồ — đã sửa): byteSize là kích thước file vừa tải về; trang Sao lưu không hiện số này.
  - §4 (mơ hồ — đã sửa): `/api/health` chỉ trả `{ok, commit}`, không có số SP — đếm ở `/admin/products` (lọc "Đang bán").
  - §1.2 (mơ hồ — đã sửa): nút duyệt hàng loạt + ô "Đồng thời Hiện" chỉ render khi hàng chờ có SP (hàng trống thì thanh hàng loạt không hiện).
  - **Giới hạn diễn tập (ghi vào runbook):** §1 chiều dương (banner biến mất) + §5 (hiện bán) KHÔNG diễn tập được khi hàng rào còn đóng; diễn tập đầy đủ chỉ làm được sau khi Henry quyết mở hàng rào.

### P5. Trang tổng hợp việc đang chờ Henry — ĐẠT (chỉ tài liệu, không code)

- `docs/cho-henry-quyet-dinh.md` — 5 mục, mỗi mục kèm hậu quả nếu chưa quyết: (1) quyền ảnh EdenGift (chặn go-live + chặn mọi kích hoạt SP import); (2) giá khuyến mãi −5% (chặn duyệt hàng loạt); (3) mục A diễn tập khôi phục — **vòng 27** nếu Ngày 64 không làm (chưa chứng minh khôi phục trên bản mã hóa khóa mới; bản cũ khóa cũ chưa xóa được); (4) CSV Ngày 54 (chặn CSV 2 cột + P1.3); (5) xoay khóa trước go-live (cả 3 khóa đã lộ qua chat). Không code gì cho các mục này; trang do team chuẩn bị, Pi Em trình Henry sau.

### B. Các mục khác chưa kiểm

- **Mục A (diễn tập khôi phục): TẠM HOÃN theo Henry 06/12 ~20:24 — vòng 27** — chặn go-live, lập chỉ mục và chuyển khoản. Nay đã có P4 theo dõi trong admin thay vì chỉ ghi trong báo cáo. Khi diễn tập, dùng một bản sao lưu mã hóa bằng khóa mới (tạo sau khi migration P4 lên live), và giữ bản cũ cho đến khi bản mới được xác minh.
- **Khóa:** trước go-live xoay lại một lần nữa, Henry tự đặt, không dán giá trị vào chat. (Cả 3 khóa đã xoay tối 05/12 nhưng đã đi qua chat nên vẫn tính là đã lộ theo chuẩn Claude.)
- **CSV thêm 2 cột — CHƯA CODE, chờ Henry kiểm xong CSV Ngày 54 (P1.3):** khảo sát + đặc tả đã có trong `~/workspace/day60-shots/p4-dac-ta-huy-don-csv.md` (§B1); Henry đã đồng ý theo khuyến nghị của Claude (thêm 2 cột ở cuối) nhưng Claude nói rõ đợi sau khi kiểm CSV Ngày 54.
- **TRUSTED_PROXY_HOPS = 1 đúng cho Vercel — CHƯA KIỂM:** chỉ là suy luận từ tài liệu Vercel, chưa kiểm trên live. KHÔNG kiểm bằng cách gửi XFF giả lên live, vì làm vậy ghi vào `rate_limit_events` live, vi phạm quy tắc không ghi thử.
- **Giới hạn kiểm Ngày 64:** kiểm nhập thật chỉ chạy trên DB local (localhost) theo đặc tả; chưa nhập gì lên live. Diễn tập P4 dùng SP test `P4 Drill 1/2` (đã xóa sạch sau khi xong).
- **V1.1 LIVE + V1.2–V1.9 LIVE** với token thật: chưa chạy.

## §6. Mức kiểm tối thiểu — battery đầy đủ (điều phối viên chạy, 07/12)

- **Lần 1 (05:51:57–06:04:52 giờ VN): EXIT=0** — unit **869/869** (fail 0; +1 so với 868 của Ngày 63: test ghim P2 mới), test-db **361/361** (fail 0, "✖ failing tests:" = 0; +1 so với 360: test hoàn tác P0 mới), og-image **18/18**, e2e **257/257**, 418/Hydration **0**, test-security TẤT CẢ ĐẠT. Các bước verify đều PASS: typecheck, lint, test-registration, test-isactive-writes (mới), unit, og-image, build, test-db, test-security. Log `pi-battery64-run1.log`, per-step `run-2026-12-07_05-51-57`.
- **E2E lần 1 (giống nhau):** shop 31, checkout 16, day58 19, day59voucher 9, day60ratelimit 15, day61edengift 14, day62reviewqueue 32, admin 54, totp 13, quality 54 — tổng **257 PASS, 0 FAIL**.
- **Lần 2 (06:05:08–06:17:20 giờ VN): EXIT=0** — unit **869/869** (fail 0), test-db **361/361** (fail 0, "✖ failing tests:" = 0), og-image **18/18**, e2e **257/257**, 418/Hydration **0**, test-security TẤT CẢ ĐẠT. Log `pi-battery64-run2.log`, per-step `run-2026-12-07_06-05-08`.
- **Chuỗi 2 lần liên tiếp EXIT=0 trên cây cuối: lần 1 + lần 2.**
- **So với mốc:** unit 869 ≥ 868 ✓; test-db 361 ≥ 360 ✓; e2e 257 ≥ 257 ✓ (không thêm check e2e mới Ngày 64 — chỉ thay sleep bằng chờ có điều kiện); og-image 18 ✓; test:head 6+2 ✓; battery 2 lần liên tiếp EXIT=0 ✓.
- **test:head:** server 3443 khởi lại bằng `bash scripts/start-standalone.sh 3443` (home 200), **EXIT=0, 6 PASS + 2 SKIP** (category-child + news-detail 404 volatile, như Ngày 61/62/63). Log `pi-test-head64.log`.

## §8. Đếm file Ngày 64 + kết luận

- `git diff 19827c1 --stat` (trên branch `day64-work`, đã commit 6 commit P0–P5; chưa tính báo cáo này): **16 file, +450 / −80** (không tính `.github/workflows/ci.yml` — file local-only, KHÔNG đưa vào commit). Commit: `e01b691` (P0), `ab1bbff` (P1), `2f36fde` (P2), `f1f6834` (P3), `ba99906` (P4), `efa1b3a` (P5).
- **Kết luận: Ngày 64 ĐẠT ở P0 (đã xác minh), P1, P2, P3, P4, P5.** Không phát hiện đường lọt isActive ở luồng thường (P1); hàng rào hoãn đã ghim chống gỡ lén (P2); 76 điểm sleep() đã quét, 9 suite đều 3 lần liên tiếp xanh (P3); runbook đã diễn tập trên DB local và sửa 4 chỗ sai/mơ hồ + ghi giới hạn (P4); trang chờ Henry đã sẵn (P5). **Đề xuất giữ tag v1.0-rc25** (Pi Em quyết ở §10) vì KHÔNG đổi code production — chỉ đổi test + tài liệu.
- Báo cáo này: 125 dòng, sha256 a9a73b4cc3e7a2a259564dd70d3d1f6cd01c74f27aa78ffa2835caace4aac527 (tại commit 39888aa — §10 của Pi Em; commit này chỉ thay sha256 + số dòng, nội dung không đổi).

## §10. Kiểm độc lập của Pi Em (07/12 ~06:18–06:35 giờ VN)

- **VM:** uptime 1:33 lúc kiểm, Postgres online (VM đã bị thay 1 lần trong ca team, rebuild PASS, baseline 21/3/4).
- **Battery của Pi Em (log `~/workspace/day64-pi-shots/pi-verify-full64-main.log`, 06:18–06:30): EXIT=0** — unit **869/869**, test-db **361/361** ("✖ failing tests:" = 0), og-image **18/18**, e2e **257/257**, 418/Hydration **0**, test-security TẤT CẢ ĐẠT. Khớp đúng số của team (lần 1 + lần 2). Per-step `run-2026-12-07_06-18-11`.
- **test:head của Pi Em (log `pi-test-head64.log`): EXIT=0, 6 PASS + 2 SKIP** (server 3443 khởi lại bằng `scripts/start-standalone.sh 3443`, PID 55783, home 200).
- **P0 — đã xác minh lại:** `rc25^{commit}` = `19827c1` = origin/main; `git diff 96ca9f1 19827c1` rỗng theo báo cáo team (cây battery Ngày 63 = cây đã đẩy, chỉ khác commit điền sha256 + số dòng). Test-db hoàn tác lô đã duyệt + đã hiện đã bổ sung (chạy lẻ 19/19 PASS theo báo cáo team). Giải thích 257−246=11: admin 50→54 (+4), day62reviewqueue 25→32 (+7).
- **P1 — Pi Em kiểm lại phán quyết về restore:** `restore.ts` ghi `isActive` bằng `createMany` với dữ liệu nguyên văn trong file sao lưu, chỉ chạy qua CLI drill vào DB tạm trống rồi xóa; sao lưu live hiện không chứa SP import nào đang hiện (chưa nhập EdenGift lên live lần nào). Đồng ý đây KHÔNG phải đường lọt tới được live — không sửa. Lưu ý: nếu sau này một bản sao lưu chứa SP import đã hiện (chỉ có sau khi Henry quyết xong mục 1+2), restore sẽ khôi phục đúng trạng thái đó — đó là hành vi đúng, không phải lọt hàng rào.
- **P5 — Pi Em sửa 1 chỗ sai trước khi trình Henry:** mục 4 (CSV Ngày 54) ghi sai 3 câu hỏi kiểm — đã sửa theo đúng `pi-phone-check54.md`: (a) thấy dấu `'` ở đầu ô SĐT không; (b) số 0 đầu dòng 4 còn không; (c) ô `=2+5+cmd` hiện nguyên văn hay chạy thành công thức. Sửa này đi kèm commit §10.
- **Ghi chú battery team:** lần 1 + lần 2 đều EXIT=0 trên cây cuối (không có lần rớt nào trong ca này); 1 lần VM thay giữa chừng (totp 3× bị gián đoạn, lần đó 0/0 không tính).
- **Diff Ngày 64 (trước commit §10):** `git diff 19827c1 --stat` trên branch `day64-work`: 17 file, +566/−80 (gồm báo cáo 114 dòng + sửa mục 4 trang P5 của Pi Em; không tính `.github/workflows/ci.yml` untracked — token thiếu scope workflow, không đưa vào commit). Commit §10 này chỉ sửa báo cáo (điền §10) + sửa mục 4 trang P5.
- **QUYẾT ĐỊNH: Ngày 64 ĐÓNG, GIỮ tag v1.0-rc25 (không gắn rc26).** KHÔNG đổi code production (P1 không phát hiện đường lọt) — chỉ đổi test + tài liệu. Mọi cổng xanh (unit 869 ≥ 868, test-db 361 ≥ 360, e2e 257 ≥ 257, og 18, head 6+2, battery team 2 lần liên tiếp EXIT=0 + battery Pi Em EXIT=0). Đẩy lên main, không tag mới.
- sha256 của báo cáo này: (điền sau khi commit §10 — xem log đẩy).
