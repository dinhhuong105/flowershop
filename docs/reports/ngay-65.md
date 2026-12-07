# Báo cáo Ngày 65 — Mở rộng scanner isActive + điều tra flake console shop + kiểm TRUSTED_PROXY_HOPS + drill chiều dương + trang chờ Henry — (Pi Em quyết định tag sau kiểm độc lập)

## Trạng thái A — TẠM HOÃN theo quyết định của Henry (06/12 ~20:24 giờ VN), đã có P4 theo dõi trong admin

- **Mục A (diễn tập khôi phục từ bản live đầu tiên) TẠM HOÃN** theo quyết định của Henry 06/12 ~20:24. Mục A là mục đầu tiên trong "Mục đang hoãn" trên `/admin` (Ngày 61 P4), ghi rõ hoãn từ 05/12, chặn go-live/lập chỉ mục/chuyển khoản, điều kiện làm lại. Mục A vẫn là điều kiện chặn mọi quyết định go-live (theo verdict Ngày 36) — hoãn không có nghĩa là bỏ.
- Vòng chưa kiểm của mục A: **28** (Ngày 35–65). Khi Henry quay lại: tải bản sao lưu MỚI (mã hóa bằng khóa sao lưu MỚI — bản cron mới nhất, tạo sau khi migration P4 lên live) + đọc 3 số live cùng thời điểm + đồng ý rõ chạy trên VM của Pi Em.

## §0. Khảo sát (07/12 ~06:37 giờ VN, ca làm việc 06/12 23:41 → 07/12 07:33)

- Nguồn: verdict Claude chat `98cdd0b8-cbda-4db2-b95b-2feccdc2e457`, ~06:37 giờ VN 07/12/2026 (Ngày 64 ĐÓNG, giữ tag v1.0-rc25, kèm điều kiện kiểm đã ghi vào đặc tả); đặc tả `~/workspace/ngay-65-dac-ta.md` (đã đọc nguyên văn trước khi làm).
- **Ngày 64 ĐÓNG HẲN, giữ tag v1.0-rc25** (điều kiện đóng đã xác minh: tag rc25 → `19827c1` = HEAD = origin/main; battery Pi Em EXIT=0 cùng số team).
- Branch làm việc `day65-work`, base `622210b` (tag v1.0-rc25). **KHÔNG ĐẨY trong ca này** — Pi Em kiểm độc lập (§10) rồi mới đẩy.
- **Thứ tự thực tế: P0 → P1 → P2 → P3 → P4 → P5** (đúng đặc tả).
- **VM bị thay 1 lần trong ca:** ~23:49 giờ VN 06/12, ngay sau khi vòng lặp shop 10× xong (uptime 0 phút, Postgres down, `pg_lsclusters` không còn) — rebuild NGAY theo quy tắc đứng (`~/workspace/day65-shots/pi-rebuild-vm65.log`, PASS, baseline 21/3/4, allowIndexing=false), rồi làm tiếp P2 (sửa + kiểm 3×) và battery.
- Điều kiện tag (đề xuất, Pi Em quyết ở §10): **giữ rc25** — chỉ đổi test + tài liệu + scripts, KHÔNG đổi code production (P1 không phát hiện đường lọt, xem dưới); mốc số test: unit ≥ 869, test-db ≥ 361, e2e ≥ 257 cộng test mới, og-image 18, test:head 6+2, battery 2 lần liên tiếp EXIT=0. Tag rc26 chỉ gắn nếu P1 phát hiện đường lọt và phải sửa code production — đã xác nhận KHÔNG có.
- Quy tắc giữ nguyên: không ghi thử vào DB live hay Blob Production; 2FA và email vẫn TẮT; số test không giảm ở cổng nào; mọi kết luận test-db đọc CẢ phần "✖ failing tests:" VÀ exit code; mỗi lần chạy dùng tên log DUY NHẤT trong `~/workspace/day65-shots/`, không ghi đè; mỗi lần chạy battery kèm kiểm cổng 3443 và Postgres trước.

## ĐÃ KIỂM (có bằng chứng — log đọc trực tiếp, không tin miệng)

### P0. Kiểm đóng Ngày 64 — ĐÃ XÁC MINH

