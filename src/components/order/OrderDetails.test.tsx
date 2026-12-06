// Test render trang đơn khách (Ngày 58 P1.1, RED-FIRST): đơn có mã
// phải hiện dòng "Giảm giá (mã X): −N" để các dòng tiền cộng đúng
// bằng tổng; đơn không mã thì không có dòng. Render tĩnh bằng
// react-dom/server (component thuần, không cần trình duyệt).

import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import React, { type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { OrderWithItems } from "./OrderDetails";

// tsconfig dùng jsx: preserve nên file component (không import
// React — Next dùng automatic runtime) cần React toàn cục khi chạy
// dưới tsx; gán trong before() rồi import động component.
let OrderDetails: ComponentType<{ order: OrderWithItems }>;
before(async () => {
  (globalThis as unknown as { React: typeof React }).React = React;
  OrderDetails = (await import("./OrderDetails")).default;
});

function sampleOrder(overrides: Record<string, unknown> = {}): OrderWithItems {
  return {
    id: 1,
    code: "TESTCODE01",
    cartId: null,
    senderName: "Nguyễn Văn An",
    senderPhone: "0901234567",
    senderEmail: null,
    receiverName: "Trần Thị Bình",
    receiverPhone: "0912345678",
    address: "12 đường Hoa Hồng",
    area: "Khu vực trung tâm",
    deliveryDate: new Date("2026-12-07T00:00:00Z"),
    deliverySlot: "10:00 – 12:00",
    cardMessage: null,
    note: null,
    subtotal: 200000,
    shippingFee: 25000,
    deliverySurcharge: 0,
    deliveryMethod: "SCHEDULED",
    total: 205000,
    paymentMethod: "COD",
    paymentStatus: "UNPAID",
    status: "NEW",
    notifiedAt: null,
    createdAt: new Date("2026-12-06T02:00:00Z"),
    updatedAt: new Date("2026-12-06T02:00:00Z"),
    items: [
      {
        id: 1,
        orderId: 1,
        productId: 1,
        name: "Bó Hồng Đỏ",
        price: 200000,
        quantity: 1,
        image: null,
      },
    ],
    ...overrides,
  } as OrderWithItems;
}

describe("OrderDetails: dòng giảm giá (Ngày 58 P1.1)", () => {
  it("đơn có mã → có dòng 'Giảm giá (mã SALE10): −20.000 ₫', các dòng cộng đúng bằng tổng", () => {
    const html = renderToStaticMarkup(
      <OrderDetails
        order={sampleOrder({
          redemption: {
            id: 1,
            voucherId: 1,
            orderId: 1,
            code: "SALE10",
            discountAmount: 20000,
            createdAt: new Date("2026-12-06T02:00:00Z"),
          },
        })}
      />,
    );
    assert.ok(html.includes("Tạm tính"), html);
    assert.ok(html.includes("200.000 ₫"), html);
    assert.ok(html.includes("25.000 ₫"), html);
    assert.ok(html.includes("Giảm giá (mã SALE10)"), html);
    assert.ok(html.includes("−20.000 ₫"), html);
    assert.ok(html.includes("205.000 ₫"), html);
    // 200.000 + 25.000 − 20.000 = 205.000.
  });

  it("đơn không mã → không có dòng giảm giá", () => {
    const html = renderToStaticMarkup(<OrderDetails order={sampleOrder()} />);
    assert.ok(!html.includes("Giảm giá"), html);
  });
});
