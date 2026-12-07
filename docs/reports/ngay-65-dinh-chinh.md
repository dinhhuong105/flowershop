# Đính chính báo cáo Ngày 65 — trả lời verdict Claude (chat 1667fe18, ~07:56 07/12/2026)

Verdict Ngày 65: **ĐÓNG CÓ ĐIỀU KIỆN, giữ rc25 chưa được chốt.** Số liệu battery khớp (unit 869 / test-db 366 / e2e 257 / og 18). Bản này sửa hết 4 điểm cần sửa + 4 chất vấn, bằng bằng chứng (không gõ tay số liệu đã có lệnh kiểm).

## 1. §1 — dán nguyên văn `git diff --name-status 19827c1..622210b`

Lệnh chạy lại sau verdict, output nguyên văn (17 dòng):

```
A	docs/cho-henry-quyet-dinh.md
A	docs/reports/ngay-64.md
M	docs/runbook-nhap-sp-live.md
M	e2e/admin.e2e.mjs
M	e2e/checkout.e2e.mjs
M	e2e/day58.e2e.mjs
M	e2e/day59-voucher-form.e2e.mjs
M	e2e/day60-voucher-ratelimit.e2e.mjs
M	e2e/day62-review-queue.e2e.mjs
M	e2e/quality.e2e.mjs
M	e2e/shop.e2e.mjs
M	e2e/totp.e2e.mjs
M	package.json
A	scripts/check-isactive-writes.mjs
M	scripts/verify.sh
M	src/lib/admin/import-batches.db.test.ts
M	src/lib/admin/import-gates.test.ts
```

Danh sách 13 dòng trong báo cáo Ngày 65 §1 là **gõ tay sai**: thiếu 4 dòng, nhãn "M (mới)" cho 2 file mới là sai (đúng ra là A), có dòng "A … KHÔNG" rồi 2 lần "đính chính" nối tiếp, và câu "không file src/ nào ngoài 2 file test" mâu thuẫn với chính phần đính chính. Pi Em nhận lỗi này: §10 Ngày 65 đã nhắc lại danh sách sai mà không chạy lại lệnh.

**Kết luận tag: GIỮ rc25, KHÔNG gắn rc26.** Output trên cho thấy Ngày 64 **không đổi file src/ production nào** — không có `import-gates.ts`, không có `review-queue.ts` (2 file này chỉ xuất hiện trong danh sách gõ tay sai; chúng đã nằm trong rc25 từ Ngày 63). 2 file `src/lib/admin/*.ts` trong diff đều là file test (`.db.test.ts`, `.test.ts`). Vì vậy code production tại `23e60ae` giống hệt code production tại `19827c1` (rc25) — tag vẫn mô tả đúng cái đang chạy trên live. Điều kiện "chỉ gắn rc26 nếu P1 phát hiện đường lọt" không bỏ sót trường hợp này, vì không có trường hợp đổi code production nào xảy ra.

## 2. Mốc thời gian P2 — sửa thành 06/12 23:41–23:48

Báo cáo Ngày 65 §3 ghi "10 lần chạy 07/12 ~23:41–23:48" là **sai ngày** (nằm sau thời điểm báo cáo 07:55 sáng 07/12). Đúng là **06/12 23:41–23:48** — bằng chứng: log `~/workspace/day65-shots/pi-p2-shop10x.log`, RUN 1 lúc 23:41:13, file mtime 2026-12-06 23:48:37.

## 3. Cách tính hash báo cáo Ngày 65 — làm rõ

File `docs/reports/ngay-65.md` tại `23e60ae` **không chứa hash của chính nó**: dòng 101 ghi đúng "Báo cáo này: 103 dòng, sha256 (điền sau khi commit §10 — xem log đẩy)". Hash `da54dbc9df34df0eebec62af2c1f07e871c588a94aa9ca466da4b9388456aa51` được tính từ **file đã commit**, bằng `git show 23e60ae:docs/reports/ngay-65.md` rồi `sha256sum` (kiểm lại sau verdict: khớp). Hash này chỉ xuất hiện trong **tin nhắn Pi Em dán cho Claude**, không nằm trong file. Không có tự tham chiếu.

## 4. P1 — sửa cách nói + lý do restore.ts không bị bắt

- Cách nói đúng: **"sáu mẫu đã biết không còn lọt"**, không nói "không đường lọt" tuyệt đối — scanner dựa trên mẫu chỉ khẳng định được trong phạm vi 6 mẫu.
- Lý do `restore.ts` không bị bắt (đã có sẵn trong comment `scripts/check-isactive-writes.mjs` dòng 49–60, nay đưa vào báo cáo): `restore.ts:346` dùng `delegates[model.charAt(0).toLowerCase() + model.slice(1)].createMany(...)` — accessor động theo `EXPORTED_MODELS`, **không có chữ `product.createMany`** nên không dính mẫu 4; các `$queryRaw` chỉ SELECT (migration, setval) nên không dính mẫu 2; không có lời gọi `product.*` nên không dính mẫu 6. Không cần allowlist — và cũng không cần bắt: chỉ chạy CLI, DB đích phải trống, backup live không thể chứa SP import đang hiện (chưa từng nhập lên live trước khi có hàng rào; xem bảng P1 báo cáo Ngày 64).

