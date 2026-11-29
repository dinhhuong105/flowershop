# Báo cáo Ngày 25 delta — Menu đo bằng JS (A1) + Sao Nổi bật (A2) + Trung tính hóa câu hứa giờ giao + mục 14 (A5) + Mô phỏng lệch phiên bản (A6) + Giới hạn xuất 90 ngày/5.000 hàng (B1) + Soát PII (B3) + Tài liệu (C1–C2) (29/11/2026)

Đặc tả vận hành: `~/workspace/ngay-25-dac-ta-ban-retry.md` (bản retry, 61 dòng). Bản v1 đã live (remote `d555627`); delta này **chỉ local, CHƯA đẩy, CHƯA tag** — D4/D5 (đẩy + tag v1.0-rc1) là việc của Pi Em sau xác minh độc lập. Không commit nào chứa `.github/workflows/ci.yml`.

## 0. Tóm tắt từng mục

| Mục | Kết quả | Bằng chứng chính |
|---|---|---|
| A1 menu đo bằng JS | ĐẠT | probe 4/8/12/20 danh mục: 28/34/34/34 PASS, CLS 0–0,0006 |
| A2 sao Nổi bật | ĐẠT | probe A2+B1: 8/8 check A2, lọc yes=1 / no=21, tên 169 ký tự kẹp 2 dòng |
| A5 trung tính hóa + mục 14 | ĐẠT | audit toàn bộ chữ cố định; readiness 13 mục, unit test mục 14 |
| A6 mô phỏng lệch phiên bản | ĐẠT | CDP fetch-404: trước sửa FAIL → sau sửa 1 lần tải lại, không lặp |
| B1 giới hạn xuất 90d/5.000 | ĐẠT | probe B1: 9/9 check (dialog, sai MK, 91 ngày, CSV 8/10 cột, BOM, audit) |
| B3 soát PII | ĐẠT, 1 Low còn mở | không PII trong title/JSON-LD/log; `?q=` chứa SĐT — chờ Claude quyết |
| C1+C2 tài liệu | ĐẠT | `gioi-han-da-biet.md` §1–§6; 3 doc vận hành/go-live cập nhật |
| C3 quy tắc không đẩy trước xác minh | ĐÃ CÓ | `~/AGENTS.md` có quy tắc từ 29/11 — chỉ kiểm lại, không làm lại |
| D cổng chất lượng (local) | ĐẠT | verify TẤT CẢ PASS; unit 643/643; test:db 209/209 ×3; hồi quy 254/0 |

Giữ nguyên từ v1, không xây lại: A3 (thẻ readiness mobile), A4 (gợi ý email checkout — đã kiểm live 29/11 18:48), B2 (CSV sản phẩm, không mật khẩu), E (miễn nhập-chunk khỏi giới hạn 30/10 phút), F (ghi chú nonce), B2 thứ tự ưu tiên. Không file checkout/email/B2 nào đổi trong diff delta (xem §11).

## 1. Phần A1 — Menu đo bằng JS — ĐẠT

