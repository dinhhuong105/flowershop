# Báo cáo Ngày 53 — V1 CHƯA KIỂM (thiếu token Blob local), V2 phiếu giao hàng + CSV xong, V3 ẩn/hiện hàng loạt xong — [TAG TBD]

- Base: remote main `641dc7c` (sau Ngày 52), local main `7bf36cd` trước vòng, tag `v1.0-rc14` trỏ commit `05e8a44`.
- Tag đích: **v1.0-rc15** (đủ điều kiện: mọi cổng kiểm xanh, số test tăng so với mốc §0, code sản xuất có đổi; quyết định cuối thuộc về Pi Em sau kiểm độc lập — xem §10).
- **go-live bị chặn bởi A** — mục A (diễn tập khôi phục từ bản live đầu tiên) vẫn CHƯA KIỂM qua 19 vòng làm việc liên tiếp (Ngày 35–53, từ 02/12 đến 05/12 — KHÔNG phải 19 ngày lịch) vì Henry quyết định 10:22 05/12: **bỏ qua phần xoay khóa + diễn tập, tập trung phát triển chức năng**. Production hiện đã có bản sao lưu đầu tiên (05/12 ~08:24). A là điều kiện chặn mọi quyết định go-live, bật lập chỉ mục và bật chuyển khoản (theo verdict Ngày 36).
- Mọi mốc giờ trong báo cáo này dùng MỘT múi giờ, luôn ghi nhãn **giờ VN** (theo điều kiện verdict Ngày 36).
- Repo: dinhhuong105/flowershop.
- Verdict Ngày 52 (Claude, chat 4bafb76c-7d3a-468c-bc69-2fb132ff9174, 05/12 ~09:55 giờ VN): **ĐÓNG, giữ v1.0-rc14, không tag mới**. Log verdict: `~/workspace/ngay-52-verdict-claude.md`. Đặc tả Ngày 53 BẢN SỬA (Claude, chat ec433946-e018-4107-9878-35967d5b9e6f, 05/12 ~10:28 giờ VN — thay §1–§4 đặc tả cũ): `~/workspace/ngay-53-dac-ta.md`.
- **Phạm vi Ngày 53 (bản sửa):** V1 ảnh URL → Blob thật (end-to-end, cần token), V2 phiếu giao hàng + xuất CSV đơn, V3 ẩn/hiện hàng loạt (tùy chọn, chỉ khi V1+V2 đạt và còn thời gian). Không migration, không sửa code sao lưu/khôi phục/xác thực, không chạy thử ghi trên DB live, giữ 2FA/email TẮT.

## Trạng thái A — CHƯA KIỂM, vòng làm việc thứ mười chín liên tiếp (Henry) — "đã hoãn theo quyết định của Henry 10:22 05/12"

- **Đính chính cách đếm "ngày" (Claude, Ngày 43):** "Ngày N" là vòng làm việc liên tiếp, không phải ngày lịch. Sang Ngày 53, A là **vòng làm việc thứ mười chín liên tiếp CHƯA KIỂM (Ngày 35–53, từ 02/12 đến 05/12)**. Mọi hạn ngày (ví dụ hạn 7 ngày khi chấp nhận rủi ro) tính theo **ngày lịch**, không theo "Ngày N".
- Henry quyết định 05/12 ~10:22 giờ VN: **"bỏ qua phần này đi, tập trung phát triển các chức năng của dự án"** — bỏ qua xoay khóa (P1 verdict Ngày 52) + diễn tập khôi phục + kiểm cron đêm 05→06/12, tập trung làm chức năng. Ba khóa đã gửi qua chat sáng 05/12 vẫn đang dùng (chưa xoay). Lần sao lưu live đầu tiên 05/12 **không** được tính là đã kiểm khôi phục.
- **go-live bị chặn bởi A** (xem đầu báo cáo). Không giả lập, không chặn đóng Ngày 53. Người chịu trách nhiệm: **Henry** (khi nào quay lại phần này) + team (chạy diễn tập khi Henry gửi file bản sao lưu + 3 số live + đồng ý rõ).
- Trong lúc chờ: **hạn chế nhập thêm dữ liệu thật**. Nếu vẫn nhập, tạo nhánh snapshot Neon trước và giữ riêng bản gốc các ảnh tải lên (snapshot Neon chỉ là biện pháp tạm, không bao gồm ảnh trên Blob, không làm A thành ĐÃ KIỂM).
- **Mốc của Claude (Ngày 49, chưa ai cam kết):** đóng A vào Chủ nhật 06/12 nếu Henry làm Phần F trong thứ Bảy 05/12 và bản đầu tiên chạy được — Phần F đã xong 05/12, chỉ còn diễn tập + dọn; mốc này giờ **không chắc chắn** vì Henry đã hoãn phần diễn tập.