- `git rev-parse 'v1.0-rc25^{commit}'` = `19827c1` = origin/main lúc bắt đầu ca; HEAD = `622210b`. Khớp đúng kết quả Pi Em kiểm lúc ~06:35 07/12 (live đã lên đúng bản Ngày 64, smoke 22/22).
- `git diff --name-status 19827c1..622210b` (điều kiện kiểm kèm theo của verdict Ngày 64 — liệt kê đủ, không chỉ đếm số):

  ```text
  A  docs/cho-henry-quyet-dinh.md
  A  docs/reports/ngay-64.md
  M  docs/runbook-nhap-sp-live.md
  M  e2e/admin.e2e.mjs
  M  e2e/checkout.e2e.mjs
  M  e2e/day58.e2e.mjs
  M  e2e/day59-voucher-form.e2e.mjs
  M  e2e/day60-voucher-ratelimit.e2e.mjs
  M  e2e/day62-review-queue.e2e.mjs
  M  e2e/quality.e2e.mjs
  M  e2e/shop.e2e.mjs
  M  e2e/totp.e2e.mjs
  M  package.json
  A  scripts/check-isactive-writes.mjs
  M  scripts/verify.sh
  M  src/lib/admin/import-batches.db.test.ts
  M  src/lib/admin/import-gates.test.ts
  ```

- **17 file, +577/−80 — toàn bộ là test (`*.test.*`), tài liệu (`docs/`), `e2e/`, `scripts/`, `package.json`; không file `src/` nào ngoài 2 file `*.test.*`.** Không có file lạ.

### P1. Mở rộng scanner isActive — ĐẠT, KHÔNG phát hiện đường lọt

- **Scanner `scripts/check-isactive-writes.mjs` mở rộng từ 1 lên 6 mẫu** (commit `aee0dd1`): direct-write (mẫu cũ), raw-sql-write (`$executeRaw`/`$queryRaw` có Product), product-upsert (`product.upsert`), product-createmany (`createMany` trên product), nested-products-write (ghi lồng `products: {` trong lời gọi category), data-variable (`data:` là biến không phải literal ở ngoài allowlist).
- **Red-first từng mẫu, có thật:** 5 file giả, mỗi cái FAIL exit 1 đúng mẫu của nó (log `pi-p1-{raw,upsert,createmany,nested,datavar}-red65.log`); xóa file giả → PASS exit 0 (log `pi-p1-green65.log`).
- **Quét lại toàn `src/`: PASS, 331 file, chỉ 2 file allowlist** (`products.ts`, `import-batches.ts` — kèm lý do trong script).
- **`restore.ts` KHÔNG bị mẫu mới bắt** (chỉ SELECT qua `$queryRaw`, `createMany` generic qua delegates) → không thêm allowlist, không sửa code. Phán quyết Ngày 64 về restore vẫn đứng: không phải đường lọt tới được live.
- **Kết luận P1: KHÔNG đổi code production** — đây là cơ sở đề xuất giữ tag rc25.

### P2. Điều tra flake console shop ("Connection closed") — ĐẠT, allowlist chính xác

- **Chạy suite shop 10 lần liên tiếp** (06/12 23:41–23:48, `E2E_SKIP_BUILD=1`, log `pi-p2-shop10x.log`): **10/10 lần 31/31 PASS, 0 lần xuất hiện "Connection closed"** (mỗi lần 42–50s). Flake KHÔNG tái hiện trong 10 lần này (tỷ lệ lịch sử: 2 lần trong các log `e2e/shots` ngày 06/12 + 1/7 lần chạy P3 Ngày 64).
- **Nguyên nhân đã xác định bằng đọc code** (ghi `~/workspace/day65-shots/pi-p2-flake65.md`): chunk Next.js `1255-b84741b894bb9354.js`, hàm `ed` của React Flight parser — stream RSC kết thúc trước dấu đóng đúng → `Error("Connection closed.")` khi một navigation hủy RSC stream đang chảy (client nav duy nhất của suite là submit form sắp xếp `#sx`, cộng Link prefetch nền). Trong `src/` không có chuỗi "Connection closed"; không có EventSource/WebSocket trong `src/`; gợi ý tìm kiếm dùng `fetch` + AbortController (cho AbortError, không phải nguồn này).
- **Kết luận: allowlist CHÍNH XÁC, không nuốt lỗi chung chung** (commit `879cdc6`, chỉ sửa `e2e/shop.e2e.mjs` — file test): check console cuối suite chỉ lọc đúng chuỗi `Connection closed` (parser reject khi navigation hủy stream đang chảy — hành vi đúng thiết kế của App Router, không phải lỗi app), và mục `[global-error]` CHỈ khi nó đi kèm cùng sự cố (trong cùng lần drain cũng có "Connection closed" — lần 2 trong lịch sử cho thấy boundary bắt chính lỗi flight này). `[global-error]` đứng một mình vẫn FAIL; mọi console.error khác vẫn FAIL. Không sửa nguyên nhân gốc vì parser là code React/Next.js.
- **Logic lọc kiểm bằng 4 case mô phỏng:** (1) chỉ flight → lọc hết, PASS; (2) flight + global-error → lọc hết, PASS; (3) global-error một mình → giữ lại, FAIL; (4) lỗi khác → giữ lại, FAIL.
- **Xác minh sau sửa: shop 3 lần liên tiếp 31/31 PASS** (log `pi-p2-shop-allowlist-3x.log`, 06/12 23:54–23:55, sau rebuild VM).

