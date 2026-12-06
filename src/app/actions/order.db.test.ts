// Test CÓ DB thật (Ngày 59 P3) — rate-limit mã giảm giá ở mức action:
// gọi TRỰC TIẾP placeOrder / previewVoucherAction (server action) với
// request giả. Cách gọi: test đăng ký resolve hook
// (test-support/next-stub-loader.mjs) trỏ 4 module next/* sang stub
// (fake request) — headers()/cookies()/redirect()/after() thật của
// Next ném lỗi ngoài request scope nên không gọi trực tiếp được nếu
// không có seam này. Chỉ stub tầng request của Next; toàn bộ logic
// thật (validate form, rate-limit, createOrder, trừ lượt voucher)
// đều chạy, kể cả ghi DB thật.
//   npx tsx --test src/app/actions/order.db.test.ts
// Chỉ chạy khi DATABASE_URL trỏ localhost (như các file *.db.test.ts
// khác). Dữ liệu tự tạo (mã T59*, SP tạm, đơn tạm) rồi tự xóa;
// after() dọn theo danh sách đã push NGAY khi tạo (bẫy Ngày 59: test
// fail giữa chừng vẫn không sót đơn/giỏ).
//
// IP lấy từ đâu + chống giả header (đọc từ code, xem ghi chú cuối file):
// placeOrder/previewVoucherAction → checkVoucherPreviewLimit() →
// clientIpFromHeaders(await headers()) trong src/lib/admin/ip.ts:
// chỉ tin TRUSTED_PROXY_HOPS phần tử CUỐI của X-Forwarded-For (mặc
// định 1) — phần tử đầu do client tự đặt được nên không tin; thiếu
// header → X-Real-IP → "unknown". IP được băm sha256 (hashIp) rồi
// mới làm khóa voucher-preview:ip:<hash> — không lưu IP thô. Hạ tầng:
// TRUSTED_PROXY_HOPS = 1 đúng cho Vercel (1 proxy, xem README.md và
// chú thích trong src/lib/admin/ip.ts); live chạy trên Vercel nên
// hop cuối là IP do proxy đáng tin thêm vào, kẻ tấn công đổi phần tử
// đầu header không đổi được quota của mình (có test ở dưới).

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { randomBytes } from "node:crypto";

register("../../../test-support/next-stub-loader.mjs", import.meta.url);

process.loadEnvFile(".env");

const dbHost = (() => {
  try {
    return new URL((process.env.DATABASE_URL ?? "").trim()).hostname;
  } catch {
    return "";
  }
})();
if (dbHost !== "localhost" && dbHost !== "127.0.0.1" && dbHost !== "::1") {
  throw new Error(
    `[test:db] Từ chối chạy: DATABASE_URL không phải localhost (host: ${dbHost || "(trống)"}).`,
  );
}

import { db } from "../../lib/db";
import { setFakeRequest } from "../../../test-support/fake-request";
import { hashIp } from "../../lib/admin/rate-limit";
import { resetRateLimit } from "../../lib/rate-limit";
import {
  VOUCHER_PREVIEW_RATE_LIMIT,
  voucherPreviewRateLimitKey,
} from "../../lib/voucher";

// --- Dữ liệu test ---------------------------------------------------------
const VOUCHER_CODE = "T59P10";
const PRODUCT_SLUG = "sp-tam-p3-placeorder";
const PRODUCT_PRICE = 200000;
// IP TEST-NET-3 (RFC 5737), mỗi test dùng một IP riêng để đếm riêng.
const IP_MAIN = "203.0.113.99";
const IP_NOCODE = "203.0.113.98";
const IP_SPOOF = "203.0.113.97";
const IP_SPOOF_OTHER = "203.0.113.96";
const IP_SHARED = "203.0.113.94";
const IP_FAILCLOSED = "203.0.113.95";

const VOUCHER_LIMIT_ERROR =
  "Bạn đã thử mã giảm giá quá nhiều lần, vui lòng thử lại sau.";
const SYSTEM_BUSY_ERROR = "Hệ thống đang bận, vui lòng thử lại sau.";