- Thay giới hạn 6 mục phía máy chủ bằng đo thật sau tải: `src/lib/nav-bar.ts` (`computeVisibleCount`, dự phòng 6, chừa nút "Xem thêm" 120px) + `src/components/layout/MoreMenu.tsx` ("Xem thêm ▾", phím mũi tên/Home/End/Esc trả focus, `aria-expanded`, bấm ngoài đóng) + `Header.tsx` (thước đo ẩn, `ResizeObserver` + `document.fonts.ready`).
- Nút "Danh mục sản phẩm" không co/không xuống dòng (`shrink-0`, `whitespace-nowrap`). Tắt JS: đủ mục trong HTML, menu 2 hàng (chấp nhận được). Drawer mobile cuộn được, không đổi.
- Probe CDP (`probe-delta-a1.mjs`, danh mục tạm `a1tmp-*`, tên ~40 ký tự, đã xóa hết sau probe): **20 danh mục 34/34; 12 danh mục 34/34; 8 danh mục 34/34; 4 danh mục 28/28** — ở 768/1024/1280/1440 + drawer @390 + bàn phím + axe 0 critical/serious @1440 + không JS.
- **3 lỗi thật do probe tìm ra, đã sửa + chạy lại đủ** (commit `8ab0153`): (1) div thước đo ẩn không giới hạn bề rộng → tràn ngang 2648px @1440; (2) đo bằng `clientWidth` gồm padding shell (~61px) → nút "Xem thêm" rớt xuống hàng 2 @1024; (3) SSR 6 mục dự phòng wrap 2 hàng rồi hydrate về 1 hàng → **CLS 0,118 @1024**. Sửa: thước đo `max-w-full overflow-hidden`, đo theo content width (trừ padding), CSS `html.js nav { flex-wrap: nowrap; overflow-x: clip; }` (class `js` đã có sẵn trong layout; tắt JS vẫn wrap 2 hàng). Sau sửa: **CLS 0 @1024/1280, 0,0006 @1440**; nav cao 56px mọi cỡ.
- Ảnh: `~/workspace/day25-delta-shots/d-a1-20c-more-open-1280.png`.

![Menu 20 danh mục, nút Xem thêm mở @1280](~/workspace/day25-delta-shots/d-a1-20c-more-open-1280.png)

## 2. Phần A2 — Sao Nổi bật — ĐẠT

