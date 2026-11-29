# Ghi chú kỹ thuật: bỏ `await headers()` khỏi root layout? (Ngày 25, Phần F)

Chỉ nghiên cứu — **không đổi mã sản xuất**. Thử nghiệm trên nhánh tạm
`thu-nghiem-nonce` (đã xóa sau khi đo; xem §5).

## 1. Cơ chế hiện tại (đo/đọc ngày 29/11/2026)

- Middleware sinh nonce mới mỗi request (`crypto.randomUUID()` → base64),
  đặt vào request header `x-nonce`, đồng thời gắn CSP
  `script-src 'self' 'nonce-<...>'` vào phản hồi (`src/middleware.ts`).
- Root layout đọc nonce qua `await headers()` (`src/app/layout.tsx`) và
  gắn vào 2 thẻ `<script>` của layout:
  1. `document.documentElement.classList.add('js')` — script thực thi duy
     nhất của layout (nội dung cố định).
  2. JSON-LD Organization `type="application/ld+json"` — **khối dữ liệu,
     không thực thi**: CSP `script-src` không áp dụng cho thẻ script có
     `type` không phải JavaScript; nonce gắn ở đây là thừa, không có tác
     dụng bảo mật.
- **Next.js tự đọc nonce từ request header `x-nonce` của middleware**,
  không qua layout: trang chủ production có 29 thẻ `<script>` nội tuyến
  mang nonce — 27 là `self.__next_f.push(...)` (RSC streaming, nội dung
  thay đổi theo từng request) — cộng 10 chunk ngoài mang nonce. Không thẻ
  script nào thiếu nonce trên bản production.

## 2. Tiền đề của câu hỏi — kiểm chứng: `headers()` KHÔNG phải nút thắt

Root layout có **ba** nguồn bắt render động, không phải một:

| Nguồn | Vị trí | Tác dụng |
|---|---|---|
| `export const dynamic = "force-dynamic"` | `src/app/layout.tsx:29` | Mọi route dùng layout đều động, bất kể còn lại. |
| `await headers()` (đọc `x-admin-area`, `x-nonce`) | `src/app/layout.tsx` | Dynamic function của Next.js. |
| `await cookies()` qua `getCartCount()` → `getValidCartId()` | `src/lib/cart.ts:48`, gọi từ layout | Dynamic function — **đây mới là nguồn còn lại sau khi gỡ 2 nguồn trên**. |

Hệ quả: gỡ `await headers()` một mình không làm trang nào thành tĩnh,
vì `force-dynamic` và `cookies()` vẫn bắt động. Muốn tĩnh hóa thật phải
gỡ cả ba — mà gỡ `cookies()` khỏi layout đồng nghĩa đổi kiến trúc giỏ
(giỏ phải đọc sau hydration ở client, Header không còn số lượng giỏ ở
lần render đầu).

## 3. Các phương án

### (a) Nonce chỉ cho `/admin` và `/login`, shop dùng CSP riêng

- **Bảo mật:** không khả thi nếu giữ CSP chặt. Trang công khai chạy
  App Router vẫn phát 27 script nội tuyến `__next_f.push` theo từng
  request — nội dung thay đổi nên không thể băm trước, và không có nonce
  thì chỉ còn cách thêm `'unsafe-inline'` vào `script-src` cho shop.
  `'unsafe-inline'` mở lại đúng cửa XSS inline mà nonce đang đóng
  (kẻ tấn công chèn được `<script>` qua bất kỳ chỗ nào render nội dung
  chưa escape — hiện tại nội dung đều đã escape, nhưng nonce là lớp
  phòng thủ thứ hai khi một chỗ escape bị sót). Đánh đổi: giảm bảo mật
  thật để đổi lấy hiệu năng chưa đo được (xem §5).
- **Hiệu năng:** không có lợi ích đo được — các trang vẫn động vì
  `cookies()` (giỏ) và `searchParams` (danh mục/tìm kiếm). Tối đa chỉ
  tiết kiệm 1 lần `randomUUID()` + gắn header mỗi request (không đáng kể).
- **Rủi ro hồi quy:** cao — toàn bộ hydration/điều hướng client của shop
  phụ thuộc các script nội tuyến này; sai CSP là vỡ JS toàn trang.
- **Công sức:** trung bình (tách CSP theo route ở middleware + kiểm thử
  toàn bộ trang shop với JS bật/tắt).

### (b) Băm (hash) cho script nội tuyến cố định

- **Bảo mật:** chỉ áp dụng được cho **1** script — `classList.add('js')`
  (nội dung cố định, băm `sha256-...` tính trước được). JSON-LD không
  cần hash hay nonce (khối dữ liệu, xem §1). 27 script RSC **không thể
  băm** (nội dung theo request). Sau khi băm xong, CSP vẫn cần nonce cho
  RSC → không bỏ được nonce, không bỏ được `headers()`.
- **Hiệu năng:** bằng 0 — không đổi tính động của trang.
- **Rủi ro hồi quy:** thấp (chỉ đổi 1 thẻ script), nhưng lợi ích cũng
  thấp tương ứng.