## §0. Khảo sát (05/12 ~10:30 giờ VN, log `~/workspace/day53-shots/pi-survey53.md`)

- Tag hiện tại `v1.0-rc14`; baseline test lấy từ battery đầy đủ Ngày 50 (cây code giống hệt — xem §6): unit 760/760, og-image 18/18, test-db 304/304, test-security PASS, e2e 164/164, test:head 6+2.
- V1: đường đi `src/lib/safe-fetch.ts` → `src/lib/admin/import-batches.ts` → Blob qua `src/lib/storage.ts` (`blobPut`) / `src/lib/backup/blob.ts`; wizard `src/app/admin/products/import/page.tsx` + `actions.ts`; upload trực tiếp `src/app/api/admin/upload/route.ts`.
- V2: phiếu in đã có sẵn (Ngày 8, khổ A5) tại `src/app/admin/orders/[code]/print/page.tsx`; CSV đã có sẵn (Ngày 24) tại `POST /api/admin/orders/export` + lib `src/lib/admin/export.ts`. Việc của Ngày 53 là lấp các khoảng trống theo đặc tả (xem §1).
- V3: đã có sẵn gần hết — cờ `Product.isActive` (schema dòng 183, mặc định true); mọi mặt tiền shop đã lọc `isActive: true` (danh mục, tìm kiếm, gợi ý, chi tiết, trang chủ, sitemap); `createOrder` ném `UnavailableProductsError` khi giỏ có SP đã ẩn; bulk action `bulkToggleProductsAction` + UI `BulkProductActions` (chọn nhiều, tối đa 50, có nhật ký từng SP). Việc của Ngày 53 là test red-first 1–3 + nghiệm thu ẩn rồi hiện lại.

## ĐÃ KIỂM (có bằng chứng — người chịu trách nhiệm: team, Pi Em kiểm độc lập sau)

### Ưu tiên V2. Phiếu giao hàng + xuất CSV đơn — ĐÃ KIỂM

#### V2.1. Phiếu giao hàng (in khổ A6, một đơn một trang, in được khi tắt JS)

- Mới: `src/lib/admin/delivery-slip.ts` — hàm thuần `getSlipPayment({status, paymentMethod, paymentStatus, total})` → `{collect, warnUnconfirmedBank, cancelled}`. Tham số kiểu `string` (không phải enum) vì `AdminOrderDetail.paymentMethod/paymentStatus` đã kiểu `string`.
- Viết lại `src/app/admin/orders/[code]/print/page.tsx`: `@page { size: 105mm 148mm; margin: 10mm; }` (khổ A6), phiếu `max-w-[85mm]`; tên shop qua `getSettings().siteName`; ngày đặt qua `formatVnDateTime` (giờ VN); ghi chú đơn hiện khi có; chuyển khoản CHƯA xác nhận → banner đỏ (`data-testid="print-payment-warning"`, "CHƯA XÁC NHẬN THANH TOÁN — CHƯA GIAO") và KHÔNG có dòng Thu; đã hủy → chỉ hiện thông báo hủy ("Đơn đã hủy — không thu tiền, không giao hàng."), không in nội dung phiếu; `break-inside-avoid` ở dòng SP + khối tổng tiền; `<noscript>` "Trình duyệt đã tắt JavaScript — bấm Ctrl+P để in."
- Quy tắc Thu hộ: COD chưa trả + chưa hủy → Thu = tổng tiền; chuyển khoản đã xác nhận → Thu = 0; chuyển khoản chưa xác nhận → cảnh báo, KHÔNG có số Thu; đã hủy → không có phiếu.
- **Bẫy @page (phát hiện trong lúc kiểm, xem §1.3):** `size: A6 portrait` và `size: A6` đều bị Chrome 158 bỏ khỏi CSSOM (A6 không có trong danh sách tên khổ của CSS, chỉ từ A5 trở lên) nên PDF ra khổ Letter; phải dùng kích thước tường minh `size: 105mm 148mm` mới ra đúng A6.