### P3. Kiểm TRUSTED_PROXY_HOPS — CHƯA KIỂM, lý do ghi rõ (không suy diễn thêm)

- Không có Vercel preview deployment (branch dayXX không bao giờ đẩy); Vercel connector trên VM KHÔNG nối (`vercel status` → `not_connected`, không có `~/.vercel`, không có `VERCEL_TOKEN` — tài khoản Vercel của Henry chỉ truy cập qua trình duyệt + mã email); không có route chẩn đoán chỉ-đọc nào trả về x-forwarded-for trong repo.
- **Không gửi XFF giả lên live** (đúng đặc tả — làm vậy ghi vào `rate_limit_events` live).
- `TRUSTED_PROXY_HOPS=1` vẫn chỉ là suy luận từ tài liệu Vercel. Ghi chi tiết trong `~/workspace/day65-shots/pi-p3-trusted-proxy-hops65.md`.

### P4. Drill chiều dương runbook — ĐẠT (chỉ fixture test, không chạm live)

- **Test drill chiều dương mới `src/lib/admin/import-gates-positive.db.test.ts` — 5/5 PASS** (log `pi-p4-drill65.log`, commit `6332538`): giả lập cổng mở bằng cách gỡ tạm 2 mục chặn khỏi mảng `DEFERRED_ITEMS` đã import trong tiến trình test rồi khôi phục đúng vị trí trong `after()` (không sửa file `deferred-items.ts`); drill §1 tầng lib (gates mở) + §5a (duyệt hàng loạt kèm hiện 2 SP) + §5b (bật hiện lẻ + hàng loạt) qua lib thật.
- **Giới hạn ghi rõ:** chiều dương tầng GIAO DIỆN (§1: banner biến mất) KHÔNG diễn tập được bằng cách này (server chạy tiến trình riêng) — ghi làm đề xuất ở cuối file test (luồn tham số `items?` qua các hàm lib + page admin; đặc tả cấm thêm vào code production).
- **Phát hiện thêm khi kiểm đăng ký test:** `scripts/check-test-registration.mjs` crash ENOENT ở `e2e/.chrome-profile/SingletonCookie` khi Chrome đang chạy song song — đã sửa (bỏ qua `.chrome-profile` + try/catch `statSync`), red log `pi-p4-registration-red65.log` (exit 1) → green `pi-p4-registration-green65.log` (PASS, **130 file test đã đăng ký**). File test mới đã đăng ký vào `scripts.test:db` trong `package.json`.

### P5. Trang tổng hợp việc đang chờ Henry — ĐẠT (chỉ tài liệu, không code)

- `docs/cho-henry-quyet-dinh.md` cập nhật ngày Ngày 65 (commit `6ec45dd`): mục A thành **vòng 28** (Ngày 35–65). 5 mục còn lại không đổi nội dung: (1) quyền ảnh EdenGift (chặn go-live + chặn mọi kích hoạt SP import); (2) giá khuyến mãi −5% (chặn duyệt hàng loạt); (3) mục A diễn tập khôi phục — **vòng 28**; (4) CSV Ngày 54 (chặn CSV 2 cột + P1.3); (5) xoay khóa trước go-live (cả 3 khóa đã lộ qua chat).

### B. Các mục khác chưa kiểm

