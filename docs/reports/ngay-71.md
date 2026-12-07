# Báo cáo Ngày 71 — Bổ sung log chẩn đoán #418 (test-only) + theo dõi thụ động

Repo: dinhhuong105/flowershop. Ngày 71 xong, đề xuất GIỮ tag v1.0-rc25 (không gắn rc26). Không đổi code production — chỉ đổi test + tài liệu. P1: log lần rớt #418 Ngày 70 KHÔNG ghi URL/route/viewport/thời điểm nên đã thêm chú thích ngữ cảnh vào đường ghi log lỗi console của suite quality (red-first 1/5 → 5/5, probe CDP thật PASS, suite quality 54/54); P2 flake "Connection closed" không tái hiện (0/100 lần tích lũy), 10/10 lần pass đầy đủ 32/32; P3 mục A vòng 34.

## §0. Điều kiện đóng Ngày 70 + giá trị TBD của báo cáo Ngày 70
- Verdict Claude (chat 4ee935d2, ~16:19 07/12/2026): **Ngày 70 ĐÓNG, giữ v1.0-rc25, không gắn rc26.** Claude chấp nhận kết luận "chưa tái hiện" cho sticky bar (chẩn đoán đã dùng hết giới hạn, quay lại theo dõi thụ động; khi báo tỉ lệ, ghi cả mẫu số đầy đủ: 1 rớt/140 nếu tính 10 lần Ngày 68, hoặc 1/130 như báo cáo). #418 KHÔNG theo dõi riêng như một đề mục, nhưng không coi là nhiễu — React #418 với args HTML là hydration mismatch, tức tín hiệu phía sản phẩm.
- Quyết định của Claude về #418: (1) Giữ bộ đếm 418 trong battery và ghi tần suất tích lũy ở mỗi báo cáo (dạng "1/N battery, lần cuối Ngày 70"). (2) Việc nhỏ chỉ sửa phía test cho Ngày 71 (nếu chưa có): kiểm tra log lần rớt có ghi URL/route đang được axe quét khi #418 xảy ra không; nếu chưa có, thêm vào đường ghi log lỗi console của suite quality: URL trang, viewport và thời điểm. (3) Ngưỡng nâng cấp: nếu #418 tái hiện lần 2 trong 20 battery tiếp theo, chuyển thành mục điều tra riêng (rà các thành phần render phụ thuộc thời gian, locale hoặc giá trị ngẫu nhiên giữa server và client); nếu không tái hiện thì cứ để bộ đếm tự bắt. (4) Không sửa code production dựa trên 1 lần rớt.
- Giá trị TBD của báo cáo Ngày 70 (điền ở đây theo quy tắc mới): đẩy Ngày 70 → `0659e44` (askpass #255); KHÔNG tag mới, giữ v1.0-rc25. SHA map Ngày 70 (day70-work → main, theo THỨ TỰ ĐẨY): 2345b9e→0ec2544, ef790d6→87e6f91, a74ea5b→4cacbe2, 2aba22d→0659e44. Diff vs 93b5e54: 4 file, +157/−2. Local main = remote main = `0659e44` (lúc đẩy); branch day70-work/day70-push đã xóa.
- Kiểm live sau đẩy Ngày 70 ~16:17: smoke-live PASS 22/22 FAIL 0; `/api/health` commit `0659e44`; `/tra-cuu-don-hang` 200; `/api/health/backup` ok.
- Báo cáo Ngày 70 tại `0659e44`: 60 dòng, sha256 `242a395ec5fcd55349c43977e4345632cee82275dbe8168c5974599f7948eb79`.
- §10 Ngày 70 (Pi Em): đọc trực tiếp log battery team lần 1 (EXIT=0, unit 880, test-db 366, e2e 258, og 18, 418=0; HEAD đầu = HEAD cuối = ef790d6; checker PASS cả SHA rút gọn lẫn đầy đủ; bước test-battery-head PASS) + log battery team lần 2 CHẠY ĐẦU RỚT (đọc trực tiếp: EXIT=1, TỔNG e2e 257 PASS 1 FAIL, dòng FAIL ghi "exception: Uncaught Error: Minified React error #418; visit https://react.dev/errors/418?args[]=HTML", đếm 418/Hydration = 1, rớt check "không lỗi console/exception — vòng axe" của suite quality; log lần chạy rớt giữ nguyên pi-battery70-run2.log + per-step run-2026-12-07_15-10-02) + log điều tra quality 3 lần (đọc trực tiếp: cả 3 lần 54/54 PASS, đếm 418 = 0) + log battery team lần 2 CHẠY LẠI (run2b, EXIT=0, 258/258, 418=0) + log P1 (đọc trực tiếp: suite30x có 30 dòng "32 PASS", các dòng "Connection closed" đều ghi "0 lan"; variant40x dòng tổng kết "40 lan — PASS 40, FAIL 0; visible o poll: 1:40"; file diag 30 dòng tất cả verdict visible, poll 1) + log P2 (đọc trực tiếp: 10 dòng đếm "0 lan" cho "Connection closed", 10 lần "TỔNG: 32 PASS, 0 FAIL") + battery Pi Em độc lập EXIT=0 cùng số (15:58–16:12, log pi-verify-full70-main.log; HEAD lúc kết thúc = 2aba22d = đúng cây sẽ đẩy; bước test-battery-head trong battery Pi Em PASS 13/13; đếm 418 = 0 — lỗi #418 KHÔNG tái hiện trong battery Pi Em) + test:head 6+2 EXIT=0.
- **Đính chính sau đẩy Ngày 70 (Pi Em đã làm ngay, 1 commit):** commit `8c40210` (askpass #256) điền §6 (cây sẽ đẩy = a74ea5b + 2aba22d) + §7 + §10 (1 file, 7+/6−; §7 còn 1 lần chữ "TBD" ở đoạn mô tả quy trình, §10 có 0 lần — đúng phạm vi kiểm); hash mới của file: `dc5440f49c7a8eadd2f3b0a4b69cea1ce40568d121c16966fd4005743f123693`; local main = remote main = `8c40210`.
- **Tần suất tích lũy lỗi #418 (theo quyết định của Claude):** 1 lần rớt / 45 lần chạy battery tính tới hết Ngày 70 (lần cuối: Ngày 70, battery lần 2 chạy đầu, suite quality, vòng axe). Ghi dạng này trong mọi báo cáo từ nay.

## §1. P0 — Xác minh đóng Ngày 70: ĐÃ XÁC MINH
- `v1.0-rc25^{commit}` = `19827c1`, HEAD lúc bắt đầu = `8c40210`, live `/api/health` trả `8c40210` (commit đính chính đã lên live), trang chủ 200.
- DB local baseline nguyên vẹn: 21 SP / 3 đơn / 4 danh mục / 4 trang (kiểm bằng script Prisma trước khi làm việc; VM uptime 1:49 lúc bắt đầu ca — là VM đã thay ~12:31 và Pi Em đã dựng lại trong ca kiểm độc lập Ngày 68 — Postgres online và dữ liệu đủ, không cần rebuild).

## §2. P1 — Bổ sung log chẩn đoán #418 cho suite quality: ĐẠT (test-only)
- Kiểm tra log lần rớt: dòng FAIL trong `~/workspace/day70-shots/run-2026-12-07_15-10-02/e2e-2026-12-07T08-15-59.log` (dòng 490) chỉ có message + stack chunk JS (`exception: Uncaught Error: Minified React error #418; ... @ ` — phần URL sau `@` trống), KHÔNG ghi URL/route đang được axe quét, KHÔNG ghi viewport, KHÔNG ghi thời điểm. Nguyên nhân: `drainConsoleErrors()` trong `e2e/lib/cdp.mjs` định dạng lỗi không kèm ngữ cảnh trang (URL của exception là URL file chunk JS, thường trống; console.error/log.error cũng không có URL trang); đoạn "vòng axe" trải 15 lần nav (5 cỡ màn hình × 3 trang) nên từ log cũ không xác định được trang/viewport gây lỗi. (PASS cuối trước FAIL là axe @1440 `/hoa-tuoi/bo-hong-do-tinh-yeu`, nhưng lỗi có thể đã nổ ở trang trước đó trong đoạn hoặc nổ trễ — không kết luận được.)
- Sửa (chỉ phía test, không sửa code sản phẩm): `e2e/lib/cdp.mjs` — lớp `CDP` thêm map ngữ cảnh trang theo phiên + `setPageCtx(sessionId, patch)`; `onmessage` đóng dấu mỗi event CDP bằng `_ctx = { url, viewport, ts }` (thời điểm ISO UTC lúc sự kiện tới) khi phiên đã có ngữ cảnh; `drainConsoleErrors()` thêm tiền tố `[<thời điểm> <URL trang> @<viewport>] ` vào mỗi dòng lỗi (chỉ gồm trường có mặt; event không có `_ctx` drain như cũ, không có chuỗi "undefined"). `e2e/lib/ctx.mjs` — `nav()` ghi URL (route, vd `/hoa-tuoi/bo-hong-do-tinh-yeu`) và `viewport()` ghi cỡ màn hình (`390x844`) vào ngữ cảnh trước khi thực hiện. Không đổi hành vi lọc: `filterShopConsoleErrors` và `strip404` đều khớp bằng `.includes()` nên tiền tố không làm lệch; `Checks.check` không cắt ngắn detail nên dòng log mới in đầy đủ.
- Red-first: file test mới `e2e/lib/cdp-console-ctx.test.ts` (5 ca: exception/console.error/log.error có `_ctx` → đủ 3 trường; event không `_ctx` → như cũ; drain với `since` → giữ chú thích). Trước khi sửa: **1 pass / 4 fail** (log `~/workspace/day71-shots/pi-p1-test-red.log`, tsx exit=1; đúng 4 ca chú thích rớt). Sau khi sửa: **5/5 pass** (log `~/workspace/day71-shots/pi-p1-test-green.log`). Đăng ký file test mới vào `scripts.test` trong `package.json` — `npm run test:registration` PASS (132 file test đều đã đăng ký).
- Chứng minh end-to-end bằng CDP thật (script `~/workspace/day71-shots/pi-p1-cdp-probe.mjs`, không commit): mở Chrome thật, arm console watch, nav `/hoa-tuoi` ở 390×844 qua đúng đường dây `createPageCtx`, gây 1 console.error + 1 uncaught exception giả, rồi drain — kết quả **PASS**, cả 2 dòng đều có đủ 3 trường: `[2026-12-07T09:22:24.683Z /hoa-tuoi @390x844] console.error: PI71-PROBE-ERR` và `[2026-12-07T09:22:24.686Z /hoa-tuoi @390x844] exception: Uncaught Error: PI71-PROBE-EXC` (log `~/workspace/day71-shots/pi-p1-cdp-probe.log`; thời điểm là ISO UTC).
- Không vỡ suite: chạy riêng suite quality 1 lần đầy đủ sau khi sửa — **54/54 PASS, đếm 418 = 0, exit=0** (log `~/workspace/day71-shots/pi-p1-quality1x.log`, 07/12 16:22:35–16:27:45 giờ VN, 300s).
- Giới hạn ghi rõ: chú thích được đóng dấu theo ngữ cảnh CUỐI CÙNG mà runner đã ghi trước khi sự kiện tới (nav/viewport gần nhất); lỗi từ trang cũ tới trễ sau khi đã nav sang trang mới có thể bị gắn nhầm trang mới — hiếm, và vẫn hơn hẳn log cũ (không có gì). Không sửa code production vì #418; không điều tra sâu nguyên nhân #418 trong ngày này.
- Ngưỡng nâng cấp (Claude đặt, để các ngày sau theo dõi): nếu #418 tái hiện lần 2 trong 20 battery tiếp theo (tính từ battery lần 2 Ngày 70), chuyển thành mục điều tra riêng — rà các thành phần render phụ thuộc thời gian, locale hoặc giá trị ngẫu nhiên giữa server và client. Nếu không tái hiện thì cứ để bộ đếm tự bắt.

## §3. P2 — Theo dõi thụ động: ĐẠT, không tái hiện
- Suite shop chạy 10 lần liên tiếp (E2E_SKIP_BUILD=1; build từ battery Pi Em Ngày 70, cây 2aba22d — chỉ khác docs/test so với cây hiện tại, không đổi code production nên SKIP_BUILD hợp lệ): **10/10 lần 32/32 PASS; 0 lần xuất hiện "Connection closed"** (log `~/workspace/day71-shots/pi-p2-shop10x71.log`, 07/12 16:28:40–16:35:55 giờ VN, mỗi lần 42–46s; 10 dòng đếm "0 lan", 10 lần "TỔNG: 32 PASS, 0 FAIL", 0 dòng FAIL thật). Ghi rõ cả 2 mặt theo kỷ luật mới: "Connection closed" 0/10 lần, pass đầy đủ 32/32 là 10/10 lần.
- Tổng cộng flake "Connection closed" chưa tái hiện trong **100 lần chạy shop liên tiếp** (90 lần tới hết Ngày 70 + 10 lần Ngày 71 — nguồn: 50 lần tới hết Ngày 69 + 30 lần từ P1 bước 1 Ngày 70 + 10 lần từ P2 Ngày 70 + 10 lần từ P2 Ngày 71).
- Sticky bar: theo dõi thụ động trong 10 lần suite trên — PASS trong cả 10 lần (nằm trong 32/32 mỗi lần); không chẩn đoán thêm. Tỉ lệ tích lũy: **1 lần rớt / 140 lần kiểm tra** (tính cả 10 lần Ngày 68; 1/130 nếu chỉ tính từ sau lần rớt — ghi rõ mẫu số dùng).
- Lỗi #418: 1 lần rớt / 45 lần chạy battery, lần cuối Ngày 70 (đếm = 0 trong cả 10 lần suite shop Ngày 71 và trong lần chạy quality riêng §2).
- Giữ nguyên allowlist, không nới rộng, không sửa code. Đường allowlist trong-cửa-sổ vẫn chỉ có unit test bao phủ, chưa từng bị lỗi thật kích hoạt — ghi rõ trạng thái này.

## §4. P3 — Trang chờ Henry: ĐẠT
- `docs/cho-henry-quyet-dinh.md` cập nhật ngày Ngày 71, mục A thành **vòng 34** (Ngày 35–71), ghi rõ "hoãn ≠ bỏ", vẫn chặn go-live, lập chỉ mục, chuyển khoản.
- Không thêm mục mới. XFF vẫn "chưa kiểm" — mục 6 trang chờ; CI thật vẫn bị chặn do token thiếu scope workflow — mục đã mở, chờ Henry hoặc đổi token; không nhắc riêng.

## §5. Battery + số test
- Battery lần 1: TBD.
- Battery lần 2: TBD.
- Số test (cả 2 lần battery): TBD.
- VM trong ca Ngày 71: TBD.

## §6. Cây battery vs cây sẽ đẩy (rào chắn P3(a) Ngày 66, ghi rõ — không để chênh lệch âm thầm)
- Battery 1 chạy trên TBD (commit báo cáo Ngày 71, chứa toàn bộ P0–P3 + bản nháp báo cáo). Đối chiếu bằng checker mới → TBD.
- Battery 2 chạy trên TBD (commit điền số liệu lần 1 — chỉ sửa `docs/reports/ngay-71.md`). Đối chiếu bằng checker → TBD.
- Cây sẽ đẩy = TBD + TBD (điền lần 2) — nêu cả hai dạng như trên (commit điền lần 2 chính là HEAD của branch, không phải một cây khác). Chênh lệch duy nhất là điền số liệu tài liệu; Pi Em chạy battery độc lập TRƯỚC khi đẩy trên đúng cây sẽ đẩy để bao phủ đúng cây đã đẩy.

## §7. Đẩy + kiểm live
- Đẩy → `TBD` (askpass #TBD); KHÔNG tag mới, giữ v1.0-rc25. SHA map Ngày 71 (day71-work → main, liệt kê theo THỨ TỰ ĐẨY): TBD. Diff vs 8c40210: TBD file, +TBD/−TBD. Local main = remote main = TBD; branch day71-work/day71-push đã xóa.
- Kiểm live sau đẩy: TBD.
- Báo cáo này: `docs/reports/ngay-71.md` tại TBD, TBD dòng, sha256 TBD (tính từ `git show <sha>:docs/reports/ngay-71.md` rồi `sha256sum` — file không chứa hash của chính nó).
- Cách xử lý TBD (quy tắc mới từ verdict Ngày 66, áp dụng cho chính báo cáo này): sau khi đẩy, Pi Em điền các giá trị thật (§7 + §10) bằng một commit đính chính chỉ gồm tài liệu — giống các ngày 67/68/69/70 đã làm — và ghi các giá trị đó ở §0 báo cáo Ngày 72. File báo cáo tại commit đẩy vẫn còn TBD là đúng quy trình (file không thể chứa SHA của chính commit nó nằm trong), miễn là TBD được điền ngay sau đó và §0 ngày sau có đủ giá trị.

## §8. Điều kiện tag Ngày 71
- Giữ v1.0-rc25 vì không đổi code production — chỉ đổi test (chú thích log lỗi console, test mới) + tài liệu (P1 + P2 không sửa code; P3 chỉ đổi tài liệu).

## §9. Ghi chú khác
- Mục A vẫn chặn go-live / lập chỉ mục / chuyển khoản; "hoãn ≠ bỏ" — không ngày nào diễn đạt như thể go-live đã gần.
- Tần suất tích lũy từ nay ghi trong mọi báo cáo: "Connection closed" 0/100 lần chạy shop; sticky bar 1 rớt/140 lần kiểm tra; #418 1 rớt/45 lần chạy battery (lần cuối Ngày 70). Ngưỡng nâng cấp #418: lần tái hiện thứ 2 trong 20 battery tiếp theo (tính từ battery lần 2 Ngày 70) → thành mục điều tra riêng.

## §10. Pi Em kiểm độc lập (để trống — Pi Em điền trước khi đẩy)
- (Pi Em điền: đọc trực tiếp log battery team lần 1 + lần 2 + log P1 + log P2 + chạy battery Pi Em + test:head, đối chiếu số, xác nhận tag.)
