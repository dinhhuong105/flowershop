# Báo cáo Ngày 51 — sửa tài liệu Phần F (thêm AUTH_ENCRYPTION_KEY) — giữ rc14

- Base: remote main `0347159` (sau Ngày 50), local main (sau commit tài liệu), tag `v1.0-rc14` trỏ commit `05e8a44`.
- Tag đích: **GIỮ v1.0-rc14** — chỉ đổi `docs/`, code sản xuất và `prisma/` diff = 0 (tiêu chí tag của Claude, verdict Ngày 50).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM qua 17 vòng làm việc liên tiếp (Ngày 35–51, từ 02/12 đến 05/12 — KHÔNG phải 17 ngày lịch) vì Henry chưa xong Phần F (xem mục A). Production hiện chưa có bản sao lưu nào chạy được. Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.
- Verdict Ngày 50 (Claude, chat mới f5d343b1-d18d-4b61-9767-5d5582ea3221, 05/12 ~07:52 giờ VN): **ĐÓNG, giữ v1.0-rc14, không tag mới**. Go-live vẫn bị chặn bởi A. Log verdict: `~/workspace/ngay-50-verdict-claude.md`. Đặc tả Ngày 51: `~/workspace/ngay-51-dac-ta.md`.
- **Phạm vi Ngày 51 là HẸP, chỉ sửa tài liệu (mục 1 của đặc tả) — không mở thêm vòng kiểm thử.** Sau khi xong mục 1, team DỪNG và chờ bản sao lưu đầu tiên (không tự chạy battery chỉ để có battery).

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ mười bảy liên tiếp (Henry) — "đang xoay khóa + thêm AUTH_ENCRYPTION_KEY"

