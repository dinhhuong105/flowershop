# Kiểm thử e2e — website bán hoa

Bộ kiểm thử end-to-end chạy trên Chrome headless thật (giao thức CDP
thô, không thêm phụ thuộc) + server standalone trên cổng trống, DB
local. Tài liệu này: cách chạy, cách thêm ca mới, cách đọc kết quả,
bẫy đã biết.

## Cách chạy

```bash
npm run test:e2e                          # tất cả 5 suite (155 ca)
npm run test:e2e -- --only shop,checkout  # chỉ 1..n suite
npm run test:e2e -- --only admin          # chú ý: npm cần `--` trước `--only`
npm run verify:full                       # verify (typecheck/lint/unit/
                                          # test-db/build/test-security) + test:e2e
```

- Mỗi lần chạy mất ~11 phút (quality ~5–6 phút, admin ~2 phút,
  totp ~2 phút, shop ~1 phút, checkout ~1 phút).
- Chạy trên DB/host **cục bộ duy nhất**: runner từ chối khi
  `DATABASE_URL` không trỏ localhost (guard theo mẫu
  `clean-test-data.ts`). Không bao giờ nhắm vào production.
- Runner tự: pre-seed shop (nếu suite shop được chọn) → dùng build
  standalone hiện có (chỉ build lại khi thiếu — sửa code thì chạy
  `npm run build` trước) → viết `.env.e2e` tạm (mật khẩu admin tạm
  ngẫu nhiên, chỉ trong tiến trình) → lên server cổng trống (bắt đầu
  3321) → mở Chrome headless (profile `e2e/.chrome-profile`, xóa
  trước và sau mỗi lần chạy) → chạy từng suite trên page riêng →
  dọn dữ liệu E2E → kiểm DB về đường chuẩn → dừng Chrome/server,
  xóa `.env.e2e`.
- Đường chuẩn sau mỗi lần chạy: **21 sản phẩm / 3 đơn / 4 danh mục,
  `allowIndexing=false`**. Runner in `DB đường chuẩn: ĐÚNG/SAI` và
  exit 1 nếu sai hoặc có FAIL.

## Cấu trúc

```
e2e/
  run.mjs            # runner: guard, seed, server, Chrome, từng suite, dọn, tóm tắt
  shop.e2e.mjs       # 31 ca: menu/Xem thêm, danh mục, SP, tìm kiếm, tin, trang tĩnh, 404
  checkout.e2e.mjs   # 16 ca: giỏ → sửa SL → xóa/hoàn tác → checkout lỗi → COD → cảm ơn → admin thấy đơn
  admin.e2e.mjs      # 41 ca: đăng nhập, danh mục cha–con, SP, nhập 30 hàng, trang/tin,
                     #   cài đặt, xuất CSV, nhật ký, Sẵn sàng
  totp.e2e.mjs       # 13 ca: bật → sai mã → đúng mã → dùng lại mã → mã khôi phục → tắt
  quality.e2e.mjs    # 54 ca: tắt JS, CLS, axe 0 critical/serious (5 cỡ),
                     #   không tràn ngang, CSP/header, không lỗi console
  lib/
    cdp.mjs          # launch Chrome, CDP thô (evaljs/goto/click/shot), console/perf watch, axe
    ctx.mjs          # helper mức trang: fill React, click theo chữ, loginAdmin/logoutAdmin
    server.mjs       # guard localhost, hash mật khẩu tạm, .env.e2e, build/server
    totp.mjs         # TOTP RFC 6238 khớp src/lib/admin/totp.ts
    checks.mjs       # gom PASS/FAIL, in ngay từng ca
    e2e-db.ts        # baseline/cleanup/seed-shop/delete-order (chạy bằng tsx)
```

## Cách đọc kết quả

- Mỗi ca in ngay một dòng `PASS [suite] tên ca — bằng chứng` hoặc
  `FAIL [suite] tên ca — chi tiết`. Cuối mỗi suite: `== e2e: suite
  X: N PASS, M FAIL (Ns) ==`. Cuối lần chạy: `== e2e: TÓM TẮT ==`
  + `e2e: TẤT CẢ PASS` hoặc `e2e: CÓ FAIL`.
- Log đầy đủ: `e2e/shots/e2e-<timestamp>.log` (đường dẫn in ở cuối).
  Ảnh chụp: `e2e/shots/*.png` (gitignore).
- Lỗi console được kiểm theo từng đoạn (`vòng CLS`, `vòng axe`,
  `cuối suite`) kèm URL trang gây lỗi, để bắt lỗi chớp nhoáng
  (xem bẫy 30).