#### V2.2. Xuất CSV đơn (11 cột cố định, tối đa 92 ngày, giờ VN, chống công thức)

- `src/lib/admin/export.ts`: `EXPORT_MAX_DAYS` 90 → **92**; `ExportOrderRow` bỏ `area`/`deliveryDate`, thêm `subtotal`, `shippingFee`, `itemsSummary` (SQL `string_agg(name || ' × ' || quantity, '; ' ORDER BY id)`); `EXPORT_ORDER_HEADERS` = **11 cột cố định** (Mã đơn, Thời điểm đặt, Trạng thái, Thanh toán, Người nhận, Điện thoại, Địa chỉ, Tóm tắt sản phẩm, Tiền hàng, Phí ship, Tổng tiền); "Thanh toán" = phương thức (COD / Chuyển khoản); bỏ `EXPORT_ORDER_CONTACT_HEADERS` + tham số `includeContact`; mới `formatPhoneCell` thêm `'` trước SĐT bắt đầu bằng `0` (giữ số 0 đầu trong Excel, cùng quy ước đã dùng cho SĐT `+...`).
- `src/app/api/admin/orders/export/route.ts`: bỏ parse `includeContact` + chi tiết nhật ký; nhật ký chỉ còn khoảng ngày.
- `src/components/admin/ExportOrdersDialog.tsx`: bỏ checkbox "Gồm thông tin liên hệ" + state + trường body; văn bản ghi 11 cột gồm SĐT + địa chỉ, "tối đa 92 ngày".
- **Ghi chú về quyết định cũ:** việc thêm lại cột tóm tắt SP/tiền hàng/phí ship thay thế quyết định tối giản cột của Ngày 25 C2 (khi đó đã cố ý bỏ danh sách SP/tiền hàng/phí ship) — đặc tả Ngày 53 yêu cầu 11 cột nên quyết định cũ được thay thế, có ghi chú trong code.
- Quy tắc còn lại giữ nguyên từ Ngày 24: BOM UTF-8 + CRLF, `neutralizeFormulaCell` (ô bắt đầu `= + - @` tab CR), `vnDateRangeToUtc` (giờ VN cả hai đầu), tiền = số nguyên VND không ký hiệu, quá 92 ngày → lỗi (không cắt ngầm), yêu cầu phiên admin + nhập lại mật khẩu (+TOTP nếu bật 2FA), Origin phải khớp Host, `Cache-Control: no-store`, GET → 401/405, nhật ký không chứa PII, không có trong sitemap.

#### V2.3. Test red-first (4 test đặc tả) — đều xanh, log `~/workspace/day53-shots/`

- Mới `src/lib/admin/delivery-slip.test.ts` (5 test: COD chưa trả → tổng; COD đã trả → 0; chuyển khoản đã trả → 0; chuyển khoản chưa trả → null + cảnh báo; đã hủy → cancelled, null). Log đỏ `pi-red-slip53.log` (module chưa tồn tại), xanh trong `pi-green-export53.log`.
- `src/lib/admin/export.test.ts`: hằng 92 ngày + khoảng (chênh 91 ngày OK, 93 ngày lỗi nhắc "92 ngày"); tiêu đề + nội dung 11 cột; SĐT `090...` → `'090...`; `=HYPERLINK(...)` bị vô hiệu hóa. Log đỏ `pi-red-export53.log` (16/21, 5 lỗi), xanh 25/25 cùng delivery-slip (`pi-green-export53.log`, exit 0).
- `src/lib/admin/export.db.test.ts`: đơn biên CODE_D `DBEXP00004` (23:59 VN 29/11) và CODE_E `DBEXP00005` (00:01 VN 30/11), người gửi riêng "Xuất CSV Biên VN"; test biên VN; assert subtotal/shippingFee/itemsSummary (`× 2`); CSV 11 cột, SĐT/địa chỉ luôn có, ghi chú `=2+5+cmd` vẫn không xuất hiện, SĐT người gửi vẫn không xuất hiện. Log đỏ `pi-red-export-db53.log` / `pi-red-export-db53b.log`, xanh 18/18 cùng delivery-slip.db (`pi-green-export-db53.log`, exit 0).
- Mới `src/lib/admin/delivery-slip.db.test.ts` (khối HTTP trên server standalone, cổng động): GET phiếu không phiên → 307/303 + Location `/login`, không lộ PII trong body; POST CSV không phiên (Origin khớp host) → 401 + no-store, không có dữ liệu CSV.
- **Ghi trung thực 2 trường hợp đã xanh sẵn, không giả test đỏ:** (1) chống công thức `=HYPERLINK` đã xanh từ trước (neutralize đã có); (2) test biên VN 23:59/00:01 đã xanh từ trước (`vnDateRangeToUtc` đúng). Không sửa code cho hai trường hợp này.
- **Bẫy assert redirect (Ngày 53):** phản hồi 307 của Next nhúng segment mã đơn vào cây router-state (mã nằm trong URL yêu cầu) — assert "mã không có trong body" là sai; test chỉ assert PII (tên/SĐT/địa chỉ) không xuất hiện, có ghi chú giải thích trong test.
- Typecheck exit 0 (`pi-typecheck53b.log`); lint exit 0, 4 warning đã có từ trước (không từ file V2).

