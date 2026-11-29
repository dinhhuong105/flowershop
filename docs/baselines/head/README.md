# Đường chuẩn `<head>` (Ngày 24 v2-A4)

Mỗi file là bản `<head>` đã chuẩn hóa (nonce → `NONCE`, mã băm
CSS/chunk → `HASH`/`CHUNK`, origin → `__BASE__`) của một trang, lấy
từ server local. `npm run test:head` so sánh `<head>` hiện tại với
đường chuẩn để phát hiện thay đổi ngoài ý muốn (tiêu đề, mô tả,
canonical, robots, Open Graph, JSON-LD).

## Trang

| File | Trang |
| --- | --- |
| `home.html` | Trang chủ `/` |
| `category-parent.html` | Danh mục cha `/hoa-tuoi` |
| `category-child.html` | Danh mục con `/danh-muc-con-mau` (volatile) |
| `product.html` | Sản phẩm `/hoa-tuoi/bo-hong-do-tinh-yeu` |
| `news-list.html` | Danh sách tin `/tin-tuc` |
| `news-detail.html` | Tin chi tiết `/tin-tuc/tin-mau` (volatile) |
| `static-faq.html` | Trang tĩnh `/faq` |
| `cart.html` | Giỏ hàng `/cart` |

## Cập nhật đường chuẩn

Chỉ cập nhật khi thay đổi `<head>` là **có chủ ý** (vd đổi tiêu đề,
mô tả, JSON-LD), và ghi rõ lý do trong báo cáo ngày:

```bash
npx tsx scripts/head-snapshot.ts http://localhost:3000 --update
```

Hai trang volatile cần fixture tạm trong DB (danh mục con
`danh-muc-con-mau` + tin đã xuất bản `tin-mau`); không có fixture
thì lúc so sánh sẽ SKIP, không FAIL. Để tạo lại đường chuẩn cho hai
trang này, tạo fixture bằng script tạm rồi xóa ngay sau khi
`--update` xong (xem `scripts/head-snapshot.ts`, phần đầu file).

## Chạy kiểm tra

```bash
npm run test:head   # so sánh với đường chuẩn; exit 1 khi có mục FAIL
```

`test:head` chạy trong `npm run test:security` (sau bước quét live).
Đường chuẩn là của LOCAL (canonical localhost) nhưng so được cả với
production nhờ chuẩn hóa origin thành `__BASE__`.
