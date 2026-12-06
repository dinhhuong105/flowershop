# Báo cáo Ngày 63 — Hàng rào kỹ thuật cho SP import + chống bỏ sót test + gia cố search suggest — (Pi Em quyết định tag sau kiểm độc lập)

## Trạng thái A — TẠM HOÃN theo quyết định của Henry (06/12 ~20:24 giờ VN), đã có P4 theo dõi trong admin

- **Mục A (diễn tập khôi phục từ bản live đầu tiên) TẠM HOÃN** theo quyết định của Henry 06/12 ~20:24. Mục A là mục đầu tiên trong "Mục đang hoãn" trên `/admin` (Ngày 61 P4), ghi rõ hoãn từ 05/12, chặn go-live/lập chỉ mục/chuyển khoản, điều kiện làm lại. Mục A vẫn là điều kiện chặn mọi quyết định go-live (theo verdict Ngày 36) — hoãn không có nghĩa là bỏ.
- Vòng chưa kiểm của mục A: **26** (Ngày 35–63). Khi Henry quay lại: tải bản sao lưu MỚI (mã hóa bằng khóa sao lưu MỚI — bản cron mới nhất, tạo sau khi migration P4 lên live) + đọc 3 số live cùng thời điểm + đồng ý rõ chạy trên VM của Pi Em.

## §0. Khảo sát (07/12 ~02:21–04:35 giờ VN)

- Nguồn: verdict Claude chat `ffd2848a-fe33-4581-9fd5-e86c5cd1dab9`, ~02:21 giờ VN 07/12/2026 (Ngày 62 ĐÓNG, giữ tag v1.0-rc24, kèm 2 điểm bổ sung đã ghi vào đặc tả); đặc tả `~/workspace/ngay-63-dac-ta.md` (đã đọc nguyên văn trước khi làm).
- **Ngày 62 ĐÓNG HẲN, giữ tag v1.0-rc24** (điều kiện đóng đã xác minh: tag rc24 → `800fb31` = HEAD = origin/main; battery Pi Em EXIT=0 cùng số team).
- Branch làm việc `day63-work`, base `800fb31` (tag v1.0-rc24). **KHÔNG ĐẨY trong ca này** — Pi Em kiểm độc lập (§10) rồi mới đẩy.
- **Thứ tự thực tế: P0 → P1 → P2 → P3 → P4** (đúng đặc tả).
- **VM bị thay 1 lần trong ca:** giữa battery lần 1b và lần 2 (uptime 0 phút, Postgres chết) — rebuild NGAY theo quy tắc đứng, PASS (`~/workspace/day63-shots/pi-rebuild-vm63.log`, tự kiểm 9/9, baseline 21/3/4, allowIndexing=false).
- Điều kiện tag mới (đề xuất, Pi Em quyết ở §10): có đổi code production (P1) + mọi cổng xanh + unit ≥ 861, test-db ≥ 354, e2e ≥ 246 cộng test mới, og-image 18, test:head 6+2, battery 2 lần liên tiếp EXIT=0. V1 LIVE chưa kiểm (chờ Henry) không chặn tag.
- Quy tắc giữ nguyên: không ghi thử vào DB live hay Blob Production; 2FA và email vẫn TẮT; số test không giảm ở cổng nào; chỉ gắn tag mới khi có đổi code và mọi cổng xanh; mọi kết luận test-db đọc CẢ phần "✖ failing tests:" VÀ exit code; mỗi lần chạy dùng tên log DUY NHẤT trong `~/workspace/day63-shots/`, không ghi đè.
- Lưu ý: task giao ban đầu ghi nhầm tên file báo cáo là `docs/reports/ngay-62.md` — báo cáo này viết đúng là `docs/reports/ngay-63.md` (ngay-62.md là báo cáo Ngày 62, đã có).

## ĐÃ KIỂM (có bằng chứng — log đọc trực tiếp, không tin miệng)

### P0. Kiểm đóng Ngày 62 — ĐÃ XÁC MINH