#### V2.4. Kiểm live phiếu in (server standalone cổng 3452, CDP, 05/12 ~10:52 giờ VN)

- **Bẫy mã đơn probe (không phải lỗi sản phẩm):** lần chạy đầu mã `SLIP53A`–`SLIP53E` vi phạm `ORDER_CODE_RE = /^[0-9A-HJKMNP-TV-Z]{10}$/` (đúng 10 ký tự Crockford, không I/L/O/U) nên `getAdminOrder` trả null → 404, trang trắng. Đổi sang `53PRNT0001`–`53PRNT0005` (test db dùng `53PRNT0006`).
- **Bẫy khởi động server (bài học cũ, lặp lại):** lần chạy đầu server khởi bằng tay thiếu bước copy static/public nên CSS/JS 404, trang không có style, PDF 3 trang khổ Letter. Khởi lại đúng bằng `bash scripts/start-standalone.sh 3452` (copy static + public, chờ trang chủ 200 + chunk JS 200) thì CSS 200, phiếu hiển thị đúng.
- Cả 5 trạng thái đều đúng (probe `pi-print-probe53b.mjs`, ảnh `pi-print-53PRNT000*.png`):
  - `53PRNT0001` (COD NEW UNPAID, 6 SP, địa chỉ + ghi chú dài): Thu = "12.841.000 ₫", có tên shop + ngày đặt + ghi chú.
  - `53PRNT0002` (BANK NEW UNPAID): cảnh báo "CHƯA XÁC NHẬN THANH TOÁN — CHƯA GIAO", KHÔNG có dòng Thu.
  - `53PRNT0003` (BANK CONFIRMED PAID): Thu = "0 ₫", không cảnh báo.
  - `53PRNT0004` (COD CANCELLED): chỉ banner hủy, không Thu, không ngày đặt (màn hình hủy tối giản, theo thiết kế).
  - `53PRNT0005` (COD COMPLETED PAID): Thu = "0 ₫".
  - Tắt JS: có mã + Thu + 6 SP + gợi ý Ctrl+P từ `<noscript>`.
- **Khổ giấy PDF (đã giải quyết):** sau khi sửa `@page` thành `size: 105mm 148mm`, `Page.printToPDF` với `preferCSSPageSize: true` cho **2 trang, 298.08 × 420 pts = đúng A6** (đơn 6 SP dài hơn một trang thì sang trang, không cắt). CSSOM kiểm trực tiếp giữ `size: 105mm 148mm` (probe `pi-page-check53.mjs`). Trước khi sửa: 1 trang Letter 612×792.
- **Mắt kiểm ảnh chụp:** phiếu `53PRNT0001` hiển thị đúng style — tên shop, "Phiếu giao hàng", mã, ngày đặt "10:52 05/12/2026", tên người nhận dài xuống dòng, địa chỉ dài xuống dòng không mất chữ, khu vực, giờ giao, ghi chú dài xuống dòng, lời nhắn thiệp, 6 SP đủ số lượng + giá. Không mất dòng nào trong khung nhìn.

#### V2.5. Kiểm live CSV (server 3452, 05/12 ~10:49 giờ VN)

