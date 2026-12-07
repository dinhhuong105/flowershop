# Báo cáo Ngày 69 — Chẩn đoán có giới hạn lỗi sticky bar mobile + theo dõi flake shop

Repo: dinhhuong105/flowershop. Ngày 69 xong, đề xuất GIỮ tag v1.0-rc25 (không gắn rc26). Không đổi code production — chỉ đổi tài liệu. P1 chẩn đoán 40/40 lần không tái hiện lỗi sticky bar ("chưa tái hiện trong chẩn đoán có giới hạn", giữ nguyên code, không sửa gì); P2 flake "Connection closed" không tái hiện (0/50 lần liên tiếp), 10/10 lần pass đầy đủ 32/32; P3 mục A vòng 32.

## §0. Điều kiện đóng Ngày 68 + giá trị TBD của báo cáo Ngày 68
- Verdict Claude (chat c8216d2e, ~12:58 07/12/2026): **Ngày 68 ĐÓNG, giữ v1.0-rc25, không gắn rc26.** Claude quyết: lỗi sticky bar mobile **nên sửa, không chỉ theo dõi** — Ngày 69 làm một bước chẩn đoán có giới hạn.
- Giá trị TBD của báo cáo Ngày 68 (điền ở đây theo quy tắc mới): đẩy Ngày 68 → `c3d8d51` (askpass #250); KHÔNG tag mới, giữ v1.0-rc25. SHA map Ngày 68 (day68-work → main, theo THỨ TỰ ĐẨY): 64386b9→3e8d9bb, 04bf79d→9e049fe, 2e67794→eef4dbe, 2f3d797→266c1ef, 826de24→c3d8d51. Diff vs 2936ae9: 4 file, +103/−5. Local main = remote main = `c3d8d51` (lúc đẩy); branch day68-work/day68-push đã xóa.
- Kiểm live sau đẩy Ngày 68 ~12:55: smoke-live PASS 22/22 FAIL 0; `/api/health` commit `c3d8d51`; `/tra-cuu-don-hang` 200; `/api/health/backup` ok.
- Báo cáo Ngày 68 tại `c3d8d51`: 65 dòng, sha256 `0b00287abe28855afb9a275edd1cf4d8da2b956043da9fdca6e502c2cba64ff0`.
- §10 Ngày 68 (Pi Em): đọc trực tiếp log battery team lần 1 + lần 2 (EXIT=0, unit 880, test-db 366, e2e 258, og 18, 418=0; HEAD đầu = HEAD cuối mỗi lần; checker mới PASS cả 2 lần; bước test-battery-head PASS trong cả 2 lần) + log P3 (10 dòng đếm theo lần đều ghi "0 lan" cho "Connection closed"; lần 5/10 rớt check sticky bar mobile với lý do `hidden`) + battery Pi Em độc lập EXIT=0 cùng số (12:35–12:51, HEAD lúc kết thúc = 826de24 = đúng cây sẽ đẩy; bước test-battery-head trong battery Pi Em PASS 13/13) + test:head 6+2 EXIT=0.
- **Đính chính sau đẩy Ngày 68 (Pi Em đã làm ngay, 2 commit):** commit `e7d1a44` (askpass #251) điền §7 + §10 (1 file, 7+/5−; hash mới của file: `96ebcc6897cb2696b02be7738537ba792202e5adfa5da8e0b8131f1e46872f14`); commit `64d2b7f` (askpass #252) sửa §6 + §6b theo verdict (1 file, 2+/2−; §6: VM chỉ không thay trong ca team 11:37–12:24, VM bị thay sau đó trong ca kiểm độc lập của Pi Em; §6b: Pi Em chạy battery TRƯỚC khi đẩy trên 826de24, không phải sau khi đẩy trên main); hash mới của file sau cả 2 đính chính: `3f8c60de53fc6debca9fd76c51f1c2d959a258be138596a1511268752b9f7985`; local main = remote main = `64d2b7f`.

## §1. P0 — Xác minh đóng Ngày 68: ĐÃ XÁC MINH
- `v1.0-rc25^{commit}` = `19827c1`, HEAD lúc bắt đầu = `64d2b7f`, live `/api/health` trả `64d2b7f` (commit đính chính đã lên live).
- Lưu ý: lần kiểm đầu ca (~12:59) live còn trả `e7d1a44` (commit đính chính thứ nhất); kiểm lại sau ~2 phút live đã trả `64d2b7f`, trang chủ 200 — deploy lên chậm hơn chứ không phải chưa đẩy.
- DB local baseline nguyên vẹn: 21 SP / 3 đơn / 4 danh mục (kiểm bằng script Prisma trước khi làm việc; VM uptime 28 phút lúc bắt đầu ca — là VM đã thay ~12:31 và Pi Em đã dựng lại trong ca kiểm độc lập Ngày 68 — Postgres online và dữ liệu đủ, không cần rebuild).

## §2. P1 — Chẩn đoán có giới hạn lỗi sticky bar mobile: CHƯA TÁI HIỆN (0/40), giữ nguyên code
- Bối cảnh: check `390: thanh mua mobile (sticky buy bar) hiện khi cuộn` ở `e2e/shop.e2e.mjs` rớt 1 lần trong 10 lần chạy shop Ngày 68 (lần 5/10, 31/32) với lý do `hidden`; comment code "đo quá sớm" KHÔNG còn khớp vì poll đủ 5 giây mà bar vẫn hidden. Nghi vấn: lần cuộn không kích hoạt IntersectionObserver, hoặc trang chưa ổn định lúc cuộn.
- Phương pháp: chạy RIÊNG check này 40 lần (script `~/workspace/day69-shots/pi-p1-sticky-probe.mjs`), tái hiện đúng check ở `e2e/shop.e2e.mjs` dòng ~205–228: viewport 390×844, nav trang SP (slug `bo-cam-tu-cau-xanh-mat`, slug đầu tiên ở /hoa-tuoi theo thứ tự mặc định — như suite lấy), `window.scrollTo(0, document.body.scrollHeight)`, poll 10 lần × 500ms. Khác duy nhất: chạy riêng check (không chạy cả suite shop) + trang mới mỗi lần. Trước khi nav, chèn bằng `Page.addScriptToEvaluateOnNewDocument` một wrapper quanh `IntersectionObserver` ghi lại mọi lần `observe()` (target + opts) và mọi lần callback chạy (target, `isIntersecting`, `boundingClientRect.top`) cùng log sự kiện cuộn — không sửa code sản phẩm. Mỗi lần poll ghi đầy đủ: `scrollY`, `scrollHeight` (body + documentElement), `innerHeight`, class/rect/computed style của bar, rect của `#pdp-buy-box`, trạng thái observer, số ảnh đã tải xong, `fontsStatus`. Rớt thì chụp ảnh + dump JSON đầy đủ.
- Kết quả: **40/40 lần PASS, 0 lần rớt** (log `~/workspace/day69-shots/pi-p1-sticky-probe.log`, 07/12 13:03:06–13:04:57 giờ VN; 129 dòng). Bar hiện ở poll 1 trong 35/40 lần, poll 2 trong 5/40 lần. Không có ảnh chụp lúc rớt (không có lần rớt nào).
- Quan sát được từ log (ghi lại để đối chiếu nếu lỗi tái hiện sau này):
  - Observer của `#pdp-buy-box` được đăng ký trong mọi lần chạy (dt ~215–590ms sau khi trang tải), callback đầu tiên chạy ngay với `isIntersecting=false`, `top=928` (hộp mua nằm dưới màn hình lúc chưa cuộn).
  - Sau khi cuộn, `#pdp-buy-box` có `top ≈ -2300` (đã cuộn khỏi màn hình từ lâu), bar đổi class thành `visible translate-y-0`, rect `top=775, bottom=844` (đúng đáy viewport 844).
  - Cuộn là cuộn mượt (smooth scroll): `scrollY` ở poll 1 mới ~3209–3263, vẫn đang tăng dần về mức tối đa ~3909 — nhưng hộp mua đã ra khỏi màn hình từ sớm trong quá trình cuộn nên bar vẫn hiện kịp ở poll 1.
  - `scrollHeight` tăng từ 4689 (trước cuộn) lên 4753 (sau cuộn) — khoảng đệm 76px của bar render qua portal khi bar hiện.
  - Mọi lần chạy: `readyState=complete`, `matchMobile=true`, ảnh 5/5 đã tải xong, fonts `loaded` trước khi cuộn.
- Kết luận theo đặc tả: **"chưa tái hiện trong chẩn đoán có giới hạn"** — giữ nguyên code, không sửa gì (không sửa test, không sửa code sản phẩm, không sửa comment "đo quá sớm" vì chưa có bằng chứng nào cho thấy nó sai hay đúng).
- Giới hạn ghi rõ (không nói quá): chẩn đoán chạy check độc lập trên trang mới mỗi lần, KHÔNG phải trong ngữ cảnh suite shop đầy đủ — lần rớt Ngày 68 xảy ra sau nhiều bước trước đó (chuyển viewport 1440→390, nav lại trang SP) nên chưa loại trừ được lỗi timing chỉ xuất hiện trong ngữ cảnh đó; 40 lần 0 rớt cũng không chứng minh lỗi đã hết, chỉ là chưa tái hiện trong giới hạn này.

## §3. P2 — Theo dõi flake "Connection closed" của shop: ĐẠT, không tái hiện
- Suite shop chạy 10 lần liên tiếp (E2E_SKIP_BUILD=1; build từ battery Pi Em Ngày 68, cây 826de24 — chỉ khác docs so với cây hiện tại, không đổi code production nên SKIP_BUILD hợp lệ): **10/10 lần 32/32 PASS; 0 lần xuất hiện "Connection closed"** (log `~/workspace/day69-shots/pi-p2-shop10x69.log`, 07/12 13:06:16–13:13:20 giờ VN, mỗi lần 40–44s). Ghi rõ cả 2 mặt theo kỷ luật mới: "Connection closed" 0/10 lần, pass đầy đủ 32/32 là 10/10 lần.
- Tổng cộng flake "Connection closed" chưa tái hiện trong **50 lần chạy shop liên tiếp** (10 lần Ngày 65 + 10 lần Ngày 65 đính chính + 10 lần Ngày 66 + 10 lần Ngày 68 + 10 lần Ngày 69; Ngày 67 không chạy lại shop 10×, ghi rõ).
- Check sticky bar mobile cũng PASS trong cả 10 lần chạy suite này (nằm trong 32/32 mỗi lần) — phù hợp với kết quả chẩn đoán P1.
- Giữ nguyên allowlist, không nới rộng, không sửa code. Đường allowlist trong-cửa-sổ vẫn chỉ có unit test bao phủ, chưa từng bị lỗi thật kích hoạt — ghi rõ trạng thái này.

## §4. P3 — Trang chờ Henry: ĐẠT
- `docs/cho-henry-quyet-dinh.md` cập nhật ngày Ngày 69, mục A thành **vòng 32** (Ngày 35–69), ghi rõ "hoãn ≠ bỏ", vẫn chặn go-live, lập chỉ mục, chuyển khoản.
- Không thêm mục mới. XFF vẫn "chưa kiểm" — mục 6 trang chờ; CI thật vẫn bị chặn do token thiếu scope workflow — mục đã mở, chờ Henry hoặc đổi token; không nhắc riêng.

## §5. Battery + số test

- Battery lần 1: 13:14:38–13:32:52 giờ VN 07/12, **EXIT=0**, log `~/workspace/day69-shots/pi-battery69-run1.log`, per-step `run-2026-12-07_13-14-38`. HEAD lúc bắt đầu = HEAD lúc kết thúc = `a65cadd` (commit báo cáo); cây chỉ bẩn `.github/workflows/` chưa commit (ngoại lệ đứng ci.yml). Đối chiếu bằng `scripts/check-battery-head.sh` → **PASS**.
- Battery lần 2: 13:33:04–13:48:44 giờ VN 07/12, **EXIT=0**, log `~/workspace/day69-shots/pi-battery69-run2.log`, per-step `run-2026-12-07_13-33-04`. HEAD lúc bắt đầu = HEAD lúc kết thúc = `105cafe` (commit điền số liệu lần 1); cây chỉ bẩn `.github/workflows/` chưa commit. Đối chiếu bằng `scripts/check-battery-head.sh` → **PASS**.
- Số test (cả 2 lần battery giống nhau): **unit 880/880** (fail 0); **test-db 366/366** ("✖ failing tests:" = 0); **e2e 258/258** (shop 32, checkout 16, day58 19, day59voucher 9, day60ratelimit 15, day61edengift 14, day62reviewqueue 32, admin 54, totp 13, quality 54); **og-image 18/18**; **test-security 23 PASS, 0 FAIL**; **418/Hydration 0**; bước **test-battery-head PASS** trong cả 2 lần battery. test:head: **6 PASS + 2 SKIP, EXIT=0** (log `~/workspace/day69-shots/pi-test-head69.log`, chạy riêng trên cây 105cafe sau battery 2 — chỉ khác cây cuối ở commit điền số liệu lần 2 này, chỉ sửa `docs/reports/ngay-69.md`, nên kết quả áp dụng được cho cây sẽ đẩy).
- VM trong ca Ngày 69: không bị thay trong ca team (uptime lúc bắt đầu 28 phút — là VM đã thay ~12:31 và Pi Em đã dựng lại trong ca kiểm độc lập Ngày 68 — Postgres online suốt, không cần rebuild).

## §6. Cây battery vs cây sẽ đẩy (rào chắn P3(a) Ngày 66, ghi rõ — không để chênh lệch âm thầm)

- Battery 1 chạy trên `a65cadd` (commit báo cáo Ngày 69, chứa toàn bộ P0–P3 + bản nháp báo cáo). Đối chiếu bằng checker mới → PASS (HEAD đầu = HEAD cuối, chỉ bẩn `.github/workflows/`).
- Battery 2 chạy trên `105cafe` (commit điền số liệu lần 1 — chỉ sửa `docs/reports/ngay-69.md`). Đối chiếu bằng checker → PASS.
- Cây sẽ đẩy = `105cafe` + commit điền số liệu lần 2 này (chỉ `docs/reports/ngay-69.md`, diff xác minh dưới đây chỉ có 1 file tài liệu). Chênh lệch duy nhất là điền số liệu tài liệu; Pi Em chạy battery độc lập TRƯỚC khi đẩy trên đúng cây sẽ đẩy để bao phủ đúng cây đã đẩy.

## §7. Đẩy + kiểm live

- Đẩy → `5f6dfb3` (askpass #253); KHÔNG tag mới, giữ v1.0-rc25. SHA map Ngày 69 (day69-work → main, liệt kê theo THỨ TỰ ĐẨY): d791277→f67184a, a65cadd→2ce3440, 105cafe→e5bba45, c072385→5f6dfb3. Diff vs 64d2b7f: 2 file, +73/−2. Local main = remote main = `5f6dfb3`; branch day69-work/day69-push đã xóa.
- Kiểm live sau đẩy ~14:10: smoke-live PASS 22/22 FAIL 0; `/api/health` commit `5f6dfb3`; `/tra-cuu-don-hang` 200; `/api/health/backup` ok.
- Báo cáo này: `docs/reports/ngay-69.md` tại `5f6dfb3`, 71 dòng, sha256 `374454493b520eab9cd9728617efa164b34a77d84c2c89f5612b0e5ed4f7b80c` (tính từ `git show 5f6dfb3:docs/reports/ngay-69.md` rồi `sha256sum` — file không chứa hash của chính nó).
- Cách xử lý TBD (quy tắc mới từ verdict Ngày 66, áp dụng cho chính báo cáo này): sau khi đẩy, Pi Em điền các giá trị thật (§7 + §10) bằng một commit đính chính chỉ gồm tài liệu — giống các ngày 67/68 đã làm — và ghi các giá trị đó ở §0 báo cáo Ngày 70. File báo cáo tại commit đẩy vẫn còn TBD là đúng quy trình (file không thể chứa SHA của chính commit nó nằm trong), miễn là TBD được điền ngay sau đó và §0 ngày sau có đủ giá trị.

## §8. Điều kiện tag Ngày 69

- Giữ v1.0-rc25 vì không đổi code production — chỉ đổi tài liệu (P1 + P2 không sửa code; P3 chỉ đổi tài liệu).

## §9. Ghi chú khác

- Mục A vẫn chặn go-live / lập chỉ mục / chuyển khoản; "hoãn ≠ bỏ" — không ngày nào diễn đạt như thể go-live đã gần.

## §10. Pi Em kiểm độc lập (điền sau khi đẩy — commit đính chính chỉ gồm tài liệu)

- Đã đọc trực tiếp log battery team lần 1 + lần 2 (EXIT=0, unit 880, test-db 366, e2e 258, og 18, 418=0; HEAD đầu = HEAD cuối mỗi lần; checker mới PASS cả 2 lần; bước test-battery-head PASS trong cả 2 lần) + log P1 (đọc trực tiếp: dòng tổng kết ghi "40 lan — PASS 40, FAIL 0; visible o poll: 1:35, 2:5"; lần duy nhất xuất hiện chữ "FAIL" trong log là trong dòng tổng kết đó, tức FAIL 0 — không có lần rớt nào; bar hiện ở poll 1 trong 35/40 lần, poll 2 trong 5/40 lần; đọc trực tiếp dòng cuối của lần 40: scrollY ở poll 1 là 3263 đang tăng về ~3909 do smooth scroll, buy-box top −2347, bar visible translate-y-0, rect top=775 bottom=844) + log P2 (đọc trực tiếp: cả 10 lần đều "TỔNG: 32 PASS, 0 FAIL", "Connection closed: 0 lan" — 10 dòng đếm; check sticky bar PASS trong cả 10 lần suite) + chạy battery Pi Em độc lập EXIT=0 cùng số (13:49–14:06, log pi-verify-full69-main.log; HEAD lúc kết thúc = c072385 = đúng cây sẽ đẩy; bước test-battery-head trong battery Pi Em PASS 13/13) + test:head 6+2 EXIT=0 (log pi-test-head69.log). Xác nhận giữ tag v1.0-rc25 (không đổi code production).