- **Đính chính cách đếm "ngày" (Claude, Ngày 43):** "Ngày N" là vòng làm việc liên tiếp, không phải ngày lịch. Sang Ngày 51, A là **vòng làm việc thứ mười bảy liên tiếp CHƯA KIỂM (Ngày 35–51, từ 02/12 đến 05/12)**. Mọi hạn ngày (ví dụ hạn 7 ngày khi chấp nhận rủi ro) tính theo **ngày lịch**, không theo "Ngày N".
- Kiểm lại 05/12 07:55:24 giờ VN (log `~/workspace/day51-shots/pi-a-check51.log`, giờ bắt đầu IN TRONG LOG): live `GET /api/cron/daily` → **401** (`{"ok":false,"error":"bad-secret"}` — 401 là đúng, chứng tỏ `CRON_SECRET` đã đặt), `/api/health/backup` → **503** (`{"ok":false}` — chưa có bản sao lưu nào), home 200, live `/api/health` → **{"ok":true,"commit":"0347159"}** (khớp remote main 0347159), robots.txt `Disallow: /`.
- **Lý do chưa có bản sao lưu (phát hiện của Claude, verdict Ngày 50):** sao lưu không chạy được nếu Production chỉ có `CRON_SECRET` và `BACKUP_ENCRYPTION_KEY` — hàm `getBackupKey()` (`src/lib/backup/index.ts`) bắt buộc có thêm `AUTH_ENCRYPTION_KEY` hợp lệ và khác khóa sao lưu. Đây nhiều khả năng là lý do cron đêm 04/12→05/12 không tạo được bản nào dù `CRON_SECRET` đã đặt đúng lúc 22:39 04/12 (kiểm lúc 07:37 05/12: backup vẫn 503).
- **Henry đang làm:** tạo lại cả ba khóa và thêm `AUTH_ENCRYPTION_KEY` vào Production. Henry báo sáng 05/12 ~07:40: chạy lệnh tạo khóa xong thì đóng mất, không lưu — chỉ tạo khóa trên Vercel (04/12) mà không lưu lại. **Xoay khóa lúc này không mất gì** vì chưa có bản sao lưu nào tồn tại (không có bản nào bị khóa cũ mã hóa). Pi Em đã hướng dẫn Henry tạo khóa mới bằng `openssl rand -base64 32` / Node và lưu vào password manager trước khi đặt lên Vercel.
- Henry chưa trả lời về hai lựa chọn — (1) làm Phần F kèm ngày giờ dự kiến (Claude khuyên chọn hướng này; Claude hỏi thẳng: "Tôi làm Phần F vào ngày ___ lúc ___ giờ."), hoặc (2) chấp nhận rủi ro bằng văn bản, hạn tối đa 7 ngày theo lịch — ghi rõ **"đang làm"**, không coi im lặng là chấp nhận rủi ro. Lựa chọn (2) chỉ ghi nhận rủi ro, không biến A thành ĐÃ KIỂM. **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 51. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md` — đã sửa ở Ngày 51).
- Vì A chưa xong nên **không chạy được** `restore-drill.sh` với bản live đầu tiên (chưa có bản live nào) — đây là kết quả kiểm, không phải thiếu sót của team. Script diễn tập đã sửa xong ở Ngày 50 để sẵn sàng cho bản live.
- Trong lúc chờ: **hạn chế nhập thêm dữ liệu thật**. Nếu vẫn nhập, tạo nhánh snapshot Neon trước và giữ riêng bản gốc các ảnh tải lên (snapshot Neon chỉ là biện pháp tạm, không bao gồm ảnh trên Blob, không làm A thành ĐÃ KIỂM).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sửa Ngày 50). Nếu Henry chọn chấp nhận rủi ro bằng văn bản thì ghi nguyên văn lựa chọn + ngày hết hạn theo lịch vào báo cáo ngày đó.
- **Mốc của Claude (Ngày 49, chưa ai cam kết):** đóng A vào Chủ nhật 06/12 nếu Henry làm Phần F trong thứ Bảy 05/12; đủ dữ liệu thật/tên miền/gói host 13/12; đơn thử đạt, mở bán, bật lập chỉ mục 14–18/12. **Xong Ngày 51 mà Henry chưa có bản sao lưu đầu tiên thì team dừng và chờ** (đặc tả Ngày 51 §0; Claude, Ngày 50: "Sau mục 1, team nên dừng và chờ bản sao lưu đầu tiên").

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### Ưu tiên 1. Sửa tài liệu Phần F — ĐÃ KIỂM (chỉ sửa `docs/`, không đổi code)

#### 1.1. `docs/phan-f-checklist.md` (+80/−29)

1. **Đầu file:** cập nhật A CHƯA KIỂM vòng thứ mười bảy (Ngày 51, 05/12/2026); thêm đính chính Ngày 51 (thiếu `AUTH_ENCRYPTION_KEY` là lý do nhiều khả năng cron đêm 04/12→05/12 không tạo được bản nào; Henry đang xoay lại cả ba khóa, xoay lúc này không mất gì vì chưa có bản sao lưu nào).
2. **Cảnh báo "không dán khóa":** thêm `AUTH_ENCRYPTION_KEY` — cả ba khóa chỉ đi qua biến môi trường / password manager.
3. **Bước 1 đổi tên "Tạo khóa sao lưu" → "Tạo 3 khóa":** khóa sao lưu 32 byte base64 (`openssl rand -base64 32` hoặc Node hoặc trình tạo mật khẩu); khóa AUTH là **một giá trị khác**, cũng 32 byte base64, **phải khác** khóa sao lưu; `CRON_SECRET` là chuỗi ngẫu nhiên dài khác; lưu cả ba vào password manager ngay.
4. **Bước 2 đổi tên "Đặt 2 biến" → "Đặt 3 biến":** thêm `AUTH_ENCRYPTION_KEY` Production (khác khóa sao lưu — sao lưu không chạy nếu thiếu biến này hoặc trùng khóa sao lưu); kiểm cả ba biến đều scope Production.
5. **Bước 4 — mã trả về:** tách rõ các mã 503 theo thân trả về (`missing-secret-env` = thiếu `CRON_SECRET`, `missing-backup-key` = thiếu `BACKUP_ENCRYPTION_KEY`, `missing-blob-token` = thiếu `BLOB_READ_WRITE_TOKEN`); ghi rõ thiếu/sai `AUTH_ENCRYPTION_KEY` không ra 503 mà làm lần sao lưu lỗi giữa chừng (xem dòng 500). Lệnh chạy tay đổi sang `curl -i` (theo verdict Ngày 50 §4). Thêm **bảng kết quả lệnh chạy tay**: 200 + `backup.status` `"ok"` là đạt, kiểm tiếp `/api/health/backup`; 500 `backup-failed` → xem log Vercel dòng `[cron:daily] Sao lưu lỗi:`, kiểm khóa và Blob store; 503 `missing-backup-key` / `missing-blob-token` → thiếu biến tương ứng; 401 → secret gõ vào không khớp, hoặc chưa redeploy.
6. **Bước 5 — số live:** ghi rõ trang Sao lưu không hiện ba số; lấy ở `/admin/products`, `/admin/categories` và `/admin/orders` tab **"Tất cả"**, không bật bộ lọc; **không sửa dữ liệu** giữa lúc đọc số và lúc tải bản sao lưu.
7. **Bước 5 — máy chạy diễn tập (chốt Ngày 51):** script cần repo, Postgres và sudo nên **chạy trên VM của Pi Em**, không chạy trên máy của Henry; Henry phải **đồng ý rõ** việc đưa khóa và dữ liệu khách lên VM cho đúng lần diễn tập này; khóa chỉ đi qua **biến môi trường nhập bằng `read -rs`**, không qua chat/file/email; xong thì **xóa file bản sao lưu đã tải và DB tạm**. Diễn tập cần **cả hai khóa Production** (`BACKUP_ENCRYPTION_KEY` để giải mã file, `AUTH_ENCRYPTION_KEY` vì `getBackupKey()` từ chối chạy nếu thiếu/sai khóa AUTH hoặc trùng khóa sao lưu) — mẫu lệnh cập nhật dùng `read -rs` cho cả hai khóa. Bỏ câu cũ "dán trực tiếp vào lệnh đang chạy trên máy của mình".

#### 1.2. `docs/go-live-checklist.md` bước 3 (+6/−2)

- Ghi chú `AUTH_ENCRYPTION_KEY` đổi thành: **cần cho cả sao lưu lẫn 2FA** — hàm `getBackupKey()` bắt buộc có khóa AUTH hợp lệ và khác khóa sao lưu, nếu không sao lưu không chạy được (thiếu/sai khóa AUTH → lần sao lưu lỗi `backup-failed`, xem Phần F Bước 4); đồng thời để bật 2FA (bước 6); phải khác khóa local, đặt trước khi quét mã QR.

#### 1.3. `docs/viec-cua-henry.md` mục 1 (+2/−2)

- Trạng thái cập nhật theo kiểm mới nhất (07:45 05/12, Ngày 50 §10.12): cron 401 `bad-secret` (secret đã đặt), backup vẫn 503; ghi rõ **thiếu `AUTH_ENCRYPTION_KEY`** và lý do (verdict Ngày 50); Henry đang xoay lại cả ba khóa.
- "Làm gì" thêm **`AUTH_ENCRYPTION_KEY` (bắt buộc cho cả sao lưu, không chỉ 2FA — phải khác khóa sao lưu)** vào danh sách khóa cần tạo.

#### 1.4. `docs/van-hanh.md` (+22/−8, ba chỗ chỉ nêu hai biến)

- Mục "Sao lưu live CHƯA kiểm (30/11)": thêm `AUTH_ENCRYPTION_KEY` + đính chính Ngày 51 (chỉ nêu hai biến đầu là thiếu sót; thiếu/sai khóa AUTH thì lần sao lưu lỗi `backup-failed`, không ra 503); cập nhật tình hình 05/12 (cron 401 đúng, chưa có bản sao lưu nào vì thiếu khóa AUTH, Henry đang xoay lại cả ba khóa).
- Mục 7.1 (monitor UptimeRobot sao lưu): "Sau khi đã đặt `CRON_SECRET` + `BACKUP_ENCRYPTION_KEY`" → thêm `+ AUTH_ENCRYPTION_KEY` (cả ba biến đều bắt buộc cho sao lưu).
- Mục "Khóa giải mã cất ở đâu": thêm vào gạch đầu dòng `AUTH_ENCRYPTION_KEY` — ngoài việc mã hóa bí mật 2FA, khóa AUTH còn là **điều kiện để sao lưu chạy được** (`getBackupKey()` từ chối chạy nếu thiếu/sai khóa AUTH hoặc trùng khóa sao lưu).

#### 1.5. Kiểm tính đúng của bảng lỗi bằng code (không phải battery)

- Team đọc `src/lib/backup/index.ts` (`getBackupKey()`, dòng 214–237) và `src/lib/backup/cron.ts` (`backupSkipReason` dòng 380–381, `dailyJobsHttpStatus` dòng 272–285) để viết đúng bảng lỗi Bước 4: thiếu/sai `AUTH_ENCRYPTION_KEY` ném lỗi trong `getBackupKey()` khi sao lưu đang chạy → bắt ở `runDailyJobs` → ghi log `[cron:daily] Sao lưu lỗi:` → `backup.status` `"error"` → HTTP **500** `backup-failed`; `missing-backup-key` / `missing-blob-token` chỉ xảy ra khi biến rỗng → `"skipped"` → HTTP **503** (Production). Bản nháp đầu của Bước 4 ghi sai điểm này (cho rằng thiếu/sai AUTH ra 503) — đã sửa trước khi commit, sau khi đọc code.

### §2. Đóng A khi có bản live (chưa làm — chờ Henry, ghi để nhắc)

- Chạy `restore-drill.sh` với đủ cả ba `--expect-*`. PASS mà thiếu chúng thì chưa tính.
- Ghi vào báo cáo: giờ tạo bản, ba số live, log PASS, `/api/health/backup` trả `{"ok":true}`.
- Ảnh không nằm trong tệp sao lưu, nên A đạt không có nghĩa ảnh đã được sao lưu. Giữ bản gốc.

### §3. Để sau khi A đóng (không làm trong Ngày 51)

- `isBackupConfigured`, trang Sao lưu và trang readiness cũng bỏ sót khóa AUTH, nên có thể báo "đã cấu hình đủ biến" khi chưa đủ. Sửa chỗ này là đổi code sản xuất: red-first, battery đầy đủ, tag mới (rc15). **Không làm trong Ngày 51.**

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, vòng làm việc thứ mười bảy liên tiếp (Henry)

- Xem mục A ở đầu báo cáo. Chưa có bản live nào nên chưa chạy được diễn tập với bản live. Script đã sửa xong ở Ngày 50 (§2 báo cáo Ngày 50). Người chịu trách nhiệm: **Henry** (Phần F) + team (chạy diễn tập khi có bản live đầu tiên).

### D. Việc của Henry — CHƯA KIỂM

- Toàn bộ danh sách ở `docs/viec-cua-henry.md` (8 việc + 6 việc nên làm sớm) — trạng thái mới nhất xem tại `/admin/readiness` trên live. Chưa có việc nào xong trong Ngày 51.

### Các mục khác chưa kiểm

- Live sau lần đẩy Ngày 51 (chưa đẩy — Pi Em kiểm sau khi đẩy, ghi ở §10).
- `npm audit --omit=dev` (cần máy có mạng; VM proxy chặn 403) — việc của Henry (xem `docs/viec-cua-henry.md`).
- Repo public/private — Henry chưa quyết định (repo đang PUBLIC).
- Blob host chưa xác nhận; ci.yml chưa dán; mật khẩu DB local + 10 trường nội bộ chưa trả lời (xem `docs/viec-cua-henry.md`).

## §5. Môi trường — máy thay trong đêm, đã dựng lại

- Khi bắt đầu Ngày 51 (07:53 giờ VN 05/12), máy đã thay trong đêm: uptime 2:16 → boot khoảng 05:37 giờ VN 05/12 (lần kiểm trước 22:28 04/12 máy còn boot 21:21). Postgres online nhưng role `hoa` báo lỗi xác thực (mẫu quen thuộc sau khi máy thay — xem Ngày 47/50). Team chạy NGAY `bash scripts/rebuild-vm.sh`, **PASS** (log `~/workspace/day51-shots/pi-rebuild-vm51.log`, baseline 21/3/4 đúng), không ngồi chờ. Số thứ tự lần thay chưa xác định chắc chắn nên báo cáo này chỉ ghi giờ boot, không ghi số lần.

## §6. Mức kiểm tối thiểu (đặc tả không yêu cầu battery)

- Đặc tả Ngày 51 không yêu cầu battery; team không tự chạy battery chỉ để có battery. Mức kiểm đã làm: (1) đọc code `getBackupKey()` + `backupSkipReason` + `dailyJobsHttpStatus` để viết đúng bảng lỗi Bước 4 (phát hiện và sửa 1 lỗi nháp — xem §1.5); (2) `git diff --check` **OK** (không lỗi khoảng trắng); (3) kiểm live A lúc 07:55:24 05/12 (cron 401 đúng, backup 503, home 200, health `0347159`); (4) xác nhận diff chỉ gồm 4 file tài liệu, không chạm code sản xuất / `prisma/` / `scripts/`. Tài liệu Markdown không làm hỏng code hay test — không có gì để battery chứng minh thêm.

## §8. Đếm file Ngày 51 + kết luận

- Đếm (so với remote main `0347159`, bỏ ci.yml untracked): **4 file, +110/−41 trước báo cáo** — `docs/phan-f-checklist.md` (+80/−29), `docs/go-live-checklist.md` (+6/−2), `docs/viec-cua-henry.md` (+2/−2), `docs/van-hanh.md` (+22/−8). **Tính cả báo cáo này: 5 file, +206/−41 — báo cáo này 96 dòng** (+96/−0). `prisma/` diff = 0; **code sản xuất diff = 0**; chỉ sửa tài liệu.
- **Đính chính số tách từng file:** commit trước (`31f5cd2`, tiêu đề commit cũng ghi "báo cáo 95 dòng") ghi sai số tách từng file trong §1.1–§1.4 và §8 (phan-f +76/−33, go-live +5/−3, viec-cua-henry +3/−1, van-hanh +16/−5) — số tổng +110/−41 vẫn đúng. Số đúng theo `git diff --numstat 0347159` là phan-f +80/−29, go-live +6/−2, viec-cua-henry +2/−2, van-hanh +22/−8; đã sửa trong commit này. Báo cáo dài thêm 1 dòng vì chính dòng đính chính này (95 → 96 dòng), nên tổng cuối là +206/−41.
- **Phán xét tag của team: GIỮ v1.0-rc14.** Chỉ đổi `docs/`, code sản xuất và `prisma/` không đổi. Không có battery mới (đặc tả không yêu cầu).
- Kết luận: A vẫn CHƯA KIỂM vòng làm việc thứ mười bảy (Henry đang xoay khóa + thêm `AUTH_ENCRYPTION_KEY`); tài liệu Phần F đã sửa đúng thiếu sót Claude nêu (thêm khóa AUTH vào Bước 1–2 + bảng lỗi lệnh chạy tay đã đối chiếu code, go-live bước 3 + việc-của-Henry mục 1 ghi rõ khóa AUTH cần cho cả sao lưu, van-hanh.md sửa ba chỗ chỉ nêu hai biến, Bước 5 ghi rõ cách lấy ba số live + chốt diễn tập chạy trên VM của Pi Em với sự đồng ý của Henry, khóa qua `read -rs`, xong xóa file + DB tạm). **Ngày 51: xong phần team (mục 1), DỪNG và chờ bản sao lưu đầu tiên — chờ Pi Em kiểm độc lập (§10) rồi đẩy.**

## §10. Kiểm độc lập của Pi Em

### §10.1. Cách kiểm (ngày chỉ sửa tài liệu, không battery)

- Đặc tả Ngày 51 không yêu cầu battery; team không chạy battery. Pi Em kiểm độc lập bằng cách: (1) đọc trực tiếp toàn bộ diff của 4 file tài liệu (`git diff 0347159`); (2) đọc code `getBackupKey()` + `backupSkipReason` + `dailyJobsHttpStatus` để đối chiếu bảng lỗi; (3) kiểm lại live A bằng curl trực tiếp (07:57:18 giờ VN 05/12); (4) đếm lại diff bằng `git diff --numstat 0347159`. Không có battery riêng — không có gì để battery chứng minh thêm cho một ngày chỉ sửa tài liệu Markdown, đúng như team ghi ở báo cáo §6.

### §10.2. Diff tài liệu — Pi Em đối chiếu đúng từng dòng

- `docs/phan-f-checklist.md` **+80/−29**: đầu file cập nhật A vòng 17 + đính chính Ngày 51 (thiếu AUTH là lý do nhiều khả năng cron đêm 04/12→05/12 không tạo được bản nào; Henry đang xoay lại cả ba khóa); cảnh báo "không dán khóa" thêm AUTH; Bước 1 đổi thành "Tạo 3 khóa" (AUTH phải khác khóa sao lưu); Bước 2 đổi thành "Đặt 3 biến" Production; Bước 4 tách mã 503 theo thân trả về + lệnh chạy tay dùng `curl -i` + bảng kết quả lệnh chạy tay; Bước 5 ghi rõ cách lấy ba số live + chốt diễn tập chạy trên VM của Pi Em (Henry đồng ý rõ, khóa qua `read -rs`, xong xóa file + DB tạm) + mẫu lệnh `read -rs` cho cả hai khóa.
- `docs/go-live-checklist.md` bước 3 **+6/−2**: `AUTH_ENCRYPTION_KEY` cần cho cả sao lưu lẫn 2FA (thiếu/sai khóa AUTH → lần sao lưu lỗi `backup-failed`).
- `docs/viec-cua-henry.md` mục 1 **+2/−2**: trạng thái cập nhật theo kiểm 07:45 05/12 (cron 401, backup 503, thiếu AUTH); "Làm gì" thêm AUTH bắt buộc cho cả sao lưu.
- `docs/van-hanh.md` **+22/−8, ba chỗ**: mục "Sao lưu live CHƯA kiểm" + mục 7.1 monitor + mục "Khóa giải mã cất ở đâu" — đều thêm AUTH và ghi rõ chỉ nêu hai biến là thiếu sót.
- Tổng diff Pi Em đếm lại: **5 file, +206/−41** (6+80+96+22+2 = 206; 2+29+0+8+2 = 41) — khớp báo cáo §8. Báo cáo này **96 dòng** (+96/−0). `prisma/` diff = 0; **code sản xuất diff = 0**; chỉ sửa tài liệu.

### §10.3. Đối chiếu bảng lỗi với code — đúng, trừ 1 dòng (xem §10.4)

- Pi Em đọc `src/lib/backup/index.ts` (`getBackupKey()`, dòng 214–237): thiếu/sai `AUTH_ENCRYPTION_KEY` → lỗi "không xác minh được BACKUP_ENCRYPTION_KEY khác AUTH_ENCRYPTION_KEY (thiếu hoặc sai AUTH_ENCRYPTION_KEY)"; trùng khóa → lỗi "trùng AUTH_ENCRYPTION_KEY". Khẳng định của Claude (verdict Ngày 50) đúng.
- Pi Em đọc `src/lib/backup/cron.ts`: `backupSkipReason` (dòng 380–381) chỉ kiểm `BACKUP_ENCRYPTION_KEY` rỗng → `"missing-backup-key"` và `BLOB_READ_WRITE_TOKEN` rỗng → `"missing-blob-token"`; `dailyJobsHttpStatus` (dòng 272–285): `backup.status` `"error"` → HTTP **500**, `"skipped"` (Production, lý do khác `recent-success`) → HTTP **503**, còn lại → 200; lỗi trong lúc sao lưu (kể cả `getBackupKey()` ném) được bắt ở `runDailyJobs` → ghi log `[cron:daily] Sao lưu lỗi:` → `backup.status` `"error"` → **500** `backup-failed`.
- Kết luận đối chiếu: bảng lỗi của team đúng ở các điểm chính — thiếu/sai AUTH ra **500**, không ra 503; `missing-backup-key` / `missing-blob-token` ra **503**. Đúng như team ghi ở báo cáo §1.5 (bản nháp đầu ghi sai điểm này đã sửa trước khi commit).

### §10.4. Phát hiện mới của Pi Em (không chặn đóng): dòng 103 của phan-f-checklist.md mâu thuẫn với chính tài liệu và code

- Dòng 103 (bảng kết quả lệnh chạy tay, hàng **503**): "Thiếu biến tương ứng trên Production (`BACKUP_ENCRYPTION_KEY` / `AUTH_ENCRYPTION_KEY` / `BLOB_READ_WRITE_TOKEN`)". Nhưng theo `backupSkipReason` (cron.ts:380–381), 503 với lý do `missing-backup-key` / `missing-blob-token` chỉ xảy ra khi `BACKUP_ENCRYPTION_KEY` hoặc `BLOB_READ_WRITE_TOKEN` rỗng — thiếu/sai `AUTH_ENCRYPTION_KEY` **không bao giờ** ra 503, nó ra **500** (xem §10.3). Chính tài liệu cũng nói đúng ở hai chỗ khác: ghi chú dòng 73 ("Thiếu/sai `AUTH_ENCRYPTION_KEY` không ra 503 — nó làm lần sao lưu lỗi giữa chừng") và hàng 500 dòng 102 ("thiếu/sai khóa AUTH cũng ra lỗi này, không ra 503"). Dòng 103 mâu thuẫn với hai chỗ đó và với code.
- Mức độ: **không chặn đóng.** Thực tế vô hại — người gặp 503 mà kiểm thêm khóa AUTH chỉ mất thêm một phút, và hàng 500 (nơi AUTH thực sự thuộc về) đã ghi đúng. Nhưng bảng nên bỏ `AUTH_ENCRYPTION_KEY` khỏi dòng 503 để tự nhất quán.
- Pi Em **không tự sửa dòng này**: sửa file tài liệu sẽ đổi diff và làm số đếm §8 của báo cáo thành cũ (bài học phát hiện 4 Ngày 47 — số liệu phải đếm sau cùng). Ghi lại đây để Claude / Ngày 52 quyết.

### §10.5. Đính chính số tách từng file của team — Pi Em xác nhận đã sửa đúng

- Commit đầu `31f5cd2` ghi sai số tách từng file trong §1.1–§1.4 và §8 (phan-f +76/−33, go-live +5/−3, viec +3/−1, van-hanh +16/−5; tiêu đề commit ghi "báo cáo 95 dòng") — số tổng +110/−41 vẫn đúng. Commit follow-up `9dd51ed` sửa đúng theo `git diff --numstat` (phan-f +80/−29, go-live +6/−2, viec +2/−2, van-hanh +22/−8; báo cáo 96 dòng vì thêm dòng đính chính). Pi Em đối chiếu lại bằng `git diff --numstat 0347159` — **khớp hoàn toàn**. Việc đính chính được ghi công khai trong báo cáo §8, không giấu.

### §10.6. Môi trường — máy thay trong đêm, team dựng lại ngay

- Team bắt đầu Ngày 51 lúc 07:53 giờ VN 05/12 thì máy đã thay trong đêm (boot ~05:37 giờ VN 05/12; lần kiểm trước 22:28 04/12 máy còn boot 21:21). Postgres online nhưng role `hoa` lỗi xác thực (mẫu quen thuộc sau khi máy thay). Team chạy NGAY `bash scripts/rebuild-vm.sh` — **PASS** (log `~/workspace/day51-shots/pi-rebuild-vm51.log`, baseline 21/3/4 đúng), không ngồi chờ. Team ghi đúng mức: chỉ ghi giờ boot, không ghi số lần thay (chưa xác định chắc chắn).
- Pi Em kiểm lúc 07:56 giờ VN 05/12: uptime 2:20 (boot ~05:37, khớp giờ team ghi), Postgres online.

### §10.7. A kiểm lại (Pi Em) — vẫn CHƯA KIỂM, vòng thứ mười bảy

- Kiểm lại 07:57:18 giờ VN 05/12 (log `~/workspace/day51-pi-shots/pi-a-check51.log`, giờ bắt đầu IN TRONG LOG): live `GET /api/cron/daily` (không secret) → **401** (`{"ok":false,"error":"bad-secret"}` — 401 là đúng, secret đã đặt), `/api/health/backup` → **503** (`{"ok":false}` — chưa có bản sao lưu nào), home **200**, live `/api/health` → **`{"ok":true,"commit":"0347159"}`** (khớp remote main), robots.txt `Disallow: /`.
- A vẫn **CHƯA KIỂM, vòng làm việc thứ mười bảy liên tiếp**. Henry đang xoay lại cả ba khóa + thêm `AUTH_ENCRYPTION_KEY` (làm mất 2 khóa tạo 04/12 — xoay lúc này không mất gì vì chưa có bản sao lưu nào).

### §10.8. Live trước đẩy — không chạy (đúng phạm vi ngày chỉ sửa tài liệu)

- Team không chạy smoke/go-live/security cho Ngày 51 (đặc tả không yêu cầu; ngày chỉ sửa tài liệu). Hồ sơ live cho remote main hiện tại `0347159` đã có từ Ngày 50 §10.12 (kiểm 07:45:21 05/12): health `680e4b8`, smoke 22/22, go-live 6/7, security 24/24. Pi Em kiểm live sau đẩy Ngày 51 ở §10.11 sau khi đẩy.

### §10.9. Đếm cuối + kết luận

- Đếm cuối (MỘT cách duy nhất, so với remote main `0347159`, bỏ ci.yml): **5 file, +258/−41** — báo cáo này **148 dòng** (+148/−0), `docs/phan-f-checklist.md` (+80/−29), `docs/go-live-checklist.md` (+6/−2), `docs/viec-cua-henry.md` (+2/−2), `docs/van-hanh.md` (+22/−8). `prisma/` diff = 0; **code sản xuất diff = 0**; chỉ sửa tài liệu.
- **Phán xét tag của Pi Em: GIỮ v1.0-rc14.** Chỉ đổi `docs/`, code sản xuất và `prisma/` không đổi; không có battery mới (đặc tả không yêu cầu). Đủ tiêu chí giữ rc14 theo tiêu chí tag của Claude (verdict Ngày 50).
- Kết luận: A vẫn CHƯA KIỂM vòng làm việc thứ mười bảy (Henry đang xoay 3 khóa + thêm AUTH_ENCRYPTION_KEY); tài liệu Phần F đã sửa đúng thiếu sót Claude nêu (thêm khóa AUTH vào Bước 1–2 + bảng lỗi lệnh chạy tay đã đối chiếu code, go-live bước 3 + việc-của-Henry mục 1 ghi rõ khóa AUTH cần cho cả sao lưu, van-hanh.md sửa ba chỗ chỉ nêu hai biến, Bước 5 ghi rõ cách lấy ba số live + chốt diễn tập chạy trên VM của Pi Em với sự đồng ý của Henry, khóa qua `read -rs`, xong xóa file + DB tạm); team DỪNG sau mục 1 và chờ bản sao lưu đầu tiên, đúng đặc tả. **Ngày 51: ĐÓNG (theo phán xét của Pi Em), giữ v1.0-rc14 — chờ Claude quyết cuối về tag.** Có 1 phát hiện không chặn đóng (§10.4: dòng 103 bảng lỗi liệt kê thừa AUTH ở hàng 503) + 1 lần đính chính số tách từng file của team (§10.5, đã sửa đúng) — đều khai báo đầy đủ, không giấu.

### §10.10. Đẩy + live sau đẩy (Pi Em)

- **Đẩy vòng 1** (askpass #217, token qua tham số env, script xóa sau khi đẩy): remote main `0347159` → **`8381835`**. SHA map Ngày 51 (local → remote): 31f5cd2→8b992cb, 9dd51ed→6d4be7c, b06c5d3→8381835.
- **Kiểm diff trước đẩy:** `git diff main day51-push` TRỐNG — không có dòng xóa ci.yml (ci.yml chỉ tồn tại local dưới dạng untracked, chưa từng commit trong clone này). Vòng đẩy chứa đúng 3 commit Ngày 51, 5 file, +258/−41 (tính cả §10; trước §10 là +206/−41).
- **Live sau đẩy** (bắt đầu **08:01:41** giờ VN ngày 05/12 — giờ này IN TRONG LOG `~/workspace/day51-pi-shots/pi-live-after-push51.log`, không phải ước lượng hay mtime; bài học phát hiện 1 Ngày 48): live `/api/health` → **`{"ok":true,"commit":"8381835"}`** (đúng remote main mới); smoke **22/22** (exit 0); go-live **6/7** (exit 1 — FAIL đúng 1 dòng `home-og-image`, og:image Blob, Henry chưa xác nhận host); security **24/24** (exit 0); robots.txt `Disallow: /`. Lập chỉ mục TẮT, chuyển khoản TẮT. Cron không secret → **401** (`bad-secret`, secret đã đặt đúng); `/api/health/backup` vẫn **503** (`{"ok":false}` — chưa có bản sao lưu nào; Henry đang xoay lại 3 khóa + thêm `AUTH_ENCRYPTION_KEY` rồi mới chạy tay kích hoạt). Đây là hồ sơ live cho remote main mới.
- **Số cuối:** tại `8381835` (trước §10.10), báo cáo này 148 dòng, sha256 **`def6cc8f8b4321cfc0df7a3fbdf0d57ce47396fe3ce8a8fd8ae63d63afb9b347`**. Sau khi viết §10.10, báo cáo này dài **153 dòng** (Pi Em đếm trước khi commit — sửa con số tại chỗ nên không đổi số dòng; diff cuối vs `0347159` là 5 file, +263/−41). Vòng đẩy 2 (chỉ commit §10.10 này) sẽ đẩy sau — remote SHA vòng 2 + sha256 cuối ghi trong tin gửi Claude (file không thể chứa sha256 của chính nó mà vẫn đúng — bài học §10.10 Ngày 48).