- POST không phiên → 401 "Chưa đăng nhập." (đúng: cần phiên trước khi nhập lại mật khẩu). Có phiên test → HTTP 200, `text/csv; charset=utf-8`, `Cache-Control: no-store`, `Content-Disposition: attachment; filename="don-hang-20261205-1049.csv"`, có BOM, tiêu đề 11 cột, 5 dòng SLIP53, SĐT `'0900000054`, tóm tắt "Bó Hồng Đỏ Tình Yêu × 1", tiền hàng 801000, phí ship 25000, tổng 826000. File bằng chứng: `~/workspace/day53-shots/pi-live-csv53.csv` (ghi mã SLIP53 cũ — các đơn này đã xóa sau khi kiểm, CSV vẫn là bằng chứng đúng về định dạng).
- Phiên admin test tạo bằng mật khẩu dùng một lần (`mat-khau-csv-test-53`, hash chỉ lưu ở `~/workspace/day53-shots/pi-test-pw-hash53.txt`, truyền qua biến môi trường; `.env` thật không chạm tới, mật khẩu admin thật không dùng). Phiên + 5 đơn test đã xóa sau khi kiểm (script `.pi-tmp/delete-slip-orders53.mts` + `.pi-tmp/delete-admin-session53.mts`); baseline kiểm lại 21 SP / 3 đơn / 4 danh mục, 0 phiên admin.

### Ưu tiên V3. Ẩn/hiện hàng loạt — ĐÃ KIỂM (không cần sửa code, chỉ thêm test)

- Không cần migration: cờ `isActive` đã có; UI bulk + action + lọc mặt tiền đã có (xem §0). Chỉ thêm test chứng minh.
- Mới `src/lib/admin/bulk-hide.db.test.ts` (4 test, 4/4 xanh, log `~/workspace/day53-shots/pi-red-v3-53.log` — chạy lần đầu đã xanh vì hành vi đã có sẵn; ghi trung thực, không giả test đỏ):
  - Test 1: SP ẩn (tạo mới "Bó Hoa Ẩn Hàng Loạt 53") vắng mặt khỏi danh mục (`getCategoryPage`), tìm kiếm (`searchProducts`), gợi ý (`searchSuggestions`), sitemap và trang chi tiết (`getProduct` → null).
  - Hiện lại: xuất hiện lại ở cả 5 mặt tiền; rồi ẩn lại đúng trạng thái ban đầu (test tự khôi phục + tự xóa SP).
  - Test 3 (HTTP, server standalone cổng động): GET `/admin/products` không phiên → 307/303 + Location `/login`; POST ẩn/hiện không phiên → không 200, DB giữ nguyên `isActive: false`.
  - Test 2 (SP trong giỏ rồi bị ẩn → không tạo đơn) đã có sẵn: `src/lib/order.db.test.ts` — "sản phẩm đã ẩn → không tạo đơn, giỏ giữ ACTIVE" (`UnavailableProductsError`); không viết trùng.
- **Giới hạn ghi nhận:** `requireAdmin()` cần request scope của Next nên không gọi trực tiếp được trong test node (quy ước đã có ở `settings.db.test.ts`); test 3 kiểm ở tầng HTTP (cổng vào trang chứa action) + action gọi `requireAdmin()` ở dòng đầu — không chứng minh được từng lời gọi server-action riêng lẻ.

## CHƯA KIỂM (chỉ mục chưa kiểm thật sự, có lý do + người chịu trách nhiệm)

### V1. Ảnh URL → Blob thật (end-to-end) — CHƯA KIỂM (Henry + team)

- Henry đã đồng ý 05/12 10:51 giờ VN cho ghi ảnh thử vào Blob thật dưới tiền tố `e2e-d53/` rồi xóa sạch sau khi kiểm.
- Nhưng `BLOB_READ_WRITE_TOKEN` **không có** trong môi trường local — kiểm 05/12 ~10:51: vắng mặt cả trong `~/workspace/hoa-tuoi-demo/.env` (không có dòng BLOB nào) và biến môi trường shell; chỉ có `.env` và `.env.example`. Token chỉ có trên Vercel Production.
- Theo chỉ đạo của Pi Em: **DỪNG V1, không hỏi Henry gửi token qua chat** (quy tắc đứng: khóa không bao giờ đi qua chat/log/ảnh chụp/commit). V1 ở lại CHƯA KIỂM cho đến khi Henry tự đặt token vào môi trường. Không chạy mock thay thế (mock không tính là đạt).
- Các trường hợp test trong đặc tả (URL hợp lệ → lên Blob + hiện ở trang SP; localhost/IP nội bộ/`169.254.169.254` → từ chối; redirect ra IP nội bộ → từ chối; file quá lớn → từ chối; HTML giả `.jpg` → từ chối; 404/timeout → chỉ dòng đó lỗi; chạy lại cùng file → trùng lặp) chưa chạy được trường hợp nào.