const createdOrderCodes: string[] = [];
const createdCartIds: string[] = [];
// Mọi IP test dùng trong file — after()/before() dọn bộ đếm theo đúng
// tập khóa này (không dựa vào danh sách track lúc chạy: test fail
// giữa chừng có thể chưa gọi voucherKey() nên khóa chưa được track,
// đúng bẫy sót dữ liệu của voucher.db.test.ts).
const TEST_IPS = [
  IP_MAIN,
  IP_NOCODE,
  IP_SPOOF,
  IP_SPOOF_OTHER,
  IP_SHARED,
  IP_FAILCLOSED,
];

function allTestRateLimitKeys(): string[] {
  return TEST_IPS.flatMap((ip) => [
    voucherPreviewRateLimitKey(hashIp(ip)),
    `order:ip:${hashIp(ip)}`,
  ]);
}

async function cleanupTestRateLimitEvents(): Promise<void> {
  await db.rateLimitEvent.deleteMany({
    where: { key: { in: allTestRateLimitKeys() } },
  });
}

function voucherKey(ip: string): string {
  return voucherPreviewRateLimitKey(hashIp(ip));
}

let tempProductId: number | null = null;
let phoneSeq = 100000;

function orderKey(ip: string): string {
  return `order:ip:${hashIp(ip)}`;
}

async function voucherEventCount(ip: string): Promise<number> {
  return db.rateLimitEvent.count({ where: { key: voucherKey(ip) } });
}

