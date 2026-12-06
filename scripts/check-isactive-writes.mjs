// Kiểm cấu trúc: mọi đường ghi Product.isActive phải nằm trong danh sách
// cho phép (Ngày 64 P1, mở rộng Ngày 65 P1).
//
// Hàng rào Ngày 63 P1 chặn kích hoạt SP import ở tầng lib, nhưng một
// file mới vẫn có thể lẳng lặng ghi isActive=true cho SP import mà
// không qua hàng rào. Script này quét mọi file .ts/.tsx trong src/
// (trừ file test) và FAIL (exit 1) nếu file nào dính một trong các
// mẫu dưới đây mà KHÔNG nằm trong ALLOWLIST.
//
// Các mẫu kiểm (Ngày 64: mẫu 1; Ngày 65: mẫu 2–6, mỗi mẫu có
// red-first riêng — xem log pi-p1-*-red65.log):
//  1. direct-write: lời gọi product.create/update/updateMany/upsert/
//     createMany + chữ "isActive" trong cùng file.
//  2. raw-sql-write: $executeRaw/$queryRaw + câu ghi (UPDATE/INSERT/
//     DELETE) vào bảng "products". Chỉ bắt câu GHI — câu SELECT
//     (vd listReviewTags, getLatestAppliedMigration) không tính.
//  3. product-upsert: product.upsert( — luôn nhận data nên có thể
//     đặt isActive, bắt bất kể file có chữ "isActive" hay không.
//  4. product-createmany: product.createMany( — như upsert.
//  5. nested-products-write: products: { create|connect|connectOrCreate|
//     upsert|createMany|update|updateMany|deleteMany|set ... } — ghi
//     lồng qua quan hệ (vd trong lời gọi category.create/update).
//  6. data-variable: lời gọi ghi product mà `data:` là biến (vd
//     `data: updateData` hoặc shorthand `data,`) thay vì object
//     literal — scanner không đọc được nội dung biến nên bắt hết,
//     trừ file trong ALLOWLIST. Vùng xét giới hạn trong chính lời
//     gọi (tới `});` đầu tiên, tối đa 2000 ký tự) để khỏi bắt nhầm
//     `data` ở câu lệnh sau.
//
// ALLOWLIST — chỉ 2 file được ghi Product.isActive, mỗi file có lý do:
// - src/lib/admin/products.ts: createAdminProduct tạo source="manual"
//   cứng (không tạo được SP import); updateAdminProduct /
//   setProductActive / setProductsActiveBulk đều gọi
//   assertImportActivationAllowed() khi bật hiện SP import. Các
//   $queryRaw trong file này chỉ SELECT (listAdminProducts,
//   listReviewTags) nên không dính mẫu 2.
// - src/lib/admin/import-batches.ts: approveImportedProducts gọi
//   assertBulkApproveAllowed + assertImportActivationAllowed;
//   runImportChunk tạo mới luôn isActive=false, cập nhật không đụng
//   isActive (priceOnly chỉ đổi giá; full update dùng `data` không
//   có isActive — biến `data` ở runImportChunk được dựng literal
//   ngay trên, không chứa isActive, nên dính mẫu 6 nhưng đã ghi rõ
//   ở đây); $executeRaw UPDATE "products" SET "isActive" ở
//   approveImportedProducts đã qua hai assert nên dính mẫu 2 nhưng
//   đã ghi rõ ở đây.
//
// NGOÀI PHẠM VI (ghi rõ để không ai "sửa cho xanh" bằng cách mở rộng
// allowlist vô tội vạ):
// - src/lib/backup/restore.ts: khôi phục generic createMany theo
//   EXPORTED_MODELS qua delegates[model...] (không có chữ
//   "product.createMany" nên không dính mẫu 4); các $queryRaw chỉ
//   SELECT (migration, setval) nên không dính mẫu 2; không có lời
//   gọi product.* nên không dính mẫu 6. Không cần allowlist — và
//   cũng không cần bắt: chỉ chạy CLI, DB đích phải trống, backup
//   live không thể chứa SP import đang hiện (chưa từng nhập lên
//   live trước khi có hàng rào; xem bảng P1 trong báo cáo Ngày 64).
//   Nếu mẫu mới nào bắt restore.ts trong tương lai thì đưa vào
//   allowlist kèm lý do, không sửa code restore.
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
    "createAdminProduct source='manual' cứng; update/set/bulk đều qua assertImportActivationAllowed(); $queryRaw chỉ SELECT",
  ],
  [
    "src/lib/admin/import-batches.ts",
    "approveImportedProducts qua assertBulkApproveAllowed + assertImportActivationAllowed; $executeRaw UPDATE \"products\" SET \"isActive\" đã qua hai assert; biến data ở runImportChunk dựng literal ngay trên, không có isActive; tạo mới isActive=false; cập nhật không đụng isActive",
  ],
]);