### B. Các mục khác chưa kiểm

- Real e2e CI — CHƯA KIỂM (chờ Henry dán ci.yml; `.github/workflows/ci.yml` chỉ có local, chưa commit — token GitHub thiếu quyền `workflow`).
- Logo/favicon/OG upload khi tắt JS; gửi SMTP Gmail thật (cần app password của Henry; email đang TẮT); giới hạn 200 email/ngày theo ngày VN (làm cùng lần bật email); `isBackupConfigured` thiếu khóa AUTH + thông báo PASS của diễn tập khi xóa DB tạm lỗi (để sau khi A đóng, đổi code → rc sau); xoay khóa + diễn tập + kiểm cron đêm 05→06/12 (Henry đã hoãn 10:22 05/12).
- Việc của Henry (xem `docs/viec-cua-henry.md`): xác nhận Blob host, quyết định public/private repo, quyết định gói Vercel, npm audit, dán ci.yml, 2FA, dữ liệu thật, 10 trường nội bộ cũ, câu hỏi mật khẩu DB.

## §6. Mức kiểm tối thiểu — battery đầy đủ EXIT=0 (11:06:42–11:29:12 05/12 giờ VN)

- Battery: `bash scripts/run-battery.sh ~/workspace/day53-shots/pi-battery53.log`, log `~/workspace/day53-shots/pi-battery53.log` + thư mục từng bước `run-2026-12-05_11-06-42/`. HEAD `7bf36cd` + thay đổi Ngày 53 chưa commit (hash diff `2c0d32f8…`). **EXIT=0.**
- verify:full: typecheck PASS (10s), lint PASS (25s, 4 warning cũ), unit **760/760 PASS** (67s), og-image **18/18** (9s), test-db **310/310 PASS** (242s), build PASS (185s), test-security PASS (93s).
- e2e: **164/164 PASS** (shop 31, checkout 16, admin 50, totp 13, quality 54; 713s), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false.
- **Ghi chú trung thực về số unit của battery:** battery chạy unit 760/760 vì file test mới `src/lib/admin/delivery-slip.test.ts` (5 test) chưa có trong danh sách tường minh của script `npm test` (script liệt kê từng file) — battery không chạy 5 test này. Phát hiện sau khi đọc log battery, đã sửa `package.json` (thêm file vào script `test`, cùng lần sửa thêm 2 file db test vào `test:db`) rồi chạy lại unit: **765/765 PASS, exit 0** (log `~/workspace/day53-shots/pi-unit53.log`). Số test-db trong battery đã đúng 310/310 (304 + 6 mới: delivery-slip.db 2 + bulk-hide.db 4). Không cần chạy lại toàn bộ battery cho lần sửa danh sách file này (chỉ thêm file vào danh sách chạy, không đổi code/test).
- test:head (chạy riêng, không nằm trong run-battery.sh): **6 PASS + 2 SKIP** (giống mốc §0; 2 SKIP là trang volatile 404 — cần fixture trong DB), exit 0, log `~/workspace/day53-shots/pi-test-head53.log`. Server 3443 khởi bằng `start-standalone.sh`.
- So với mốc §0 (unit 760, test-db 304, e2e 164, og-image 18, test:head 6+2): unit 765 (+5), test-db 310 (+6), e2e 164 (=), og-image 18 (=), test:head 6+2 (=) — **số test không giảm ở cổng nào**, đủ điều kiện tag rc15.

- Battery baseline đầu vòng (05/12 10:29:35–10:31:50, log `~/workspace/day53-shots/pi-baseline-battery53.log`): **EXIT=1, unit FAIL 759/760**. Lỗi duy nhất `src/lib/image-pipeline.test.ts:249` "20 ảnh song song không rò bộ nhớ quá mức" — `ImagePipelineError: Xử lý ảnh quá lâu (quá 8 giây)` ở 8280ms, dưới tải VM (load avg 3.25, 1.5 CPU dùng chung). Chạy riêng file đó lại: 17/17 PASS, exit 0 (log `~/workspace/day53-shots/pi-image-pipeline-rerun53.log`). Ghi là **flake thời gian do môi trường, không phải hồi quy**: kiểm `git diff 0347159..7bf36cd` chỉ chạm docs (7 file: README + 6 docs) — code + test giống hệt cây đã qua battery đầy đủ Ngày 50, nên mốc §0 đứng trên số Ngày 50 + lần chạy riêng.
- Typecheck exit 0 (`pi-typecheck53d.log` — sau khi sửa lỗi kiểu `stock` → `inStock` ở test V3 mới); lint exit 0, 4 warning đã có từ trước (`pi-lint53c.log`); build exit 0 (`pi-build53c.log`).