- **Công sức:** nhỏ (~0,5 ngày incl. kiểm thử), nhưng không giải quyết
  gốc vấn đề (3 giới hạn ở đầu bài vẫn còn nguyên).

### (c) Giữ nguyên

- **Bảo mật:** giữ nguyên lớp phòng thủ hiện tại (nonce mỗi request,
  không `'unsafe-inline'` cho script). Mối đe dọa XSS thực tế trên trang
  công khai hiện thấp (nội dung đã escape; JSON-LD dùng
  `escapeJsonForScript`), nhưng nonce là lớp thứ hai có giá trị khi một
  chỗ escape bị sót trong tương lai.
- **Hiệu năng (số đo thật, Ngày 25 E2, dữ liệu stress 171 SP/60 đơn):**
  TTFB trung vị local: trang chủ 59 ms, danh mục 25–37 ms, trang SP
  27–36 ms, tìm kiếm 29–30 ms, gợi ý 15 ms; mỗi lần tải trang chỉ
  4–5 truy vấn DB, tổng thời gian DB ~2 ms (trang tìm kiếm ~8 truy
  vấn, ~7 ms). Chi phí render động là nhỏ; nút thắt (nếu có) không nằm
  ở DB mà ở việc không cache được ở biên — nhưng với nội dung đổi theo
  admin và giỏ theo cookie, cache biên cho trang shop vốn đã hạn chế.
- **Rủi ro hồi quy:** không có (không đổi gì).
- **Công sức:** 0.

## 4. Ba giới hạn gốc — đối chiếu thực tế

1. **404 tắt JS trắng (giới hạn A1 Ngày 24):** chưa chứng minh được là do
   `headers()`. Trang `/_not-found` cũng ƒ động trong cả 2 bản build
   (§5) và nội dung 404 render phía server vẫn có trong HTML; nguyên
   nhân trắng trang khi tắt JS cần kiểm tra riêng (có thể do component
   404 chỉ render sau hydration), không nên gộp vào quyết định nonce.
2. **TTFB phụ thuộc DB mỗi lần:** đúng, nhưng DB chỉ ~2 ms/lần tải
   (§3c); phần lớn TTFB là render Next.js, không phải DB.
3. **Không cache được ở biên:** đúng với thiết kế hiện tại, nhưng gỡ
   `headers()` không mở được cache biên (vẫn còn `cookies()` + giỏ +
   `searchParams`).

## 5. Thử nghiệm nhánh tạm (bằng chứng)

Nhánh `thu-nghiem-nonce` (từ `c7215df`): gỡ `await headers()` **và**
`export const dynamic = "force-dynamic"` khỏi root layout, build lại,
chạy thử trên cổng 3001 (server chính cổng 3000 không chạm tới).

| Đo | Bản production (c7215df) | Nhánh thử |
|---|---|---|
| `next build` | exit 0 | exit 0 |
| Bảng route: `/`, `/[category]`, `/[category]/[product]`, `/faq`, `/tin-tuc`, `/_not-found` | toàn ƒ | **toàn ƒ — không đổi** |
| TTFB trung vị trang chủ (5 lần, local) | 0,059 s | 0,056 s (0,056 / 0,064 / 0,047 / 0,099 / 0,037) — **không cải thiện** |
| Script nội tuyến mang nonce | 29/29 | 28/29 — chỉ 2 script của layout mất nonce; **script của Next.js vẫn mang nonce** (tự đọc `x-nonce` từ middleware) |
| Script layout mất nonce | — | `classList.add('js')` bị CSP chặn (class `js` không được gắn → hiệu ứng reveal không chạy); JSON-LD không bị chặn (khối dữ liệu) |

Nguyên nhân route vẫn ƒ sau khi gỡ cả hai: `getCartCount()` trong
layout đọc `cookies()` (`src/lib/cart.ts:48`) — dynamic function còn lại.

## 6. Kết luận đề xuất

**Giữ nguyên (c).** Gỡ `await headers()` một mình không mang lại gì đo
được (route vẫn động, TTFB không đổi) mà còn làm mất nonce của script
`js` của layout. Phương án (b) chỉ là dọn dẹp thẩm mỹ, không giải quyết
gốc. Phương án (a) phải trả giá bằng `'unsafe-inline'` trên trang công
khai — không đáng.

**Điều kiện để làm lại (nếu Henry duyệt sau này):** chỉ xem xét tĩnh hóa
khi đồng thời (1) chuyển số lượng giỏ sang đọc ở client sau hydration
(Header lần render đầu không có giỏ — đổi UX, cần Henry duyệt),
(2) gỡ `force-dynamic` + `headers()` khỏi layout, (3) tách metadata
(`generateMetadata` đọc `getSettings()`) sang cache biên, (4) nối
on-demand revalidation cho nội dung admin đổi. Lúc đó đo lại ISR/TTFB
trên nhánh thử trước khi áp dụng. Ước tính: 2–3 ngày incl. kiểm thử toàn
bộ, rủi ro hồi quy trung bình–cao (giỏ, header, SEO).

**Việc riêng chưa làm:** nguyên nhân 404 trắng khi tắt JS cần một lần
kiểm tra độc lập (không thuộc quyết định nonce này).
