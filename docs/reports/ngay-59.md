# Báo cáo Ngày 59 — rà lỗi voucher còn rò + rate-limit ở mức action + E2E form admin múi giờ khác + chẩn đoán 3 null doanh thu — (Pi Em quyết định tag sau kiểm độc lập)

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ hai mươi ba liên tiếp (Henry)

- **Mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM** vì Henry quyết định 05/12 ~10:22 giờ VN: **"bỏ qua phần này đi, tập trung phát triển các chức năng của dự án"** — bỏ qua xoay khóa (P1 verdict Ngày 52) + diễn tập khôi phục + kiểm cron đêm 05→06/12, tập trung làm chức năng. Mục A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Việc xoay khóa do Pi Em + Henry làm trực tiếp trong ngày 05/12 (ngoài phạm vi team Ngày 59) — không ảnh hưởng trạng thái mục A (diễn tập vẫn chưa chạy).

## §0. Khảo sát (06/12 ~12:02–13:59 giờ VN)

- Nguồn: verdict Claude chat `184ca4a2-1f43-4d59-80f6-1100de0a5163`, ~12:00 giờ VN 06/12/2026; đặc tả `~/workspace/ngay-59-dac-ta.md`.
- Ngày 58 ĐÓNG, giữ tag v1.0-rc20. Điều kiện verdict Ngày 57 đã đáp ứng về code; về live: rc20 ĐÃ lên live (Pi Em kiểm trực tiếp lúc 11:57 và 12:00 — `/api/health` trả `eb1b971`). **Quy tắc vẫn giữ: chưa tạo hay phát mã nào trên live cho đến khi P1 dưới đây được xác nhận lại.**
- Branch làm việc `day59-work`, HEAD team `8b428cc` (4 commit). Base so sánh: `eb1b971` (tag v1.0-rc20).
- **VM bị thay 1 lần trong ca** (~12:40 giờ VN, uptime 1 phút lúc kiểm, Postgres mất) — dựng lại NGAY theo quy tắc đứng: `bash scripts/rebuild-vm.sh`, log `~/workspace/day59-shots/p3-rebuild-vm.log`: DB dựng lại + migrate + seed, baseline 9/9 PASS; chỉ 2 bước FAIL không liên quan (cài Chrome + apt kẹt lock do process apt khác) — Chrome 158 hiện đã có và e2e chạy được, không ảnh hưởng kết quả.
- Điều kiện tag rc21 (đề xuất, Pi Em quyết ở §10): có đổi code + mọi cổng xanh + unit ≥ 822, test-db ≥ 331, e2e ≥ 183 cộng test mới, og-image 18, test:head 6+2. V1 LIVE chưa kiểm (chờ Henry) không chặn tag.
- Quy tắc giữ nguyên: không ghi thử vào DB live hay Blob Production; 2FA và email vẫn TẮT; số test không giảm ở cổng nào; chỉ gắn tag mới khi có đổi code và mọi cổng xanh; mọi kết luận test-db đọc CẢ phần "✖ failing tests:" VÀ exit code; mỗi lần chạy dùng tên log DUY NHẤT trong `~/workspace/day59-shots/`, không ghi đè. Quy ước tên (verdict Ngày 57 mục 6): diễn tập khôi phục gọi là "mục A (diễn tập)", chức năng tra cứu đơn gọi là "tra cứu đơn".

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Tét Tơ kiểm độc lập; log đọc trực tiếp, không tin miệng)

### P1. Xác nhận deploy rc20 lên live (chỉ đọc) — ĐẠT

- Kiểm lại lần 3 lúc **12:04:48 giờ VN 06/12/2026** (sau 2 lần Pi Em kiểm 11:57, 12:00): `GET /api/health` → `{"ok":true,"commit":"eb1b971"}` (HTTP 200); trang chủ `/` → HTTP 200; cron đúng route `GET /api/cron/daily` không secret → HTTP 401 `{"ok":false,"error":"bad-secret"}`. Không ghi thử gì vào DB live. Log `~/workspace/day59-shots/p1-live59.log`.
- Lưu ý: route `/api/cron/refresh-signals` không tồn tại (404) — route thật của shop là `/api/cron/daily`.
- P1 không có commit riêng (không đổi file nào trong repo).

### P2. Rà toàn bộ lỗi voucher trả cho khách — ĐẠT