const PRODUCT_WRITE_RE = /product\.(create|update|updateMany|upsert|createMany)\s*\(/;
const ISACTIVE_RE = /\bisActive\b/;
// Mẫu 2: câu ghi vào bảng "products" (chỉ UPDATE/INSERT/DELETE, không SELECT)
const RAW_SQL_WRITE_RE =
  /(UPDATE|INSERT\s+INTO|DELETE\s+FROM)\s+"?products"?\b/i;
const HAS_RAW_RE = /\$(executeRaw|queryRaw)/;
const PRODUCT_UPSERT_RE = /product\.upsert\s*\(/;
const PRODUCT_CREATEMANY_RE = /product\.createMany\s*\(/;
const NESTED_PRODUCTS_WRITE_RE =
  /products\s*:\s*\{\s*(create|connect|connectOrCreate|upsert|createMany|update|updateMany|deleteMany|set)\b/;
// Mẫu 6: `data:` nhận biến (không phải literal `{`) hoặc shorthand `data`
const DATA_VARIABLE_RE =
  /data\s*:\s*(?!\{)[A-Za-z_$][\w$]*|[,{]\s*data\s*[,}]/;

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

// Vùng lời gọi ghi product: từ vị trí match tới `});` đầu tiên
// (tối đa 2000 ký tự) — để mẫu 6 chỉ xét `data` trong chính lời gọi.
function productWriteCallRegions(content) {
  const regions = [];
  const re = new RegExp(PRODUCT_WRITE_RE, "g");
  let m;
  while ((m = re.exec(content)) !== null) {
    const start = m.index;
    const endMarker = content.indexOf("});", start);
    const end =
      endMarker === -1 ? start + 2000 : Math.min(endMarker + 3, start + 2000);
    regions.push(content.slice(start, end));
  }
  return regions;
}

const files = listSourceFiles(join(ROOT, "src"));
const violations = []; // { file, pattern }
for (const f of files) {
  const content = readFileSync(join(ROOT, f), "utf8");
  if (ALLOWLIST.has(f)) continue;
  if (PRODUCT_WRITE_RE.test(content) && ISACTIVE_RE.test(content)) {
    violations.push({ file: f, pattern: "direct-write" });
    continue;
  }
  if (HAS_RAW_RE.test(content) && RAW_SQL_WRITE_RE.test(content)) {
    violations.push({ file: f, pattern: "raw-sql-write" });
    continue;
  }
  if (PRODUCT_UPSERT_RE.test(content)) {
    violations.push({ file: f, pattern: "product-upsert" });
    continue;
  }
  if (PRODUCT_CREATEMANY_RE.test(content)) {
    violations.push({ file: f, pattern: "product-createmany" });
    continue;
  }
  if (NESTED_PRODUCTS_WRITE_RE.test(content)) {
    violations.push({ file: f, pattern: "nested-products-write" });
    continue;
  }
  const regions = productWriteCallRegions(content);
  if (regions.some((r) => DATA_VARIABLE_RE.test(r))) {
    violations.push({ file: f, pattern: "data-variable" });
    continue;
  }
}

if (violations.length > 0) {
  console.error(
    `check-isactive-writes: FAIL — ${violations.length} file ghi Product.isActive ngoài danh sách cho phép:`,
  );
  for (const v of violations) console.error(`  - ${v.file} [${v.pattern}]`);
  console.error(
    "File mới phải đi qua hàng rào import-gates (assertImportActivationAllowed/assertBulkApproveAllowed) rồi mới thêm vào ALLOWLIST trong scripts/check-isactive-writes.mjs kèm lý do.",
  );
  process.exit(1);
}
console.log(
  `check-isactive-writes: PASS — ${files.length} file src/ đã quét (6 mẫu: direct-write, raw-sql-write, product-upsert, product-createmany, nested-products-write, data-variable), chỉ ${ALLOWLIST.size} file được phép ghi Product.isActive (${[...ALLOWLIST.keys()].join(", ")}).`,
);