- `git rev-parse 'v1.0-rc24^{commit}'` = `800fb31` = HEAD = origin/main lúc bắt đầu ca (07/12 ~02:21). Khớp đúng kết quả Pi Em kiểm lúc 02:18 (live đã lên đúng bản Ngày 62, smoke 22/22).
- Không có file code nào khác giữa rc24 và HEAD — cây code tại `800fb31` chính là cây battery Pi Em đã chạy → tag rc24 đã được battery bao phủ.

### P1. Hàng rào kỹ thuật cho SP import — ĐẠT

- **Làm rõ "duyệt" trước khi code (theo yêu cầu đặc tả):** `approveImportedProducts(ids, alsoShow)` — duyệt chỉ đổi `needsReview`; SP vẫn ẩn (`isActive` không đổi) trừ khi `alsoShow=true` thì đồng thời đặt `isActive=true` (`import-batches.ts:1926-1932`). **Quyết định:** hàng rào promo-price chặn duyệt HÀNG LOẠT (>1 id) — duyệt LẺ (alsoShow=false) vẫn được, vì hàng đợi duyệt chính là nơi Henry kiểm từng giá trước khi bật hiện; duyệt lẻ không làm lộ giá -5%. Hàng rào image-rights chặn MỌI kích hoạt SP import (source="import").
- **Module mới `src/lib/admin/import-gates.ts`:** `ImportGateError` (gate: "activation" | "bulkApprove"), `isImportedSource(source)` (source === "import"), `getImportGates(items = DEFERRED_ITEMS)`, `assertImportActivationAllowed()`, `assertBulkApproveAllowed(count)` (count ≤ 1 thì cho qua). Cờ mới trong `DeferredItem` (`deferred-items.ts`): `blocksImportActivation?` (đặt trên `edengift-image-rights`), `blocksBulkApprove?` (đặt trên `edengift-promo-price`).
- **Chặn ở tầng lib (không chỉ UI):** `approveImportedProducts` (kiểm bulk trước khi chạm DB; alsoShow + có SP import trong lô → kiểm kích hoạt); `setProductActive` (chỉ chặn chuyển ẩn → hiện cho SP import); `setProductsActiveBulk` (chặn khi lô có SP import cần bật); `updateAdminProduct` (chặn lưu form bật hiện SP import). Vi phạm → ném `ImportGateError`; 4 action bắt riêng loại này và trả lỗi về form thay vì 500: `approveImportedAction` (import/actions.ts), `toggleProductAction`, `bulkToggleProductsAction`, `updateProductAction` (admin.ts).
- **Giao diện:** component mới `src/components/admin/ImportGateBanner.tsx` (server component, `data-testid="import-gate-banner"`, liệt kê từng mục chặn + việc bị chặn, `data-testid="import-gate-blocker-<id>"`); hiện khi `source=review` trong `src/app/admin/products/page.tsx`; `AdminProductsList` nhận props `bulkApproveBlocked` / `activationBlocked` (khóa nút "Duyệt N sản phẩm" + ô "Đồng thời Hiện"); `ProductReviewActions` nhận prop `activationBlocked` (khóa ô "Hiện luôn"), truyền từ `src/app/admin/products/[id]/page.tsx` qua `getImportGates()`.
- **Red-first có thật:**
  - Unit (`src/lib/admin/import-gates.test.ts`, 7 test): chạy trước khi có module → exit 1 (log `pi-p1-unit-red63.log`); **xanh sau sửa: 7/7, exit 0** (log `pi-p1-unit-green63.log`). Gồm test hàng rào tự mở khi gỡ mục khỏi DEFERRED_ITEMS (cả 2 mục, từng mục, cả hai — điểm bổ sung từ verdict Ngày 62).
  - Test-db (`src/lib/admin/import-gates.db.test.ts`, 6 test): chạy trước khi có code → exit 1 (log `pi-p1-db-red63.log`); **xanh sau sửa: 6/6, exit 0** (log `pi-p1-db-green63.log`, seed RV63: 2 SP import chờ duyệt + SP seed TEST-001; dọn trong after()).
  - Cả 2 file đã đăng ký vào `package.json` (scripts.test / scripts.test:db).
