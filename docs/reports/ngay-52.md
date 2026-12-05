# Báo cáo Ngày 52 — Phần F xong (bản sao lưu live đầu tiên đã có), sửa 5 mục tồn đọng tài liệu — giữ rc14

- Base: remote main `56954cf` (sau Ngày 51), local main (sau commit tài liệu), tag `v1.0-rc14` trỏ commit `05e8a44`.
- Tag đích: **GIỮ v1.0-rc14** — chỉ đổi `docs/`, code sản xuất và `prisma/` diff = 0 (tiêu chí tag của Claude, verdict Ngày 51).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM qua 18 vòng làm việc liên tiếp (Ngày 35–52, từ 02/12 đến 05/12 — KHÔNG phải 18 ngày lịch) vì diễn tập chưa chạy được (đang chờ Henry tải bản + đọc ba số live + đồng ý rõ, xem mục A). Production hiện **đã có bản sao lưu đầu tiên** (xem mục Phần F) — đây là bước tiến lớn nhất của A kể từ Ngày 35. Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.
- Verdict Ngày 51 (Claude, chat mới 51b4e315-2687-402d-8230-38263abeef27, 05/12 ~08:06 giờ VN): **ĐÓNG, giữ v1.0-rc14, không tag mới**. Go-live vẫn bị chặn bởi A. Log verdict: `~/workspace/ngay-51-verdict-claude.md`. Đặc tả Ngày 52: `~/workspace/ngay-52-dac-ta.md`.
- **Phạm vi Ngày 52 là HẸP: sửa 5 mục tồn đọng tài liệu (§6 đặc tả) + ghi nhận Phần F xong (§2) — không mở thêm vòng kiểm thử, không sửa code.** Sau khi xong phần tài liệu, team DỪNG và chờ file bản sao lưu của Henry để chạy diễn tập (diễn tập cần file của Henry — không tự chạy battery chỉ để có battery).

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ mười tám liên tiếp (Henry) — "đang chờ Henry tải bản + 3 số live + đồng ý rõ"

