// Câu chữ về phương thức thanh toán trên mặt shop (Ngày 25 D1):
// chuyển khoản chỉ được nhắc khi ngân hàng đã cấu hình VÀ bật
// (isBankConfiguredFromSettings); nếu không thì chỉ COD. Mỗi mặt
// shop có một câu riêng nhưng cùng một quy tắc — hàm thuần nên kiểm
// được bằng test thuần, đầu vào là boolean đã tính từ cài đặt.

export function orderStepPaymentText(bankEnabled: boolean): string {
  return bankEnabled
    ? "Thanh toán khi nhận hàng (COD) hoặc chuyển khoản, không cần đăng nhập hay tạo tài khoản."
    : "Thanh toán khi nhận hàng (COD), không cần đăng nhập hay tạo tài khoản.";
}

export function faqPaymentAnswer(bankEnabled: boolean): string {
  return bankEnabled
    ? "Thanh toán khi nhận hàng (COD) hoặc chuyển khoản ngân hàng. Khi chọn chuyển khoản, trang đơn hàng hiển thị mã QR và nội dung chuyển khoản để bạn đối chiếu."
    : "Thanh toán khi nhận hàng (COD).";
}

export function policyPaymentText(bankEnabled: boolean): string {
  return bankEnabled
    ? "Shop nhận thanh toán khi nhận hàng (COD) và chuyển khoản ngân hàng. Khi chọn chuyển khoản, trang đơn hàng hiển thị mã QR và nội dung chuyển khoản để bạn đối chiếu."
    : "Shop nhận thanh toán khi nhận hàng (COD).";
}