## Cách thêm ca mới

1. Thêm `checks.check("mô tả", điều_kiện, bằng_chứng)` trong suite
   phù hợp (mỗi `check()` là một ca, có bằng chứng ngắn trong chi
   tiết để đọc log là hiểu).
2. Dữ liệu test phải mang tiền tố nhận diện để cleanup xóa được:
   SKU `E2E-%`, slug `e2e-%`, tên `E2E...`, đơn senderName bắt đầu
   `E2E`, lô nhập sourceName `E2E-%`.
3. Suite nào tạo dữ liệu thì suite đó tự dọn trong `cleanup()` của
   mình (gọi `ctx.e2edb("cleanup")` khi cần); runner dọn toàn cục
   ở cuối bằng cùng helper.
4. Thêm suite mới: tạo `e2e/<tên>.e2e.mjs` với `export async
   function run(ctx)` + `export async function cleanup(ctx)`, rồi
   thêm tên vào danh sách suite trong `e2e/run.mjs` (thứ tự hiện
   tại: shop, checkout, admin, totp, quality — admin phải chạy
   trước totp vì totp bật/tắt 2FA).
5. Không thêm phụ thuộc mới. Dùng helper sẵn có trong `e2e/lib/`
   (CDP thô, axe-core đã là devDependency).
6. Chạy suite mới riêng (`--only <tên>`) tới PASS, rồi chạy toàn bộ
   2 lần liên tiếp trước khi coi là xong.

## CI

`.github/workflows/ci.yml` có job `e2e` (Postgres 16 service, tạo
`.env` tạm với hash admin từ `ci-admin-${GITHUB_RUN_ID}`, prisma
generate + migrate deploy + db:seed + recreate-test-data +
reset-allow-indexing-off + build + `npm run test:e2e`, upload
artifact `e2e.log` + `e2e/shots/` khi always()). Chưa kiểm trên CI
thật (token hiện tại không có quyền Workflows nên ci.yml chỉ ở
local, chưa push).

## Bẫy đã biết