- **TRƯỚC khi sửa** — `previewVoucherAction` + `placeOrder → createOrder` trả **8 chuỗi khác nhau**: (1) `Nhập mã giảm giá.` (chưa nhập mã); (2) `Hệ thống đang bận, vui lòng thử lại sau.` (bộ đếm rate-limit lỗi, fail-closed); (3) `Bạn đã thử mã giảm giá quá nhiều lần, vui lòng thử lại sau.` (quá 10 lần/phút/IP); (4) `Giỏ hàng trống.`; (5) `Mã giảm giá không hợp lệ hoặc đã hết hạn.` (VOUCHER_GENERIC_ERROR — không tồn tại / đã tắt / hết hạn); (6) `Mã giảm giá đã hết lượt sử dụng.` (**RÒ** — hết lượt, cả 2 đường: `validateVoucher` và nhánh tranh lượt `order.ts:192` khi `updateMany` trả 0 dòng); (7) `Đơn hàng chưa đủ {min}₫ để dùng mã này.` (chưa đạt đơn tối thiểu); (8) `Mã giảm giá không áp dụng được cho đơn này.` (**RÒ** — giảm bằng 0, vd PERCENT 1% trên đơn 50₫).
- **SAU khi sửa** — chỉ còn 6 chuỗi, trong đó lỗi voucher thực chất chỉ còn **2**: câu chung + câu đơn tối thiểu. #6 và #8 → gộp vào `VOUCHER_GENERIC_ERROR` (cả đường `validateVoucherForCustomer` lẫn nhánh tranh lượt ở `createOrder`, nay ném `VOUCHER_GENERIC_ERROR`). #7 giữ riêng theo đặc tả. #1–#4 không đổi (không lộ thông tin về mã). `validateVoucher` nội bộ vẫn giữ câu riêng để chẩn đoán (chỉ test dùng trực tiếp; đường khách đi qua `validateVoucherForCustomer` nên không rò).
- **Phát hiện quan trọng — "chưa tới ngày bắt đầu" KHÔNG TỒN TẠI trong code:** model `Voucher` chỉ có `expiresAt`, không có trường `startsAt` (grep toàn `src` + `prisma` = 0 hit; form admin voucher chỉ có `expiresAt`). Không có trường hợp nào để gộp. Đã ghi chú trong code (`voucher.ts`): nếu sau này thêm `startsAt` thì trường hợp đó PHẢI trả `VOUCHER_GENERIC_ERROR`.
- **Gộp thêm ngoài đặc tả:** #8 "không áp dụng được" (giảm bằng 0) cũng lộ mã có thật + đang bật nên đã gộp luôn; ghi rõ trong test + commit.
- **Rủi ro còn lại được chấp nhận (ghi trong code comment + báo cáo):** câu đơn tối thiểu (#7) xác nhận mã có thật, nhưng chỉ xảy ra sau bước rate-limit 10 lần/phút/IP (`checkVoucherPreviewLimit`, dùng chung cho cả preview và placeOrder có mã).
- Red-first có thật: unit `p2-voucher-red59-unit.log` — **3 fail** (gộp hết lượt / giảm bằng 0 / liệt kê toàn bộ), exit 1; db `p2-voucher-red59-db.log` — **2 fail** (mã 1 lượt + tranh lượt cuối), exit 1. Xanh sau sửa: unit **15/15** (13 → 15, +2 test mới: giảm bằng 0 + liệt kê toàn bộ); db **7/7**; `order.db.test.ts` 13/13; `admin/vouchers.test.ts` 8/8; `tsc --noEmit` exit 0.
- **Tét Tơ chạy lại bằng tay, độc lập:** unit `pi-p2-unit59.log` — **15/15, exit 0**; db `pi-p2-db59.log` — **7/7, exit 0**, không có "✖ failing tests:".
- Commit `ec6b627` — "Ngày 59 P2: gộp lỗi voucher hết lượt + giảm bằng 0 vào câu chung; đường tranh lượt cũng trả câu chung" (4 files, +82/−27).
- Lưu ý: hook `after()` của `voucher.db.test.ts` dễ để sót dữ liệu khi 1 test fail trước lệnh push mã đơn (đơn thắng race-test không được ghi vào danh sách dọn → redemption + đơn + voucher còn sót, làm `voucher deleteMany` lỗi FK). Cốt Đơ đã dọn tay 4 đơn + 6 voucher T57*/T58* + 2 SP tạm bằng SQL trên DB test local; sau green-run DB tự sạch. Đây là điểm yếu có sẵn của test, không thuộc phạm vi P2 nên không sửa.

### P3. Rate-limit ở mức action — ĐẠT

- **Không sửa code production** — giới hạn đã có sẵn từ Ngày 58 P1.2; P3 chỉ bổ sung test gọi trực tiếp action + hạ tầng test. Commit `92d47f4` (chỉ add `package.json` + `src/app/actions/order.db.test.ts` + 6 file `test-support/`).
- **Cách gọi trực tiếp:** `placeOrder` dùng `next/headers` nên gọi trần trong test node ném `headers was called outside a request scope` (đã probe xác nhận). Giải pháp: test đăng ký resolve hook `test-support/next-stub-loader.mjs` qua `module.register()`, trỏ 4 module `next/*` sang stub đọc request giả (`test-support/fake-request.ts`: header X-Forwarded-For + cookie giỏ). Chỉ stub tầng request của Next; toàn bộ logic thật (validate form, rate-limit, `createOrder`, trừ lượt voucher) đều chạy trên DB thật. `mock.module` của Node 22 đã thử nhưng cần flag `--experimental-test-module-mocks` mà `tsx --test` không truyền xuống process con, nên không dùng. React `cache()` trong `getValidCartId` đã kiểm chứng không memo sai giữa các lần gọi (probe 2 giỏ khác subtotal).
- **5 test mới** (`src/app/actions/order.db.test.ts`, đã thêm vào script `test:db`):
  1. placeOrder có mã, lần 11 bị chặn: 10 lần đầu tạo đơn thật (giảm 20.000₫/đơn, total 205.000₫); lần 11 trả `fieldErrors.voucherCode` = "Bạn đã thử mã giảm giá quá nhiều lần, vui lòng thử lại sau.", `formError` null, không tạo đơn, giỏ giữ ACTIVE, số event vẫn đúng 10. Giới hạn đặt hàng (`order:ip:`, 10 lần/10 phút) được reset giữa các lần gọi để cô lập đúng giới hạn mã.
  2. Đơn không mã không bị ảnh hưởng: dùng hết 10 lượt bằng preview, preview lần 11 đã bị chặn, rồi placeOrder không mã vẫn tạo đơn bình thường, không ghi thêm event thử mã.
  3. IP từ hop cuối: 5 preview với XFF `1.2.3.4, 203.0.113.97` + 5 với `9.9.9.9, 203.0.113.97` chung quota 10; lần 11 với đầu giả khác vẫn bị chặn; hop cuối khác (`203.0.113.96`) còn lượt.
  4. Preview + placeOrder chung khóa: 10 preview đã đủ → placeOrder có mã bị chặn ngay, không tạo đơn.
  5. Fail-closed: trigger Postgres chặn `INSERT` vào `rate_limit_events` khi khóa `voucher-preview:*` (mô phỏng bộ đếm mã lỗi, các khóa khác vẫn ghi bình thường) → đơn có mã bị từ chối `fieldErrors.voucherCode` = "Hệ thống đang bận, vui lòng thử lại sau.", không tạo đơn; đơn không mã vẫn đặt được. Trigger/function được gỡ trong `finally` + `before()`/`after()` (kiểm chứng DB: không còn trigger/function).
- Red-first có thật: `p3-order-action-red.log` — 5 test, **2 pass / 3 fail**. 2 test pass ngay (spoof IP, chung khóa preview+placeOrder). 3 fail đều do lỗi **của test, không phải production**: test select `discountAmount`/`voucherCode` trên model `Order` — Order không có 2 cột này, mức giảm lưu ở `VoucherRedemption`. Đã sửa test (đọc mức giảm từ `VoucherRedemption`) và đổi cơ chế dọn: `after()`/`before()` dọn theo tập khóa đầy đủ của 6 IP test (không phụ thuộc test chạy tới đâu). Xanh sau sửa: `p3-order-action-green.log` — **5/5, exit 0**. DB sau green-run sạch hoàn toàn (đơn về baseline 3, 0 voucher T59, 0 event test, trigger/function fault-injection đã gỡ).
- **IP lấy từ đâu + chống giả header:** `checkVoucherPreviewLimit()` trong `src/app/actions/order.ts` (~dòng 73): `clientIpFromHeaders(await headers())` → `hashIp()` (sha256) → khóa `voucher-preview:ip:<hash>`; limit 10/60s, fail-closed. `placeOrder` gọi khi `voucherCode !== ""` (~dòng 203); `previewVoucherAction` gọi mọi lần xem trước. `src/lib/admin/ip.ts` `clientIpFromHeaders()` chỉ tin `TRUSTED_PROXY_HOPS` phần tử **cuối** của X-Forwarded-For (mặc định 1); phần tử đầu do client tự đặt nên bị bỏ; thiếu header → X-Real-IP → `"unknown"`. Unit test chống giả đã có ở `src/lib/admin/ip.test.ts`; test (3) ở trên chứng minh lại ở mức action. **Hạ tầng:** `TRUSTED_PROXY_HOPS = 1` đúng cho Vercel (1 proxy) — ghi trong chú thích đầu `src/lib/admin/ip.ts` và `README.md` (bảng biến môi trường + mục về IP); live chạy trên Vercel nên hop cuối là IP do proxy đáng tin thêm vào. Lưu ý đã ghi trong file test: nếu sau này thêm proxy khác trước Vercel thì phải tăng `TRUSTED_PROXY_HOPS` cho đúng số proxy thật; đặt lớn hơn số proxy thật sẽ lại tin IP do client đặt.
- Hồi quy sau P3: unit **824/824, exit 0** (`p3-unit.log`); test-db đầy đủ **336/336, exit 0** (`p3-testdb-full.log`); typecheck exit 0, lint 0 lỗi (1 warning đã sửa).
- **Tét Tơ chạy lại bằng tay, độc lập:** db `pi-p3-orderdb59.log` — **5/5, exit 0**, không có "✖ failing tests:" (lần 11 bị chặn, đơn không mã không ảnh hưởng, IP hop cuối, chung khóa preview+placeOrder, fail-closed).
- Giới hạn P3: test gọi trực tiếp action **không phải request HTTP thật**: `headers()`/`cookies()`/`redirect()`/`after()` là stub (fake request). Hành vi qua HTTP thật (trình duyệt → server action) chưa được kiểm ở P3 — thuộc phạm vi E2E. Test fail-closed dùng **fault-injection bằng trigger DB test-local** (chặn INSERT theo tiền tố khóa), không phải lỗi DB thật toàn cục. Nếu toàn bộ bảng bộ đếm sập, giới hạn đặt hàng (`order:ip:`) cũng fail-closed nên **mọi** đơn đều bị từ chối "Hệ thống đang bận" trước khi tới bước kiểm mã — đó là thiết kế Ngày 19 A4 (đặt hàng fail-closed), không phải lỗi P3.

### P4. E2E form admin voucher (múi giờ trình duyệt khác) — ĐẠT

- Suite mới `e2e/day59-voucher-form.e2e.mjs` — **9/9 PASS, exit 0**, log `~/workspace/day59-shots/p4-voucher-form59.log`. Chạy xanh ngay lần đầu, không sửa code production nào.
- **Lệch khỏi chữ đặc tả, ghi rõ:** repo **không có Playwright** (harness e2e dùng CDP thô, chủ trương "không thêm phụ thuộc"). Múi giờ đặt bằng CDP `Emulation.setTimezoneOverride` với `timezoneId: "America/Los_Angeles"` — đúng cơ chế Playwright dùng dưới nắp (cùng lệnh CDP), và suite tự kiểm `Intl.DateTimeFormat().resolvedOptions().timeZone === "America/Los_Angeles"` trước khi làm gì khác.
- Luồng kiểm: trình duyệt ở `America/Los_Angeles` thật (`Intl tz=America/Los_Angeles offset=480 phút now=Sat Dec 05 2026 21:56:06 GMT-0800`); tạo mã `E2ETZ566585` (PERCENT 10%, hạn **ngày mai 23:59 giờ VN**, `2026-12-07T23:59`) → "Đã lưu mã giảm giá"; trang liệt kê hiện `23:59 07/12/2026` đúng ngày VN; mở form sửa qua link mã, ô `#field-expiresAt` = `2026-12-07T23:59` đúng như đã nhập; phía khách: áp mã ở checkout thành công — "Đã áp dụng mã E2ETZ566585 — giảm 80.100 ₫", thông báo không chứa `23:59`/`Hết hạn`.
- **Rà code trước khi chạy:** không có trang khách nào hiện giờ hết hạn của mã (chỉ trang liệt kê admin dùng `Intl` với `timeZone: "Asia/Ho_Chi_Minh"` và form sửa dùng `formatVnDateTimeLocal` mới hiện giờ này). Không phát hiện code hiển thị giờ sai nào cần sửa — form sửa đã dùng `formatVnDateTimeLocal` từ Ngày 58 P1.3.
- DB sau chạy về đúng đường chuẩn (21 SP / 3 đơn / 4 danh mục); mã E2E đã được runner dọn cuối.
- **Tét Tơ chạy lại bằng tay, độc lập:** `pi-p4-e2e59.log` — **9/9 PASS, exit 0**, 418/Hydration = 0, baseline đúng. (Lưu ý: lần chạy đầu Tét Tơ gõ sai cú pháp, thiếu `--only=`, runner chạy toàn bộ suite; đã kill ngay giữa suite totp, xóa đúng 3 dòng dư tạo ra — 1 dòng `admin_two_factor` + 2 dòng `rate_limit_events` — bằng SQL trên DB test local, kiểm tra lại baseline 21/3/4, vouchers 0, 2FA 0. Chạy lại đúng `--only=day59voucher` thì 9/9 PASS.)
- Commit `2e7bde9` — "Ngày 59 P4: E2E form admin voucher với múi giờ trình duyệt America/Los_Angeles … 9/9 PASS" (mới: `e2e/day59-voucher-form.e2e.mjs`; sửa: `e2e/run.mjs` +1 dòng đăng ký suite).
- Giới hạn P4: chỉ kiểm trên Chrome headless qua CDP `Emulation.setTimezoneOverride` — đúng cơ chế Playwright dùng dưới nắp, nhưng chưa kiểm trên Playwright thật hay trình duyệt thật.

### P5. Chẩn đoán 3 null doanh thu — ĐẠT (chẩn đoán đã thêm; null KHÔNG tái hiện, nguyên nhân CHƯA RÕ)

- Thay đổi code: `readTotal(from, to, tag)` trong `e2e/day58.e2e.mjs` giờ trả `{ total, diag }`; khi `total === null` thì chụp screenshot `e2e/shots/day58-revenue-null-<tag>-<timestamp>.png` (tên duy nhất mỗi lần) + log 2 dòng: dòng 1 ghi check nào, selector nào (`p[textContent.trim()==='Tổng doanh thu'] → nextElementSibling`), url/title/readyState/`labelFound`/`pCount`/`nextText`/alert; dòng 2 ghi toàn bộ JSON nhận được (gồm 1200 ký tự đầu `innerText`). `extra` của cả 3 check doanh thu giờ kèm `diag` khi null. Không đổi logic đọc số, không thêm `waitFor` (để không che lỗi cần chẩn đoán).
- Suite day58 chạy liên tiếp **5 lần, cả 5 đều 19/19 PASS, exit 0**, không có dòng `P5-NULL` nào trong cả 5 log (0 screenshot null được chụp). Doanh thu hôm nay 745.900, 01/2025 = 0 ở cả 5 lần. Logs: `p5-day58-run1.log` … `p5-day58-run5.log`.
- Nguyên nhân 3 null ở run 1 Ngày 58: **CHƯA RÕ** — không khẳng định là flake. Cơ chế chẩn đoán đã ở trong code, sẵn sàng bắt lần tái hiện sau. Cộng 2 lần battery của Tét Tơ (day58 19/19 cả 2 lần) thì đã có 7 lần chạy liên tiếp xanh mà null không tái hiện.
- Commit `8b428cc` — "Ngày 59 P5: chẩn đoán 3 null doanh thu … 5 lần chạy day58 đều 19/19, null không tái hiện (CHƯA RÕ)" (sửa: `e2e/day58.e2e.mjs`).

### Ghi chú nhỏ — đếm 418/Hydration = 1 trong log P4 của team (đã giải thích, không phải lỗi thật)

- Log team `p4-voucher-form59.log` ghi "đếm 418/Hydration trong log: 1", trong khi Tét Tơ chạy lại ghi 0 và cả 2 lần battery đều ghi 0. Nguyên nhân đã xác định: dòng 7 của log team là `e2e: server lên tại http://localhost:3321 (PID 14183).` — chuỗi "418" nằm trong số PID **14183** (1-418-3), bộ đếm grep chuỗi "418" nên đếm nhầm. Không có HTTP 418 thật nào trong log. Ghi nhận để lần sau bộ đếm khớp từ "418" đúng nghĩa hơn; không đổi code vì việc này.

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### P1.3 (Ngày 54). SĐT trong CSV — CHƯA KIỂM (Henry)

- Chờ Henry mở CSV mẫu `~/workspace/day54-shots/pi-phone-sample54.csv` bằng đúng phần mềm shop dùng và trả lời 3 ý theo `pi-phone-check54.md`.

### P2 (Ngày 54). V1 ảnh URL → Blob thật — CHƯA KIỂM (Henry + team)

- Chờ Henry đồng ý dùng store Blob riêng và tự đặt token vào `.env` local. V1 LIVE chờ Henry đồng ý + đặt token. Khi chạy LIVE: mở trang nhìn tận mắt ảnh hiển thị, hoặc kiểm `naturalWidth > 0` bằng Playwright.

### B. Các mục khác chưa kiểm

- **Mục A (diễn tập khôi phục): vẫn CHƯA KIỂM, vòng 23** — chặn go-live, lập chỉ mục và chuyển khoản. Khi diễn tập, dùng một bản sao lưu mã hóa bằng khóa mới, và giữ bản cũ cho đến khi bản mới được xác minh.
- **Khóa:** trước go-live xoay lại một lần nữa, Henry tự đặt, không dán giá trị vào chat. (Cả 3 khóa đã xoay tối 05/12 nhưng đã đi qua chat nên vẫn tính là đã lộ theo chuẩn Claude.)
- **V1.1 LIVE + V1.2–V1.9 LIVE** với token thật: chưa chạy.
- **P6 — 2 câu hỏi của Claude (verdict Ngày 58) — team Ngày 59 KHÔNG code, chờ Henry:**
  1. Hủy đơn có trả lại lượt mã giảm giá không? Claude khuyến nghị CÓ — làm trong một transaction, idempotent (hủy hai lần chỉ trả một lần), và đánh dấu redemption, không xóa.
  2. CSV xuất đơn có thêm cột "Mã giảm giá" và "Giảm giá" ở cuối không? Claude khuyến nghị CÓ — đợi sau khi Henry kiểm xong CSV Ngày 54, vì cả hai đều đụng định dạng file mà phần mềm của shop đang đọc.
- **Giới hạn kiểm Ngày 59:** P3 gọi trực tiếp action qua stub request Next (không phải request HTTP thật); P4 chỉ kiểm trên Chrome headless qua CDP (chưa kiểm trên Playwright thật hay trình duyệt thật); P5 chưa tìm ra nguyên nhân 3 null (ghi CHƯA RÕ); test fail-closed của P3 dùng fault-injection bằng trigger DB test-local, không phải lỗi DB thật toàn cục.

## §6. Mức kiểm tối thiểu — battery đầy đủ (Tét Tơ kiểm độc lập, 06/12)

- **Battery run 1 (13:20:35–13:21:55 giờ VN, EXIT=1 — LỖI MÔI TRƯỜNG, không tính):** fail ở cổng test-db: cổng 3443 bị server mồ côi PID 13003 giữ (khởi 05:53, PPID=1, cwd là `.next/standalone` đã bị xóa; battery script từ chối tự tắt server của người khác). Đây là lỗi môi trường, không phải lỗi code. Tét Tơ kill đúng PID mồ côi đó (không sửa code) rồi chạy lại. Log `~/workspace/day59-shots/pi-battery59-run1.log`.
- **Battery run 1b: EXIT=0** (13:22:33–13:41:02 giờ VN, ~18,5 phút, log `~/workspace/day59-shots/pi-battery59-run1b.log` + `run-2026-12-06_13-22-33/`; HEAD `8b428cc`). verify: typecheck PASS, lint PASS, unit **824/824 PASS**, og-image **18/18**, build PASS, test-db **336/336 PASS**, test-security PASS, không có dòng `✖ failing tests:`. e2e **192/192 PASS** (shop 31, checkout 16, day58 19, day59voucher 9, admin 50, totp 13, quality 54), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false.
- **Battery run 2: EXIT=0** (13:41:21–13:58:26 giờ VN, ~17 phút, log `~/workspace/day59-shots/pi-battery59-run2.log` + `run-2026-12-06_13-41-21/`; HEAD `8b428cc`). verify: typecheck PASS, lint PASS, unit **824/824 PASS**, og-image **18/18**, build PASS, test-db **336/336 PASS**, test-security PASS, không có dòng `✖ failing tests:`. e2e **192/192 PASS** (cùng phân bổ), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false.
- test:head (chạy riêng sau khi khởi server standalone bằng `bash scripts/start-standalone.sh 3443` — home 200, log `~/workspace/day59-shots/pi-start-standalone59.log`): **6 PASS + 2 SKIP, exit 0**, log `~/workspace/day59-shots/pi-test-head59.log` (2 SKIP là trang volatile 404 — cần fixture trong DB, giống mốc Ngày 54–58). Đã tắt server 3443 sau khi xong để lần battery sau không kẹt cổng.
- So với mốc rc21 (unit ≥ 822, test-db ≥ 331, e2e ≥ 183 + test mới, og-image 18, test:head 6+2): unit 824 (+2 so với mốc, +2 so với Ngày 58), test-db 336 (+5 so với mốc, +5 so với Ngày 58), e2e 192 (+9 so với Ngày 58, đúng bằng suite day59voucher mới), og-image 18 (=), test:head 6+2 (=) — **số test không giảm ở cổng nào**, đủ điều kiện tag theo §0 (quyết định tag ở §10).
- Ghi chú đếm test mới: unit (script `test`) tăng 822 → 824 = **+2** (P2: giảm bằng 0 + liệt kê toàn bộ); test-db tăng 331 → 336 = **+5** (P3: 5 test placeOrder trực tiếp); e2e tăng 183 → 192 = **+9** (suite day59voucher). Tổng test mới của Ngày 59 = **16** (2 P2 + 5 P3 + 9 P4).
- Không sửa code để chạy battery (không có commit fix nào sau battery — cả 2 lần battery xanh ngay ở HEAD `8b428cc`). Không bị thay VM trong 2 lần battery đạt liên tiếp (run 1b + run 2).

## §8. Đếm file Ngày 59 + kết luận

- Diff so với `eb1b971` (4 commit team + báo cáo này): **16 file, +953/−39** (15 file team +842/−39; báo cáo này +111 dòng).
- Báo cáo này: 111 dòng, sha256 `ea3d918409ae62d66edd864dd826a927b65b1054740bd627d81835afc7cc09d4` (tại commit `fd100d9b4630bcf83e315e5e04ec26269947aaed`; commit §8 này chỉ thay placeholder sha256, số dòng không đổi).
- Kết luận: P1 ĐẠT (live rc20 xác nhận lần 3: health eb1b971, home 200, cron 401); P2 ĐẠT (gộp lỗi hết lượt + giảm bằng 0 vào câu chung, "chưa tới ngày bắt đầu" không tồn tại trong code, câu đơn tối thiểu giữ riêng là rủi ro chấp nhận được — 2 unit mới, Tét Tơ chạy lại 15/15 unit + 7/7 db); P3 ĐẠT (test gọi trực tiếp placeOrder: lần 11 bị chặn, đơn không mã không ảnh hưởng, IP hop cuối, chung khóa preview+placeOrder, fail-closed — 5 db mới, Tét Tơ chạy lại 5/5); P4 ĐẠT (e2e form admin voucher với timezone America/Los_Angeles: liệt kê + form sửa vẫn hiện 23:59 giờ VN, khách áp mã được — 9/9, Tét Tơ chạy lại 9/9); P5 ĐẠT (chẩn đoán null đã thêm; suite day58 chạy 5 lần đều 19/19, null không tái hiện, nguyên nhân CHƯA RÕ); đếm 418 = 1 trong log P4 của team đã giải thích là đếm nhầm PID 14183, không phải lỗi thật; battery 2 lần liên tiếp EXIT=0 (run 1b + run 2) + test:head 6+2, số test không giảm; P1.3 (Ngày 54) CHƯA KIỂM (chờ Henry mở CSV), P2 LIVE CHƯA KIỂM (chờ Henry đồng ý store + đặt token), mục A (diễn tập) vẫn CHƯA KIỂM (vòng 23), P6 chờ Henry (hủy đơn trả lượt + thêm 2 cột CSV); tag rc21 theo §0 do Pi Em quyết định ở §10.

## §10. Kiểm độc lập của Pi Em (chờ Pi Em điền)
