# Báo cáo Ngày 39 — sửa validateSeo mặc định ?? true (tag v1.0-rc13), battery-status.sh kiểm tiến trình, proof log theo vòng

- Base: v1.0-rc12 (tag `bc75058`), remote main `aa5572b` (sau Ngày 38; `fbc33e7` là remote main TRƯỚC Ngày 38 — mốc so sánh số đếm file của Ngày 38, không phải mốc của Ngày 39), local main `6edc3a1` (cộng các file Ngày 39 chưa commit).
- Tag đích: **v1.0-rc13** (Ngày 39 đổi code sản xuất `src/lib/settings.ts`: `validateSeoValues` fallback + `DEFAULT_SETTINGS.allowIndexing`; không migration, không dependency mới, không bật lập chỉ mục, không bật chuyển khoản).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM ngày thứ năm liên tiếp vì Henry chưa xong Phần F; production hiện chưa có bản sao lưu nào chạy được. Hạn cứng theo đặc tả Ngày 39 là đầu Ngày 39 — đã qua hạn mà chưa xong (xem mục A). Từ Ngày 37, A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.

## Trạng thái A — CHƯA KIỂM, ngày thứ năm (Henry)

- Kiểm đầu phiên 03/12 ~03:31 giờ VN: live `GET /api/cron/daily` → **503**, `/api/health/backup` → `{"ok":false}`, home 200.
- Kiểm lại cuối phiên 03/12 ~04:14 giờ VN: live `GET /api/cron/daily` → **503**, `/api/health/backup` → `{"ok":false}`, home 200.
- Đây là **ngày thứ năm liên tiếp** mục này trì hoãn (Ngày 35, 36, 37, 38, 39). Đặc tả Ngày 39 đặt A là hạn cứng đầu Ngày 39 — đã qua hạn mà chưa xong. Theo đặc tả, Claude sẽ đề nghị Henry quyết định rõ ràng: hoặc làm ngay, hoặc ghi nhận bằng văn bản rằng chấp nhận rủi ro production không có sao lưu. **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 39. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Vì A chưa xong nên **không chạy được** `restore-drill.sh` với bản live đầu tiên (chưa có bản live nào) — đây là kết quả kiểm thứ ba theo đặc tả, không phải thiếu sót của team.
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37).

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### 1. Sửa validateSeo mặc định ?? true — ĐÃ KIỂM

- Điều tra trước khi sửa (ghi lại đầy đủ):
  - `formDataBoolean` (`src/app/admin/settings/actions.ts:54-58`): `formData.get(key)` trả `null` khi thiếu trường → trả `false` (`value === "on" || value === "true"`). Qua đường admin action, `validateSeoValues` luôn nhận boolean tường minh, `?? true` không bao giờ kích hoạt ở đó.
  - Form SEO admin (`src/components/admin/SeoSettingsForm.tsx:212-218`): chỉ có một checkbox duy nhất (`name="allowIndexing"`, `type="checkbox"`, controlled), **không có hidden input đi kèm**. Được chọn → gửi `allowIndexing=on` → `true`; bỏ chọn → **không gửi trường nào** → `formDataBoolean` → `false`. Đường form hiện tại là an toàn. Form có hộp thoại xác nhận khi tắt lập chỉ mục đang BẬT (dòng 6-7, 87), nên việc tắt là có chủ đích.
  - Đường gọi `validateSeoValues` khác ngoài form admin: grep toàn repo (trừ `node_modules`, `.next`) chỉ có **1 đường gọi production duy nhất** — `src/app/admin/settings/actions.ts:233` trong `saveSeoSettingsAction`. Còn lại chỉ là test (`src/lib/settings.test.ts`). Không có API route, seed hay cron nào gọi nó.
  - **Kết luận điều tra:** hôm nay `?? true` là **bẫy tiềm ẩn, chưa phải đường live** — không đường nào hiện tại làm `allowIndexing` thành `"true"` khi admin không chủ đích bật. Nhưng bất kỳ đường gọi tương lai nào (hoặc gọi test) truyền object thiếu `allowIndexing` sẽ **âm thầm bật lập chỉ mục**, đúng kiểu lỗi "mặc định không an toàn". Sửa ở `validateSeoValues` là đúng chỗ.
