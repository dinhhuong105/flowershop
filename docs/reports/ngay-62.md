# Báo cáo Ngày 62 — Hàng đợi duyệt sản phẩm import + gỡ mục chặn không cần Henry — (Pi Em quyết định tag sau kiểm độc lập)

## Trạng thái A — TẠM HOÃN theo quyết định của Henry (06/12 ~20:24 giờ VN), đã có P4 theo dõi trong admin

- **Mục A (diễn tập khôi phục từ bản live đầu tiên) TẠM HOÃN** theo quyết định của Henry 06/12 ~20:24. Mục A là mục đầu tiên trong "Mục đang hoãn" trên `/admin` (Ngày 61 P4), ghi rõ hoãn từ 05/12, chặn go-live/lập chỉ mục/chuyển khoản, điều kiện làm lại. Mục A vẫn là điều kiện chặn mọi quyết định go-live (theo verdict Ngày 36) — hoãn không có nghĩa là bỏ.
- Vòng chưa kiểm của mục A: **25** (Ngày 35–62). Khi Henry quay lại: tải bản sao lưu MỚI (mã hóa bằng khóa sao lưu MỚI — bản cron mới nhất, tạo sau khi migration P4 lên live) + đọc 3 số live cùng thời điểm + đồng ý rõ chạy trên VM của Pi Em.

## §0. Khảo sát (06/12 ~23:45–07/12 giờ VN)

- Nguồn: verdict Claude chat `d1a82fb4-244c-4afc-87bb-e2ed528c609d`, ~23:43 giờ VN 06/12/2026 (Ngày 61 ĐÓNG, giữ tag v1.0-rc23, kèm điều kiện kiểm nhanh ở đầu Ngày 62); đặc tả `~/workspace/ngay-62-dac-ta.md`.
- **Ngày 61 ĐÓNG HẲN, giữ tag v1.0-rc23** (điều kiện đóng đã xác minh: `git diff 805c3a8 0986c29 --stat` chỉ chạm `docs/reports/ngay-61.md`, 10 insertions / 1 deletion — không có file code nào khác, tag rc23 đã được battery bao phủ).
- Branch làm việc `day62-work`, base `0986c29` (tag v1.0-rc23). **KHÔNG ĐẨY trong ca này** — Pi Em kiểm độc lập (§10) rồi mới đẩy.
- **Thứ tự thực tế: P0 → P1 → P3 → P2.** P3 nhỏ làm trước, P2 là chức năng chính làm sau.
- **VM bị thay 1 lần trong ca:** lúc bắt đầu (~23:45, uptime 35 phút, Postgres down) — rebuild NGAY theo quy tắc đứng, PASS (`~/workspace/day62-shots/pi-rebuild-vm62.log`, tự kiểm 9/9, baseline 21/3/4, allowIndexing=false).
- Điều kiện tag mới (đề xuất, Pi Em quyết ở §10): có đổi code + mọi cổng xanh + unit ≥ 851, test-db ≥ 347, e2e ≥ 221 cộng test mới, og-image 18, test:head 6+2. V1 LIVE chưa kiểm (chờ Henry) không chặn tag.
- Quy tắc giữ nguyên: không ghi thử vào DB live hay Blob Production; 2FA và email vẫn TẮT; số test không giảm ở cổng nào; chỉ gắn tag mới khi có đổi code và mọi cổng xanh; mọi kết luận test-db đọc CẢ phần "✖ failing tests:" VÀ exit code; mỗi lần chạy dùng tên log DUY NHẤT trong `~/workspace/day62-shots/`, không ghi đè.

## ĐÃ KIỂM (có bằng chứng — log đọc trực tiếp, không tin miệng)

### P0. Kiểm đóng Ngày 61 — ĐÃ XÁC MINH (quan sát trực tiếp, không còn là suy luận)