## §8. Đếm file Ngày 53 + kết luận

- Diff so với remote main `641dc7c`: 12 file, +997/−189 (7 file sửa: package.json, print page, export route, ExportOrdersDialog, export.ts, export.test.ts, export.db.test.ts; 4 file mới: delivery-slip.ts, delivery-slip.test.ts, delivery-slip.db.test.ts, bulk-hide.db.test.ts; 1 báo cáo).
- Báo cáo này: 120 dòng, sha256 `60d7729d943990c1f8d70d6bf7bfae08d4b8cd91ef09ff080b5c27cc14e6cc51` (tại commit `a0a4e4a`; commit §8-fix này chỉ thay placeholder sha256, số dòng không đổi).
- Kết luận: V2 ĐẠT, V3 ĐẠT, V1 CHƯA KIỂM (thiếu token Blob local, chờ Henry tự đặt); A vẫn CHƯA KIỂM (vòng 19, đã hoãn theo quyết định Henry 10:22 05/12); battery EXIT=0, số test tăng; đề xuất tag **v1.0-rc15**, Pi Em quyết định sau kiểm độc lập.

## §10. Kiểm độc lập của Pi Em (05/12 ~11:34–11:57 giờ VN)

### §10.1. Diff đọc trực tiếp — khớp báo cáo

- `git diff 641dc7c e6bb83a --stat`: **12 file, +997/−189**, danh sách file khớp §8 (7 file sửa + 4 file mới + 1 báo cáo). `.github/workflows/` (ci.yml local-only) vẫn untracked, không commit.
- `package.json`: chỉ thêm `src/lib/admin/delivery-slip.test.ts` vào script `test`, thêm `delivery-slip.db.test.ts` + `bulk-hide.db.test.ts` vào `test:db`. Không đổi gì khác.
- Không có diff ở `src/lib/backup`, auth, `prisma/`, `src/app/api/cron` — đúng quy tắc đặc tả (không migration, không sửa code sao lưu/khôi phục/xác thực).
- Báo cáo: 120 dòng ở cả hai commit; sha256 tại `a0a4e4a` = `60d7729d…e6cc51`, tại `e6bb83a` = `28c5bed2…325bc` — khớp §8.

### §10.2. Code đọc trực tiếp — đúng đặc tả

- `delivery-slip.ts`: `getSlipPayment` đúng bảng 4 trạng thái (COD chưa trả → tổng; CK đã xác nhận → 0; CK chưa xác nhận → null + cảnh báo; đã hủy → cancelled).
- Trang in: `@page { size: 105mm 148mm }`, `max-w-[85mm]`, banner hủy, banner đỏ CK chưa xác nhận, `<noscript>` Ctrl+P, `break-inside-avoid`.
- `export.ts`: `EXPORT_MAX_DAYS` 90 → 92, 11 cột cố định, `itemsSummary` qua `string_agg(name || ' × ' || quantity, '; ' ORDER BY id)`, `formatPhoneCell` thêm `'` trước SĐT bắt đầu bằng 0; việc thay quyết định cột tối thiểu Ngày 25 C2 được ghi chú trong code (đúng như báo cáo §V2.2).
- Route export + `ExportOrdersDialog`: bỏ `includeContact` + checkbox "Gồm thông tin liên hệ".

### §10.3. Log đỏ/xanh đọc trực tiếp — red-first có thật

- `pi-red-slip53.log`, `pi-red-export53.log`, `pi-red-export-db53.log` mỗi log đều chứa dòng `✖ failing tests:` (mỗi log 1 lần) — test fail trước khi sửa là có thật.
- Log xanh `pi-green-export53.log` (25/25 cùng delivery-slip), `pi-green-export-db53.log` (18/18 cùng delivery-slip.db) đã đọc; `pi-red-v3-53.log` chạy lần đầu đã xanh vì hành vi đã có sẵn — báo cáo ghi trung thực, không giả test đỏ.
- 2 trường hợp đã xanh sẵn (chống `=HYPERLINK`, biên VN 23:59/00:01) được ghi trung thực, không sửa code cho hai trường hợp này.