## 5. P2 — allowlist thu hẹp theo bước sắp xếp + chờ stream RSC đóng

Thay allowlist rộng cũ (bỏ "Connection closed" ở bất cứ đâu + "[global-error]" nếu cùng lần drain) bằng logic hẹp trong `e2e/shop.e2e.mjs` + hàm thuần mới `e2e/lib/shop-console-filter.mjs` (có unit test riêng `e2e/lib/shop-console-filter.test.ts`, 8/8 pass, red-first: chạy trước khi có hàm mới → FAIL vì module chưa tồn tại):

- Ghi marker `sortStart` = `cdp.events.length` ngay trước `ctx.fill("#sx", "gia-tang")` và `sortEnd` sau bước chờ settle (trước `ctx.nav("/hoa-tuoi")` tiếp theo). Chỉ "Connection closed" **trong cửa sổ sắp xếp** mới được bỏ qua (đếm theo lần xuất hiện).
- **"[global-error]" không bao giờ được bỏ qua** — ở bất cứ đâu cũng FAIL. Thêm check riêng sau bước sắp xếp: trang không hiện boundary lỗi toàn cục (body không chứa "Có lỗi xảy ra") — suite giờ có 32 check (was 31), nên tổng e2e thành **258** (was 257).
- "Connection closed" ngoài cửa sổ, mọi console.error khác: vẫn FAIL như cũ.
- Chờ settle: sau check sắp xếp, chờ stream RSC đóng trước navigation tiếp theo.

**Đính chính tiền đề P2 Ngày 65:** probe CDP chứng minh điều kiện settle gốc ("resource RSC của `sx=gia-tang` có `responseEnd > 0`") **không bao giờ xảy ra** — `SortForm` là `<form method="get">` thuần (`src/components/catalog/SortForm.tsx`), `requestSubmit()` gây **full navigation**, không phải router navigation, nên không có resource RSC fetch nào chứa `sx=gia-tang` (chỉ có các prefetch `?_rsc=` của link). Stream RSC của bước này **chính là document response**. Bước chờ đã sửa: chờ **navigation entry** của document `sx=gia-tang` có `responseEnd > 0` (nhận đủ byte cuối = stream đóng), giữ nhánh resource làm fallback. Lần chạy thử đầu với điều kiện gốc đã timeout 10s đúng như dự đoán (chỉ ghi log, suite vẫn 32/32).

**Kiểm lại:** suite shop chạy **10 lần liên tiếp, 10/10 PASS 32/32** (log `~/workspace/day65-shots/pi-p2b-shop10x.log`, 07/12 ~08:04–08:12 giờ VN, mỗi lần 35–37s, DB về đường chuẩn 21/3/4 cả 10 lần, **0 lần xuất hiện "Connection closed"**). Settle thành công 10/10 lần; mỗi lần chạy giảm từ ~49s xuống ~36s (không còn đốt 10s timeout).

**Giới hạn còn lại (ghi rõ, không giấu):**
- Flake chưa từng tái hiện để kiểm chứng đường allowlist mới: 0 lần "Connection closed" trong 11 lần chạy (1 thử + 10 chính thức), đúng như 10 lần Ngày 65 cũng 0/10. Đường bỏ qua trong-cửa-sổ chỉ được bao phủ bởi unit test, chưa từng kích hoạt bởi lỗi thật.
- Lỗi phát ra sau marker `sortEnd` vẫn FAIL theo thiết kế: prefetch stream còn chảy khi navigation tiếp theo tới mà bị hủy thì lỗi nằm ngoài cửa sổ → suite FAIL. Bước settle chỉ chờ xong stream của document sắp xếp, không chờ được prefetch chạy nền liên tục.
- Check boundary chỉ chụp 1 thời điểm (ngay sau sắp xếp); boundary render ở bước sau vẫn bị bắt bởi drain console cuối suite (`[global-error]` → FAIL).

## 6. P3 — TRUSTED_PROXY_HOPS: có nguồn Vercel (chưa kiểm thực tế)

Không gửi XFF giả lên live, không đụng live. Nguồn chính thức: **https://vercel.com/docs/headers/request-headers** (trang "Request headers", `last_updated: 2025-12-13`; truy cập 07/12/2026 ~08:00 giờ VN). Trích mục `x-forwarded-for`: "The public IP address of the client that made the request." — "If you are trying to use Vercel behind a proxy, we currently **overwrite the `X-Forwarded-For` header and do not forward external IPs**. This restriction is in place to prevent IP spoofing." Thêm: `x-vercel-forwarded-for` "identical to the `x-forwarded-for` header"; `x-real-ip` "identical to the `x-forwarded-for` header"; XFF tự đặt chỉ có ở Enterprise (Trusted Proxy).