- **Diff đóng Ngày 61 (tự kiểm lại trong ca, 06/12 ~23:45):** `git diff 805c3a8..0986c29 --stat` = chỉ `docs/reports/ngay-61.md`, 10 insertions / 1 deletion, KHÔNG có file code nào khác. Khớp đúng kết quả Pi Em kiểm lúc 23:43. Cây code tại `0986c29` giống hệt cây code tại `805c3a8` mà battery đã chạy → tag rc23 đã được battery bao phủ.
- **Build log trực tiếp (Pi Em lấy qua trình duyệt, 06/12 ~23:45 giờ VN, chỉ đọc; deployment B6ZukQS9G, Production, Ready, build 1m 57s, commit f0c04ce) — ghi nguyên văn:**
  ```
  18:12:09.035  28 migrations found in prisma/migrations
  18:12:12.959  Applying migration `20261206082924_voucher_redemption_refund`
  18:12:14.111  The following migration(s) have been applied:
  18:12:14.111  migrations/
  18:12:14.111    └─ 20261206082924_voucher_redemption_refund/
  18:12:14.111      └─ migration.sql
  ```
  Lưu ý ghi rõ: log ghi "28 migrations found", không phải "1 migration found"; dòng xác nhận là "The following migration(s) have been applied:" kèm danh sách — không có dòng "All migrations have been successfully applied." trong đoạn này. Log đầy đủ: `~/workspace/day62-shots/pi-p0-buildlog62.md`.
- Kết luận P0: **ĐÃ XÁC MINH bằng cả dashboard Vercel (22:13, Build Command override có `prisma migrate deploy`) và build log trực tiếp trên.** Migration P4 đã áp lên live trong lúc deploy f0c04ce — rủi ro Claude nêu ở verdict Ngày 60 đã gỡ hẳn.
- **Sửa mâu thuẫn P0 của báo cáo Ngày 61 (theo yêu cầu verdict):** báo cáo Ngày 61 phần "CHƯA KIỂM" và Kết luận §8 vẫn ghi P0 chưa xác minh trong khi §10 đã sửa thành ĐÃ XÁC MINH; §10 còn một tiêu đề trống bị lặp. Báo cáo Ngày 62 này viết P0 nhất quán là ĐÃ XÁC MINH ngay từ đầu, không để tiêu đề §10 lặp.

### P1. Xác nhận Blob host — ĐẠT (dashboard đã xác minh bởi Pi Em, 07/12 ~01:55 giờ VN)

- Kiểm live với host đã chạy lại trong ca (chỉ GET công khai, log `~/workspace/day62-shots/pi-golive-live62.log`, 06/12 ~23:47): `bash scripts/go-live-check.sh https://flowershop-steel.vercel.app/ --image-host sv2gh55kprjxi3pk.public.blob.vercel-storage.com` → **PASS 7 / FAIL 0, exit 0** (home-og-image PASS: `https://sv2gh55kprjxi3pk.public.blob.vercel-storage.com/uploads/a95a1765c695.jpg (image/jpeg)`).
- **Xác nhận trong Vercel Storage (Pi Em, 07/12 ~01:55 giờ VN, chỉ đọc, task trình duyệt c59074fd):** store duy nhất loại Blob của team ACME là **`flowershop-blob`** (Available, tạo 26/11), hostname đúng **`sv2gh55kprjxi3pk.public.blob.vercel-storage.com`** — bằng chứng: URL blob trong store là `https://sv2gh55kprjxi3pk.public.blob.vercel-storage.com/uploads/e9f28a8e2870.png`, mã store `store_sv2Gh55kPRjXi3PK` khớp phần đầu hostname; store gắn dự án **flowershop** (prefix BLOB, Production + Preview).
- **Đã ghi lệnh `--image-host` đầy đủ vào bước 4 của `docs/go-live-checklist.md`** (commit §10 của Pi Em): `bash scripts/go-live-check.sh https://<tên-miền-chính> --image-host sv2gh55kprjxi3pk.public.blob.vercel-storage.com`, kèm ghi chú xác nhận ngày 07/12 + kết quả live 7/7.
- Bằng chứng phụ: og:image trên live đang trỏ đúng host này từ 03/12; Ngày 46 đã chạy kiểm live với `--image-host` này và đạt 7/7.

### P3. Hai mục hoãn mới trong admin — ĐẠT (làm trước P2)