- Phương án fallback đã chọn: **`false`** (`src/lib/settings.ts:473`, `input.allowIndexing ?? true` → `?? false`, kèm comment giải thích trong code). Lý do không chọn "giữ nguyên giá trị đang lưu": `validateSeoValues` là hàm thuần — chữ ký thật (dòng 456-467) chỉ nhận `input` và trả `{values, errors}`, không truy cập DB, không có tham số giá trị hiện tại. Đổi chữ ký để truyền giá trị đang lưu sẽ lan sang caller + test mà không thêm an toàn nào so với `false`, vì đường gọi duy nhất đã luôn truyền boolean tường minh. Fallback `false` = mặc định an toàn (bật lập chỉ mục phải là hành động có chủ đích), và là phương án Claude chấp nhận ("nếu không thì false").
- `DEFAULT_SETTINGS.allowIndexing`: **ĐÃ ĐỔI sang `false`** (`src/lib/settings.ts:208`). Đếm TRƯỚC khi quyết (grep toàn repo): chỉ **1 test** assert literal `true` cho mặc định (`src/lib/settings.test.ts:438`); các assert khác so sánh với chính `DEFAULT_SETTINGS` nên không vỡ (`settings.test.ts:136`, `settings.db.test.ts:92, 223`); `e2e-db.db.test.ts:115` assert giá trị đã lưu trong DB local (`"false"`), không phụ thuộc mặc định; `readiness.test.ts:47, 88` truyền `allowIndexing` tường minh, không dùng mặc định; không test nào assert `Allow: /` hay `noindex`. Tác động: **1 assertion duy nhất** → tác động nhỏ → **đổi luôn trong ngày này**, không tách mục riêng. Hệ quả: DB trống/mới seed ra `seo.allowIndexing="false"` (qua `seedDefaultSettings`/`fieldToDbString`), và `mergeSettings({})` cũng cho `false`. DB local hiện tại **không đổi** (đã có dòng `"false"` riêng). Tác dụng phụ tốt: gỡ luôn bẫy Ngày 38-1 (comment ở `settings.db.test.ts:58, 83` ghi gieo mặc định `allowIndexing=true` làm lần chạy test-db sau rớt ở `e2e-db:96`).
- Test — red-first đã chứng minh: test mới trong file hiện có `src/lib/settings.test.ts` (describe `validateSeoValues`, sau test đầu tiên): *"Ngày 39 Ưu tiên 1: thiếu trường allowIndexing → false, KHÔNG bật ngầm"* — gọi `validateSeoValues({ titleTemplate: "%s | Hoa Tươi Demo" })`, assert `values.allowIndexing === false`, `errors` rỗng. **Red** (code cũ): exit 1, `AssertionError: true !== false` tại `settings.test.ts:400` (log `~/workspace/day39-shots/red-validate-seo-missing-allowindexing.log`). **Green** (sau sửa): `src/lib/settings.test.ts` 29/29 pass (log `green-settings-test.log`). Cập nhật test mặc định cũ (dòng ~440): `"lập chỉ mục BẬT"` → `"lập chỉ mục TẮT theo mặc định (Ngày 39)"`, assert `false`. Thêm test DB trống trong `src/lib/settings.db.test.ts` (test `"bảng trống → đọc được mặc định"`): `assert.equal(mergeSettings(partial).allowIndexing, false)`.
- Kiểm sau sửa: `npm run typecheck` exit 0 (log `typecheck.log`); `npm run lint` exit 0, 0 errors, 4 warnings — cả 4 đều có từ trước, ở file không động vào (`e2e/admin.e2e.mjs`, `e2e/run.mjs`, `SettingsImageField.tsx`, `Header.tsx`) (log `lint.log`). Test liên quan: `settings.test.ts` + `readiness.test.ts` **59/59 pass, 0 fail**, exit 0 (log `green-settings-readiness-test.log`); `settings.db.test.ts` (chạy thêm): **10/10 pass, 0 fail**, exit 0, không có mục "failing tests" (log `green-settings-db-test.log`). DB local sau chạy: **21 sản phẩm / 3 đơn / 4 danh mục, `allowIndexing="false"`** — đúng baseline, không đổi.

### 2. Dọn các điểm nhỏ — ĐÃ KIỂM