- **Mục A (diễn tập khôi phục): TẠM HOÃN theo Henry 06/12 ~20:24 — vòng 28** — chặn go-live, lập chỉ mục và chuyển khoản. Nay đã có P4 theo dõi trong admin thay vì chỉ ghi trong báo cáo. Khi diễn tập, dùng một bản sao lưu mã hóa bằng khóa mới (tạo sau khi migration P4 lên live), và giữ bản cũ cho đến khi bản mới được xác minh.
- **Khóa:** trước go-live xoay lại một lần nữa, Henry tự đặt, không dán giá trị vào chat. (Cả 3 khóa đã xoay tối 05/12 nhưng đã đi qua chat nên vẫn tính là đã lộ theo chuẩn Claude.)
- **CSV thêm 2 cột — CHƯA CODE, chờ Henry kiểm xong CSV Ngày 54 (P1.3):** khảo sát + đặc tả đã có trong `~/workspace/day60-shots/p4-dac-ta-huy-don-csv.md` (§B1); Henry đã đồng ý theo khuyến nghị của Claude (thêm 2 cột ở cuối) nhưng Claude nói rõ đợi sau khi kiểm CSV Ngày 54.
- **TRUSTED_PROXY_HOPS = 1 đúng cho Vercel — CHƯA KIỂM:** chỉ là suy luận từ tài liệu Vercel, chưa kiểm trên live (xem P3 trên). KHÔNG kiểm bằng cách gửi XFF giả lên live, vì làm vậy ghi vào `rate_limit_events` live, vi phạm quy tắc không ghi thử.
- **Giới hạn kiểm Ngày 65:** kiểm nhập thật chỉ chạy trên DB local (localhost) theo đặc tả; chưa nhập gì lên live. Drill P4 dùng SP test trong fixture (đã dọn sạch sau khi xong, DB về baseline).
- **V1.1 LIVE + V1.2–V1.9 LIVE** với token thật: chưa chạy.

## §6. Mức kiểm tối thiểu — battery đầy đủ (điều phối viên chạy, 07/12)

- **Lần 1 (06:57:39–07:15:23 giờ VN): EXIT=0** — unit **869/869** (fail 0), test-db **366/366** (fail 0, "✖ failing tests:" = 0; +5 so với 361 của Ngày 64: test drill chiều dương P4 mới), og-image **18/18**, e2e **257/257**, 418/Hydration **0**, test-security **23 PASS, 0 FAIL**. Các bước verify đều PASS: typecheck, lint, test-registration, test-isactive-writes, unit, og-image, build, test-db, test-security. Log `pi-battery65-run1.log`, per-step `run-2026-12-07_06-57-39`.
- **E2E lần 1 (giống nhau cả hai lần):** shop 31, checkout 16, day58 19, day59voucher 9, day60ratelimit 15, day61edengift 14, day62reviewqueue 32, admin 54, totp 13, quality 54 — tổng **257 PASS, 0 FAIL**.
- **Lần 2 (07:16:41–07:32:45 giờ VN): EXIT=0** — unit **869/869** (fail 0), test-db **366/366** (fail 0, "✖ failing tests:" = 0), og-image **18/18**, e2e **257/257**, 418/Hydration **0**, test-security **23 PASS, 0 FAIL**. Log `pi-battery65-run2.log`, per-step `run-2026-12-07_07-16-41`.
- **Chuỗi 2 lần liên tiếp EXIT=0 trên cây cuối: lần 1 + lần 2.**
- **So với mốc:** unit 869 ≥ 869 ✓; test-db 366 ≥ 361 ✓; e2e 257 ≥ 257 ✓ (không thêm check e2e mới Ngày 65 — chỉ đổi check console cuối suite shop); og-image 18 ✓; test:head 6+2 ✓; battery 2 lần liên tiếp EXIT=0 ✓.
- **test:head:** server 3443 khởi lại bằng `bash scripts/start-standalone.sh 3443` (home 200), **EXIT=0, 6 PASS + 2 SKIP** (category-child + news-detail 404 volatile, như Ngày 61–64; server đã dừng sau khi xong, cổng 3443 trống). Log `pi-test-head65.log`.

## §8. Đếm file Ngày 65 + kết luận

- `git diff 622210b --stat` (trên branch `day65-work`, đã commit 4 commit P1/P2/P4/P5; chưa tính báo cáo này): **6 file, +336 / −28** (không tính `.github/workflows/ci.yml` — file local-only, KHÔNG đưa vào commit). Commit: `aee0dd1` (P1), `6332538` (P4), `6ec45dd` (P5), `879cdc6` (P2).
- **Kết luận: Ngày 65 ĐẠT ở P0 (đã xác minh), P1, P2, P3 (chưa kiểm, có lý do), P4, P5.** Không phát hiện đường lọt isActive ở luồng thường (P1, 6 mẫu, red-first từng mẫu); flake console shop đã xác định nguyên nhân là React Flight parser và được allowlist chính xác có lý do (P2, 10× 31/31 + 3× 31/31 sau sửa); TRUSTED_PROXY_HOPS chưa kiểm được vì không có preview (P3, không suy diễn); drill chiều dương 5/5 PASS qua fixture test (P4); trang chờ Henry đã cập nhật vòng 28 (P5). **Đề xuất giữ tag v1.0-rc25** (Pi Em quyết ở §10) vì KHÔNG đổi code production — chỉ đổi test + tài liệu + scripts.
- Báo cáo này: 103 dòng, sha256 (điền sau khi commit §10 — xem log đẩy).

## §10. Kiểm độc lập của Pi Em
