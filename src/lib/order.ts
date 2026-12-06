// Tạo đơn hàng trong MỘT giao dịch DB (mục 6.3 đặc tả Ngày 5).
// Mọi số tiền tính lại từ dữ liệu máy chủ, không nhận số tiền nào từ
// trình duyệt. Gửi Telegram KHÔNG ở đây mà ở Server Action, sau khi
// giao dịch đã commit (mục 9).

import { randomInt } from "node:crypto";
import type { DeliveryMethod, PaymentMethod } from "@prisma/client";
import { db } from "@/lib/db";
import { MAX_CART_LINES, MAX_QTY } from "@/config/cart";
import { deliveryConfig } from "@/config/delivery";
import { getDisplayPrice } from "@/lib/pricing";
import { enqueueOrderEmails } from "@/lib/email";
import {
  normalizeVoucherCode,
  validateVoucherForCustomer,
  VOUCHER_GENERIC_ERROR,
} from "@/lib/voucher";

// Mã giảm giá không dùng được khi tạo đơn (Ngày 57 B): mã sai,
// hết hạn, hết lượt, chưa đủ đơn tối thiểu, hoặc vừa bị dùng hết
// lượt bởi một đơn khác chạy song song (tăng usedCount có điều
// kiện trả về 0 dòng). Ngày 59 P2: mọi trường hợp trừ đơn tối thiểu
// đều trả câu chung VOUCHER_GENERIC_ERROR cho khách.
export class VoucherError extends Error {}

export class EmptyCartError extends Error {
  constructor() {
    super("Giỏ hàng trống.");
  }
}

export class DuplicateOrderError extends Error {
  readonly code: string | null;
  constructor(code: string | null) {
    super("Đơn này đã được đặt.");
    this.code = code;
  }
}

export class UnavailableProductsError extends Error {
  readonly names: string[];
  constructor(names: string[]) {
    super(`Có sản phẩm không còn bán: ${names.join(", ")}.`);
    this.names = names;
  }
}

export class RateLimitError extends Error {
  constructor() {
    super("Bạn đã đặt quá nhiều đơn trong thời gian ngắn, vui lòng thử lại sau.");
  }
}

// Giỏ không hợp lệ khi tạo đơn (Ngày 17 S8): quá 50 dòng, hoặc có
// dòng số lượng ngoài [1, MAX_QTY] (số lượng chỉ vào được giỏ qua
// action đã kiểm, nhưng đơn tạo từ giỏ trong DB phải tự vệ trước
// dữ liệu đã bị sửa tay / caller khác).
export class InvalidCartError extends Error {}

export type CreateOrderInput = {
  cartId: string;
  senderName: string;
  senderPhone: string;
  senderEmail: string | null;
  receiverName: string;
  receiverPhone: string;
  address: string;
  zoneId: number;
  deliveryMethod: DeliveryMethod;
  deliveryDate: string; // YYYY-MM-DD
  deliverySlot: string;
  cardMessage: string | null;
  note: string | null;
  paymentMethod: PaymentMethod;
  // Ngày 57 B: mã giảm giá khách nhập ở checkout (đã chuẩn hóa ở
  // action); createOrder kiểm lại trong giao dịch rồi mới trừ tiền.
  voucherCode?: string;
};

export type CreatedOrder = { code: string; id: number; total: number; discountAmount: number };

// Mã đơn 10 ký tự Crockford base32 (không dùng I, L, O, U để tránh
// nhầm khi đọc), sinh bằng crypto.randomInt — KHÔNG dùng Math.random.
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export function generateOrderCode(): string {
  let code = "";
  for (let i = 0; i < 10; i++) {
    code += CROCKFORD[randomInt(CROCKFORD.length)];
  }
  return code;
}