- `scripts/battery-status.sh` (+54/−5): thêm trạng thái thứ tư `PROCESS DEAD`. Khi log đứng ≥300s mà chưa có `EXIT=`, đọc PID file cạnh log; `kill -0` + kiểm dòng lệnh phải chứa `run-battery`/`verify:full` (chống đọc nhầm PID tái sử dụng). PID chết → in `PROCESS DEAD … tiến trình battery (PID …) đã chết`, exit 1. PID còn sống → vẫn `RUNNING` dù log đứng lâu (bước dài không ghi log), không báo `STALLED`. Không có PID file (log battery cũ, trước Ngày 39-2) hoặc PID file hỏng → giữ hành vi cũ: `STALLED` sau 10 phút. Mã thoát giữ nguyên: 0 = DONE EXIT=0; 1 = RUNNING/STALLED/PROCESS DEAD/DONE EXIT≠0; 2 = không có log. Không dùng pgrep fallback — pgrep không phân biệt được battery nào đang chạy nếu có 2 lần chạy khác thư mục, dễ báo RUNNING nhầm.
- `scripts/run-battery.sh` (+12/−0): ghi đè PID của chính tiến trình battery (`$$`) vào `$LOGDIR/battery.pid` khi bắt đầu; thêm dòng `== PID battery: <pid> (file: …) ==` vào đầu log; xóa PID file sau khi ghi xong `EXIT=`.
- Thử nghiệm battery-status.sh (8 ca, 03/12 ~03:34 giờ VN): (1) log team Ngày 36 → `DONE EXIT=0`, exit 0; (2) log Pi Em Ngày 36 lần 1 → `DONE EXIT=1`, exit 1; (3) log giả mới ghi → `RUNNING` (verify: lint, log đứng 7s), exit 1; (4) log giả đứng 11 phút, không PID file → `STALLED`, exit 1; (5) không có log → `NO LOG`, exit 2; (6) không đối số → tự lấy `day38-shots/verify-full38-run2.log` → `DONE EXIT=0`, exit 0; (7) MỚI: log đứng 6 phút + PID còn sống (tiến trình giả `run-battery-fake.sh`, PID 18802) → `RUNNING — log đứng 367s (>5 phút) nhưng tiến trình battery còn sống`, exit 1; (8) MỚI: log đứng 6 phút + PID đã chết (PID thật vừa thoát, 18806) → `PROCESS DEAD — log đứng yên 6 phút mà chưa có EXIT=, tiến trình battery (PID 18806) đã chết`, exit 1. Thử thêm vòng đời PID bằng **run-battery.sh thật** (npm stub sleep 5s, log thử ở `/tmp/batt39/runbatt/`): giữa lúc chạy `battery.pid` chứa đúng PID 19561 của `run-battery.sh`, `kill -0` sống, `ps` khớp, status → `RUNNING`; xong thì log có `EXIT=0` và `battery.pid` đã bị xóa. Tiến trình giả ca 7 đã kill sau thử nghiệm, xác nhận không còn.
- `proof-loop38.sh` (ngoài repo, `~/workspace/day38-shots/proof-loop38.sh` — đã kiểm bằng `find`, không có bản trong repo): nhận tham số vòng `./proof-loop38.sh [r<N>|<N>]` (vd `r2` hoặc `2`); không đối số thì tự lấy vòng tiếp theo (vòng lớn nhất đã có + 1; chưa có vòng `r<N>` nào thì `r2`, vì vòng 1 Ngày 38 chạy không tiền tố). Ghi `proof-r<k>-T1.log … proof-r<k>-F3.log` + `proof-r<k>-summary.log` (summary thêm dòng đầu `ROUND=r<k>`). Đối số sai → usage, exit 2. Cách thử (không chạy lại vòng proof đầy đủ): chạy script thật với `npm` giả trong PATH (`/tmp/batt39/fakebin/npm`, chỉ echo marker + exit 0, không chạy `test:db` thật): `./proof-loop38.sh r2` → tạo đủ 7 file `proof-r2-T1.log … proof-r2-F3.log` + `proof-r2-summary.log` (đầu summary `ROUND=r2`, mỗi dòng `T1 start= exit=0 failing_sections=0 end=` — start/end rỗng vì file `.pi-tmp-allowset38.mts` của Ngày 38 đã bị xóa, tsx lỗi đã được script nuốt từ trước). Chạy không đối số → tự lấy `r2` đúng. Đối số sai (`xyz`, 2 đối số) → exit 2 + usage. Đối chiếu mtime: log vòng 1 (`proof-T1.log`, `proof-summary.log`) nguyên vẹn, không bị ghi đè. **File giả r2 đã xóa cả 2 lần** sau thử nghiệm; `day38-shots/` hiện không còn file `proof-r*` nào. Coordinator đã kiểm lại: `ls` không còn file `proof-r*`, chạy đối số sai → exit 2 + usage.
- Lưu ý cho battery: PID file nằm cạnh file log battery (vd battery log `~/workspace/day39-shots/verify-full39-….log` thì PID file là `~/workspace/day39-shots/battery.pid`). Ngưỡng 5 phút: ca Ngày 38 log đứng 299s — ở đúng 299s script vẫn báo `RUNNING`; verdict `PROCESS DEAD` chỉ xuất hiện từ mốc poll ≥300s trở đi. Đây là theo đúng đặc tả ("quá ~5 phút"), không phải lỗi. Nếu battery chạy bằng cách khác không qua `run-battery.sh` (vd gọi thẳng `npm run verify:full`) thì không có PID file và script giữ hành vi cũ (`STALLED` sau 10 phút).

