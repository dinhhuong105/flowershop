// Đặt lại seo.allowIndexing=false trên DB local (Ngày 24 F).
// test:db gieo lại hạt giống với mặc định allowIndexing=true →
// <head> mất thẻ robots noindex và test:head FAIL giả. Script chỉ
// chạy khi DATABASE_URL trỏ localhost; trên remote thì không làm gì.
import { PrismaClient } from "@prisma/client";

async function main(): Promise<void> {
  process.loadEnvFile(".env");
  const host = (() => {
    try {
      return new URL((process.env.DATABASE_URL ?? "").trim()).hostname;
    } catch {
      return "";
    }
  })();
  if (host !== "localhost" && host !== "127.0.0.1" && host !== "::1") {
    console.log("[reset-allow-indexing-off] DATABASE_URL không phải localhost — bỏ qua.");
    return;
  }
  const db = new PrismaClient();
  await db.siteSetting.upsert({
    where: { key: "seo.allowIndexing" },
    update: { value: "false" },
    create: { key: "seo.allowIndexing", value: "false" },
  });
  console.log("[reset-allow-indexing-off] seo.allowIndexing=false");
  await db.$disconnect();
}

main();
