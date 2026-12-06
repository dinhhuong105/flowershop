// Stub next/navigation: redirect() thật ném lỗi NEXT_REDIRECT để
// dừng action; stub ném lỗi cùng dạng để test bắt và đọc URL đích.
export function redirect(url: string): never {
  throw Object.assign(new Error(`NEXT_REDIRECT;push;${url};307;`), {
    digest: "NEXT_REDIRECT",
  });
}