export async function createOrder(input: CreateOrderInput): Promise<CreatedOrder> {
  // Chống lạm dụng: tối đa perPhone đơn cho một số điện thoại (người
  // đặt HOẶC người nhận) trong windowMinutes (mục 6.1/6.3, D5-17).
  // Kiểm tra trước giao dịch; điều kiện UPDATE bên trong giao dịch
  // vẫn chặn đặt trùng dù hai yêu cầu chạy song song.
  const windowStart = new Date(
    Date.now() - deliveryConfig.orderRateLimit.windowMinutes * 60 * 1000,
  );
  const recent = await db.order.count({
    where: {
      OR: [{ senderPhone: input.senderPhone }, { receiverPhone: input.receiverPhone }],
      createdAt: { gte: windowStart },
    },
  });
  if (recent >= deliveryConfig.orderRateLimit.perPhone) {
    throw new RateLimitError();
  }

  return db.$transaction(async (tx) => {
    // (2) Chuyển giỏ ACTIVE → CONVERTED có điều kiện: 0 dòng cập nhật
    // nghĩa là một yêu cầu khác đã đặt trước → trùng đơn, không tạo
    // đơn thứ hai (D5-14).
    const converted = await tx.$executeRaw`
      UPDATE "carts" SET status = 'CONVERTED', "updatedAt" = NOW()
      WHERE id = ${input.cartId} AND status = 'ACTIVE'`;
    if (converted === 0) {
      const existing = await tx.order.findFirst({
        where: { cartId: input.cartId },
        select: { code: true },
        orderBy: { createdAt: "desc" },
      });
      throw new DuplicateOrderError(existing?.code ?? null);
    }

    // (3) Đọc dòng giỏ + sản phẩm hiện tại; món nào ngừng bán hoặc
    // hết hàng thì hủy cả giao dịch, giỏ giữ nguyên ACTIVE (D5-15).
    const lines = await tx.cartItem.findMany({
      where: { cartId: input.cartId },
      include: { product: true },
      orderBy: { id: "asc" },
    });
    if (lines.length === 0) throw new EmptyCartError();
    // Ngày 17 S8: chặn giỏ quá 50 dòng và số lượng ngoài [1, MAX_QTY]
    // ngay trong giao dịch (phòng dữ liệu giỏ bị sửa trực tiếp trong
    // DB, không qua action giỏ). Không tạo đơn, giỏ giữ nguyên ACTIVE.
    if (lines.length > MAX_CART_LINES) {
      throw new InvalidCartError("Giỏ hàng tối đa 50 dòng sản phẩm.");
    }
    const badQty = lines.find(
      (line) => !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > MAX_QTY,
    );
    if (badQty) {
      throw new InvalidCartError("Số lượng trong giỏ không hợp lệ.");
    }
    const unavailable = lines
      .filter((line) => !line.product.isActive || !line.product.inStock)
      .map((line) => line.product.name);
    if (unavailable.length > 0) throw new UnavailableProductsError(unavailable);

    // (4) Tính lại toàn bộ số tiền từ dữ liệu máy chủ: giá khóa (giá
    // sale nếu có) × số lượng; phí ship là phí khu vực tại thời điểm
    // đặt; phụ phí lấy từ cấu hình phương thức giao.
    const subtotal = lines.reduce(
      (sum, line) => sum + getDisplayPrice(line.product).current * line.quantity,
      0,
    );
    const zone = await tx.shippingZone.findUnique({ where: { id: input.zoneId } });
    if (!zone || !zone.isActive) {
      throw new Error("Khu vực giao hàng không khả dụng.");
    }
    const method = deliveryConfig.methods.find((m) => m.id === input.deliveryMethod);
    const deliverySurcharge = method?.surcharge ?? 0;
    const shippingFee = zone.fee;

    // Ngày 57 B: mã giảm giá — kiểm lại trong giao dịch (mã có thể
    // vừa hết hạn/hết lượt sau lúc khách bấm "Áp dụng" ở checkout),
    // tăng usedCount CÓ ĐIỀU KIỆN để hai đơn song song không cùng
    // xài lượt cuối; ghi hàng redemption để biết mức giảm của đơn
    // (tổng tiền đơn đã trừ giảm giá nên mọi nơi đọc order.total
    // đều thấy đúng, không cần thêm cột vào bảng orders).
    let discountAmount = 0;
    let voucherId: number | null = null;
    let voucherCodeSnapshot: string | null = null;
    const rawVoucherCode = (input.voucherCode ?? "").trim();
    if (rawVoucherCode !== "") {
      const code = normalizeVoucherCode(rawVoucherCode);
      const voucher = await tx.voucher.findUnique({ where: { code } });
      const checked = validateVoucherForCustomer(voucher, subtotal);
      if (!checked.ok) throw new VoucherError(checked.error);
      discountAmount = checked.discount;
      voucherId = voucher!.id;
      voucherCodeSnapshot = voucher!.code;
      const incremented = await tx.voucher.updateMany({
        where: {
          id: voucher!.id,
          OR: [{ maxUses: null }, { usedCount: { lt: voucher!.maxUses ?? 0 } }],
        },
        data: { usedCount: { increment: 1 } },
      });
      if (incremented.count === 0) {
        // Ngày 59 P2: lượt cuối vừa bị đơn khác lấy mất — trả câu
        // chung như mọi lỗi voucher khác, không lộ "hết lượt".
        throw new VoucherError(VOUCHER_GENERIC_ERROR);
      }
    }
    const total = subtotal + shippingFee + deliverySurcharge - discountAmount;

    // (6) Mã đơn: sinh trong giao dịch, kiểm tra trùng trong DB,
    // sinh lại khi trùng (tối đa 10 lần).
    let code = "";
    for (let attempt = 0; attempt < 10; attempt++) {
      code = generateOrderCode();
      const clash = await tx.order.findUnique({ where: { code }, select: { id: true } });
      if (!clash) break;
      if (attempt === 9) throw new Error("Không tạo được mã đơn, vui lòng thử lại.");
    }

    // (5) Tạo đơn + dòng đơn (bản chụp: tên, giá đã chốt, số lượng,
    // ảnh đầu tiên tại thời điểm đặt). deliveryDate lưu dạng Date
    // (cột @db.Date).
    const order = await tx.order.create({
      data: {
        code,
        cartId: input.cartId,
        senderName: input.senderName,
        senderPhone: input.senderPhone,
        senderEmail: input.senderEmail,
        receiverName: input.receiverName,
        receiverPhone: input.receiverPhone,
        address: input.address,
        area: zone.name,
        deliveryMethod: input.deliveryMethod,
        deliveryDate: new Date(`${input.deliveryDate}T00:00:00Z`),
        deliverySlot: input.deliverySlot,
        cardMessage: input.cardMessage,
        note: input.note,
        subtotal,
        shippingFee,
        deliverySurcharge,
        total,
        paymentMethod: input.paymentMethod,
        paymentStatus: "UNPAID",
        status: "NEW",
        items: {
          create: lines.map((line) => ({
            productId: line.productId,
            name: line.product.name,
            price: getDisplayPrice(line.product).current,
            quantity: line.quantity,
            image: line.product.images[0] ?? null,
          })),
        },
      },
    });
    // Thông báo email (Ngày 26 Phần C): ghi hàng outbox TRONG cùng
    // giao dịch tạo đơn — tắt/chưa cấu hình thì không ghi hàng nào.
    // Lỗi ở đây KHÔNG BAO GIỜ được chặn việc đặt hàng nên bọc
    // try/catch: đơn vẫn tạo, chỉ mất email báo (ghi log đã che).
    try {
      await enqueueOrderEmails(tx, {
        id: order.id,
        code: order.code,
        total: order.total,
        itemCount: lines.length,
        deliveryDate: order.deliveryDate,
        deliverySlot: order.deliverySlot,
        area: order.area,
        deliveryMethod: order.deliveryMethod,
        paymentMethod: order.paymentMethod,
        senderEmail: order.senderEmail,
        // Ngày 58 P1.1: email cần biết mức giảm + mã (ghi trong cùng
        // giao dịch; redemption tạo ngay sau vẫn cùng commit).
        discountAmount,
        voucherCode: voucherCodeSnapshot,
      });
    } catch (error) {
      console.error(
        `[order] Ghi hàng email lỗi (${error instanceof Error ? error.name : "unknown"}) — đơn vẫn tạo.`,
      );
    }
    // Ngày 57 B: ghi hàng redemption trong cùng giao dịch (đơn đã
    // tạo + usedCount đã tăng mà thiếu hàng này thì không biết mức
    // giảm của đơn — cả ba phải cùng commit hoặc cùng lăn lại).
    if (voucherId !== null && voucherCodeSnapshot !== null) {
      await tx.voucherRedemption.create({
        data: {
          voucherId,
          orderId: order.id,
          code: voucherCodeSnapshot,
          discountAmount,
        },
      });
    }
    return { code: order.code, id: order.id, total: order.total, discountAmount };
  });
}