### 3. Battery — 2 lần liên tiếp EXIT=0 — ĐÃ KIỂM

- 2 battery liên tiếp qua `scripts/run-battery.sh`, log `~/workspace/day39-shots/verify-full39-run1.log` (03:35:15→03:51:33) và `verify-full39-run2.log` (03:54:11→04:10:32), poll bằng `scripts/battery-status.sh` mỗi ~5 phút trong cùng lượt làm việc:

| # | Giờ VN | Battery | Kết quả poll |
|---|--------|---------|--------------|
| 1 | 03:35:35 | run 1 | RUNNING — bước verify: unit, log đứng 2s |
| 2 | 03:40:17 | run 1 | RUNNING — bước e2e: suite shop, log đứng 0s |
| 3 | 03:44:59 | run 1 | RUNNING — bước e2e: suite totp, log đứng 45s |
| 4 | 03:49:42 | run 1 | RUNNING — bước e2e: suite quality, log đứng 55s |
| 5 | ~03:54 | run 1 | **DONE EXIT=0** — bắt đầu 03:35:15, kết thúc 03:51:33 giờ VN |
| 6 | 03:54:31 | run 2 | RUNNING — bước verify: lint, log đứng 14s |
| 7 | 03:59:12 | run 2 | RUNNING — bước e2e: suite shop, log đứng 1s |
| 8 | 04:03:55 | run 2 | RUNNING — bước e2e: suite totp, log đứng 41s |
| 9 | 04:08:36 | run 2 | RUNNING — bước e2e: suite quality, log đứng 50s |
| 10 | ~04:12 | run 2 | **DONE EXIT=0** — bắt đầu 03:54:11, kết thúc 04:10:32 giờ VN |
| **Tổng** | | | **10 lần poll** (run 1: #1–#5, run 2: #6–#10), không lần nào STALLED, không lần nào PROCESS DEAD, không lần nào phải chờ tín hiệu ngoài. |

- Số đếm kiểm được từ thư mục con riêng của từng lần (không ghi đè):

| Bước | Lần 1 | Lần 2 |
|------|-------|-------|
| typecheck | PASS (5s) | PASS (6s) |
| lint | PASS (13s) | PASS (14s) |
| unit | 755/755 | 755/755 |
| test-db | 304/304, failing sections 0 | 304/304, failing sections 0 |
| build | PASS (81s) | PASS (82s) |
| test-security | PASS (35s) | PASS (34s) |
| e2e | 164/164 (31+16+50+13+54) | 164/164 (31+16+50+13+54) |
| 418/Hydration | 0 | 0 |
| SERVER DIED | 0 (server sống qua cả 5 suite, health log đủ 5) | 0 (server sống qua cả 5 suite, health log đủ 5) |
| Baseline sau chạy | ĐÚNG (21 SP / 3 đơn / 4 danh mục, allowIndexing=false) | ĐÚNG (21 SP / 3 đơn / 4 danh mục, allowIndexing=false) |

- Unit nay là **755/755** (trước đây 754/754) — +1 test mới của Ưu tiên 1. Test-db vẫn 304/304 (assert DB trống là assert thêm trong test có sẵn, không phải test mới). Guard "failing tests" chạy trong cả 2 battery (mỗi log chính có 1 dòng "check-test-db-log: OK"); `allowIndexing` trước/sau test-db đều `false`/`false` cả 2 lần. Thư mục con mỗi lần có đúng 1 file e2e + log server từng suite + 5 health log. `battery.pid` đã bị xóa sau khi battery ghi xong `EXIT=` (kiểm lại: `ls` báo không còn file) — vòng đời PID mới hoạt động đúng trong battery thật.

### 4. Kiểm sau cùng — ĐÃ KIỂM

- `npm run test:head` exit 0 — **TẤT CẢ ĐẠT** (server PID 32838, cổng 3000; 5 PASS + 2 SKIP volatile 404: category-child, news-detail — giống Ngày 37, 38). Log `~/workspace/day39-shots/test-head39.log`.
- Live (deployment hiện tại, code Ngày 38 — chưa đẩy Ngày 39): smoke 22/22, go-live 6/6, security 24/24; lập chỉ mục TẮT (robots.txt chặn toàn bộ); chuyển khoản TẮT. Log `smoke-live39.log`, `golive-live39.log`, `security-live39.log`.

## CHƯA KIỂM (có lý do + người chịu trách nhiệm)

### A. Diễn tập khôi phục từ bản live — CHƯA KIỂM, ngày thứ năm trì hoãn (Henry)

- Xem đầu báo cáo: cron 503, health/backup `{"ok":false}` cả đầu phiên (~03:31) lẫn cuối phiên (~04:14), home 200. Henry vẫn chưa xong Phần F (chưa đặt `CRON_SECRET` + `BACKUP_ENCRYPTION_KEY` trên Vercel Production + redeploy).
- Đây là **ngày thứ năm liên tiếp** mục này trì hoãn (Ngày 35, 36, 37, 38, 39). Hạn cứng đầu Ngày 39 đã qua. Theo đặc tả, Claude sẽ đề nghị Henry quyết định rõ ràng: hoặc làm ngay, hoặc ghi nhận bằng văn bản rằng chấp nhận rủi ro production không có sao lưu. **Rủi ro nghiêm trọng — production không có bản sao lưu nào chạy được, chưa từng diễn tập khôi phục từ bản live.** **go-live bị chặn bởi A.** Không giả lập, không chặn đóng Ngày 39. Người chịu trách nhiệm: **Henry** (Phần F, xem `docs/phan-f-checklist.md`).
- Sau khi Henry xong Phần F: kiểm lại cron không còn 503 + health/backup `{"ok":true}`, rồi chạy `restore-drill.sh` với bản live đầu tiên (script đã sẵn từ Ngày 37).

### D. Việc của Henry — CHƯA KIỂM

- Chạy `npm audit --omit=dev` ở máy có mạng và dán kết quả (VM bị proxy chặn 403). Nếu có high/critical thì thành mục riêng (báo lại Pi Em để quyết định có cần sửa code/tag rc14 không). Người chịu trách nhiệm: **Henry**.
- Dán `docs/ci/ci.yml.txt` qua GitHub web vào `.github/workflows/ci.yml` rồi xem CI lần đầu xanh hay đỏ (hướng dẫn 3 bước ở đầu file). Người chịu trách nhiệm: **Henry**.
- Xác nhận mật khẩu DB local "không dùng lại ở Vercel hay nơi khác" hoặc quyết định xoay (verdict Ngày 36). Người chịu trách nhiệm: **Henry**.

### Các mục khác chưa kiểm

- Flake 2 (restore 42501): chỉ theo dõi — 2 battery Ngày 39 đều không tái hiện (test-db 304/304 cả 2 lần, 0 failing sections). Không đào thêm khi chưa có tái hiện.
- Flake "server e2e chết giữa suite": vẫn mở (2 battery Ngày 39 đều không SERVER DIED, server sống qua cả 5 suite mỗi lần — theo dõi tiếp bằng harness chẩn đoán, không retry ngầm).
- Hydration #418: đếm trong log e2e 2 battery — đều 0; tiếp tục đếm, chưa phải lỗi chặn.
- CI trên remote chưa từng xanh (cần Henry dán ci.yml) — rủi ro đứng.
- Handoff của worker Ưu tiên 2 ghi 2 kết quả exec "failed" trong quá trình thử nghiệm (1 `output_drain_timeout` với exit 0, 1 exit 2): exit 2 đã xác minh là ca đối số sai có chủ đích của proof-loop (coordinator chạy lại: exit 2 + usage); drain timeout chưa đối chiếu lệnh cụ thể — không ảnh hưởng kết quả đã kiểm (8 ca battery-status + vòng đời PID + đặt tên proof-loop đều đã kiểm lại). Ghi lại để Pi Em biết, không chặn đóng ngày.

## §7. Đếm file Ngày 39 + kết luận

- Đếm file (MỘT cách duy nhất, so với remote main `aa5572b`, bỏ ci.yml): **6 file, +192/−7** — `src/lib/settings.ts` (+13/−2: `validateSeoValues` fallback false + `DEFAULT_SETTINGS.allowIndexing` false), `src/lib/settings.test.ts` (+9/−2: test mới thiếu trường → false + sửa test mặc định), `src/lib/settings.db.test.ts` (+2/−0: assert DB trống), `scripts/battery-status.sh` (+51/−3: trạng thái PROCESS DEAD + kiểm PID), `scripts/run-battery.sh` (+12/−0: ghi/xóa `battery.pid`), `docs/reports/ngay-39.md` (mới, +105/−0: báo cáo này, 105 dòng, chưa kể §10 của Pi Em — §10 sẽ làm số đếm tăng thêm khi Pi Em kiểm độc lập xong).
- Đổi code sản xuất (`src/lib/settings.ts`) → **tag v1.0-rc13** (theo đặc tả; Pi Em tag khi đẩy).
- Kết luận: validateSeo đã sửa đúng (điều tra trước, red-first, fallback false, mặc định DB trống/mới thành false, chỉ 1 test bị ảnh hưởng); battery-status.sh có thêm kiểm tiến trình (8 ca thử nghiệm, vòng đời PID đã kiểm bằng battery thật); proof log đặt tên theo vòng; 2 battery liên tiếp EXIT=0 (755/755 + 304/304 + 164/164); test:head ĐẠT; live 22/22 + 6/6 + 24/24 (code Ngày 38, chưa đẩy Ngày 39); A và D vẫn CHƯA KIỂM (Henry), A là rủi ro nghiêm trọng ngày thứ năm.

## §10. Kiểm độc lập của Pi Em (03/12 ~04:15–04:34 giờ VN)

### 10.1. Đọc code — ĐẠT

- `src/lib/settings.ts:208`: `DEFAULT_SETTINGS.allowIndexing`
  `true` → `false`, kèm comment giải thích (DB trống/mới không lập
  chỉ mục cho tới khi Henry bật có chủ đích). `settings.ts:473`:
  `input.allowIndexing ?? true` → `?? false`, kèm comment dài
  giải thích vì sao không chọn "giữ nguyên giá trị đang lưu" (hàm
  thuần, không truy cập DB, chữ ký không có tham số giá trị hiện
  tại; đổi chữ ký lan sang caller + test mà không thêm an toàn nào
  so với `false` vì đường gọi duy nhất luôn truyền boolean tường
  minh). Đúng phương án Claude chấp nhận.
- `src/lib/settings.test.ts`: test mới "thiếu trường allowIndexing
  → false, KHÔNG bật ngầm" (gọi `validateSeoValues` chỉ với
  `titleTemplate`, assert `values.allowIndexing === false`,
  `errors` rỗng); test mặc định cũ đổi tên + assert `false`.