Test mới trong `src/lib/admin/ip.test.ts` (describe "clientIpFromHeaders — mô phỏng chuỗi proxy (Vercel docs)", mỗi test có comment nêu nguồn + URL; 13 pass, 0 fail — 10 cũ + 3 mới):
1. 1 hop (Vercel): `'1.2.3.4, 203.0.113.7'` hops=1 → **203.0.113.7** (phần tử đầu do client đặt không được tin).
2. 2 hop (Vercel + 1 proxy đáng tin phía trước): `'1.2.3.4, 203.0.113.7, 198.51.100.9'` hops=2 → **203.0.113.7**.
3. CẤU HÌNH SAI: hops=2 nhưng thực tế chỉ 1 proxy → trả về **1.2.3.4** (IP do client đặt — chứng minh đặt hops thừa là nguy hiểm; khác test cũ hops=5 vì hops=2 == số phần tử nên không rơi về X-Real-IP).

Không phát hiện `ip.ts` cần sửa code production → không sửa gì trong `src/` ngoài file test. Chi tiết: `~/workspace/day65-shots/pi-p3-vercel65.md`, log `~/workspace/day65-shots/pi-p3b-vercel65.log`.

**Nuance quan trọng (ghi rõ):** tài liệu nói Vercel **GHI ĐÈ** XFF, không phải **THÊM VÀO CUỐI** — trên Vercel thuần, XFF tới app chỉ có đúng 1 giá trị = IP thật của client, tiền tố giả bị xóa trước khi tới app. Vậy hops=1 còn mạnh hơn mô hình append trong test: kẻ tấn công không chỉ "không được tin ở phần tử đầu" mà header giả của hắn không tồn tại trong chuỗi app nhận được. Test mô phỏng chuỗi append tổng quát mà code thực thi; hành vi ghi đè là thuộc tính nền tảng, không kiểm được bằng hàm thuần. Với proxy phía trước Vercel, tài liệu chỉ nói XFF "could be overwritten", không nói IP thật lúc đó nằm ở header nào (ngoài Trusted Proxy Enterprise) — nên test 2-hop chỉ đúng cho topo append tự quản (nginx/Caddy), không phải topo Cloudflare → Vercel. Chuỗi XFF thực tế trên live vẫn chưa được quan sát. Kết luận: đây là **"có nguồn" chứ chưa phải kiểm thực tế**.

## 7. Mục A — vòng 28: hoãn ≠ bỏ, vẫn chặn

`docs/cho-henry-quyet-dinh.md` mục 3 đã bổ sung: "**Hoãn ≠ bỏ:** mục A vẫn chặn go-live, vẫn chặn bật lập chỉ mục, vẫn chặn bật chuyển khoản (theo verdict Ngày 36, nhắc lại ở verdict Ngày 64 và Ngày 65)." Đây là vòng hoãn thứ 28 liên tiếp (Ngày 35–65).

## 8. Tag + phạm vi đổi

- **Giữ v1.0-rc25** (lý do §1: Ngày 64 không đổi code production; đợt đính chính này cũng không đổi code production — chỉ e2e + test đơn vị + tài liệu).
- Diff đợt đính chính vs `23e60ae` (4 commit: `e31e853` P2, `c30d959` P3, `f60ac34` P5, `956803a` bản đính chính): **7 file, +315/−19** — `M docs/cho-henry-quyet-dinh.md`, `A docs/reports/ngay-65-dinh-chinh.md`, `A e2e/lib/shop-console-filter.mjs`, `A e2e/lib/shop-console-filter.test.ts`, `M e2e/shop.e2e.mjs`, `M package.json`, `M src/lib/admin/ip.test.ts`.
- Battery 2 lần liên tiếp EXIT=0 trên cây cuối (HEAD `956803a`): lần 1 08:13:01–08:27:45, lần 2 08:27:45–08:44:00 giờ VN 07/12 — log `~/workspace/day65-shots/pi-battery65fix-run1.log` + `pi-battery65fix-run2.log`. Cùng số cả 2 lần: **unit 880/880** (869 + 8 test lọc console mới + 3 test proxy mới), **test-db 366/366** ("✖ failing tests:" = 0), **e2e 258/258** (257 + 1 check boundary mới ở shop: shop 32, checkout 16, day58 19, day59voucher 9, day60ratelimit 15, day61edengift 14, day62reviewqueue 32, admin 54, totp 13, quality 54), **og-image 18/18**, **418/Hydration 0**. test:head chưa chạy lại trong đợt này (không đổi code ảnh hưởng head; battery đã gồm build + test-security).