- **Test cũ sửa theo hành vi mới (test sai theo hành vi mới, không sửa code production để cho test xanh):** `review-queue.db.test.ts` (bulk approve 2 SP → nay chặn bulkApprove + duyệt lẻ từng SP vẫn được; alsoShow=true → chặn activation); `import-batches.db.test.ts` ("duyệt 1 SP (đồng thời hiện)" → duyệt lẻ không hiện + updatedAt giữ nguyên + search 0 + alsoShow=true chặn trước khi duyệt — lưu ý: lần đầu sửa đặt assert alsoShow=true SAU lần duyệt alsoShow=false nên bị "Missing expected rejection" vì SP đã hết needsReview → đã sửa lại: kiểm chặn TRƯỚC khi duyệt); `edengift-import.db.test.ts:310,361` (alsoShow=true → false; undo vẫn giữ 1 đã duyệt). Typecheck EXIT=0, lint EXIT=0 (0 errors, 7 warnings). Chạy lẻ 4 file db: **34/34 PASS, EXIT=0** (log `pi-p1-db3-63.log`).
- **E2E (suite `day62-review-queue`, nay 32 check): 32/32 PASS, EXIT=0** (log `pi-e2e-day62d-63.log`, 108s). Mục 5 cũ (duyệt hàng loạt B+C) thành: kiểm banner hiện + nêu cả 2 mục + nút duyệt hàng loạt bị khóa (`disabled === "true"`); mục 6 mới: duyệt LẺ SP B qua trang sửa (ô "Hiện luôn" bị khóa; bấm "Duyệt" → hộp xác nhận → bấm xác nhận trong dialog → chờ quay về hàng đợi → B hết chờ duyệt, A + C còn).
- **Bug thật tìm thấy khi chạy e2e P1 (đã sửa, không phải flake):** duyệt lẻ chạy thành công ở máy chủ (SP B hết chờ duyệt ở DB) nhưng trang KHÔNG quay về hàng đợi. Chẩn đoán bằng probe tạm (`e2e/pi-probe63.e2e.mjs`, đã xóa sau khi sửa xong): sau khi action xong, route render lại với needsReview=false nên hộp duyệt tự biến mất trước khi effect client kịp `router.push` — `router.refresh()` sau `push()` và `form.requestSubmit()` đều không phải nguyên nhân (đã thử bỏ/thay, vẫn không quay về). **Sửa đúng nguyên nhân:** điều hướng từ máy chủ — `approveImportedAction` gọi `redirect("/admin/products?source=review")` khi form duyệt lẻ gửi kèm `redirectTo` (chỉ cho phép đúng đích nội bộ cố định này, chặn open redirect); form duyệt hàng loạt không gửi `redirectTo` nên ở lại trang và hiện thông báo như cũ. Hộp xác nhận bấm nút submit thật (ẩn, ref) thay vì `requestSubmit()` — mẫu ở AdminProductsList. Probe xác nhận sau sửa: URL về `/admin/products?source=review`, banner hiện, B khỏi hàng đợi (log `pi-probe63i.log`). File probe + entry `pi63probe` trong `e2e/run.mjs` + phần tử debug tạm đã xóa trước khi commit.
- **Suite `admin` phải sửa theo hành vi mới (test sai theo hành vi mới, không sửa code production):** hàng nhập luôn source="import" (`import-batches.ts:3`) nên duyệt hàng loạt 28 SP lô A nay bị chặn đúng như thiết kế. Sửa: kiểm banner + nút duyệt bị khóa, SP vẫn ở hàng chờ + chưa lên shop (thay cho duyệt hết 28 SP); từ chối lô B: lọc `q="Từ chối"` rồi chọn đúng 3 hàng ĐANG HIỆN (mỗi SP có cả dòng bảng desktop lẫn thẻ mobile trong DOM — bấm cả hai thì toggle 2 lần, mất lựa chọn); hoàn tác lô A (chưa duyệt): SP biến khỏi hàng chờ + không ở shop. Quy tắc "SP đã duyệt vẫn ở shop" vẫn được kiểm ở test-db import-batches, không kiểm lại ở e2e khi hàng rào còn mở. **Suite admin: 54/54 PASS, EXIT=0** (log `pi-e2e-admin63d.log`, 207s). Hai lần chạy giữa bị rớt đã chẩn đoán đúng: lần 1 chọn tất cả chọn nhầm 20 SP lô A (lô B ở trang sau) → từ chối sai đối tượng; lần 2 bấm cả dòng desktop + thẻ mobile → toggle 2 lần → không chọn được gì.
- Không sửa tên/slug hàng loạt; không nhập gì lên live; không chạm 21 SP seed.