### §10.4. V1 CHƯA KIỂM — xác nhận độc lập

- `.env` local có **0 dòng BLOB** (kiểm bằng `grep -c BLOB .env` = 0) — `BLOB_READ_WRITE_TOKEN` vắng mặt trong môi trường local, chỉ có trên Vercel Production. Henry đã đồng ý V1 lúc 10:51 nhưng chưa đặt token vào môi trường, nên V1 ở lại CHƯA KIỂM theo đúng đặc tả (mock không tính). Không ai hỏi Henry gửi token qua chat.

### §10.5. Battery độc lập của Pi Em — EXIT=0

- `bash scripts/run-battery.sh ~/workspace/day53-pi-shots/pi-verify-full53-main.log`, **11:34:38 → 11:56:39 giờ VN**, HEAD `e6bb83a`, cây sạch trừ `.github/workflows/` untracked. **EXIT=0.**
- verify:full: typecheck PASS (11s), lint PASS (28s), unit **765/765 PASS** (65s), og-image **18/18** (10s), test-db **310/310 PASS** (216s), build PASS (173s), test-security PASS (82s). e2e **164/164 PASS** (shop 31, checkout 16, admin 50, totp 13, quality 54; 732s), đếm 418/Hydration = **0**, DB về đường chuẩn 21 SP / 3 đơn / 4 danh mục, allowIndexing=false.
- Không có dòng `✖ failing tests:` nào trong log battery (đọc cả phần "failing tests" và exit code, theo quy tắc Ngày 37).
- test:head chạy riêng: **6 PASS + 2 SKIP**, `HEAD_EXIT=0`, log `~/workspace/day53-pi-shots/pi-test-head53.log` (server 3443 khởi bằng `start-standalone.sh`).
- So với mốc §0 (unit 760, test-db 304, e2e 164, og-image 18, test:head 6+2): unit 765 (+5), test-db 310 (+6), còn lại bằng — số test không giảm ở cổng nào.
- Ghi chú: runtime ghi nhận 2 lần gọi exec của coordinator bị lỗi trong phiên làm việc, báo cáo team không nêu tên hai lần đó; mọi kết quả Pi Em dựa vào (battery, unit chạy lại, log đỏ/xanh, probe live) đều đã đọc trực tiếp từ log/file, không dựa vào lời team.

### §10.6. A kiểm lại (live, 05/12 ~11:57 giờ VN)

- `/api/cron/daily` không secret → **401** (đúng). `/api/health/backup` → `{"ok":true}` HTTP **200**. `/api/health` → `{"ok":true,"commit":"641dc7c"}` (live vẫn ở commit trước đẩy, đúng vì chưa đẩy). Trang chủ **200**.
- A vẫn **CHƯA KIỂM, vòng 19** (Henry hoãn 10:22 05/12).

### §10.7. Kết luận tag: v1.0-rc15

- Đủ điều kiện theo đặc tả: mọi cổng kiểm xanh, số test tăng so với mốc §0, code sản xuất có đổi (V2), V1 CHƯA KIỂM không chặn tag (đặc tả chỉ yêu cầu cổng xanh + số test không giảm).
- **Tag v1.0-rc15** trên commit sau khi đẩy vòng 2 (xem §10.8).

### §10.8. Đẩy + live sau đẩy

- **Đẩy vòng 1 (askpass #221):** `641dc7c` → **`2fcb77b`**. SHA map: `a0a4e4a`→`1481e08`, `e6bb83a`→`c5432af`, `6b66d0f`→`2fcb77b`. Diff local main vs branch đẩy = rỗng (chỉ `.github/workflows/` untracked, không commit).
- **Live sau đẩy (bắt đầu 11:58:03 05/12 giờ VN, log `~/workspace/day53-pi-shots/pi-live-after-push53.log`):** `/api/health` commit `2fcb77b`; smoke **22/22**; go-live script **6/7** — chỉ FAIL `home-og-image` đã biết (og:image sai domain, chờ Henry xác nhận Blob host); security **24/24**; cron không secret **401**; `/api/health/backup` `{"ok":true}`.
- **Tag: v1.0-rc15** trên commit sau khi đẩy vòng 2 (xem §10.9).

