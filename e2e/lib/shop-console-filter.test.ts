// Test đơn vị cho bộ lọc console cuối suite shop (P2 Ngày 65 đính chính).
// Quy tắc: chỉ "Connection closed" của React flight parser NẰM TRONG
// cửa sổ bước sắp xếp mới được bỏ qua; mọi lỗi khác — kể cả
// "[global-error]" ở bất cứ đâu, kể cả "Connection closed" ngoài
// cửa sổ — đều phải FAIL (suite vẫn fail nếu error boundary render).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { filterShopConsoleErrors } from "./shop-console-filter.mjs";

const FLIGHT =
  "console.error: Error: Connection closed. @ http://localhost:3321/_next/static/chunks/1255-xxx.js";
const GLOBAL_ERROR = "console.error: [global-error] khong-co-ma";
const OTHER = "console.error: TypeError: Cannot read properties of undefined";

describe("filterShopConsoleErrors", () => {
  it('"Connection closed" TRƯỚC cửa sổ sắp xếp → vẫn FAIL', () => {
    assert.deepEqual(filterShopConsoleErrors([FLIGHT], []), [FLIGHT]);
  });

  it('"Connection closed" TRONG cửa sổ → được bỏ qua', () => {
    assert.deepEqual(filterShopConsoleErrors([FLIGHT], [FLIGHT]), []);
  });

  it('"[global-error]" TRONG cửa sổ → vẫn FAIL', () => {
    assert.deepEqual(filterShopConsoleErrors([GLOBAL_ERROR], [GLOBAL_ERROR]), [GLOBAL_ERROR]);
  });

  it('"[global-error]" đứng một mình → vẫn FAIL', () => {
    assert.deepEqual(filterShopConsoleErrors([GLOBAL_ERROR], []), [GLOBAL_ERROR]);
  });

  it("console.error khác → vẫn FAIL", () => {
    assert.deepEqual(filterShopConsoleErrors([OTHER], [OTHER]), [OTHER]);
  });

  it('"[global-error]" kèm "Connection closed" trong cửa sổ → chỉ flight được bỏ, global-error vẫn FAIL', () => {
    assert.deepEqual(filterShopConsoleErrors([FLIGHT, GLOBAL_ERROR], [FLIGHT, GLOBAL_ERROR]), [
      GLOBAL_ERROR,
    ]);
  });

  it('2 lần "Connection closed", chỉ 1 trong cửa sổ → còn 1 → vẫn FAIL', () => {
    assert.deepEqual(filterShopConsoleErrors([FLIGHT, FLIGHT], [FLIGHT]), [FLIGHT]);
  });

  it("không có lỗi nào → rỗng", () => {
    assert.deepEqual(filterShopConsoleErrors([], []), []);
  });
});