1. **Header dùng Data Cache**: seed danh mục sau khi server lên thì
   menu không thấy danh mục mới (chỉ thấy 4 danh mục gốc, nút "Xem
   thêm" không bao giờ hiện). Runner pre-seed `seed-shop` TRƯỚC khi
   start server. "Xem thêm" chỉ hiện khi đủ nhiều danh mục (12 danh
   mục: 4 gốc + 8 E2E) — kiểm ở 1440 và 1024.
2. **Giá thẻ SP**: giá nằm NGOÀI thẻ `<a>` tên SP; mỗi thẻ có cả giá
   hiện tại (span `text-lg font-bold`) và giá gốc gạch ngang
   (`line-through`). Đọc giá sắp xếp phải chỉ lấy span giá hiện tại,
   không lấy toàn bộ `₫` trong `<main>`.
3. **innerText bị `text-transform: uppercase`**: nút "Thêm vào giỏ
   hàng" có innerText "THÊM VÀO GIỎ HÀNG". Mọi kiểm text từ
   innerText phải dùng regex không phân biệt hoa/thường (`/i`).
4. **Nút "Đăng xuất" cũng là submit**: layout admin đặt
   `<aside>`/`<header>` BÊN TRONG `<main>`, và có 3 nút "Đăng xuất"
   (submit) trước nút lưu form. KHÔNG BAO GIỜ dùng
   `button[type="submit"]` đầu tiên hay `main button[type="submit"]`
   trong admin — bấm theo đúng nhãn bằng `clickText("Lưu danh mục"
   | "Lưu sản phẩm" | "Lưu thay đổi" | "Lưu bài" | "Lưu trang" |
   "Lưu thông tin liên hệ" | "Lưu thông tin ngân hàng")`. Nhãn
   submit theo mode: create "Lưu sản phẩm"/"Lưu danh mục"/"Lưu
   bài"/"Lưu trang", edit "Lưu thay đổi".
5. **Tên danh mục "Hoa tươi"** (t thường): mọi tìm option theo text
   phải so khớp không phân biệt hoa/thường.
6. **Khóa đăng nhập**: sai mật khẩu ghi vào bảng
   `admin_login_attempts` (riêng, KHÔNG phải `rate_limit_events`),
   5 sai/15 phút thì cả đăng nhập đúng cũng bị chặn. `e2e-db
   cleanup` xóa bảng này. Mỗi lần chạy full chỉ làm 1 lần sai nên
   2 lần chạy liên tiếp vẫn an toàn. Lưu ý: lưu ngân hàng sai mật
   khẩu và xuất CSV sai mật khẩu cũng ghi vào cùng bảng này
   (cơ chế sẵn có) — cộng dồn với lần sai đăng nhập.
7. **Ô số lượng giỏ chỉ gửi khi blur** (`onBlur` →
   `requestSubmit` khi giá trị đổi); gán value + dispatch
   input/change không đủ. Đổi số lượng bằng nút "Tăng số lượng"
   (submit) thay vì gõ.
8. **Nút Xóa giỏ có thể đang disabled** (pending): bấm phải poll
   tới khi nút `button[aria-label^="Xóa "]` tồn tại và không
   disabled.
9. **Checkout bắt buộc `deliveryMethod`**: phải chọn SCHEDULED
   (radio `input[name="deliveryMethod"][value="SCHEDULED"]`) rồi mới
   chọn ngày/khung; thiếu thì lỗi "Vui lòng chọn phương thức giao
   hàng." và ở lại /checkout. Khu vực giao: lấy `options[1].value`
   rồi dùng `ctx.fill` (native setter) — gán `selectedIndex` trực
   tiếp bị React bỏ qua.
10. **Text giỏ trống thật**: "Giỏ hàng của bạn đang trống" — regex
    cũ `/Giỏ hàng trống/` không bao giờ khớp.
11. **Aria-label hộp thoại hàng loạt nằm trên `<dialog>`**, không
    phải nút xác nhận. Nút xác nhận trong dialog: Ẩn/Hiện → "Ẩn sản
    phẩm"/"Hiện sản phẩm"; duyệt → "Duyệt sản phẩm"; từ chối → "Từ
    chối sản phẩm"; nổi bật → "Đặt nổi bật"/"Bỏ nổi bật". Checkbox
    "Chọn tất cả sản phẩm trên trang" là `<input>`, không phải
    `<button>`.
12. **Xuất CSV**: `POST /api/admin/orders/export` yêu cầu header
    `Origin` trùng Host (403 nếu thiếu), body **JSON** (không phải
    form) gồm `password`/`from`/`to`/`includeContact` (như hộp thoại
    thật gửi). GET → 405. Khoảng ngày tối đa 90 ngày.
13. **Danh sách hàng chờ duyệt 20/trang**: lô 30 hàng cần duyệt lặp
    nhiều vòng. Hoàn tác lô chỉ xóa SP còn chờ duyệt, SP đã duyệt
    vẫn bán. Kiểm SP đã duyệt bằng trang SP trực tiếp
    (`/hoa-tuoi/<slug>`), không fetch trang danh mục (phân trang
    12/trang, SP có thể ở trang sau).
14. **`.env` bọc DATABASE_URL trong `"..."`**: guard phải bỏ ngoặc
    trước `new URL`, nếu không báo sai "không phải localhost".
15. **Gợi ý tìm kiếm**: phải focus ô `header input[name="q"]`
    trước khi điền, chờ ~2s cho dropdown
    `[data-testid="search-suggestions"]`.
16. **Sticky buy bar** chỉ hiện khi đã cuộn qua hộp mua (cuộn tới
    cuối trang), không phải cuộn 600px. Bar hiện qua
    IntersectionObserver + transition nên **poll tới 5s** thay vì đo
    một lần (từng rớt 1 lần ở full run do đo quá sớm).
17. **Lỗi console từ request 404 cố ý**: kiểm console phải lọc bỏ
    entry chứa URL 404 cố ý (`e2e-khong-co-trang-nay-404`), hoặc
    kiểm trước khi vào URL 404.
18. **Ảnh 8 MP sinh bằng sharp**: gradient + nhiễu, 4032×3024,
    JPEG q95, EXIF orientation 6 → file ~3,5–3,6 MB; trình duyệt
    thu nhỏ còn ~193 KB; lưu `-d.webp` (hash nội dung). File test
    sinh ở `/tmp/e2e-8mp-*.jpg` (không commit).
19. **Server standalone đọc/ghi uploads ở
    `.next/standalone/public/uploads`** (không phải `public/uploads`
    gốc) — kiểm file đĩa phải trỏ đúng thư mục này
    (`ctx.shared.uploadsDir`).
20. **Hash `$` trong .env**: mọi thay thế giá trị chứa `$` phải làm
    bằng Node (String.replace), không dùng perl/sed/shell.
21. **Cookie phiên admin chia sẻ giữa các suite**: các suite chạy
    trên page riêng nhưng chung browser context. Checkout đăng nhập
    admin để kiểm đơn → cookie phiên còn đó → suite admin/totp sau
    đó vào /login bị redirect sang /admin (không còn
    `#login-username`) và rớt ngay bước đầu; quality no-JS /login
    cũng bị redirect (len=1319 thay vì 92). Runner xóa cookie +
    localStorage/sessionStorage trước mỗi suite; `loginAdmin` bỏ qua
    form nếu đã ở /admin.
22. **Mã TOTP cùng bước 30s với mã đã dùng bị từ chối**
    (server lưu `lastUsedStep`): mã "mới" tính trong cùng bước sẽ
    trùng mã cũ và bị từ chối. Chờ sang bước mới (`waitNextStep`)
    trước khi tính mã mới — áp dụng cho mã xác minh đầu tiên, mã
    vào lại sau mã khôi phục, và mã tắt 2FA. Lưu ý: mã xác nhận bật
    2FA cũng tính là đã dùng. Mã dùng lại cố ý (kiểm từ chối) và mã
    sai thì không cần chờ. Cleanup totp cũng tự đăng nhập lại đầy
    đủ (mật khẩu + mã TOTP bước mới) rồi mới tắt, để 2FA không còn
    bật sau lần chạy rớt giữa chừng.
23. **Ảnh upload lưu URL tuyệt đối theo SITE_URL** (`siteConfig.url`,
    mặc định `http://localhost:3000`): server e2e chạy cổng trống
    khác :3000 → CSP `img-src 'self'` chặn ảnh, quality rớt lỗi
    console. Runner viết `SITE_URL=http://localhost:<port>` vào
    `.env.e2e` (chọn cổng TRƯỚC khi viết env).
24. **Admin cleanup phải gọi `e2e-db cleanup`**: chỉ xóa file ảnh
    là chưa đủ — SP E2E đã duyệt còn nằm trên shop sẽ làm nhiễu
    suite sau (từng gây lỗi CSP ở quality, bẫy 23). Cleanup admin
    giờ gọi helper DB sau khi xóa file ảnh.
25. **Phiên admin do e2e tạo làm rớt test-db**: test
    `totp.db.test.ts` đếm số phiên bị thu hồi tuyệt đối nên phiên e2e
    còn sót làm `removed` thừa 1. `e2e-db cleanup` xóa cả
    `adminSession` và `adminPendingSession`.
26. **Profile Chrome để lại symlink gãy** (`SingletonCookie`...)
    làm `scripts/security-scan.mjs` crash (ENOENT) khi quét cây
    repo. Runner xóa `e2e/.chrome-profile` khi kết thúc (sau khi
    dừng Chrome).
27. **Đăng nhập sau submit cần chờ điều hướng thật**: form đăng nhập
    gửi JSON rồi `router.push` — máy chậm có thể quá 1200ms.
    `loginPasswordOnly` chờ URL đổi sang /admin hoặc /login/verify
    hoặc có alert (tối đa 10s) thay vì sleep cố định.
28. **/login tắt JS chỉ có ~92 ký tự** (form nhỏ) — ngưỡng độ dài
    no-JS theo từng trang (`/login`: 50, các trang khác: 150), không
    dùng một ngưỡng chung.
29. **Lỗi console kiểm theo từng đoạn** (vòng CLS, vòng axe, cuối
    suite) kèm URL trang gây lỗi, thay vì một lần cuối suite.
30. **React hydration error #418 từng xuất hiện 1 lần** ở full run
    (không tái hiện được khi probe tay ở 360/390/768/1024/1440, có
    và không có cuộn trang). Đã ghi lại; nếu tái hiện, kiểm console
    theo đoạn (bẫy 29) sẽ chỉ ra trang gây lỗi.
31. **Server phải build lại trước khi chạy** nếu đã sửa code app
    (runner dùng build hiện có). Sau khi VM bị thay (mất Postgres +
    Chrome), dựng lại theo `AGENTS.md`: xóa cogentco khỏi
    `ubuntu.sources`, `apt-get update`, cài `postgresql-16` +
    Chrome, `pg_ctlcluster start`, `node
    ~/workspace/rebuild-flower-db.mjs` (CWD=repo) + `prisma migrate
    deploy` + `npm run db:seed` + `tsx
    scripts/recreate-test-data.ts` + `tsx
    scripts/reset-allow-indexing-off.ts`. Lưu ý: pnpm nằm ở
    `~/.local/bin`, không có sẵn trên PATH sau khi VM thay.