- BẬT: sao tô đặc (`StarFilledIcon`), màu vàng đậm `text-gold-text` (#8a6414) — tương phản **4,85:1** trên nền vàng nhạt (vàng cũ #b8862b chỉ 2,93:1, trượt 3:1); TẮT: chỉ viền, slate-900 17,85:1. `aria-pressed` + nhãn "Bỏ nổi bật"/"Đánh dấu nổi bật" + tên SP (cả nút SP và danh mục).
- Lọc `featured=yes` → **chỉ 1 SP bật** (TEST-001, bật tạm cho probe, đã khôi phục về tắt); `featured=no` → **21 SP tắt**, tổng khớp DB. Kiểm ở tầng DB đã có từ trước (`products.db.test.ts`).
- Tên dài **169 ký tự** kẹp đúng 2 dòng (`line-clamp-2` + `title` đầy đủ) cả bảng desktop và thẻ mobile @390.
- Ảnh: `~/workspace/day25-delta-shots/d-a2-filter-yes-1440.png`.

![Lọc Nổi bật: chỉ 1 SP, sao vàng tô đặc](~/workspace/day25-delta-shots/d-a2-filter-yes-1440.png)

## 3. Phần A5 — Trung tính hóa câu hứa giờ giao + mục 14 — ĐẠT

- Soát toàn bộ chữ cố định công khai (`/faq`, `/about`, `/policy`, footer, mô tả danh mục, USP, FAQ SP): **không còn deadline trả hàng, phí, khu vực nào viết cứng** ở đâu. Họ câu hứa giờ giao là chữ cứng từ `src/config/delivery.ts` (mẫu tạm của Claude, Henry chưa xác nhận), không phải từ cài đặt.
- Đã đổi thành câu trung tính, đúng hệ thống hiện tại: /faq, /about, /policy → "Bạn chọn phương thức giao ở bước thanh toán. …: Đang cập nhật. Thời gian giao cụ thể: liên hệ shop để được tư vấn."; USP "Giao hoa nhanh trong ngày" → "Giao hoa tận nơi"; strapline "Giao hoa trong ngày · …" → "Giao hoa tận nơi · …"; FAQ SP + `product-copy.ts` tương tự. Chữ thanh toán theo cài đặt (v1 D) giữ nguyên.
- Giữ lại có ghi chú: badge "Giao nhanh" (`site.ts`, `Gallery.tsx`) — nhãn cờ theo SP, không hứa giờ cụ thể. Mô tả danh mục dự phòng "cắt cành mỗi sáng" không có cam kết giao/phí/trả/khu vực — để chủ shop quyết, không viết lại.
- Mục 14 readiness: `fixed-pages` — "Nội dung trang cố định (giới thiệu, câu hỏi thường gặp, chính sách) cần chủ shop xác nhận", ⚠ cho tới khi cả 3 trang `/about`, `/faq`, `/policy` được xuất bản thay thế qua `legacyPath` (chi tiết liệt kê trang còn thiếu; `/contact` cũng là legacy path nhưng đặc tả chỉ nêu 3 trang nên không tính — ghi rõ quyết định này). **Readiness tổng thành 13 mục** (live vẫn hiện 3/12 cho tới khi delta lên live). Unit test: 0/3, 2/3, 3/3, `/contact` riêng vẫn ⚠.
- Ảnh: `~/workspace/day25-delta-shots/d-readiness-1440.png`.

## 4. Phần A6 — Mô phỏng lệch phiên bản — ĐẠT (tìm ra lỗi thật)

- Cơ chế thật (đọc source Next 15.5): khi Server Action fetch tới bản deploy mới, server trả **404 + `x-nextjs-action-not-found: 1` + body "Server action not found."**; client ném `UnrecognizedActionError` (E715). Detector cũ chỉ khớp tên `ChunkLoadError` / cụm "Failed to find Server Action" (đường MPA/multipart, không bao giờ tới được boundary) nên **không nhận ra đường fetch thật**.
- Probe CDP (`probe-a6-skew.mjs`, `Fetch.fulfillRequest`, không route/code test nào trong production): trước sửa, fetch-404 → **FAIL** (lỗi chung "Có lỗi xảy ra trong trang quản trị", 0 lần tải lại); đường MPA-500 → ĐẠT (1 lần tải lại). Sửa detector khớp thêm tên `UnrecognizedActionError` + `/was not found on the server/i` + `/failed-to-find-server-action/i` (+ unit test, cả ca âm).
- Sau sửa: **fetch-404 ĐẠT (tải lại đúng 1 lần)**; **giai đoạn 2 ĐẠT** (lỗi kéo dài: 0 lần tải lại thêm, hiện trang "Trang đã được cập nhật" + nút tải lại tay, khóa sessionStorage = 1); MPA-500 vẫn ĐẠT.
- Ảnh: `~/workspace/day25-delta-shots/a6-skew-fetch404.png`.

## 5. Phần B1 — Giới hạn xuất 90 ngày / 5.000 hàng — ĐẠT

- `EXPORT_MAX_DAYS` 31 → 90, `EXPORT_ORDERS_MAX_ROWS` 2000 → 5000 (`src/lib/admin/export.ts`); mặc định vẫn 30 ngày. Nhập lại mật khẩu (+TOTP nếu bật 2FA), 10 lần/giờ, `no-store`, audit log giữ nguyên từ v1 C.
- Probe CDP qua giao diện (server tạm :3001 + mật khẩu tạm, đã dừng + xóa sau probe): hộp thoại mở, ghi "tối đa 90 ngày"; **sai mật khẩu → "Mật khẩu không đúng.", không tải file**; **khoảng 91 ngày → lỗi "90 ngày", không tải file**; đúng mật khẩu → tải `don-hang-20261129-2129.csv`, **8 cột, BOM UTF-8, 3 hàng, không SĐT/địa chỉ**; tick liên hệ → **10 cột gồm SĐT/Địa chỉ**. Audit trong `settings_audit`: dòng xuất đủ (số hàng + bộ lọc + khoảng ngày + có/không liên hệ, không PII) và dòng "Xác thực lại thất bại" cho lần sai MK.
- Lưu ý: chạy probe lặp 3 lần chạm giới hạn **10 lần/giờ (429)** — bằng chứng giới hạn hoạt động; đã xóa các dòng rate-limit do probe tạo. File CSV tải về (có PII) đã xóa sau kiểm.
- Giới hạn >5.000 hàng: chỉ kiểm bằng test hằng + test đường cắt ngắn, **chưa chạy live 5.001 đơn** (quá nặng) — xem §9.
- Ảnh: `~/workspace/day25-delta-shots/d-b1-dialog-1440.png`.

![Hộp thoại xuất CSV: ghi tối đa 90 ngày](~/workspace/day25-delta-shots/d-b1-dialog-1440.png)

## 6. Phần B3 — Soát PII — ĐẠT, 1 mục Low còn mở

- Đơn list, đơn chi tiết, phiếu in, trang cảm ơn (= `/order/[code]`), tra cứu đơn, tìm kiếm admin: **no-store ở mọi nơi** (`next.config.ts` + từng route API); title tĩnh, không PII; không JSON-LD trên các trang này; không `console.*`; audit xuất không PII.
- **1 phát hiện, Low, CÒN MỞ:** tìm kiếm admin là form GET → tên/SĐT khách nằm trong URL (`/admin/orders?q=090…`) → vào lịch sử trình duyệt + access log. Vi phạm chữ S7 ("Dữ liệu khách không xuất hiện trong URL…") nhưng chỉ khu vực admin đã đăng nhập + no-store. **Không sửa code** — sửa đồng nghĩa bỏ thiết kế bộ lọc bookmark được (Ngày 10); **chờ Claude quyết** (giữ nguyên vs chuyển POST). Ghi trong bảng §10.

## 7. Phần C1–C2 — Tài liệu — ĐẠT

- C1 `docs/gioi-han-da-biet.md` hoàn thiện: §1 404 khi tắt JS (giữ nguyên); §2 tra cứu đơn quá giới hạn trả 200 (Ngày 19 A4.1, Low — fail-closed ở tầng trang, 30/phút/IP, Edge fetch lỗi trên VM); §3 Skew Protection (đã kiểm 29/11: có, Disabled, gói Pro, team ACME Hobby); §4 cold start live (lần chạm đầu 2–7s sau idle; đo 29/11: `/` 0,88s, `/hoa-tuoi` 2,59s, PDP 4,43s — Neon Free pause + Vercel Hobby, không phải hồi quy); §5 miễn nhập-chunk khỏi giới hạn 30/10 phút (Ngày 25 v1 E: nhập 500 hàng cần ~53 lần gọi > 30, kẹt ở 270/500 trước sửa); §6 giữ chỗ.
- C2: `docs/huong-dan-quan-tri.md` (sao tô/viền + nhãn + lọc Có/Không + kẹp 2 dòng §4; menu "Xem thêm" + bàn phím §5; xuất CSV 90 ngày/5.000 hàng + nhập lại MK + TOTP + 8 cột + 2 cột liên hệ tùy chọn + audit §2; readiness 13 mục + mục 14 §10; cảnh báo escape-hatch §11), `docs/van-hanh.md` (xuất CSV §1 incl. trung tính hóa `=+−@`, 10/giờ, no-store; sao §2; "Xem thêm" §2; escape-hatch §3.1; readiness 13 mục §5.4), `docs/go-live-checklist.md` (xác nhận trang cố định bước 5; `ADMIN_TOTP_DISABLE` phải gỡ trước khi bật lại chuyển khoản bước 6). Danh sách cột CSV đối chiếu đúng `export.ts:461-471`.

## 8. Phần D — Cổng chất lượng (local) — ĐẠT

- `npm run verify` cuối (sau mọi thay đổi): **TẤT CẢ PASS** — typecheck 10s, lint 17s, unit 25s, test-db 48s, build 85s, test-security 38s. **Unit 643/643; test:db 209/209 ×3** (1 trong verify + 2 lần riêng).
- `test:head`: **6 PASS, 2 SKIP** volatile (danh mục con + tin chi tiết 404 vì thiếu fixture) — không cần cập nhật baseline (A1/A5 không đổi `<head>`).
- `test:security`: **TẤT CẢ ĐẠT** (quét live 23 PASS).
- Hồi quy toàn shop bằng CDP (`probe-delta-d.mjs`): 12 trang × 5 viewport (360/390/768/1024/1440) + axe 9 trang đã chạm @1440 + JS tắt 5 trang: **254 PASS, 0 FAIL** — không tràn ngang, không lỗi console, không vi phạm CSP, CLS < 0,1, axe 0 critical/serious, nội dung hiện khi tắt JS (trừ 404 đã biết).
- First Load JS (log build): tối đa **120 kB** (`/admin/products`), trang chủ 116 kB — dưới 135 kB. Shared 103 kB.
- `npm audit`: **không chạy được trên VM này** — proxy npm chặn endpoint audit (`policy_denied`, thử cả registry mặc định). Delta không đổi dependency nào (`package.json`/`package-lock.json` diff 0 dòng) nên không có mặt tấn công mới. Quét secret trên diff: sạch. Quét bundle: build không chứa secret (chỉ hằng số cấu hình).

## 9. Lệch khỏi đặc tả (ghi rõ để Claude duyệt)

1. **B1 — hộp thoại chỉ ghi giới hạn 90 ngày, không ghi 5.000 hàng.** Giới hạn 5.000 hàng nằm ở hằng code + thông báo lỗi khi vượt + unit test; hộp thoại không có dòng đó. (Không phải lỗi chức năng.)
2. **B3 — phát hiện `?q=` chứa PII để mở, không sửa code** (xem §6) — cần Claude quyết giữ thiết kế bookmark hay chuyển POST.
3. **D — `npm audit 0` không kiểm được trên VM** (proxy chặn endpoint; xem §8). Không đổi dependency nên rủi ro giới hạn ở các gói đã có từ v1.
4. **A1 — thêm 1 commit fixup `8ab0153`** ngoài commit A1 gốc: 3 lỗi thật do probe tìm ra (xem §1). Đã sửa + chạy lại đủ 4 mức danh mục.
5. **B1 — giới hạn >5.000 hàng chưa kiểm live với 5.001 đơn** (chỉ test hằng + đường cắt ngắn). Tạo 5.001 đơn thật quá nặng cho local; chấp nhận rủi ro thấp (đường cắt ngắn đã có test).
6. **A5 — `/contact` không tính vào mục 14** dù cũng là legacy path: đặc tả chỉ nêu 3 trang `/about`, `/faq`, `/policy`; ghi rõ để Claude xác nhận có thêm `/contact` hay không.
7. **A1 — thêm 1 commit fixup thứ hai `97649a3`** (xác minh độc lập của Pi Em tìm ra, xem §13): guard focus 500ms ở `MoreMenu.tsx` nuốt mất click chuột đầu tiên — bấm lần 1 không mở menu, bấm lần 2 mới mở. Đã bỏ guard; Enter/Space vẫn đúng vì `preventDefault` chặn click tổng hợp.

## 10. Bảo mật (mục mới)

| # | Mục | Mức | Trạng thái |
|---|---|---|---|
| S7 | Tìm kiếm admin `?q=` chứa tên/SĐT trong URL | Low | MỞ — chờ Claude (§6) |
| — | A6 detector bỏ sót đường fetch-action thật (E715) | — | ĐÃ SỬA — detector khớp `UnrecognizedActionError`, test cả ca âm (§4) |
| — | A1 thước đo ẩn tràn ngang + đo sai bề rộng + CLS 0,118 | — | ĐÃ SỬA — 3 lỗi, chạy lại đủ (§1) |
| — | Xuất CSV: sai MK / 91 ngày / 10 lần/giờ đều chặn đúng | — | ĐẠT (§5) |
| — | PII: no-store, title, JSON-LD, log, audit | — | ĐẠT (§6) |

Không có Critical/High mở. Không route/code test nào trong production (A6 chỉ dùng CDP `Fetch.fulfillRequest`).

## 11. Commit (chỉ local — CHƯA đẩy, CHƯA tag)

| Hash | Nội dung |
|---|---|
| `26cdb9a` | A1: menu đo bằng JS, mục tràn vào "Xem thêm ▾" |
| `8c978b9` | A2: sao Nổi bật tô đặc khi bật (vàng đậm AA 4,85:1), nhãn kèm tên, kẹp tên SP 2 dòng |
| `03a9338` | B1: giới hạn xuất đơn 90 ngày / 5.000 hàng |
| `e5f0972` | A5: trung tính hóa câu hứa giờ giao + mục 14 trang Sẵn sàng |
| `35f6085` | C1+C2: hoàn thiện docs giới hạn đã biết + hướng dẫn quản trị/vận hành/go-live |
| `a0cce21` | A6: detector nhận diện UnrecognizedActionError (E715) |
| `8ab0153` | A1 fixup: thước đo không tràn ngang, đo theo content width, menu 1 hàng khi JS bật (CLS 0) |
| `97649a3` | A1 fix: bỏ guard focus 500ms ở MoreMenu (click chuột lần 1 bị nuốt — xác minh độc lập tìm ra, xem §13) |

Diff từ v1 (`2216a93`): 28 file, +785/−186, không chứa `ci.yml`, không đổi dependency. Bằng chứng CDP + script probe: `~/workspace/day25-delta-shots/` (`probe-delta-a1.mjs`, `probe-delta-a2b1.mjs`, `probe-a6-skew.mjs`, `probe-delta-d.mjs`, ảnh `d-*.png`/`a6-*.png`; probe độc lập của Pi Em: `probe-pi-a1.mjs`, `probe-pi-a2b1.mjs`, `probe-pi-a2clamp.mjs`, ảnh `pi-*.png`). Script tạm trong repo đã xóa (`a1-cats.tmp.mts`, `a2-product.tmp.mts`, `mint-probe.tmp.mts`, `mint-a6.tmp.mts`, `.pi-tmp/`); cây làm việc sạch.

## 12. Trạng thái cuối + chờ

- DB local sạch: **21 SP / 3 đơn / 4 danh mục**, `seo.allowIndexing=false`, `bank.enabled=false`. Mọi dữ liệu tạm đã xóa (16 danh mục `a1tmp-*`, SP tên dài, TEST-001 khôi phục `isFeatured=false`, phiên admin tạm, server :3001 + mật khẩu tạm + file CSV tải về).
- Server standalone local đang chạy trên :3000 (build cuối cùng, gồm bản sửa `97649a3`). Live vẫn ở v1 (`d555627`, readiness 3/12) cho tới khi delta được đẩy.
- **Xác minh độc lập của Pi Em xong 29/11 (xem §13):** 1 lỗi thật đã sửa (`97649a3`), battery PASS, probe A1 24/24, A2/A5/A6/B1 đạt. **Đã đẩy + kiểm live + tag v1.0-rc1 (xem §14).**
- **Chờ Claude:** verdict delta + quyết §9 mục 2 (B3 `?q=`) và mục 6 (`/contact` có vào mục 14 không).
- **Chờ Henry:** không có gì mới — các mục cũ vẫn giữ (token GitHub thiếu scope `workflow` → S0 ci.yml; 2FA trước khi bật lại chuyển khoản; dữ liệu thật khi có).

## 13. Xác minh độc lập của Pi Em (29/11, sau bản sửa click chuột)

Pi Em tự chạy lại battery + tự viết probe CDP riêng (không dùng lại kết quả của đội; chỉ chạy lại probe A6 của đội trên build hiện tại). Script + log + ảnh: `~/workspace/day25-delta-shots/` (`probe-pi-a1.mjs`, `probe-pi-a2b1.mjs`, `probe-pi-a2clamp.mjs`, `verify-pi.log`, `verify-pi2.log`, `unit-pi.log`, `testdb-pi-2.log`, `testdb-pi-3.log`, `probes-pi.log`, `probes-pi3.log`, ảnh `pi-*.png`).

- **Battery (chạy 2 lần, lần 2 sau bản sửa `97649a3`): TẤT CẢ PASS** — typecheck, lint, unit **643/643**, test:db **209/209 ×3** (1 lần trong battery + 2 lần riêng), build, test-security.
- **A1 — 24/24 PASS (probe riêng):** 16 danh mục (4 thật + 12 tạm) ở 1024/1280/1440: đủ link trong DOM, menu 1 hàng (56px), không tràn ngang, có nút "Xem thêm" khi tràn, CLS 0–0,0006, axe 0 critical/serious, tắt JS đủ link + không nút "Xem thêm". **Click chuột lần 1 MỞ, lần 2 ĐÓNG; Enter/Space sau 800ms MỞ và GIỮ; Esc đóng + trả focus; ArrowDown chuyển focus vào link tràn.**
- **A1 — 1 lỗi thật do probe riêng tìm ra (đã sửa, commit `97649a3`):** guard `lastFocusAt` 500ms trong `MoreMenu.tsx` chặn luôn click chuột đầu tiên (mousedown focus rơi vào <500ms trước click) — bấm lần 1 không mở, bấm lần 2 mới mở. Probe của đội không bắt được vì chỉ kiểm bàn phím + click vào nút burger mobile, chưa từng click chuột vào nút "Xem thêm". Sửa: bỏ guard (Enter/Space đã `preventDefault` nên không sinh click tổng hợp). Chạy lại battery + probe A1 24/24 sau sửa.
- **A2 — ĐẠT:** sao TEST-001 tắt → bấm → bật (`aria-pressed=true`, nhãn "Bỏ nổi bật …", class vàng đậm `text-gold-text`), lọc `featured=yes` → 1, `no` → 21, trả về tắt. Tên 169 ký tự: kẹp đúng 2 dòng ở cả desktop 1440 và mobile 390 (đo `line-clamp: 2`, cao 40px = 2×20px; xem ảnh `pi-a2clamp-*.png`). Lưu ý: chuỗi test có 141 ký tự `x` liền nhau không khoảng trắng nên tràn ngang trong khung là đúng tính chất chuỗi test, tên thật có khoảng trắng ngắt bình thường.
- **A5 — ĐẠT (soát code + diff):** câu trung tính "Thời gian giao cụ thể: liên hệ shop để được tư vấn." có thật ở `/faq`, `/about`, `/policy` + `product-copy.ts` (USP "Giao hoa tận nơi", strapline đã bỏ "trong ngày"); mục 14 `fixed-pages` có trong `readiness.ts` + unit test.
- **A6 — ĐẠT (chạy lại probe của đội trên build hiện tại):** cả 2 biến thể `fetch404` và `mpa500` đều tải lại đúng 1 lần, không lặp.
- **B1 — ĐẠT:** hộp thoại ghi "tối đa 90 ngày"; khoảng 91 ngày → lỗi "Khoảng ngày tối đa 90 ngày…"; sai mật khẩu → "Mật khẩu không đúng."; đúng mật khẩu → tải CSV có BOM UTF-8, 8 cột mặc định (không SĐT/địa chỉ), 10 cột khi tick liên hệ (gồm SĐT/Địa chỉ).
- **B3 — ĐÃ KIỂM (soát code):** no-store cho khu vực admin + tra cứu đơn (`next.config.ts`, route export); mục Low `?q=` vẫn MỞ chờ Claude (§6).
- **Lỗi probe của chính Pi Em (đã sửa, không phải lỗi app):** lần 1 đếm tổng danh mục sai (12 thay vì 16 = 4 thật + 12 tạm); bắt nhầm link `<a>` mang `title` thay vì `span.line-clamp-2`; đọc nhầm `[role="status"]` của trang ("Tìm thấy 3 đơn") thay vì trạng thái "Đã tải…" của hộp thoại. Cả 3 đã kiểm lại đúng và PASS.
- **Sự cố hạ tầng giữa chừng:** VM bị thay lúc probe lần 2 — PostgreSQL + Chrome mất hẳn, probe dừng ở bước mint session. Đã cài lại postgresql-16 + Chrome 158, dựng lại DB (23 migration + seed 4 danh mục/20 SP + TEST-001/3 đơn + `allowIndexing=false`), đếm lại đúng baseline rồi chạy lại toàn bộ probe (lần 3). Code không đổi trong sự cố này.
- **DB cuối sạch:** 21 SP / 3 đơn / 4 danh mục, `pitmp-*` = 0, TEST-001 `isFeatured=false`, `allowIndexing=false`; rate/audit do probe tạo đã xóa (lần 3: 4 rate + 5 audit); phiên admin tạm + server :3001 + mật khẩu tạm + CSV tải về đã xóa.

## 14. Đẩy + kiểm chứng live (29/11/2026 ~22:07–22:14)

### 14.1. Đẩy

- Branch `delta-day25-push` từ remote `d555627`, cherry-pick 10 commit delta (26cdb9a…c403832); diff với local main = **chỉ `ci.yml`** (200 dòng, ở lại local-only vì token thiếu scope `workflow`). Đẩy `delta-day25-push:main` 22:07 → remote **`fa31dc7`**. Branch đã xóa.
- Tag **`v1.0-rc1`** trên `fa31dc7`, đã đẩy lên remote.

### 14.2. Kiểm chứng live (Pi Em, deploy delta)

| Kiểm | Kết quả |
|---|---|
| Smoke live | **22/22 PASS** |
| Go-live-check (F2) | **6/6 PASS** (INFO: chưa có og:image; noindex — đúng ý, lập chỉ mục TẮT) |
| Quét bảo mật live | **24 PASS, 0 FAIL** |
| TTFB live (trung vị, 5 lần) | `/` 0,77s; `/hoa-tuoi` 0,64s (ngưỡng 0,85s) |
| Route xuất CSV, GET chưa đăng nhập | **401** |
| robots.txt | `Disallow: /` (lập chỉ mục TẮT, đúng ý) |

Kiểm trình duyệt live (cloud browser, chỉ đọc, 29/11 22:12–22:14):

- Trang chủ: thanh điều hướng "Danh mục chính" hiện **4 danh mục trên cùng một hàng** ("Hoa tươi", "Giỏ trái cây", "Hộp trái cây", "Lan hồ điệp").
- `/checkout`: **chỉ có COD, đã chọn sẵn** — nguyên văn "Thanh toán khi nhận hàng (COD) / Thanh toán bằng tiền mặt khi nhận hoa."; ghi chú email **có nguyên văn** "Để shop liên hệ về đơn hàng khi cần; không dùng để gửi quảng cáo."; toàn trang **không có** "chuyển khoản"/"QR"/"ngân hàng"/"bank". Không bấm nút đặt hàng.
- `/admin/readiness`: **3/13 mục đã sẵn sàng**. Mục 14 (trang cố định) ở trạng thái **"Cần xem"** — "Chưa thay thế: /about, /faq, /policy — nội dung hiện tại là chữ cứng do agent viết, cần chủ shop xác nhận." Các mục còn lại giữ như v1: Hotline/Zalo/Địa chỉ Đạt, Vercel Blob Đạt, không còn dữ liệu thử Đạt; chuyển khoản TẮT (Chưa); 2FA chưa bật (Chưa); lập chỉ mục TẮT (Thông tin, không tính điểm).
- Không đặt hàng, không đổi gì trên live.