### P2. Chống bỏ sót test — ĐẠT

- Script mới `scripts/check-test-registration.mjs` (liệt kê `*.test.ts(x)` dưới `src/` + `e2e/`, so với scripts.test + scripts["test:db"] + scripts["test:blob-v1:mock"] trong package.json; file lạc → FAIL exit 1 + in tên file).
- **Red-first có thật:** file giả `src/lib/admin/fake-registration.test.ts` → FAIL exit 1 (log `pi-p2-red63.log`); xóa file giả → PASS, **129 file test đều đã đăng ký** (log `pi-p2-green63.log`).
- Đã thêm npm script `test:registration` + bước `run_step "test-registration"` trong `scripts/verify.sh` (sau lint, trước unit). Battery lần 3 + lần 4 đều PASS bước này.

### P3. Gia cố test search suggest — ĐẠT

- `e2e/shop.e2e.mjs`: thay `await sleep(2000)` sau khi gõ "hồng" bằng `ctx.waitFor` có điều kiện (`[data-testid="search-suggestions"]` chứa "hồng", timeoutMs 10000, label "gợi ý tìm kiếm hiện"). `sleep` vẫn dùng ở chỗ khác trong file nên giữ import.
- **Suite shop chạy 3 lần liên tiếp: 31/31 PASS cả 3 lần** (log `pi-e2e-shop63-run1/2/3.log`).

### P4. Runbook nhập SP lên live — ĐẠT (chỉ tài liệu)

- `docs/runbook-nhap-sp-live.md` — 7 mục: 0. điều kiện tiên quyết (Henry quyết xong 2 mục + gỡ khỏi DEFERRED_ITEMS + snapshot Neon mới); 1. kiểm hàng rào P1 (mục không còn trong "Mục đang hoãn", banner không hiện, nút bấm được — nếu banner vẫn hiện thì DỪNG); 2. sao lưu trước khi nhập; 3. nhập ở trạng thái ẩn (không tick "Đồng thời Hiện"); 4. kiểm hậu nhập; 5. hiện bán + kiểm lại; 6. hoàn tác (chưa duyệt / đã duyệt chưa hiện / đã hiện bán / khôi phục từ sao lưu theo mục A).
- Không thực thi cho đến khi Henry quyết về quyền ảnh.

### B. Các mục khác chưa kiểm

- **Mục A (diễn tập khôi phục): TẠM HOÃN theo Henry 06/12 ~20:24 — vòng 26** — chặn go-live, lập chỉ mục và chuyển khoản. Nay đã có P4 theo dõi trong admin thay vì chỉ ghi trong báo cáo. Khi diễn tập, dùng một bản sao lưu mã hóa bằng khóa mới (tạo sau khi migration P4 lên live), và giữ bản cũ cho đến khi bản mới được xác minh.
- **Khóa:** trước go-live xoay lại một lần nữa, Henry tự đặt, không dán giá trị vào chat. (Cả 3 khóa đã xoay tối 05/12 nhưng đã đi qua chat nên vẫn tính là đã lộ theo chuẩn Claude.)
- **CSV thêm 2 cột — CHƯA CODE, chờ Henry kiểm xong CSV Ngày 54 (P1.3):** khảo sát + đặc tả đã có trong `~/workspace/day60-shots/p4-dac-ta-huy-don-csv.md` (§B1); Henry đã đồng ý theo khuyến nghị của Claude (thêm 2 cột ở cuối) nhưng Claude nói rõ đợi sau khi kiểm CSV Ngày 54.
- **TRUSTED_PROXY_HOPS = 1 đúng cho Vercel — CHƯA KIỂM:** chỉ là suy luận từ tài liệu Vercel, chưa kiểm trên live. KHÔNG kiểm bằng cách gửi XFF giả lên live, vì làm vậy ghi vào `rate_limit_events` live, vi phạm quy tắc không ghi thử.
- **Giới hạn kiểm Ngày 63:** kiểm nhập thật chỉ chạy trên DB local (localhost) theo đặc tả; chưa nhập gì lên live. E2E duyệt hàng loạt chỉ chạy trên SP test `e2e-rv-*` (đã dọn sạch sau mỗi lần chạy).
- **V1.1 LIVE + V1.2–V1.9 LIVE** với token thật: chưa chạy.

