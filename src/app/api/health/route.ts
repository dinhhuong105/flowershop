import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkRateLimitFailOpen } from "@/lib/rate-limit";
import { clientIpFromHeaders } from "@/lib/admin/ip";
import { hashIp } from "@/lib/admin/rate-limit";

// Trang kiểm tra sức khỏe (Ngày 24 v2-D1; route có từ 21/11, nâng
// cấp theo đặc tả v2): trả 200 {"ok":true} khi một truy vấn nhẹ tới
// DB thành công trong 2 giây, 503 khi không. KHÔNG lộ phiên bản, tên
// DB hay chi tiết lỗi. Cache-Control: no-store. Giới hạn tốc độ rộng
// 60/phút/IP, MỞ khi bộ đếm lỗi (fail-open — trang health phải trả
// lời được cả khi bộ đếm hỏng). Route công khai tường minh trong máy
// quét authz (API_PUBLIC).
const HEALTH_CACHE = { "Cache-Control": "no-store" };
const HEALTH_RATE_LIMIT = 60;
const HEALTH_RATE_WINDOW_MS = 60_000;
const HEALTH_DB_TIMEOUT_MS = 2000;

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const ipHash = hashIp(clientIpFromHeaders(request.headers));
  const limited = await checkRateLimitFailOpen({
    key: `health:ip:${ipHash}`,
    limit: HEALTH_RATE_LIMIT,
    windowMs: HEALTH_RATE_WINDOW_MS,
  });
  if (!limited.allowed) {
    return NextResponse.json(
      { ok: false },
      {
        status: 429,
        headers: {
          ...HEALTH_CACHE,
          "Retry-After": String(limited.retryAfterSeconds),
        },
      },
    );
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      db.$queryRaw`SELECT 1`,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("health timeout")), HEALTH_DB_TIMEOUT_MS);
      }),
    ]);
    return NextResponse.json({ ok: true }, { headers: HEALTH_CACHE });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers: HEALTH_CACHE });
  } finally {
    if (timer) clearTimeout(timer);
  }
}
