// Kiểm cấu trúc: mọi đường ghi Product.isActive phải nằm trong danh sách
// cho phép (Ngày 64 P1).
//
// Hàng rào Ngày 63 P1 chặn kích hoạt SP import ở tầng lib, nhưng một
// file mới vẫn có thể lẳng lặng ghi isActive=true cho SP import qua
// product.create/update/updateMany/upsert mà không qua hàng rào.
// Script này quét mọi file .ts/.tsx trong src/ (trừ file test) và
// FAIL (exit 1) nếu file nào vừa chứa lời gọi ghi product vừa chứa
// chữ "isActive" mà KHÔNG nằm trong ALLOWLIST dưới đây.
//
// ALLOWLIST — chỉ 2 file được ghi Product.isActive, mỗi file có lý do:
// - src/lib/admin/products.ts: createAdminProduct tạo source="manual"
//   cứng (không tạo được SP import); updateAdminProduct /
//   setProductActive / setProductsActiveBulk đều gọi
//   assertImportActivationAllowed() khi bật hiện SP import.
// - src/lib/admin/import-batches.ts: approveImportedProducts gọi
//   assertBulkApproveAllowed + assertImportActivationAllowed;
//   runImportChunk tạo mới luôn isActive=false, cập nhật không đụng
//   isActive (priceOnly chỉ đổi giá; full update dùng `data` không
//   có isActive).
//
// NGOÀI PHẠM VI (ghi rõ để không ai "sửa cho xanh" bằng cách mở rộng
// allowlist vô tội vạ):
// - src/lib/backup/restore.ts: khôi phục generic createMany theo
//   EXPORTED_MODELS, không có chữ "isActive" trong file nên script
//   này không bắt được — và cũng không cần bắt: chỉ chạy CLI, DB
//   đích phải trống, backup live không thể chứa SP import đang hiện
//   (chưa từng nhập lên live trước khi có hàng rào; xem bảng P1
//   trong báo cáo Ngày 64).
// - scripts/ (rehearsal-seed, seed-stress, recreate-test-data):
//   tooling tạo dữ liệu test local, không chạy trên live.
// - e2e/ + file *.test.ts / *.db.test.ts: seed test đặt cờ trực
//   tiếp ở DB theo thiết kế (vd test P0 Ngày 64).
// - isActive của ShippingZone / Voucher không phải Product — script
//   chỉ xét lời gọi product.* nên không chạm.
//
// Chạy: node scripts/check-isactive-writes.mjs
// Chạy trong battery (verify.sh, bước test-isactive-writes) và qua
// `npm run test:isactive-writes`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;

// file → lý do được phép ghi Product.isActive
const ALLOWLIST = new Map([
  [
    "src/lib/admin/products.ts",
    "createAdminProduct source='manual' cứng; update/set/bulk đều qua assertImportActivationAllowed()",
  ],
  [
    "src/lib/admin/import-batches.ts",
    "approveImportedProducts qua assertBulkApproveAllowed + assertImportActivationAllowed; tạo mới isActive=false; cập nhật không đụng isActive",
  ],
]);

const PRODUCT_WRITE_RE = /product\.(create|update|updateMany|upsert|createMany)\s*\(/;
const ISACTIVE_RE = /\bisActive\b/;

function listSourceFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === "node_modules" || entry === ".next") continue;
      out.push(...listSourceFiles(full));
      continue;
    }
    if (/\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry) && !/\.db\.test\.tsx?$/.test(entry)) {
      out.push(relative(ROOT, full));
    }
  }
  return out;
}

const files = listSourceFiles(join(ROOT, "src"));
const violations = [];
for (const f of files) {
  const content = readFileSync(join(ROOT, f), "utf8");
  if (!PRODUCT_WRITE_RE.test(content)) continue;
  if (!ISACTIVE_RE.test(content)) continue;
  if (ALLOWLIST.has(f)) continue;
  violations.push(f);
}

if (violations.length > 0) {
  console.error(
    `check-isactive-writes: FAIL — ${violations.length} file ghi Product.isActive ngoài danh sách cho phép:`,
  );
  for (const f of violations) console.error(`  - ${f}`);
  console.error(
    "File mới phải đi qua hàng rào import-gates (assertImportActivationAllowed/assertBulkApproveAllowed) rồi mới thêm vào ALLOWLIST trong scripts/check-isactive-writes.mjs kèm lý do.",
  );
  process.exit(1);
}
console.log(
  `check-isactive-writes: PASS — ${files.length} file src/ đã quét, chỉ ${ALLOWLIST.size} file được phép ghi Product.isActive (${[...ALLOWLIST.keys()].join(", ")}).`,
);
