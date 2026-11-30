import { NextResponse } from "next/server";
import { checkRateLimitFailOpen } from "@/lib/rate-limit";
import { clientIpFromHeaders } from "@/lib/admin/ip";
import { hashIp } from "@/lib/admin/rate-limit";
import { getLastAutoBackupAt } from "@/lib/backup/cron";

// Điểm kiểm tra sao lưu (Ngày 28 B5): 200 {"ok":true} khi lần
// sao lưu tự động thành công gần nhất dưới 36 giờ, ngược lại 503
// {"ok":false}. Dùng cho UptimeRobot — từ khóa giám sát là
// "ok":true (từ "ok" trần cũng khớp cả {"ok":false}, xem
// docs/van-hanh.md §7). Body CHỈ {"ok":...}, không lộ thời điểm
// hay chi tiết. Cache-Control: no-store. Giới hạn tốc độ rộng
// 60/phút/IP, MỞ khi bộ đếm lỗi (fail-open như /api/health).
// Route công khai tường minh trong máy quét authz (API_PUBLIC).
// DB hỏng → 503 (không biết được lần thành công gần nhất).
const BACKUP_HEALTH_CACHE = { "Cache-Control": "no-store" };
const BACKUP_HEALTH_MAX_AGE_MS = 36 * 60 * 60 * 1000;

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const ipHash = hashIp(clientIpFromHeaders(request.headers));
  const limited = await checkRateLimitFailOpen({
    key: `health-backup:ip:${ipHash}`,
    limit: 60,
    windowMs: 60_000,
  });
  if (!limited.allowed) {
    return NextResponse.json(
      { ok: false },
      {
        status: 429,
        headers: {
          ...BACKUP_HEALTH_CACHE,
          "Retry-After": String(limited.retryAfterSeconds),
        },
      },
    );
  }
  try {
    const lastAuto = await getLastAutoBackupAt();
    const lastAutoMs = lastAuto ? Date.parse(lastAuto) : NaN;
    const ok = !Number.isNaN(lastAutoMs) && Date.now() - lastAutoMs < BACKUP_HEALTH_MAX_AGE_MS;
    return NextResponse.json(
      { ok },
      { status: ok ? 200 : 503, headers: BACKUP_HEALTH_CACHE },
    );
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers: BACKUP_HEALTH_CACHE });
  }
}
