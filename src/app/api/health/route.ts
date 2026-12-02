import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkRateLimitFailOpen } from "@/lib/rate-limit";
import { clientIpFromHeaders } from "@/lib/admin/ip";
import { hashIp } from "@/lib/admin/rate-limit";

// Trang kiểm tra sức khỏe (Ngày 24 v2-D1; route có từ 21/11, nâng
// cấp theo đặc tả v2): trả 200 {"ok":true,"commit":"<sha7>"} khi một
// truy vấn nhẹ tới DB thành công trong 2 giây, 503 {"ok":false} khi
// không. Chỉ lộ SHA rút gọn của commit (Ngày 41 Ưu tiên 2), KHÔNG lộ
// tên DB hay chi tiết lỗi. Cache-Control: no-store. Giới hạn tốc độ rộng
// 60/phút/IP, MỞ khi bộ đếm lỗi (fail-open — trang health phải trả
// lời được cả khi bộ đếm hỏng). Route công khai tường minh trong máy
// quét authz (API_PUBLIC).
// Ngày 41 Ưu tiên 2: trả kèm SHA rút gọn của commit đang chạy để
// xác nhận deployment (VERCEL_GIT_COMMIT_SHA do Vercel đặt lúc build;
// thiếu biến — vd chạy local — thì trả "unknown"). Chỉ thêm vào body
// thành công; body lỗi vẫn {"ok":false} như cũ.
const HEALTH_CACHE = { "Cache-Control": "no-store" };
const HEALTH_COMMIT =
  (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7) || "unknown";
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
    return NextResponse.json({ ok: true, commit: HEALTH_COMMIT }, { headers: HEALTH_CACHE });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers: HEALTH_CACHE });
  } finally {
    if (timer) clearTimeout(timer);
  }
}