## §6. Mức kiểm tối thiểu — battery đầy đủ (điều phối viên chạy, 07/12)

- **Lần 1 (03:06–03:07): EXIT=1 — KHÔNG TÍNH (lỗi hạ tầng, không phải code):** dừng ở bước verify vì cổng 3443 đang bị tiến trình khác giữ (PID 46700, `next-server` mồ côi, cwd `.next/standalone (deleted)` — sót từ lần chạy e2e trước, đã bị `next build` xóa thư mục). Giết đúng PID 46700, cổng trống, chạy lại. Log `pi-battery63-run1.log`.
- **Lần 1b (03:07–~03:12): BỊ GIẾT GIỮA CHỪNG — VM bị thay** (uptime 0 phút, Postgres chưa cài lại) — dừng ở bước build, không có EXIT. Rebuild NGAY theo quy tắc đứng (`pi-rebuild-vm63.log`, PASS 9/9, baseline 21/3/4, allowIndexing=false). Log `pi-battery63-run1b.log` (dở dang).
- **Lần 2 (03:14–03:30): EXIT=1** — duy nhất 1 check rớt: suite admin "chạy hết không ném lỗi" (`clickText: không thấy button chứa "Duyệt sản phẩm"`) vì nút duyệt hàng loạt bị khóa bởi hàng rào P1 — hành vi mới đúng thiết kế, suite cũ sai giả định. Các cổng khác đều PASS (unit 868, test-db 360, e2e 227/228 với day62reviewqueue 32/32). Log `pi-battery63-run2.log`, per-step `run-2026-12-07_03-14-13`. Suite admin đã sửa theo hành vi mới (xem P1) và chạy lẻ **54/54 PASS**.
- **Lần 3 (03:45–04:03): EXIT=0** — unit 868/868 (fail 0), test-db 360/360 (fail 0, "✖ failing tests:" = 0), og 18/18, e2e 257/257, 418=0, security đạt. Log `pi-battery63-run3.log`, per-step `run-2026-12-07_03-45-23`.
- **Lần 4 (04:03–04:21): EXIT=0** — unit 868/868 (fail 0), test-db 360/360 (fail 0), og 18/18, e2e 257/257, 418=0, security đạt. Log `pi-battery63-run4.log`, per-step `run-2026-12-07_04-03-41`.
- **Chuỗi 2 lần liên tiếp EXIT=0 trên cây cuối: lần 3 + lần 4.** (Lần 2 cũng trên cùng cây code production — chỉ khác file test e2e admin, đã sửa sau lần 2.)
- **E2E lần 3 + lần 4 (giống nhau):** shop 31, checkout 16, day58 19, day59voucher 9, day60ratelimit 15, day61edengift 14, day62reviewqueue 32, admin 54, totp 13, quality 54 — tổng **257 PASS, 0 FAIL**.
- **test:head:** server 3443 khởi lại bằng `bash scripts/start-standalone.sh 3443` (home 200), **EXIT=0, 6 PASS + 2 SKIP** (category-child + news-detail 404 volatile, như Ngày 61/62). Log `pi-test-head63.log`.
- **So với mốc tag rc25 (đề xuất):** unit 868 ≥ 861 ✓; test-db 360 ≥ 354 ✓; e2e 257 ≥ 246 + 7 test mới (suite day62reviewqueue 25→32) + suite admin sửa theo hành vi mới ✓; og-image 18 ✓; test:head 6+2 ✓; battery 2 lần liên tiếp EXIT=0 ✓.