- Thêm 2 mục vào `DEFERRED_ITEMS` (`src/lib/admin/deferred-items.ts`), mỗi mục chặn go-live, không cần migration:
  - `edengift-image-rights` — "Quyền dùng ảnh và nội dung EdenGift" (ưu tiên cao, hoãn từ 06/12/2026): 179 ảnh import là ảnh của đối thủ; robots.txt 404 và /privacy không cấm crawl chỉ cho thấy không có cấm tường minh, chưa cho thấy được phép dùng lại. Chặn go-live + chặn bật isActive cho bất kỳ SP import nào. Làm lại khi Henry quyết: dùng ảnh tự chụp, xin phép, hoặc chỉ dùng ảnh đã được cho phép.
  - `edengift-promo-price` — "Xác nhận giá khuyến mãi 5% đồng loạt" (ưu tiên cao, hoãn từ 06/12/2026): cả 179 SP đều giảm đúng 5% vì EdenGift đang chạy khuyến mãi; copy nguyên thì shop hiện "-5%" thường trực mà không có chương trình thật. Chặn go-live + chặn duyệt hàng loạt SP import. Làm lại khi Henry xác nhận giữ nguyên -5% hay chỉnh giá trước khi duyệt hàng loạt.
- **Red-first có thật:** test mới chạy trước khi có code → exit 1 (log `pi-p3-unit-red62.log`); **xanh sau sửa: 5/5, exit 0** (log `pi-p3-unit-green62.log`). Trong lúc sửa xanh có 2 lần fail do chính test viết sai regex (`/ảnh EdenGift/` không khớp tiêu đề "Quyền dùng ảnh và nội dung EdenGift"; `/không cấm tường minh/` thiếu chữ "có") — sửa test, không sửa code. Test cũ "mọi mục" tự bao phủ 2 mục mới (id duy nhất, đủ trường, ưu tiên hợp lệ, ngày không ở tương lai).

### P2. Hàng đợi duyệt sản phẩm import — ĐẠT (chức năng chính)

- **Cờ "tên lệch slug" (module mới `src/lib/admin/review-queue.ts`, tái dùng `slugifyName` có sẵn):** tên và slug khác nghĩa thì đánh cờ — ví dụ EdenGift slug `gio-hoa-hong-cam-sang-trong` mà tên là "Kệ Hoa Hồng Cam Sang Trọng" (giỏ ≠ kệ). Slug có hậu tố trùng `-1`/`-2` thì so phần gốc; slug kết thúc bằng số là một phần của tên (vd "Hoa 99") thì không lệch; tên/slug rỗng thì lệch (dữ liệu thiếu, cần xem tay). Chỉ là cờ để Henry sửa tay — **không sửa tên hay slug hàng loạt trong ngày này.**
- **Lọc (mở rộng `listAdminProducts` + `buildAdminProductConditions`, dùng chung cho danh sách và xuất CSV):** tag (đúng 1 tag, `tags @> ARRAY[...]`), khoảng giá theo **giá hiển thị** (salePrice khi hợp lệ `0 < salePrice < price`, không thì price), cờ tên lệch slug (SQL dùng `vi_unaccent` — đã kiểm trực tiếp trên DB local: "Kệ Hoa Hồng Cam Sang Trọng" → `ke-hoa-hong-cam-sang-trong`). Trang `/admin/products` đọc param `tag` / `minPrice` / `maxPrice` / `mismatch` (giá trị lạ → bỏ lọc), giữ param khi phân trang và xuất CSV; dropdown tag lấy từ `listReviewTags()` (tag có thật trong hàng chờ duyệt). Thanh lọc mới chỉ hiện khi `source=review` (ô số `FilterNumberInput` mới, debounce 400 ms như ô tìm kiếm).
- **Hiện link nguồn gốc cạnh ảnh:** hàng có `sourceUrl` hiện link "Xem gốc ↗" (mở tab mới, `data-testid="review-source-link"`) ngay dưới ảnh — cả bảng desktop lẫn thẻ mobile — kèm nhãn "Tên lệch slug" khi cờ bật.
- **Duyệt hàng loạt dùng đúng `approveImportedProducts` (đã có từ Ngày 20 C6, không viết lại):** checkbox từng dòng + "chọn tất cả trên trang", hộp xác nhận hiện số lượng, mặc định không chọn sẵn gì, ô "Đồng thời Hiện" tùy chọn. Không đổi hành vi duyệt.
- **Red-first có thật:**
  - Unit (`src/lib/admin/review-queue.test.ts`, 9 test): chạy trước khi có module → exit 1 (log `pi-p2-unit-red62.log`); **xanh sau sửa: 9/9, exit 0** (log `pi-p2-unit-green62.log`).
  - Test-db (`src/lib/admin/review-queue.db.test.ts`, 7 test): chạy trước khi có `listReviewTags` → exit 1, `listReviewTags is not a function` (log `pi-p2-db-red62.log`); **xanh sau sửa: 7/7, exit 0** (log `pi-p2-db-green62.log`). Nội dung: lọc tag chỉ đúng SP; lọc giá 1.000.000–1.600.000 chỉ SP A (B bán 1,9tr, C bán 750k, D 5tr); lọc tên lệch slug chỉ SP B; hàng trả đủ `tags`/`sourceUrl`/`nameSlugMismatched`; `listReviewTags` đủ 3 tag; duyệt 2 SP được chọn (alsoShow=false) → chỉ 2 SP đó hết chờ duyệt và vẫn ẩn, 2 SP không chọn nguyên vẹn, **đơn tham chiếu tới SP B không đổi** (vẫn 1 dòng, đúng SP, tổng 1.900.000); duyệt alsoShow=true → vừa hết chờ duyệt vừa hiện bán. Dọn sạch trong `after()` (SP + đơn + nhật ký `product:RV62-*`); kiểm sau chạy: DB 21 SP / 3 đơn, 0 chờ duyệt, 0 nhật ký RV62.
  - E2E (suite mới `e2e/day62-review-queue.e2e.mjs`, 25 check, lệnh gieo/dọn mới `seed-review-queue` / `cleanup-review-queue` trong `e2e/lib/e2e-db.ts`): lần 1 **22 PASS, 3 FAIL** (log `pi-e2e-day62-62.log`) — cả 3 fail đều do **dữ liệu test của mình sai, không phải code**: tên seed "E2E Hoa Hồng Sinh Nhật" mà slug "e2e-rv-hoa-hong-sinh-nhat" (thiếu "RV" trong tên nên slug lệch thật) + 1 check so sánh số với chuỗi (`badgeCount === "1"`). Sửa dữ liệu test (tên thêm "RV") + sửa check (`String(badgeCount) === "1"`), **không đổi code production**; lần 2 **25/25 PASS, exit 0** (log `pi-e2e-day62b-62.log`, 109s). Nội dung: hàng đợi liệt kê đủ 3 SP; link nguồn gốc EdenGift hiện cạnh ảnh; chỉ 1 hàng có cờ "Tên lệch slug"; lọc tag / khoảng giá / tên lệch slug đúng từng SP; mặc định chưa chọn gì (không có thanh thao tác); tick B+C → thanh hiện "Đã chọn 2 sản phẩm" → hộp xác nhận "Duyệt 2 sản phẩm chờ duyệt?" → duyệt xong báo "Đã duyệt 2 sản phẩm" → về hàng đợi chỉ còn A.