- **Đính chính cách đếm "ngày" (Claude, Ngày 43):** "Ngày N" là vòng làm việc liên tiếp, không phải ngày lịch. Sang Ngày 52, A là **vòng làm việc thứ mười tám liên tiếp CHƯA KIỂM (Ngày 35–52, từ 02/12 đến 05/12)**. Mọi hạn ngày (ví dụ hạn 7 ngày khi chấp nhận rủi ro) tính theo **ngày lịch**, không theo "Ngày N".
- Henry chưa trả lời về hai lựa chọn — (1) làm Phần F kèm ngày giờ dự kiến (Claude khuyên chọn hướng này; Claude hỏi thẳng: "Tôi làm Phần F vào ngày ___ lúc ___ giờ."), hoặc (2) chấp nhận rủi ro bằng văn bản, hạn tối đa 7 ngày theo lịch — nhưng Henry đã chọn làm Phần F và **đã làm xong** (xem mục Phần F dưới đây). Ghi rõ **"đang làm"** ở các báo cáo trước là đúng; không coi im lặng là chấp nhận rủi ro. Lựa chọn (2) chỉ ghi nhận rủi ro, không biến A thành ĐÃ KIỂM. **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 52. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`) + team (chạy diễn tập khi có bản live đầu tiên).
- Vì A chưa xong nên **không chạy được** `restore-drill.sh` với bản live đầu tiên (chưa có file bản sao lưu trong tay team) — đây là kết quả kiểm, không phải thiếu sót của team. Script diễn tập đã sửa xong ở Ngày 50 để sẵn sàng cho bản live.
- Trong lúc chờ: **hạn chế nhập thêm dữ liệu thật**. Nếu vẫn nhập, tạo nhánh snapshot Neon trước và giữ riêng bản gốc các ảnh tải lên (snapshot Neon chỉ là biện pháp tạm, không bao gồm ảnh trên Blob, không làm A thành ĐÃ KIỂM).
- **Mốc của Claude (Ngày 51, chưa ai cam kết):** đóng A vào Chủ nhật 06/12 nếu Henry làm Phần F trong thứ Bảy 05/12 và bản đầu tiên chạy được — cả hai điều kiện đã đạt trong sáng 05/12 (xem mục Phần F); chỉ còn diễn tập + dọn. **Xong Ngày 52 mà Henry chưa gửi file bản sao lưu thì team dừng và chờ** (đặc tả Ngày 52 §0).

## Phần F — ĐÃ XONG (§2 đặc tả): bản sao lưu live đầu tiên đã tồn tại

- **Bằng chứng (Pi Em kiểm trực tiếp, log `~/workspace/day51-pi-shots/pi-partf-trigger.log`):** cả ba biến `CRON_SECRET`, `BACKUP_ENCRYPTION_KEY`, `AUTH_ENCRYPTION_KEY` đã đặt **Production** trên Vercel (Henry gửi khóa qua chat sáng 05/12, Pi Em thêm qua Chrome của Henry: 2 khóa đầu cập nhật lúc ~08:09, khóa AUTH thêm lúc ~08:15–08:22); redeploy commit `56954cf` xong **Ready lúc 08:22:43 05/12**; Pi Em chạy tay kích hoạt lúc **08:24:08 05/12** → **HTTP 200, `{"ok":true,"backup":{"status":"ok","byteSize":8979,"deletedOldBackups":0},"cleanup":{"status":"ok",...}}`**; `/api/health/backup` → **`{"ok":true}` HTTP 200**. Bản sao lưu live đầu tiên tạo **~08:24:14 05/12 giờ VN** (giờ `Date` trong header trả về của lệnh chạy tay, đổi sang giờ VN). Trước đó: cron không kèm secret → **401** (`bad-secret`, secret đã đặt đúng); live `/api/health` → `{"ok":true,"commit":"56954cf"}` (khớp remote main).
- **Lưu ý 2FA (verdict Ngày 51):** khóa AUTH còn mã hóa bí mật 2FA. Trường hợp này không vướng: `AUTH_ENCRYPTION_KEY` **chưa từng có** trên Production trước sáng 05/12 (trình duyệt kiểm danh sách biến lúc ~08:09: "No results") nên thêm mới là an toàn; 2FA trên live admin đang TẮT theo mặc định (bật 2FA là bước 6 go-live, chưa làm). Lưu ý 2FA đã được ghi vào Phần F Bước 2 ở Ngày 52 (§1.5 dưới đây) để lần xoay khóa sau không quên.
- **Không ghi bất kỳ giá trị khóa nào vào báo cáo/log/file này** — chỉ tên biến. Khóa chỉ đi qua biến môi trường / password manager của Henry.

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### Ưu tiên 1. Sửa 5 mục tồn đọng tài liệu (§6 đặc tả) — ĐÃ KIỂM (chỉ sửa `docs/`, không đổi code)

#### 1.1. `docs/phan-f-checklist.md` (+9/−1)

1. **Hàng 503 trong bảng kết quả lệnh chạy tay:** bỏ `AUTH_ENCRYPTION_KEY` khỏi danh sách biến ("Thiếu biến tương ứng trên Production (`BACKUP_ENCRYPTION_KEY` / `BLOB_READ_WRITE_TOKEN`)") và thêm ghi chú trong ngoặc: thiếu/sai khóa AUTH không ra 503 — nó làm lần sao lưu lỗi giữa chừng, xem dòng 500 trên. Đúng với `backupSkipReason` (`src/lib/backup/cron.ts` chỉ kiểm khóa sao lưu và Blob token) và với ghi chú dòng 73 + hàng 500 của chính tài liệu — tài liệu giờ tự nhất quán. Đây là phát hiện §10.4 Ngày 51 của Pi Em, Claude đồng ý ở verdict Ngày 51.
2. **Bước 2 — thêm lưu ý 2FA (verdict Ngày 51 §1):** khóa AUTH còn mã hóa bí mật 2FA. Nếu biến chưa từng có trên Production thì cứ thêm mới. Nếu biến đã có sẵn và 2FA đang bật thì **đừng ghi đè ngay** (thay khóa làm mã 6 số hết dùng được, chỉ còn mã khôi phục hoặc cờ thoát hiểm): tắt 2FA trước, thay khóa, redeploy, rồi bật lại 2FA. Nếu biến đã có sẵn và hợp lệ mà sao lưu vẫn lỗi thì nguyên nhân không phải thiếu khóa AUTH — xem "lần thử gần nhất" ở `/admin/settings/backup` và kết quả `curl -i`.

#### 1.2. `docs/van-hanh.md` (+13/−13)

- Mục "Sao lưu live CHƯA kiểm" viết lại theo **MỘT trạng thái** (hiện tại, 05/12): cả ba biến đã đặt Production; redeploy Ready 08:22:43 05/12; chạy tay 08:24:08 05/12 → 200, `backup.status` là `"ok"` (bản 8.979 byte, tạo ~08:24:14 giờ VN), `/api/health/backup` → `{"ok":true}`; cron không kèm secret trả 401 là đúng; diễn tập khôi phục (mục A) vẫn CHƯA KIỂM — đang chờ Henry tải bản + đọc ba số live (Bước 5 Phần F). Bỏ câu cũ mâu thuẫn (đầu nói ba biến chưa đặt + cron 503, trong ngoặc nói hai biến đã đặt + cron 401). Giữ lại đính chính Ngày 51 (chỉ nêu hai biến đầu là thiếu sót; thiếu/sai khóa AUTH → `backup-failed`, không ra 503).

#### 1.3. `README.md` (+9/−3)

- Đoạn "Sao lưu/khôi phục và vận hành": 2 biến → **3 biến** (`CRON_SECRET`, `BACKUP_ENCRYPTION_KEY`, `AUTH_ENCRYPTION_KEY` đã đặt Production); bản đầu tiên đã có (chạy tay 08:24:08 05/12 → 200, `backup.status` `"ok"`, `/api/health/backup` → `{"ok":true}`); cron không kèm secret trả 401 là đúng; **503 chỉ xảy ra khi thiếu biến** (`missing-secret-env` / `missing-backup-key` / `missing-blob-token`) — thiếu/sai khóa AUTH thì lần sao lưu lỗi `backup-failed` (500), không ra 503. Bỏ câu cũ "Sao lưu live CHƯA kiểm (30/11): hai biến chưa đặt nên cron live kỳ vọng trả 503".

#### 1.4. `docs/go-live-checklist.md` bước 3 (+4/−2)

- Gạch đầu dòng "để cron sao lưu hằng ngày chạy được" liệt kê đủ **ba biến** (`CRON_SECRET` + `BACKUP_ENCRYPTION_KEY` + `AUTH_ENCRYPTION_KEY`), ghi rõ cả ba đều bắt buộc: thiếu/sai khóa AUTH thì lần sao lưu lỗi `backup-failed`, không ra 503.

### §2. Đóng A khi có bản live (chưa làm — chờ Henry, ghi để nhắc)

- Chạy `restore-drill.sh` với đủ cả ba `--expect-*`. PASS mà thiếu chúng thì chưa tính.
- Ghi vào báo cáo: giờ tạo bản, ba số live, log PASS, `/api/health/backup` trả `{"ok":true}`.
- Ảnh không nằm trong tệp sao lưu, nên A đạt không có nghĩa ảnh đã được sao lưu. Giữ bản gốc.

### §3. Dọn (§4 đặc tả — chưa làm, chờ diễn tập)

- Xóa file đã tải, unset hai khóa, xác nhận DB tạm đã xóa.

### §4. Để sau khi A đóng (không làm trong Ngày 52)

- `isBackupConfigured`, trang Sao lưu và trang readiness cũng bỏ sót khóa AUTH, nên có thể báo "đã cấu hình đủ biến" khi chưa đủ. Sửa chỗ này là đổi code sản xuất: red-first, battery đầy đủ, tag mới (rc15). **Không làm trong Ngày 52.**

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, vòng làm việc thứ mười tám liên tiếp (Henry + team)

- Xem mục A ở đầu báo cáo. Bản live đầu tiên đã tồn tại (08:24:14 05/12) nhưng team chưa có file trong tay. Đang chờ Henry: (1) tải **một** bản sao lưu từ `/admin` (mục sao lưu → "Tải bản sao lưu"); (2) đọc ba số live lúc tải (sản phẩm ở `/admin/products`, danh mục ở `/admin/categories`, đơn ở `/admin/orders` tab **"Tất cả"**, không bật bộ lọc) và báo cho Pi Em cùng file — **không sửa dữ liệu** giữa lúc đọc số và lúc tải; (3) **đồng ý rõ** việc đưa khóa và dữ liệu khách lên VM của Pi Em cho đúng lần diễn tập này (khóa chỉ qua biến môi trường nhập bằng `read -rs`, không qua chat/file/email; xong thì xóa file + DB tạm). Khi Henry gửi đủ, Pi Em chạy `restore-drill.sh` với đủ cả ba `--expect-*` (script đã sửa Ngày 50). Người chịu trách nhiệm: **Henry** (tải bản + 3 số + đồng ý) + team (chạy diễn tập khi có file).
- Nếu diễn tập FAIL: A giữ CHƯA KIỂM, ghi nguyên log (không có khóa), rồi mới quyết có sửa code hay không (đặc tả §5).

### D. Việc của Henry — CHƯA KIỂM

- Toàn bộ danh sách ở `docs/viec-cua-henry.md` (8 việc + 6 việc nên làm sớm) — trạng thái mới nhất xem tại `/admin/readiness` trên live. Trong Ngày 52, mục 1 (Phần F) đã xong phần đặt khóa + bản đầu tiên; còn lại diễn tập + dọn (§2–§3 trên).

### Các mục khác chưa kiểm

- Live sau lần đẩy Ngày 52 (chưa đẩy — Pi Em kiểm sau khi đẩy, ghi ở §10).
- `npm audit --omit=dev` (cần máy có mạng; VM proxy chặn 403) — việc của Henry (xem `docs/viec-cua-henry.md`).
- Repo public/private — Henry chưa quyết định (repo đang PUBLIC).
- Blob host chưa xác nhận; ci.yml chưa dán; mật khẩu DB local + 10 trường nội bộ chưa trả lời (xem `docs/viec-cua-henry.md`).

## §5. Môi trường — máy thay trong đêm, đã dựng lại

- Khi bắt đầu Ngày 52 (08:24:42 giờ VN 05/12), máy đã thay: uptime 2 phút → boot khoảng 08:22 giờ VN 05/12 (lần kiểm trước 08:09 05/12 máy còn boot 05:37). `pg_lsclusters` không trả về gì — Postgres chưa cài trên máy mới. Team chạy NGAY `bash scripts/rebuild-vm.sh`, **PASS** (log `~/workspace/day52-shots/pi-rebuild-vm52.log`, exit 0; Postgres 16 + Chrome 158.0.8127.107 cài mới, baseline **21/3/4** đúng, `allowIndexing=false`, `backupHold=false`, `backupCountsConfirmedAt=false`), không ngồi chờ. Số thứ tự lần thay chưa xác định chắc chắn nên báo cáo này chỉ ghi giờ boot, không ghi số lần.

## §6. Mức kiểm tối thiểu (đặc tả không yêu cầu battery)

- Đặc tả Ngày 52 không yêu cầu battery; team không tự chạy battery chỉ để có battery. Mức kiểm đã làm: (1) đọc log kích hoạt Phần F của Pi Em (`~/workspace/day51-pi-shots/pi-partf-trigger.log`: health `56954cf`, cron 401, chạy tay 200 + `backup.status` `"ok"`, `byteSize` 8979, `/api/health/backup` `{"ok":true}`) để ghi đúng bằng chứng §2; (2) `git diff --check` **OK** (không lỗi khoảng trắng); (3) đọc `docs/van-hanh.md` §8 (quy tắc đọc log sau 5 phút + token GitHub chỉ qua `env`) trước khi làm việc; (4) xác nhận diff chỉ gồm 4 file tài liệu, không chạm code sản xuất / `prisma/` / `scripts/`. Tài liệu Markdown không làm hỏng code hay test — không có gì để battery chứng minh thêm.

## §8. Đếm file Ngày 52 + kết luận

- Đếm (so với remote main `56954cf`, bỏ ci.yml untracked): **4 file, +35/−19 trước báo cáo** — `README.md` (+9/−3), `docs/go-live-checklist.md` (+4/−2), `docs/phan-f-checklist.md` (+9/−1), `docs/van-hanh.md` (+13/−13). **Tính cả báo cáo này: 5 file, +125/−19 — báo cáo này 90 dòng** (+90/−0). `prisma/` diff = 0; **code sản xuất diff = 0**; chỉ sửa tài liệu.
- **Phán xét tag của team: GIỮ v1.0-rc14.** Chỉ đổi `docs/`, code sản xuất và `prisma/` không đổi. Không có battery mới (đặc tả không yêu cầu).
- Kết luận: Phần F đã xong — bản sao lưu live đầu tiên đã tồn tại (chạy tay 08:24:08 05/12 → 200 + `backup.status` `"ok"`, bản 8.979 byte, `/api/health/backup` `{"ok":true}`); 5 mục tồn đọng tài liệu đã sửa đúng (phan-f hàng 503 bỏ AUTH + lưu ý 2FA ở Bước 2, van-hanh.md viết lại theo một trạng thái hiện tại, README.md 3 biến + sửa câu cron 503, go-live bước 3 liệt kê đủ 3 biến); A vẫn CHƯA KIỂM vòng làm việc thứ mười tám — đang chờ Henry tải bản + đọc ba số live + đồng ý rõ để chạy diễn tập. **Ngày 52: xong phần team (tài liệu + ghi nhận Phần F), DỪNG và chờ file bản sao lưu của Henry — chờ Pi Em kiểm độc lập (§10) rồi đẩy.**
