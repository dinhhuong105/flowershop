# Báo cáo fixup Ngày 25 — 3 lỗi hiển thị theo verdict Claude 30/11 + 2 mục còn lại (30/11/2026)

Nguồn: `~/workspace/ngay-25-verdict-claude.md` (Claude, 30/11 ~00:00 — Ngày 25 ĐÓNG, v1.0-rc1 được chấp nhận; sửa 3 lỗi hiển thị nhỏ thành một commit "fixup Ngày 25", kiểm độc lập, rồi chế độ chờ D6). Bối cảnh: `docs/reports/ngay-25-delta.md` §9/§13.

Phạm vi: CHỈ 5 việc dưới đây. Không đổi dependency, không chạm `ci.yml`, **KHÔNG push** (chờ Pi Em kiểm độc lập).

## 1. Đã làm

| # | Việc | File | Cách sửa |
|---|---|---|---|
| 1 | Mũi tên hero đè lên chữ ở 1280px | `src/components/ui/HeroSlider.tsx` | Khối chữ thêm `sm:pl-16 2xl:pl-0`: nút ‹ rộng 44px ở left-3 (tới 56px) trong khi lề `.shell` ở ≤~1380px chỉ 16–45px (ở 1280px là ~38px) nên đè lên h1. Lề trái 64px từ sm (nút chỉ hiện từ sm) tới 2xl; từ 2xl `.shell` đã căn giữa đủ xa (≥88px) nên bỏ lề thêm |
| 2 | Tên dài không dấu cách tràn ra ngoài | `src/components/admin/AdminProductsList.tsx` (2 chỗ: bảng desktop + thẻ mobile) | Span tên thêm `break-words` cùng `line-clamp-2` (`line-clamp-2 max-w-80 break-words`) — chuỗi 141 ký tự `x` liền nhau giờ ngắt trong khung thay vì tràn ngang |
| 3 | Hộp "Xem thêm" cắt tên ở 256px | `src/components/layout/MoreMenu.tsx` | Cả hai cách verdict nêu: panel `w-64` (256px) → `w-80` (320px), và tên mỗi mục từ `truncate` 1 dòng → `line-clamp-2 break-words` (tối đa 2 dòng, ngắt cả tên không dấu cách) |
| 4 | Hộp thoại xuất CSV | `src/components/admin/ExportOrdersDialog.tsx` | Dòng giới hạn thành "Khoảng ngày tạo, tối đa 90 ngày; tối đa 5.000 dòng." (+ cập nhật comment đầu file) |
| 5 | Tài liệu B3 Low | `docs/gioi-han-da-biet.md` §6 (mới) | Ghi nhận tìm kiếm admin dùng GET nên tên/SĐT lọt vào URL — **Claude chấp nhận mức Low, để nguyên** (chỉ Henry xem được nhật ký request; sửa sang POST thì mất tính bookmark của bộ lọc Ngày 10; no-store đã có) |

Không làm (ngoài phạm vi giao): kiểm 5.001 đơn trên local (verdict yêu cầu làm một lần — để Pi Em quyết có gộp vào lần kiểm độc lập hay làm riêng), UptimeRobot/Dependabot (việc của Henry, verdict ghi trong mục "Chờ Henry").

## 2. Battery — TẤT CẢ PASS

`npm run verify` (log `~/workspace/day25-delta-shots/verify-fixup2.log`): typecheck PASS (6s), lint PASS (20s), unit **643/643** (43s), test:db **209/209** (86s), build PASS (122s), test:security PASS (54s). Exit 0.

Lưu ý hạ tầng: lần chạy verify đầu test:db FAIL vì VM lại bị thay — cluster Postgres mới không có role `hoa`/DB `hoa_shop` (chỉ còn DB SeeCar) và Chrome cũng mất. Đã dựng lại: cài lại Chrome 158, `rebuild-flower-db.mjs` + `migrate deploy` (23 migration) + `db:seed` + `recreate-test-data.ts` + `reset-allow-indexing-off.ts` → DB đúng baseline (21 SP / 3 đơn / 4 danh mục), rồi chạy lại battery lần 2 PASS hết. Code không đổi trong sự cố này.

## 3. Tự kiểm CDP — 9 PASS, 0 FAIL

Probe `~/workspace/day25-delta-shots/probe-fixup.mjs` (server standalone local :3000, build sau battery; dữ liệu tạm 12 danh mục + SP tên dài 169 ký tự, đã xóa sau kiểm):

| Kiểm | Kết quả |
|---|---|
| Hero: nút ‹ không đè h1 @1024 | PASS — h1 bắt đầu 95px, nút kết thúc 56px (cách 39px) |
| Hero: nút ‹ không đè h1 @1280 | PASS — h1 bắt đầu 102px, nút kết thúc 56px (cách 46px) |
| Hero: nút ‹ không đè h1 @1440 | PASS — h1 bắt đầu 147px (cách 91px) |
| Tên không dấu cách kẹp 2 dòng, không tràn ngang @1440 | PASS — `line-clamp: 2`, cao 40px = 2 dòng, `scrollWidth - clientWidth = 0` |
| Tên không dấu cách kẹp 2 dòng, không tràn ngang @390 | PASS — `line-clamp: 2`, cao 51px = 2 dòng, tràn ngang 0 |
| Panel "Xem thêm" rộng ~320px @1280 | PASS — rộng đúng 320px |
| Panel "Xem thêm": tên mỗi mục tối đa 2 dòng | PASS — tối đa 2 dòng (10 mục tràn) |
| Panel "Xem thêm": các mục phân biệt được | PASS — 10/10 tên khác nhau ("…Pi Em 03…", "…04…", … "…12…") |
| Hộp thoại xuất CSV ghi tối đa 5.000 dòng | PASS — hộp thoại mở, có cả "tối đa 90 ngày" và "tối đa 5.000 dòng" |

Ảnh bằng chứng (`~/workspace/day25-delta-shots/`): `fx-hero-1280.png` (nút ‹ tách khỏi chữ), `fx-longname-1440.png`, `fx-longname-390.png` (tên dài gọn 2 dòng trong thẻ), `fx-moremenu-1280.png` (panel 320px, tên 2 dòng, phân biệt được số thứ tự), `fx-b1-dialog-1440.png` (dòng "tối đa 90 ngày; tối đa 5.000 dòng"). Đã xem ảnh bằng mắt, khớp số đo.

DB sau kiểm: 21 SP / 3 đơn / 4 danh mục, `pitmp-*` = 0, TEST-001 `isFeatured=false`, `allowIndexing=false`; phiên admin tạm + server tạm đã xóa. Server standalone local đang chạy trên :3000 (build fixup).

## 4. Commit (chỉ local — CHƯA đẩy, chờ Pi Em kiểm độc lập)

Một commit duy nhất, 5 file:

- `src/components/ui/HeroSlider.tsx` — lề trái khối chữ `sm:pl-16 2xl:pl-0`
- `src/components/admin/AdminProductsList.tsx` — `break-words` cho span tên (desktop + mobile)
- `src/components/layout/MoreMenu.tsx` — panel `w-80`, tên mục `line-clamp-2 break-words`
- `src/components/admin/ExportOrdersDialog.tsx` — dòng "tối đa 5.000 dòng"
- `docs/gioi-han-da-biet.md` — §6 B3 Low (Claude chấp nhận, để nguyên)

File tạm trong repo (`.pi-tmp/`) đã xóa; cây làm việc sạch trừ commit. Không đổi dependency, không chạm `ci.yml`.