- `src/lib/settings.db.test.ts`: assert thêm trong test "bảng
  trống → đọc được mặc định": `mergeSettings(partial).allowIndexing
  === false`.
- `scripts/battery-status.sh`: thêm trạng thái thứ tư `PROCESS
  DEAD`. `pid_alive()` kiểm `kill -0` + dòng lệnh phải chứa
  `run-battery`/`verify:full` (chống PID tái sử dụng). Khi log
  đứng ≥300s và có PID file: PID sống → `RUNNING` dù log đứng lâu
  (bước dài không ghi log), không báo `STALLED`; PID chết →
  `PROCESS DEAD`, exit 1. Không có PID file hoặc PID file hỏng →
  giữ hành vi cũ (`STALLED` sau 10 phút). Mã thoát giữ nguyên
  (0 = DONE EXIT=0; 1 = RUNNING/STALLED/PROCESS DEAD/DONE EXIT≠0;
  2 = không có log). Không dùng pgrep fallback — đúng lý do trong
  comment (không phân biệt được 2 lần chạy khác thư mục).
- `scripts/run-battery.sh`: ghi `$$` vào `$LOGDIR/battery.pid`
  khi bắt đầu, in dòng `== PID battery: … ==` vào đầu log, xóa
  PID file sau khi ghi xong `EXIT=`.
- `proof-loop38.sh` nằm ngoài repo nên không nằm trong đếm file
  (xem 10.2).

### 10.2. Kiểm điều tra + log của team — ĐẠT

- Điều tra `formDataBoolean` kiểm lại đúng:
  `src/app/admin/settings/actions.ts:54-58` — `formData.get(key)`
  trả `null` khi thiếu trường → `value === "on" || value ===
  "true"` → `false`. Form SEO (`SeoSettingsForm.tsx:212-218`):
  một checkbox duy nhất `name="allowIndexing"`, controlled,
  không có hidden input (grep `hidden` trong file chỉ ra dòng
  244 là class CSS `overflow-hidden`); chọn → gửi
  `allowIndexing=on` → `true`; bỏ chọn → không gửi trường nào →
  `false`. Hộp thoại xác nhận khi tắt lập chỉ mục đang BẬT có
  thật (`showModal`, dòng 21; comment dòng 6-7, 12).
- Đường gọi `validateSeoValues` ngoài test: chỉ
  `actions.ts:233` trong `saveSeoSettingsAction` (grep toàn `src`
  — các hit còn lại đều trong `settings.test.ts`). Không API
  route, seed hay cron nào gọi nó. Kết luận "bẫy tiềm ẩn, chưa
  phải đường live" là đúng.
- Red-first: log `red-validate-seo-missing-allowindexing.log` —
  29 tests, 28 pass, 1 fail, `AssertionError: true !== false` —
  đúng là test mới rớt với code cũ. Green: `settings.test.ts`
  29/29; `settings.test.ts` + `readiness.test.ts` 59/59;
  `settings.db.test.ts` 10/10, 0 mục "failing tests".
  Typecheck exit 0; lint exit 0 (4 warnings ở file không động
  vào — kiểm lại log `lint.log`, đúng 4 file team nêu).
- 2 battery của team (`~/workspace/day39-shots/`):
  run1 03:35:15→03:51:33, run2 03:54:11→04:10:32, cả 2 EXIT=0;
  kiểm từng bước từ thư mục con riêng: unit 755/755, test-db
  304/304 (0 failing sections), e2e 164/164, 418/Hydration 0,
  SERVER DIED 0, server SỐNG 5/5 suite mỗi lần; `allowIndexing`
  trước/sau test-db đều `false`/`false`; guard
  "check-test-db-log: OK" chạy cả 2 lần; mỗi thư mục con có đúng
  1 file e2e; `battery.pid` đã bị xóa sau DONE (kiểm lại: không
  còn file). Unit 755/755 (tăng 1 so với 754/754 — đúng +1 test
  mới của Ưu tiên 1).
- battery-status.sh 8 ca: Pi Em tự thử lại 2 ca mới bằng log giả
  + PID file trong `/tmp/batt39-pi`: PID chết 999999, log đứng
  10 phút → `PROCESS DEAD`, exit 1; PID sống (tiến trình giả
  `run-battery-fake.sh`, PID 33659), log đứng 601s → `RUNNING —
  log đứng 601s (>5 phút) nhưng tiến trình battery còn sống`,
  exit 1. Cả 2 ca đều đúng. (Lưu ý: lần đầu Pi Em dùng `pkill -f
  "run-battery-fake.sh"` không có bracket trick nên pkill khớp
  luôn dòng lệnh của chính shell mình và bị SIGTERM — đúng bẫy
  đã ghi trong AGENTS.md; chạy lại với `run-battery-fak[e].sh`
  thì dọn xong. Tiến trình giả đã kill, xác nhận không còn.)
- proof-loop38.sh: `bash …/proof-loop38.sh xyz` → exit 2 +
  usage; `ls` không còn file `proof-r*` nào trong
  `~/workspace/day38-shots/` — khớp báo cáo. (Việc chạy thử tạo
  file r2 bằng npm giả thì Pi Em không chạy lại — đã có bằng
  chứng của team + kiểm lại trạng thái dọn dẹp; ghi là chưa chạy
  lại, không phải đã kiểm.)
- test:head của team (`test-head39.log`): TẤT CẢ ĐẠT (5 PASS +
  2 SKIP volatile). Live-check của team (code Ngày 38): smoke
  22/22, go-live 6/6, security 24/24; lập chỉ mục TẮT; chuyển
  khoản TẮT.
- Handoff worker Ưu tiên 2 ghi 2 exec "failed": exit 2 là ca
  đối số sai có chủ đích (Pi Em chạy lại, exit 2 + usage — đã
  xác minh); `output_drain_timeout` với exit 0 chưa đối chiếu
  lệnh cụ thể — không ảnh hưởng kết quả đã kiểm (8 ca + vòng
  đời PID + proof-loop đều đã kiểm lại). Ghi lại đúng như báo
  cáo, không chặn đóng ngày.

### 10.3. Battery riêng của Pi Em — EXIT=0 đầy đủ

- `pi-verify-full39.log` (04:15:38→04:32:02 giờ VN), poll bằng
  battery-status.sh trong cùng lượt làm việc, 5 lần: #1 04:15:53
  RUNNING (lint), #2 04:20:34 RUNNING (e2e shop), #3 04:25:15
  RUNNING (e2e totp, log đứng 31s), #4 04:29:58 RUNNING (e2e
  quality, log đứng 41s), #5 ~04:34 DONE EXIT=0 (kết thúc
  thật 04:32:02).
- Typecheck PASS (7s), lint PASS (15s), unit 755/755, test-db
  304/304 (0 failing sections), build PASS (75s), test-security
  PASS (35s); e2e 164/164 (shop 31, checkout 16, admin 50, totp
  13, quality 54); đếm 418/Hydration = 0; SERVER DIED 0; guard
  "check-test-db-log: OK" chạy 1 lần; `allowIndexing` trước/sau
  test-db: false/false; thư mục con `run-2026-12-03_04-15-38`
  có đúng 1 file e2e + log server từng suite + 5 health log;
  `battery.pid` đã bị xóa sau DONE; baseline sau chạy 21/3/4,
  allowIndexing=false, không khóa giữ.

### 10.4. test:head của riêng Pi Em — ĐẠT

- Server standalone khởi động lại bằng `scripts/start-standalone.sh
  3000` (PID 40277, trang chủ 200, chunk JS 200); `npm run
  test:head` → TẤT CẢ ĐẠT (log
  `~/workspace/day39-pi-shots/pi-test-head39.log`, 5 PASS + 2 SKIP
  volatile category-child + news-detail 404 — giống team).

### 10.5. A kiểm lại — vẫn CHƯA KIỂM (ngày thứ năm)

- Kiểm lại sau battery (~04:34 giờ VN 03/12): live GET
  `/api/cron/daily` → 503, `/api/health/backup` →
  `{"ok":false}`, home 200. Henry vẫn chưa xong Phần F. Đây là
  ngày thứ năm liên tiếp; hạn cứng đầu Ngày 39 đã qua —
  **rủi ro nghiêm trọng: production không có bản sao lưu nào
  chạy được, chưa từng diễn tập khôi phục từ bản live** (dòng
  đầu báo cáo vẫn đúng). `restore-drill.sh` với bản live đầu
  tiên không chạy được (chưa có bản live nào). go-live vẫn bị
  chặn bởi A.

### 10.6. Chưa kiểm / chưa xác minh

- Việc chạy thử tạo file proof r2 bằng npm giả (xem 10.2) —
  Pi Em chưa chạy lại.
- Lệnh cụ thể gây `output_drain_timeout` trong handoff worker
  Ưu tiên 2 (xem 10.2) — chưa đối chiếu, không ảnh hưởng kết
  quả.
- Flake 2 (restore 42501): không tái hiện trong 2 battery Ngày
  39 — chỉ theo dõi.
- npm audit --omit=dev (của Henry, VM vẫn bị proxy chặn 403).

### 10.7. Kết luận kiểm độc lập

- Code Ngày 39 đúng đặc tả (điều tra trước, red-first,
  fallback false với lý do ghi trong code, mặc định DB trống/mới
  thành false, chỉ 1 test bị ảnh hưởng); log team đúng; battery
  của Pi Em EXIT=0 đầy đủ (755/755 + 304/304 + 164/164);
  test:head ĐẠT.
- A vẫn CHƯA KIỂM ngày thứ năm; go-live bị chặn bởi A (dòng đầu
  báo cáo vẫn đúng).
- Đếm file cuối (so với remote main aa5572b, bỏ ci.yml): **6 file,
  +363/−7** — báo cáo này 276 dòng (trong đó §10 thêm 171 dòng so
  với 105 dòng lúc viết §7); đổi code sản xuất → **tag v1.0-rc13**.

### 10.8. Đếm file cuối (sau §10)

- Đếm file (MỘT cách duy nhất, so với remote main aa5572b, bỏ
  ci.yml): **6 file, +363/−7** — `docs/reports/ngay-39.md`
  (+276/−0: báo cáo này, 276 dòng, §10 thêm 171 dòng so với 105
  dòng lúc viết §7), `src/lib/settings.ts` (+13/−2),
  `src/lib/settings.test.ts` (+9/−2),
  `src/lib/settings.db.test.ts` (+2/−0),
  `scripts/battery-status.sh` (+51/−3),
  `scripts/run-battery.sh` (+12/−0).
- Đổi code sản xuất → **tag v1.0-rc13**.
