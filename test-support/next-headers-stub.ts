// Stub next/headers cho test gọi trực tiếp server action: headers()
// và cookies() thật của Next ném lỗi ngoài request scope. Stub đọc
// từ trạng thái request giả (test-support/fake-request.ts).
import { fakeRequest } from "./fake-request";

export async function headers(): Promise<Headers> {
  return fakeRequest.headers;
}

export async function cookies(): Promise<{
  get: (name: string) => { value: string } | undefined;
  delete: (name: string) => void;
  set: (name: string, value: string) => void;
}> {
  return {
    get: (name: string) =>
      name === "cart_token" && fakeRequest.cartToken
        ? { value: fakeRequest.cartToken }
        : undefined,
    delete: () => {},
    set: () => {},
  };
}
