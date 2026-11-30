-- Hàng đợi email thông báo (Ngày 26 Phần C): chỉ thêm bảng + enum,
-- không đụng bảng cũ. Ghi hàng vào cùng giao dịch tạo đơn; lỗi gửi
-- không bao giờ chặn việc đặt hàng.
CREATE TYPE "EmailOutboxKind" AS ENUM ('OWNER_NEW_ORDER', 'CUSTOMER_CONFIRMATION', 'TEST');
CREATE TYPE "EmailOutboxStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

CREATE TABLE "email_outbox" (
  "id" SERIAL PRIMARY KEY,
  "kind" "EmailOutboxKind" NOT NULL,
  "toAddress" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "bodyText" TEXT NOT NULL,
  "bodyHtml" TEXT,
  "status" "EmailOutboxStatus" NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "lastError" TEXT,
  "orderId" INTEGER REFERENCES "orders" ("id") ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "sentAt" TIMESTAMPTZ
);

CREATE INDEX "email_outbox_status_createdAt_idx" ON "email_outbox" ("status", "createdAt");
CREATE INDEX "email_outbox_toAddress_createdAt_idx" ON "email_outbox" ("toAddress", "createdAt");
CREATE INDEX "email_outbox_orderId_kind_idx" ON "email_outbox" ("orderId", "kind");