- Không sửa tên/slug hàng loạt; không nhập gì lên live; không chạm 21 SP seed.

### B. Các mục khác chưa kiểm

- **Mục A (diễn tập khôi phục): TẠM HOÃN theo Henry 06/12 ~20:24 — vòng 25** — chặn go-live, lập chỉ mục và chuyển khoản. Nay đã có P4 theo dõi trong admin thay vì chỉ ghi trong báo cáo. Khi diễn tập, dùng một bản sao lưu mã hóa bằng khóa mới (tạo sau khi migration P4 lên live), và giữ bản cũ cho đến khi bản mới được xác minh.
- **Khóa:** trước go-live xoay lại một lần nữa, Henry tự đặt, không dán giá trị vào chat. (Cả 3 khóa đã xoay tối 05/12 nhưng đã đi qua chat nên vẫn tính là đã lộ theo chuẩn Claude.)
- **CSV thêm 2 cột — CHƯA CODE, chờ Henry kiểm xong CSV Ngày 54 (P1.3):** khảo sát + đặc tả đã có trong `~/workspace/day60-shots/p4-dac-ta-huy-don-csv.md` (§B1); Henry đã đồng ý theo khuyến nghị của Claude (thêm 2 cột ở cuối) nhưng Claude nói rõ đợi sau khi kiểm CSV Ngày 54.
- **TRUSTED_PROXY_HOPS = 1 đúng cho Vercel — CHƯA KIỂM:** chỉ là suy luận từ tài liệu Vercel, chưa kiểm trên live. KHÔNG kiểm bằng cách gửi XFF giả lên live, vì làm vậy ghi vào `rate_limit_events` live, vi phạm quy tắc không ghi thử.
- **Giới hạn kiểm Ngày 62:** kiểm nhập thật chỉ chạy trên DB local (localhost) theo đặc tả; chưa nhập gì lên live. E2E duyệt hàng loạt chỉ chạy trên SP test `e2e-rv-*` (đã dọn sạch sau mỗi lần chạy).
- **V1.1 LIVE + V1.2–V1.9 LIVE** với token thật: chưa chạy.