// Ngày mai theo giờ VN (YYYY-MM-DD) để đặt giao hẹn.
function vnTomorrow(): string {
  const todayVn = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const d = new Date(`${todayVn}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function nextPhones(): { senderPhone: string; receiverPhone: string } {
  phoneSeq += 1;
  const sender = `0905${String(phoneSeq).padStart(6, "0")}`;
  phoneSeq += 1;
  const receiver = `0905${String(phoneSeq).padStart(6, "0")}`;
  return { senderPhone: sender, receiverPhone: receiver };
}

async function makeCart(productId: number): Promise<{ id: string; token: string }> {
  const token = randomBytes(16).toString("hex");
  const cart = await db.cart.create({
    data: {
      token,
      status: "ACTIVE",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      items: { create: [{ productId, quantity: 1 }] },
    },
    select: { id: true, token: true },
  });
  createdCartIds.push(cart.id);
  return cart;
}

function checkoutFormData(voucherCode: string): FormData {
  const phones = nextPhones();
  const fd = new FormData();
  fd.append("senderName", "Người Đặt P3");
  fd.append("senderPhone", phones.senderPhone);
  fd.append("senderEmail", "");
  fd.append("sameAsSender", "true");
  fd.append("receiverName", "Người Nhận P3");
  fd.append("receiverPhone", phones.receiverPhone);
  fd.append("address", "1 đường P3 Test");
  fd.append("zoneId", "1");
  fd.append("deliveryMethod", "SCHEDULED");
  fd.append("deliveryDate", vnTomorrow());
  fd.append("deliverySlot", "08-10");
  fd.append("cardMessage", "");
  fd.append("note", "");
  fd.append("paymentMethod", "COD");
  fd.append("voucherCode", voucherCode);
  return fd;
}

// Gọi trực tiếp placeOrder (server action). Thành công → action gọi
// redirect() (stub ném lỗi NEXT_REDIRECT, đọc mã đơn từ URL đích).
// Bị chặn → trả CheckoutState bình thường.
async function callPlaceOrder(
  formData: FormData,
): Promise<{ redirected: true; code: string } | { redirected: false; state: unknown }> {
  const { placeOrder } = await import("./order");
  try {
    const state = await placeOrder(formData);
    return { redirected: false, state };
  } catch (error) {
    const digest = (error as { digest?: unknown }).digest;
    const message = error instanceof Error ? error.message : "";
    assert.equal(digest, "NEXT_REDIRECT", `lỗi không phải redirect: ${message}`);
    const match = /\/order\/([0-9A-Z]{10})/.exec(message);
    assert.ok(match, `URL redirect không chứa mã đơn: ${message}`);
    return { redirected: true, code: match[1] };
  }
}

// Đặt request giả cho lần gọi action tiếp theo: header X-Forwarded-For
// (IP client) + cookie giỏ (token). Phải gọi trước mỗi lần gọi action
// vì trạng thái request giả dùng chung cho cả file.
function setRequest(xForwardedFor: string, cartToken: string | null): void {
  setFakeRequest({ "x-forwarded-for": xForwardedFor }, cartToken);
}

// --- Fault injection cho test fail-closed (chỉ trong DB test local) ------
// Trigger chặn INSERT vào bảng bộ đếm khi khóa là voucher-preview:*
// (mô phỏng bộ đếm voucher lỗi) nhưng vẫn cho các khóa khác
// (order:ip:...) ghi bình thường — để kiểm đúng nhánh fail-closed của
// riêng bước kiểm mã, mà không làm sập cả giới hạn đặt hàng.
const TRIGGER_FN = "test_p3_fail_voucher_counter";
const TRIGGER_NAME = "test_p3_fail_voucher_counter_trg";

async function installVoucherCounterFault(): Promise<void> {
  await db.$executeRawUnsafe(`
    CREATE OR REPLACE FUNCTION ${TRIGGER_FN}() RETURNS trigger
    LANGUAGE plpgsql AS $fn$
    BEGIN
      IF NEW.key LIKE 'voucher-preview:%' THEN
        RAISE EXCEPTION 'test P3 fault injection: voucher counter write fails';
      END IF;
      RETURN NEW;
    END;
    $fn$`);
  await db.$executeRawUnsafe(
    `DROP TRIGGER IF EXISTS ${TRIGGER_NAME} ON rate_limit_events`,
  );
  await db.$executeRawUnsafe(`
    CREATE TRIGGER ${TRIGGER_NAME}
    BEFORE INSERT ON rate_limit_events
    FOR EACH ROW EXECUTE FUNCTION ${TRIGGER_FN}()`);
}

async function removeVoucherCounterFault(): Promise<void> {
  await db.$executeRawUnsafe(
    `DROP TRIGGER IF EXISTS ${TRIGGER_NAME} ON rate_limit_events`,
  );
  await db.$executeRawUnsafe(`DROP FUNCTION IF EXISTS ${TRIGGER_FN}()`);
}

before(async () => {
  // Dọn trigger sót lại nếu lần chạy trước crash giữa chừng.
  await removeVoucherCounterFault();
  // Dọn bộ đếm sót lại nếu lần chạy trước crash trước after().
  await cleanupTestRateLimitEvents();
  const zone = await db.shippingZone.findUnique({ where: { id: 1 } });
  assert.ok(zone, "cần khu vực id 1 (chạy seed gốc trước)");
  const category = await db.category.findFirst({ select: { id: true } });
  assert.ok(category, "cần ít nhất 1 danh mục (chạy seed gốc trước)");
  const product = await db.product.create({
    data: {
      name: "SP tạm P3 placeOrder",
      slug: PRODUCT_SLUG,
      price: PRODUCT_PRICE,
      salePrice: null,
      categoryId: category.id,
      isActive: true,
      inStock: true,
      images: [],
    },
    select: { id: true },
  });
  tempProductId = product.id;
  await db.voucher.create({
    data: {
      code: VOUCHER_CODE,
      type: "PERCENT",
      value: 10,
      minOrder: 0,
      maxUses: null,
      usedCount: 0,
      isActive: true,
    },
  });
});

after(async () => {
  await removeVoucherCounterFault();
  await db.voucherRedemption.deleteMany({
    where: { order: { code: { in: createdOrderCodes } } },
  });
  await db.order.deleteMany({ where: { code: { in: createdOrderCodes } } });
  await db.cartItem.deleteMany({ where: { cartId: { in: createdCartIds } } });
  await db.cart.deleteMany({ where: { id: { in: createdCartIds } } });
  await db.voucher.deleteMany({ where: { code: VOUCHER_CODE } });
  if (tempProductId !== null) {
    await db.product.delete({ where: { id: tempProductId } });
  }
  // Dọn bộ đếm theo tập khóa đầy đủ của mọi IP test (xem ghi chú ở
  // TEST_IPS) — không phụ thuộc test nào đã chạy tới đâu.
  await cleanupTestRateLimitEvents();
  await db.$disconnect();
});

describe("rate-limit mã giảm giá ở mức action — gọi trực tiếp placeOrder (Ngày 59 P3)", () => {
  it("placeOrder có mã: 10 lần đầu tạo đơn, lần 11 bị chặn ở ô mã, không tạo đơn", async () => {
    assert.ok(tempProductId);
    for (let i = 0; i < VOUCHER_PREVIEW_RATE_LIMIT; i++) {
      // Cô lập giới hạn mã: reset riêng giới hạn đặt hàng (10 lần/
      // 10 phút/IP) để lần 11 chỉ có thể bị chặn bởi giới hạn mã.
      await resetRateLimit(orderKey(IP_MAIN));
      const cart = await makeCart(tempProductId);
      setRequest(IP_MAIN, cart.token);
      const result = await callPlaceOrder(checkoutFormData(VOUCHER_CODE));
      assert.equal(result.redirected, true, `lần ${i + 1} phải tạo đơn (redirect)`);
      if (!result.redirected) continue;
      createdOrderCodes.push(result.code);
      const order = await db.order.findUnique({
        where: { code: result.code },
        select: { total: true },
      });
      assert.ok(order, `đơn lần ${i + 1} phải có trong DB`);
      assert.equal(order.total, PRODUCT_PRICE + 25000 - 20000);
      // Mức giảm + mã lưu ở VoucherRedemption (Order không có cột
      // discountAmount/voucherCode — xem prisma/schema.prisma).
      const redemption = await db.voucherRedemption.findFirst({
        where: { order: { code: result.code } },
        select: { discountAmount: true, code: true },
      });
      assert.ok(redemption, `đơn lần ${i + 1} phải có redemption`);
      assert.equal(redemption.discountAmount, 20000, "giảm 10% trên 200000");
      assert.equal(redemption.code, VOUCHER_CODE);
    }
    assert.equal(await voucherEventCount(IP_MAIN), VOUCHER_PREVIEW_RATE_LIMIT);

    // Lần 11: vẫn còn lượt đặt hàng (đã reset) nhưng hết lượt thử mã.
    await resetRateLimit(orderKey(IP_MAIN));
    const cart11 = await makeCart(tempProductId);
    setRequest(IP_MAIN, cart11.token);
    const blocked = await callPlaceOrder(checkoutFormData(VOUCHER_CODE));
    assert.equal(blocked.redirected, false, "lần 11 không được tạo đơn");
    assert.ok(!blocked.redirected);
    const state = blocked.state as {
      ok: boolean;
      fieldErrors: Record<string, string>;
      formError: string | null;
    };
    assert.equal(state.ok, false);
    assert.equal(state.fieldErrors.voucherCode, VOUCHER_LIMIT_ERROR);
    assert.equal(state.formError, null, "không phải lỗi giới hạn đặt hàng");
    const created = await db.order.count({ where: { cartId: cart11.id } });
    assert.equal(created, 0, "lần 11 không tạo đơn");
    const cartStillActive = await db.cart.findUnique({
      where: { id: cart11.id },
      select: { status: true },
    });
    assert.equal(cartStillActive?.status, "ACTIVE", "giỏ lần 11 giữ nguyên ACTIVE");
    // Lần bị chặn KHÔNG ghi thêm sự kiện: vẫn đúng 10.
    assert.equal(await voucherEventCount(IP_MAIN), VOUCHER_PREVIEW_RATE_LIMIT);
  });

  it("đơn không mã không bị ảnh hưởng dù đã quá giới hạn thử mã", async () => {
    assert.ok(tempProductId);
    const { previewVoucherAction } = await import("./order");
    // Dùng hết 10 lượt thử mã bằng preview (không tạo đơn nào).
    for (let i = 0; i < VOUCHER_PREVIEW_RATE_LIMIT; i++) {
      setRequest(IP_NOCODE, null);
      const preview = await previewVoucherAction(VOUCHER_CODE);
      assert.equal(preview.ok, false, "giỏ trống nên preview lỗi, nhưng vẫn tính 1 lượt");
      assert.equal(preview.error, "Giỏ hàng trống.");
    }
    assert.equal(await voucherEventCount(IP_NOCODE), VOUCHER_PREVIEW_RATE_LIMIT);
    // Preview lần 11 đã bị chặn — chứng tỏ quota đã hết thật.
    setRequest(IP_NOCODE, null);
    const blockedPreview = await previewVoucherAction(VOUCHER_CODE);
    assert.equal(blockedPreview.error, VOUCHER_LIMIT_ERROR);

    // Đơn KHÔNG mã vẫn đặt được bình thường, không chạm bộ đếm mã.
    await resetRateLimit(orderKey(IP_NOCODE));
    const cart = await makeCart(tempProductId);
    setRequest(IP_NOCODE, cart.token);
    const result = await callPlaceOrder(checkoutFormData(""));
    assert.equal(result.redirected, true, "đơn không mã phải tạo được");
    if (!result.redirected) return;
    createdOrderCodes.push(result.code);
    const order = await db.order.findUnique({
      where: { code: result.code },
      select: { total: true },
    });
    assert.ok(order);
    assert.equal(order.total, PRODUCT_PRICE + 25000);
    const redemption = await db.voucherRedemption.findFirst({
      where: { order: { code: result.code } },
    });
    assert.equal(redemption, null, "đơn không mã không có redemption");
    assert.equal(
      await voucherEventCount(IP_NOCODE),
      VOUCHER_PREVIEW_RATE_LIMIT,
      "đơn không mã không ghi thêm sự kiện thử mã",
    );
  });

  it("IP lấy từ hop cuối X-Forwarded-For: đổi phần tử đầu (giả mạo) không đổi quota", async () => {
    const { previewVoucherAction } = await import("./order");
    // 5 lần với phần tử đầu giả "1.2.3.4", 5 lần với "9.9.9.9" — cùng
    // hop cuối 203.0.113.97 → chung một quota 10.
    for (let i = 0; i < 5; i++) {
      setRequest(`1.2.3.4, ${IP_SPOOF}`, null);
      await previewVoucherAction(VOUCHER_CODE);
    }
    for (let i = 0; i < 5; i++) {
      setRequest(`9.9.9.9, ${IP_SPOOF}`, null);
      await previewVoucherAction(VOUCHER_CODE);
    }
    assert.equal(await voucherEventCount(IP_SPOOF), VOUCHER_PREVIEW_RATE_LIMIT);
    // Lần 11 với phần tử đầu giả khác nữa vẫn bị chặn (không né được).
    setRequest(`8.8.8.8, ${IP_SPOOF}`, null);
    const blocked = await previewVoucherAction(VOUCHER_CODE);
    assert.equal(blocked.error, VOUCHER_LIMIT_ERROR);
    assert.equal(await voucherEventCount(IP_SPOOF), VOUCHER_PREVIEW_RATE_LIMIT);
    // Hop cuối khác → quota riêng, vẫn được phép.
    setRequest(`1.2.3.4, ${IP_SPOOF_OTHER}`, null);
    const other = await previewVoucherAction(VOUCHER_CODE);
    assert.equal(other.error, "Giỏ hàng trống.", "IP khác phải còn lượt");
    assert.equal(await voucherEventCount(IP_SPOOF_OTHER), 1);
  });

  it("preview và placeOrder dùng chung khóa: 10 preview đã đủ thì placeOrder có mã bị chặn ngay", async () => {
    assert.ok(tempProductId);
    const { previewVoucherAction } = await import("./order");
    for (let i = 0; i < VOUCHER_PREVIEW_RATE_LIMIT; i++) {
      setRequest(IP_SHARED, null);
      await previewVoucherAction(VOUCHER_CODE);
    }
    await resetRateLimit(orderKey(IP_SHARED));
    const cart = await makeCart(tempProductId);
    setRequest(IP_SHARED, cart.token);
    const blocked = await callPlaceOrder(checkoutFormData(VOUCHER_CODE));
    assert.equal(blocked.redirected, false, "placeOrder phải bị chặn ngay, không tạo đơn");
    assert.ok(!blocked.redirected);
    const state = blocked.state as {
      ok: boolean;
      fieldErrors: Record<string, string>;
    };
    assert.equal(state.ok, false);
    assert.equal(state.fieldErrors.voucherCode, VOUCHER_LIMIT_ERROR);
    assert.equal(await db.order.count({ where: { cartId: cart.id } }), 0);
  });

  it("fail-closed: bộ đếm mã lỗi → đơn có mã bị từ chối 'Hệ thống đang bận', đơn không mã vẫn đặt được", async () => {
    assert.ok(tempProductId);
    await installVoucherCounterFault();
    try {
      // Đơn CÓ mã: bước kiểm mã ghi bộ đếm lỗi → fail-closed.
      await resetRateLimit(orderKey(IP_FAILCLOSED));
      const cartWithCode = await makeCart(tempProductId);
      setRequest(IP_FAILCLOSED, cartWithCode.token);
      const rejected = await callPlaceOrder(checkoutFormData(VOUCHER_CODE));
      assert.equal(rejected.redirected, false, "đơn có mã phải bị từ chối");
      assert.ok(!rejected.redirected);
      const state = rejected.state as {
        ok: boolean;
        fieldErrors: Record<string, string>;
        formError: string | null;
      };
      assert.equal(state.ok, false);
      assert.equal(state.fieldErrors.voucherCode, SYSTEM_BUSY_ERROR);
      assert.equal(
        await db.order.count({ where: { cartId: cartWithCode.id } }),
        0,
        "đơn có mã không được tạo khi bộ đếm lỗi",
      );

      // Đơn KHÔNG mã: không chạm bộ đếm mã, giới hạn đặt hàng vẫn
      // ghi bình thường → đặt được.
      await resetRateLimit(orderKey(IP_FAILCLOSED));
      const cartNoCode = await makeCart(tempProductId);
      setRequest(IP_FAILCLOSED, cartNoCode.token);
      const placed = await callPlaceOrder(checkoutFormData(""));
      assert.equal(placed.redirected, true, "đơn không mã phải đặt được khi bộ đếm mã lỗi");
      if (!placed.redirected) return;
      createdOrderCodes.push(placed.code);
      const order = await db.order.findUnique({
        where: { code: placed.code },
        select: { total: true },
      });
      assert.ok(order);
      assert.equal(order.total, PRODUCT_PRICE + 25000);
    } finally {
      await removeVoucherCounterFault();
    }
  });
});

// Ghi chú IP (đọc từ code, không phải suy đoán):
// - src/app/actions/order.ts checkVoucherPreviewLimit() (dòng ~73):
//   `clientIpFromHeaders(await headers())` → `hashIp(ip)` → khóa
//   `voucher-preview:ip:<sha256>`, limit 10 / 60s, fail-closed.
//   placeOrder() gọi hàm này khi values.voucherCode !== "" (dòng
//   ~203); previewVoucherAction() gọi ở mọi lần xem trước.
// - src/lib/admin/ip.ts clientIpFromHeaders(): X-Forwarded-For tách
//   theo dấu phẩy, chỉ lấy phần tử thứ `TRUSTED_PROXY_HOPS` từ cuối
//   (mặc định 1) — phần tử đầu do client tự đặt nên bị bỏ; thiếu
//   header → X-Real-IP → "unknown". Unit test chống giả header đã có
//   ở src/lib/admin/ip.test.ts (ca "phần tử đầu do client đặt KHÔNG
//   được tin"); test ở trên chứng minh lại ở mức action: đổi phần tử
//   đầu không đổi quota, đổi hop cuối mới đổi quota.
// - Hạ tầng: TRUSTED_PROXY_HOPS = 1 đúng cho Vercel (1 proxy) và
//   nginx/Caddy tự cấu hình (1 proxy) — xem chú thích đầu file
//   src/lib/admin/ip.ts và README.md (bảng biến môi trường +
//   mục về IP). Live chạy trên Vercel nên hop cuối là IP do proxy
//   đáng tin thêm vào. Nếu sau này thêm proxy khác trước Vercel thì
//   phải tăng TRUSTED_PROXY_HOPS cho đúng số proxy thật; đặt lớn hơn
//   số proxy thật sẽ lại tin IP do client đặt (xem README.md).
