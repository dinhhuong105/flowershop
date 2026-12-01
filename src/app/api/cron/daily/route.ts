// Cron hằng ngày (Ngày 27 Phần C): GET /api/cron/daily.
// Vercel gọi theo lịch trong vercel.json (`0 19 * * *` — gói
// Hobby chạy trong khoảng 19:00–19:59 UTC, tức ≈ 02:00–02:59
// giờ VN, không đúng 02:00 từng phút).
//
// NGOẠI LỆ S1 CÓ CHỦ ĐÍCH (ghi trong scripts/security-scan.mjs):
// route này KHÔNG yêu cầu phiên admin — Vercel cron không có
// cookie admin. Xác thực bằng header `Authorization: Bearer
// $CRON_SECRET`, so sánh timing-safe (xem src/lib/cron-auth.ts).
// Thiếu env CRON_SECRET → 503, sai secret → 401, cả hai KHÔNG
// chạm DB. Đúng secret → chạy sao lưu + dọn dẹp độc lập nhau.
//
// Phản hồi chỉ có trạng thái từng bên + số đếm: KHÔNG lộ URL
// Blob, KHÔNG lộ lỗi chi tiết.

import { NextResponse } from "next/server";
import { verifyCronSecret } from "@/lib/cron-auth";
import { dailyJobsHttpStatus, runDailyJobs } from "@/lib/backup/cron";

export const dynamic = "force-dynamic";

// Ngày 29 C: cron có thể chạy lâu (sao lưu + dọn dẹp) — tối đa
// 300s khi project đã bật fluid compute (gói Hobby cho phép tới
// 300s khi fluid compute bật; nếu chưa bật, deploy sẽ lỗi giới
// hạn — khi đó giữ 60 và hạ maxWait/timeout cho vừa, xem
// docs/van-hanh.md §5). Giữ timeout transaction sao lưu 60s.
export const maxDuration = 300;

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request): Promise<NextResponse> {
  // Kiểm secret TRƯỚC mọi lần chạm DB.
  const auth = verifyCronSecret(request.headers.get("authorization"));
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.reason },
      { status: auth.status, headers: NO_STORE },
    );
  }
  const jobs = await runDailyJobs();
  // Ngày 28 B1: mã HTTP khớp trạng thái sao lưu — lỗi thì 500,
  // bỏ qua trên production thì 503; `ok` trong body phải khớp.
  const { status, ok } = dailyJobsHttpStatus(jobs, process.env);
  return NextResponse.json(
    {
      ok,
      backup: jobs.backup,
      cleanup: jobs.cleanup,
    },
    { status, headers: NO_STORE },
  );
}