## §8. Đếm file Ngày 63 + kết luận

- `git diff 800fb31 --stat` (trên branch `day63-work`, đã commit 5 commit; chưa tính báo cáo này): **23 file, +953 / −95** (không tính `.github/workflows/ci.yml` — file local-only, KHÔNG đưa vào commit). Commit: `eb66bca` (P1), `e453375` (P2), `a66ce3f` (P4), `20659b6` (P3), `05a21f3` (P1 e2e suite admin).
- **Kết luận: Ngày 63 ĐẠT ở P0 (đã xác minh), P1, P2, P3, P4.** Hàng rào kỹ thuật (P1) chặn đúng ở tầng lib + UI, tự mở khi Henry gỡ mục khỏi DEFERRED_ITEMS (có test khẳng định); chống bỏ sót test (P2) đã vào battery; search suggest (P3) hết chờ cứng, shop 3 lần đều xanh; runbook (P4) có bước kiểm hàng rào. Đề xuất tag **v1.0-rc25** (Pi Em quyết ở §10) vì có đổi code production (P1) và mọi cổng đều xanh, battery 2 lần liên tiếp EXIT=0.
- Báo cáo này: 94 dòng, sha256 ad6c767d388a56b35fa947e6bb5b24bff083598e6b820973a0d94b6e0acae42c (tại commit eca5d83 — §10 của Pi Em; commit này chỉ thay sha256 + số dòng, nội dung không đổi).

## §10. Kiểm độc lập của Pi Em (07/12 ~04:22–04:40 giờ VN)

- **VM:** uptime 1:28 lúc kiểm, Postgres online (VM đã bị thay 1 lần trong ca team, rebuild PASS 9/9 — `pi-rebuild-vm63.log`).
- **Battery của Pi Em (log `~/workspace/day63-pi-shots/pi-verify-full63-main.log`, 04:22–04:39): EXIT=0** — unit **868/868**, test-db **360/360** ("✖ failing tests:" = 0), og-image **18/18**, e2e **257/257**, 418/Hydration **0**, test-security TẤT CẢ ĐẠT. Khớp đúng số của team (lần 3 + lần 4). Per-step `run-2026-12-07_04-22-50`.
- **test:head của Pi Em (log `pi-test-head63.log`): EXIT=0, 6 PASS + 2 SKIP** (server 3443 khởi lại bằng `scripts/start-standalone.sh 3443`, PID 45719, home 200).
- **P0 — đã xác minh:** tag rc24 → `800fb31` = HEAD = origin/main lúc bắt đầu ca (team kiểm trong ca, khớp Pi Em 02:18).
- **Ghi chú battery team:** lần 1 EXIT=1 KHÔNG TÍNH (hạ tầng: cổng 3443 bị `next-server` mồ côi PID 46700 giữ — giết đúng PID, chạy lại); lần 1b bị VM thay giết giữa chừng; lần 2 EXIT=1 do 1 check suite admin rớt vì hàng rào P1 khóa nút duyệt hàng loạt — hành vi mới đúng thiết kế, suite cũ sai giả định → đã sửa suite, chạy lẻ 54/54. Chuỗi 2 lần liên tiếp EXIT=0 trên cây cuối: lần 3 + lần 4.
- **Diff Ngày 63 (trước commit §10):** `git diff 800fb31 --stat` trên branch `day63-work`: 24 file, +1038/−95 (gồm báo cáo 85 dòng; không tính `.github/workflows/ci.yml` untracked — token thiếu scope workflow, không đưa vào commit). Commit §10 này chỉ sửa báo cáo (điền §10).
- **QUYẾT ĐỊNH: Ngày 63 ĐÓNG, tag v1.0-rc25.** Có đổi code production (P1 hàng rào kỹ thuật) + mọi cổng xanh (unit 868 ≥ 861, test-db 360 ≥ 354, e2e 257 ≥ 246 + 11 test mới, og 18, head 6+2, battery team 2 lần liên tiếp EXIT=0 + battery Pi Em EXIT=0). Đẩy lên main + tag rc25.
- sha256 của báo cáo này: (điền sau khi commit §10 — xem log đẩy).
