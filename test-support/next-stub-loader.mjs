// Resolve hook cho test gọi trực tiếp server action (Ngày 59 P3):
// trỏ 4 module next/* sang stub (fake request) thay vì implementation
// thật — implementation thật ném lỗi ngoài request scope nên không gọi
// trực tiếp được trong test node. Chỉ kích hoạt khi test file đăng ký
// hook này qua module.register(); code production và các test khác
// không bị ảnh hưởng.
// Lưu ý: tsx resolve bare specifier ("next/headers") thành file URL
// tuyệt đối TRƯỚC khi hook này chạy, nên khớp theo đuôi đường dẫn
// của file đã resolve (next 15.5.29: node_modules/next/<tên>.js).
const STUBS = {
  "/node_modules/next/headers.js": "./next-headers-stub.ts",
  "/node_modules/next/navigation.js": "./next-navigation-stub.ts",
  "/node_modules/next/cache.js": "./next-cache-stub.ts",
  "/node_modules/next/server.js": "./next-server-stub.ts",
};

export async function resolve(specifier, context, nextResolve) {
  const resolved = await nextResolve(specifier, context);
  const url = resolved.url ?? "";
  for (const [suffix, stub] of Object.entries(STUBS)) {
    if (url.endsWith(suffix)) {
      return { url: new URL(stub, import.meta.url).href, shortCircuit: true };
    }
  }
  return resolved;
}