## §6. Mức kiểm tối thiểu — battery đầy đủ (điều phối viên chạy, 06–07/12)

- **Lần 1 (23:58 06/12 – 00:16 07/12): EXIT=0** — unit 852, test-db 347, e2e 246, og 18/18, 418=0, security đạt. **NHƯNG KHÔNG TÍNH:** đối chiếu số thấy unit chỉ +1 (851→852) thay vì +10 — 2 file test mới (`review-queue.test.ts` 9 test, `review-queue.db.test.ts` 7 test) chưa được ghi vào danh sách file trong `package.json` (`scripts.test` / `scripts.test:db`) nên battery không chạy chúng. Sửa: thêm 2 file vào 2 danh sách (chỉ đăng ký test, không đổi code production); kiểm lại `npm test` 861/0, file db 7/7.
- **Lần 2 (00:17–00:35 07/12): EXIT=0** — unit 861, test-db 354 (đọc cả "✖ failing tests:" = 0), og 18/18, e2e 246, 418=0, security TẤT CẢ ĐẠT. Log `pi-battery62-run2.log`, per-step `run-2026-12-07_00-17-51`.
- **Lần 3 (00:35–~00:52): BỊ GIẾT GIỮA CHỪNG — VM bị thay** (uptime 0 phút, Postgres chưa cài lại) — dừng ở suite quality cuối, không có EXIT. Rebuild NGAY theo quy tắc đứng (`pi-rebuild-vm62b.log`, PASS 9/9, baseline 21/3/4, allowIndexing=false).
- **Lần 3b (00:54–01:13): EXIT=1** — duy nhất 1 check rớt: shop "gõ tìm kiếm hiện gợi ý" (245 PASS / 1 FAIL). Ảnh chụp `e2e/shots/shop-search-suggest-1440.png` cho thấy ô tìm kiếm đã có chữ "hồng" nhưng dropdown gợi ý chưa hiện trong 2s chờ. Code Ngày 62 không chạm search suggestions; suite shop chạy lại riêng **31/31 PASS, EXIT=0** (`pi-e2e-shop-rerun62.log`) → kết luận **flake thời gian**, không sửa test, không sửa code.
- **Lần 4 (01:16–01:34): EXIT=0** — unit 861, test-db 354 (0 "failing tests"), og 18/18, e2e 246, 418=0, security đạt. Log `pi-battery62-run4.log`, per-step `run-2026-12-07_01-16-31`.
- **Lần 5 (01:34–01:53): EXIT=0** — unit 861, test-db 354 (0 "failing tests"), og 18/18, e2e 246, 418=0, security đạt. Log `pi-battery62-run5.log`, per-step `run-2026-12-07_01-34-37`.
- **Chuỗi 2 lần liên tiếp EXIT=0 trên cây cuối: lần 4 + lần 5.** (Lần 2 cũng EXIT=0 trên cùng cây, nhưng lần 3b chen giữa làm đứt chuỗi.)
- **test:head:** lần 1 FAIL 8/8 do không có server 3443 (battery đã dừng server sau khi xong) — không phải lỗi code; khởi động lại bằng `bash scripts/start-standalone.sh 3443` (PID 34056, home 200), chạy lại **EXIT=0, 6 PASS + 2 SKIP** (category-child + news-detail 404 volatile, như Ngày 61). Log `pi-test-head62b.log`.
- **So với mốc tag rc24 (đề xuất):** unit 861 ≥ 851 ✓; test-db 354 ≥ 347 ✓; e2e 246 ≥ 221 + 25 test mới (suite day62reviewqueue) ✓; og-image 18 ✓; test:head 6+2 ✓; battery 2 lần liên tiếp EXIT=0 ✓.

## §8. Đếm file Ngày 62 + kết luận

