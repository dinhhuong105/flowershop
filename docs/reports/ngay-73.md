# Báo cáo Ngày 73 — Kiểm nhẹ, báo cáo ngắn (không có việc mới)

Repo: dinhhuong105/flowershop. Ngày 73 xong, đề xuất GIỮ tag v1.0-rc25 (không gắn rc26). Không đổi code production, không đổi test/script — chỉ đổi tài liệu (P1: mục A vòng 36). Không chạy battery đầy đủ, không chạy shop 10× (theo verdict Ngày 72).

## Hai yêu cầu đang chờ Henry (đưa lại ở đầu báo cáo, mỗi cái một dòng — theo verdict Ngày 72)
1. Kết nối Vercel (Henry đăng nhập qua trang connect) để kiểm chuỗi XFF thực — nếu chưa kết nối thì P1 XFF mãi "chưa kiểm". Việc dán ci.yml bằng tay là cách nhanh nhất để mở khóa CI, Henry mất khoảng 2 phút.
2. CI thật: token GitHub thiếu scope workflow — cần Henry dán ci.yml qua web GitHub hoặc đổi token có scope workflow.

## §0. Điều kiện đóng Ngày 72 + giá trị TBD của báo cáo Ngày 72
- Verdict Claude (chat 53f87ad7, ~18:45 giờ VN 07/12/2026): **Ngày 72 ĐÓNG, giữ v1.0-rc25, không gắn rc26.** P1 làm tốt (red-first 0/5 → 5/5, thử end-to-end dừng Postgres thật); P2 dừng routine shop 10× đúng verdict; bộ đếm cộng khớp (#418 48+2=50, rồi 51 sau battery Pi Em, đã dùng 6/20); bài học "đọc từ file đã commit" được áp dụng. Ngày 73: không chạy battery đầy đủ chỉ để theo dõi — chỉ kiểm nhẹ; báo cáo ngắn (~1 trang); nếu Henry kết nối Vercel hoặc sửa token thì việc đó thành P1 ngay; nếu #418 tái hiện thì mở mục điều tra riêng.
- Giá trị TBD của báo cáo Ngày 72: đẩy Ngày 72 → `f69cc21` (askpass #260); KHÔNG tag mới, giữ v1.0-rc25. SHA map Ngày 72 (day72-work → main, theo THỨ TỰ ĐẨY): 7ee09d4→cd0768a, c7df077→ad3dd25, 0c97b1a→8186ad1, b0b9b2a→f69cc21. Diff vs d4c2dda: 7 file, +185/−3. Xác nhận cây đã test = cây đã đẩy bằng tree hash: c7df077 ↔ ad3dd25 cùng tree `3aff4924837abb555a85b565858e660e2bed748d`; 0c97b1a ↔ 8186ad1 cùng tree `f0c905ea0344927ed9ea3534815892f19667159f`; b0b9b2a ↔ f69cc21 cùng tree `9966fded326a1e1f88ce2123e48b1f2aec259d88`.
- Kiểm live sau đẩy Ngày 72 ~18:42: smoke-live PASS 22/22 FAIL 0; `/api/health` commit `f69cc21`; `/tra-cuu-don-hang` 200; `/api/health/backup` ok.
- Báo cáo Ngày 72 tại `f69cc21`: 69 dòng, sha256 `33907a3ed65726b983e6065efb9c1e90cf59f5ef87ebba75c0bac11ebf072a45`.
- **Đính chính sau đẩy Ngày 72 lần 1 (Pi Em):** commit `29956c8` (askpass #261) điền §6 (cây sẽ đẩy = 0c97b1a + b0b9b2a) + §7 + §10 (1 file, 7+/6−; §7 còn 1 lần chữ "TBD" ở đoạn mô tả quy trình, §10 có 0 lần — đúng phạm vi kiểm); hash mới của file: `b852520b6727934bb8a2adcb299b94825f08f450fc313f2cb5281821f3bd60ab`.
- **Đính chính sau đẩy Ngày 72 lần 2 (Pi Em, theo verdict Claude):** commit `ac21872` (askpass #262) sửa 3 điểm verdict nêu (1 file, 3+/3−): (1) §5: Postgres "online suốt ca" → "online trừ khoảng thử P1" + ghi giờ kiểm uptime; (2) §7: thêm xác nhận tree hash 3 cặp cherry-pick đều bằng nhau; (3) §7: ghi hash file sau điền lần 1 (b852520b…). Hash mới của file sau đính chính lần 2: `92caafa894adae515c51662710fce5074239f63050d593e9c477b5c7938d6771`; local main = remote main = `ac21872`.
- **Tần suất tích lũy hiện nay:** "Connection closed" 0/100 lần chạy shop; sticky bar 1 rớt/150 lần kiểm tra; #418 1 rớt/51 lần chạy battery, lần cuối Ngày 70, đã dùng 6/20 battery của ngưỡng nâng cấp.

## §1. P0 — Kiểm nhẹ: ĐẠT, không có việc mới
- `v1.0-rc25^{commit}` = `19827c1`, HEAD lúc bắt đầu = `ac21872`.
- `/api/health`: kiểm lần đầu 18:46 giờ VN trả `29956c8` (deploy của đính chính lần 2 chưa lên kịp); kiểm lại 18:49 trả đúng `ac21872`. Trang chủ 200.
- smoke-live: PASS 22/22 FAIL 0 (kiểm ~18:47); `/tra-cuu-don-hang` 200; `/api/health/backup` ok.
- VM: uptime 1:52 lúc kiểm 18:46 giờ VN — cùng VM đã thay ~16:54 trong ca Ngày 71, không bị thay trong ca Ngày 73, không cần rebuild. Postgres online (kiểm 18:46 bằng `pg_lsclusters`: cluster 16 main, cổng 5432, online).
- DB local baseline nguyên vẹn: 21 SP / 3 đơn / 4 danh mục / 4 trang (kiểm 18:47 bằng psql qua DATABASE_URL trong `.env`, bỏ phần `?schema=` vì psql không nhận).
- Henry chưa hành động: Vercel `vercel status` = not_connected (không `~/.vercel`, không `VERCEL_TOKEN`); remote main không có `.github/workflows/ci.yml` (`git ls-tree origin/main --name-only .github/workflows/` trả rỗng). Không có P1 mới, không có #418 (không chạy battery, không chạy suite — không có lần tái hiện nào để ghi).

## §2. P1 — Trang chờ Henry: ĐẠT
- `docs/cho-henry-quyet-dinh.md` cập nhật ngày Ngày 73, mục A thành **vòng 36** (Ngày 35–73), ghi rõ "hoãn ≠ bỏ", vẫn chặn go-live, lập chỉ mục, chuyển khoản.
- Không thêm mục mới. XFF vẫn "chưa kiểm" — mục 6 trang chờ; CI thật vẫn bị chặn do token thiếu scope workflow — mục đã mở, chờ Henry hoặc đổi token; hai yêu cầu này đã đưa lại ở đầu báo cáo theo verdict.

## §3. Bộ đếm (không đổi trong ngày — không chạy battery, không chạy shop 10×)
- "Connection closed": 0/100 lần chạy shop (không có lần chạy mới; suite shop trong battery không chạy ngày này).
- Sticky bar: 1 rớt/150 lần kiểm tra (không cộng thêm — không có lần kiểm tra mới).
- #418: 1 rớt/51 lần chạy battery, lần cuối Ngày 70, đã dùng 6/20 battery của ngưỡng nâng cấp. Ngưỡng nâng cấp: lần tái hiện thứ 2 trong 20 battery tiếp theo (tính từ battery lần 2 Ngày 70) → thành mục điều tra riêng.

## §4. Cây sẽ đẩy
- Cây sẽ đẩy = `dee2ba3` + `7689ad7` (commit báo cáo này — chính là HEAD của branch, không phải một cây khác). Chỉ gồm 2 commit, đều chỉ đổi tài liệu; không có battery nên không có commit "điền số liệu" riêng. Pi Em kiểm nhẹ độc lập TRƯỚC khi đẩy để bao phủ đúng cây sẽ đẩy.
- Không có cherry-pick nhiều commit nên không cần xác nhận tree hash riêng (chỉ 1 commit P1 + 1 commit báo cáo; SHA map ở §5 ghi đủ).

## §5. Đẩy + kiểm live
- Đẩy → `827075b` (askpass #263); KHÔNG tag mới, giữ v1.0-rc25. SHA map Ngày 73 (day73-work → main, liệt kê theo THỨ TỰ ĐẨY): dee2ba3→04be2a7, 7689ad7→cc99e89, 2eac564→827075b. Diff vs ac21872: 2 file, +54/−2. Local main = remote main = `827075b`; branch day73-work/day73-push đã xóa. Xác nhận cây đã test = cây đã đẩy bằng tree hash (`git rev-parse <sha>^{tree}` — Pi Em chạy trực tiếp): dee2ba3 ↔ 04be2a7 cùng tree `9af99a772d18471aedabf172f424768dec334727`; 7689ad7 ↔ cc99e89 cùng tree `d37de9f01abbb6c4c0231242550782bec49b3cf2`; 2eac564 ↔ 827075b cùng tree `1c4b744e0eb415687daef065b400f9505282f288` — cả 3 cặp đều bằng nhau.
- Kiểm live sau đẩy ~18:55: smoke-live PASS 22/22 FAIL 0; `/api/health` commit `827075b`; `/tra-cuu-don-hang` 200; `/api/health/backup` ok.
- Báo cáo này: `docs/reports/ngay-73.md` tại `827075b`, 52 dòng, sha256 `070ab93cf00c69544fa33196d6fb7d78b5a2277659b099227645b4bc52d27c7a` (tính từ `git show 827075b:docs/reports/ngay-73.md` rồi `sha256sum` — file không chứa hash của chính nó).
- Cách xử lý TBD (quy tắc mới từ verdict Ngày 66, áp dụng cho chính báo cáo này): sau khi đẩy, Pi Em điền các giá trị thật (§5 + §10) bằng một commit đính chính chỉ gồm tài liệu — giống các ngày 67/68/69/70/71/72 đã làm — và ghi các giá trị đó ở §0 báo cáo Ngày 74. File báo cáo tại commit đẩy vẫn còn TBD là đúng quy trình (file không thể chứa SHA của chính commit nó nằm trong), miễn là TBD được điền ngay sau đó và §0 ngày sau có đủ giá trị.

## §6. Điều kiện tag Ngày 73
- Giữ v1.0-rc25 vì không đổi code production, không đổi test/script — chỉ đổi tài liệu (P1).

## §7. Ghi chú khác
- Mục A vẫn chặn go-live / lập chỉ mục / chuyển khoản; "hoãn ≠ bỏ" — không ngày nào diễn đạt như thể go-live đã gần.

## §10. Pi Em kiểm độc lập (điền sau khi đẩy — commit đính chính chỉ gồm tài liệu)

- Kiểm nhẹ độc lập: tự chạy lại smoke-live PASS 22/22 FAIL 0 và `/api/health` trả `ac21872` trước khi đẩy (18:51, đúng bản sẽ đẩy); sau khi đẩy, kiểm live lại ~18:55: smoke-live PASS 22/22 FAIL 0, `/api/health` trả `827075b`, `/tra-cuu-don-hang` 200, `/api/health/backup` ok.
- Sự cố giữa chừng (ghi trung thực): lệnh kiểm live sau đẩy lần đầu bị gián đoạn do máy chủ bị thay đúng lúc đang chạy (runtime restart; uptime 0 phút, Postgres chưa cài — `pg_lsclusters` không còn trên máy). Pi Em dựng lại NGAY theo quy tắc đứng: lần rebuild đầu kết thúc "KẾT QUẢ: FAIL" dù 9/9 tự kiểm baseline đều PASS (bước FAIL cụ thể không nằm trong phần tail log đã đọc — không suy đoán); chạy lại rebuild lần 2 → **PASS** (log pi-rebuild-vm73b.log, 0 dòng FAIL, Postgres online, baseline đúng 21/3/4), rồi chạy lại kiểm live từ đầu → đạt như trên. Xác nhận giữ tag v1.0-rc25 (không đổi code production, không đổi test/script — chỉ đổi tài liệu).
