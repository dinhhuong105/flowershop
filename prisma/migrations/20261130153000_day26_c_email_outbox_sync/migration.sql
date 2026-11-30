-- Đồng bộ schema ↔ migration cho email_outbox (Ngày 26 Phần C):
-- migration gốc dùng TIMESTAMPTZ trong khi Prisma render DateTime
-- thành TIMESTAMP(3), và khóa ngoại thiếu ON UPDATE CASCADE mà
-- Prisma luôn thêm. Chỉ sửa bảng mới này, không đụng bảng cũ.
ALTER TABLE "email_outbox" ALTER COLUMN "createdAt" TYPE TIMESTAMP(3);
ALTER TABLE "email_outbox" ALTER COLUMN "sentAt" TYPE TIMESTAMP(3);
ALTER TABLE "email_outbox" DROP CONSTRAINT "email_outbox_orderId_fkey";
ALTER TABLE "email_outbox" ADD CONSTRAINT "email_outbox_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "orders"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