- `git diff 0986c29 --stat` (cây làm việc trên branch `day62-work`, chưa commit; tính cả file mới qua intent-to-add): **16 file, +999 / −20** (không tính `.github/workflows/ci.yml` — file local-only, KHÔNG đưa vào commit).
- **Kết luận: Ngày 62 ĐẠT ở P0 (đã xác minh), P1 (đã xác minh dashboard + live 7/7), P2, P3.** Hàng đợi duyệt (P2) đủ lọc + cờ + duyệt hàng loạt an toàn; 2 mục chặn mới (P3) đã vào admin; P0 đã có build log trực tiếp; P1 đã có xác nhận store trong Vercel Storage và lệnh `--image-host` đầy đủ trong checklist. Đề xuất tag **v1.0-rc24** (Pi Em quyết ở §10) vì mọi cổng đều xanh và battery 2 lần liên tiếp EXIT=0.
- Báo cáo này: 99 dòng, sha256 0dd4cee9582e4327f20fcbf44cdf29a9e44262a3b0f36a1941e83abea683d722 (tại commit 4ee19a1 — §10 của Pi Em; commit này chỉ thay sha256 + số dòng, nội dung không đổi).

## §10. Kiểm độc lập của Pi Em (07/12 ~01:54–02:15 giờ VN)

- **VM:** uptime 1:21 lúc kiểm, Postgres online (VM đã bị thay ~00:35 trong ca team, rebuild PASS 9/9 — `pi-rebuild-vm62b.log`).
- **Battery của Pi Em (log `~/workspace/day62-pi-shots/pi-verify-full62-main.log`, 01:54–02:13): EXIT=0** — unit **861/861**, test-db **354/354** ("✖ failing tests:" = 0), og-image **18/18**, e2e **246/246**, 418/Hydration **0**, test-security TẤT CẢ ĐẠT. Khớp đúng số của team (lần 4 + lần 5). Per-step `run-2026-12-07_01-54-30`.
- **test:head của Pi Em (log `pi-test-head62.log`): EXIT=0, 6 PASS + 2 SKIP** (server 3443 khởi lại bằng `scripts/start-standalone.sh 3443`, PID 43624, home 200).
- **P1 — Pi Em xác minh trực tiếp qua Vercel Storage (07/12 ~01:55, chỉ đọc):** store `flowershop-blob`, hostname `sv2gh55kprjxi3pk.public.blob.vercel-storage.com`, gắn dự án flowershop (Production + Preview). Đã ghi lệnh `--image-host` đầy đủ vào bước 4 `docs/go-live-checklist.md` (commit cùng §10 này). Kiểm live với host này 7/7 PASS (log team `pi-golive-live62.log`, Pi Em đọc lại trực tiếp).
- **P0 — đã xác minh:** diff `805c3a8..0986c29` chỉ `docs/reports/ngay-61.md` (team tự kiểm lại trong ca, khớp Pi Em 23:43); build log trực tiếp từ Pi Em 23:45 (deployment B6ZukQS9G, commit f0c04ce): "Applying migration `20261206082924_voucher_redemption_refund`" + "The following migration(s) have been applied:".
- **Ghi chú battery team:** lần 1 EXIT=0 nhưng KHÔNG TÍNH (2 file test mới chưa đăng ký trong `package.json`, đã sửa); lần 3 bị VM thay giết giữa chừng; lần 3b EXIT=1 do 1 check flake thời gian (search suggest, chạy lại riêng 31/31 PASS) — không sửa code/test, chấp nhận là flake. Chuỗi 2 lần liên tiếp EXIT=0 trên cây cuối: lần 4 + lần 5 (lần 2 cũng EXIT=0 trên cùng cây).
- **Diff Ngày 62 (trước commit §10):** `git diff 0986c29 --stat` trên branch `day62-work`: 16 file, +999/−20 (không tính `.github/workflows/ci.yml` untracked — token thiếu scope workflow, không đưa vào commit). Commit §10 này thêm: sửa P1 + §10 trong báo cáo và lệnh `--image-host` trong checklist.
- **QUYẾT ĐỊNH: Ngày 62 ĐÓNG, tag v1.0-rc24.** Mọi cổng xanh (unit 861 ≥ 851, test-db 354 ≥ 347, e2e 246 ≥ 221 + 25 test mới, og 18, head 6+2, battery team 2 lần liên tiếp EXIT=0 + battery Pi Em EXIT=0). Đẩy lên main + tag rc24.
- sha256 của báo cáo này: (điền sau khi commit §10 — xem log đẩy).
