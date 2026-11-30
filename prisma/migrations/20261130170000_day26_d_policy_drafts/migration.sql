-- Ngày 26 Phần D: bản nháp chính sách (không xuất bản).
-- CHỈ DỮ LIỆU, không đổi schema: điền nội dung nháp cho hai trang
-- chính sách đã có, và thêm trang Bảo mật thông tin (chưa từng có
-- trang tĩnh riêng — trước đây chỉ là một mục trong trang cũ /policy).
-- CHỈ chạm trang còn nội dung khung "Chủ shop cần điền" VÀ còn là
-- nháp (isPublished = false): trang chủ shop đã sửa tay hoặc đã xuất
-- bản thì KHÔNG bị ghi đè. Trang mới luôn là nháp (isPublished=false).
-- Đảo ngược: UPDATE "pages" SET "content" = <nội dung khung cũ> WHERE
-- "slug" IN ('chinh-sach-giao-hang-thanh-toan','chinh-sach-doi-tra')
-- và DELETE FROM "pages" WHERE "slug" = 'chinh-sach-bao-mat'
-- (chỉ khi trang đó do migration này tạo).
-- Nội dung dưới đây là bản sao đúng từng ký tự của
-- src/lib/policy-drafts.ts (POLICY_DRAFTS) lúc tạo migration.

UPDATE "pages"
SET "content" = $$## Cách giao hàng

- Bạn chọn phương thức giao ở bước thanh toán: giao nhanh, giao trong ngày, hoặc hẹn ngày giờ giao.
- Khi hẹn ngày giờ, bạn chọn ngày giao và khung giờ giao trong các lựa chọn hiện ở bước thanh toán.
- Phí giao hàng tính theo khu vực bạn chọn và hiển thị ở bước thanh toán trước khi bạn đặt hàng.
- [CẦN ĐIỀN: khu vực giao hàng và phí giao của từng khu vực.]
- [CẦN ĐIỀN: thời gian giao cụ thể — giao nhanh trong bao lâu, giao trong ngày đến mấy giờ, khung giờ giao nào áp dụng.]
- [CẦN ĐIỀN: shop có giao ngoài các khu vực đã liệt kê không, và phí tính thế nào nếu có.]

## Thanh toán

- Shop luôn nhận thanh toán khi nhận hàng (COD): bạn trả tiền lúc nhận hoa.
- Chuyển khoản ngân hàng chỉ có khi shop đã bật phương thức này: nếu đã bật, lựa chọn chuyển khoản sẽ hiện ở bước thanh toán, và trang đơn hàng hiển thị mã QR cùng nội dung chuyển khoản để bạn đối chiếu.
- Bạn không cần đăng nhập hay tạo tài khoản để đặt hàng.
- [CẦN ĐIỀN: shop có thu thêm phí nào khi thanh toán chuyển khoản không, và xử lý thế nào nếu chuyển khoản sai số tiền hoặc sai nội dung.]

## Tra cứu đơn hàng

- Sau khi đặt hàng, bạn nhận được mã đơn gồm 10 ký tự. Dùng mã này ở trang tra cứu đơn để xem trạng thái đơn.
- Số điện thoại người nhận hiển thị che một phần trên trang tra cứu.$$,
    "updatedAt" = NOW()
WHERE "slug" = 'chinh-sach-giao-hang-thanh-toan'
  AND "isPublished" = false
  AND "content" LIKE '%Chủ shop cần điền%';

UPDATE "pages"
SET "content" = $$## Khi nào shop xem xét đổi trả

- [CẦN ĐIỀN: điều kiện đổi trả — ví dụ hoa héo, giao sai hoa, giao thiếu, giao trễ so với hẹn.]
- [CẦN ĐIỀN: thời hạn báo đổi trả tính từ lúc nhận hoa.]

## Cách báo đổi trả

- Khi báo đổi trả, bạn cần cung cấp mã đơn hàng (10 ký tự) để shop kiểm tra đơn.
- [CẦN ĐIỀN: cách khách báo đổi trả — gọi hotline, nhắn Zalo, hay nhắn qua kênh nào; số liên hệ nào dùng cho đổi trả.]

## Đổi hàng và hoàn tiền

- [CẦN ĐIỀN: shop đổi hoa mới, giao bù, hay hoàn tiền trong từng trường hợp.]
- [CẦN ĐIỀN: hoàn tiền bằng hình thức nào — tiền mặt khi giao lại, chuyển khoản — và trong bao lâu.]
- [CẦN ĐIỀN: khách có cần giữ lại hoa lỗi để shop kiểm tra không, và giữ trong bao lâu.]$$,
    "updatedAt" = NOW()
WHERE "slug" = 'chinh-sach-doi-tra'
  AND "isPublished" = false
  AND "content" LIKE '%Chủ shop cần điền%';

INSERT INTO "pages" ("slug", "title", "content", "isPublished", "seoTitle", "seoDescription", "sortOrder", "showInFooter", "legacyPath", "createdAt", "updatedAt")
SELECT 'chinh-sach-bao-mat', 'Chính sách bảo mật thông tin', $$## Shop thu thập thông tin gì

- Khi bạn đặt hàng, shop thu thập: tên người đặt và tên người nhận, số điện thoại, địa chỉ nhận hàng, và ghi chú giao hàng nếu bạn nhập.
- Email chỉ thu thập khi bạn tự nhập ở bước thanh toán (không bắt buộc); nếu bạn không nhập email thì shop không có email của bạn.
- Shop không yêu cầu bạn tạo tài khoản hay đăng nhập để đặt hàng, nên shop không thu thập mật khẩu của khách.

## Thông tin dùng để làm gì

- Thông tin trên chỉ dùng để chuẩn bị đơn, giao đơn, và liên hệ với bạn về đơn hàng đó.
- [CẦN ĐIỀN: shop có dùng thông tin khách để gửi tin quảng cáo hay thông báo khuyến mãi không; nếu có, khách từ chối bằng cách nào.]

## Cookie và theo dõi

- Website dùng cookie để nhớ giỏ hàng của bạn (giỏ hàng lưu tối đa 30 ngày); không có tài khoản khách nên không có cookie đăng nhập cho khách.
- Website không dùng công cụ theo dõi quảng cáo (không gắn mã theo dõi của mạng quảng cáo).
- Trang tra cứu đơn hàng không cho công cụ tìm kiếm lập chỉ mục và không được lưu trong bộ nhớ đệm; số điện thoại người nhận hiển thị che một phần.

## Ai xem được thông tin đơn hàng

- Chỉ tài khoản quản trị của shop mới xem được đầy đủ thông tin đơn hàng trong trang quản trị.
- [CẦN ĐIỀN: thời gian shop lưu dữ liệu khách hàng, và khách yêu cầu sửa hoặc xóa thông tin của mình bằng cách nào.]
- [CẦN ĐIỀN: đầu mối liên hệ khi khách có thắc mắc về thông tin của mình — hotline hoặc email nào.]$$, false, '', '', 4, false, NULL, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "pages" WHERE "slug" = 'chinh-sach-bao-mat');
