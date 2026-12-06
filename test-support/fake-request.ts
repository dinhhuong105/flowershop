// Trạng thái request giả cho test gọi trực tiếp server action (Ngày 59 P3).
// CHỈ dùng trong test node — không import vào code production.
export const fakeRequest = {
  headers: new Headers(),
  cartToken: null as string | null,
};

export function setFakeRequest(
  headers: Record<string, string>,
  cartToken: string | null,
): void {
  fakeRequest.headers = new Headers(headers);
  fakeRequest.cartToken = cartToken;
}
