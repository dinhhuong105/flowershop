// Xác nhận số liệu giảm là đúng (Ngày 29 A): POST /api/admin/backup/confirm-counts.
// Mở khóa trạng thái "đang tạm giữ bản cũ" sau khi admin xác thực
// lại (mật khẩu + TOTP khi 2FA bật) — DÙNG LẠI verifyExportReauth
// như nút tải, không viết logic xác thực lại. Mốc chỉ tính các bản
// tải lên từ thời điểm xác nhận trở đi; lần sao lưu sau đó dọn lại
// bình thường. Ghi nhật ký vào settings_audit (khóa
// backup:counts-confirmed) trong confirmBackupCountsDrop.
// GET → 405 (mật khẩu không bao giờ đi qua URL).

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  authorizeExportDownload,
  verifyExportReauth,
} from "@/lib/admin/export";
import { clientIpFromHeaders } from "@/lib/admin/auth";
import { hashIp } from "@/lib/admin/rate-limit";
import { confirmBackupCountsDrop } from "@/lib/backup/cron";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

// Origin phải trùng Host (chống CSRF) — mẫu như route xuất CSV
// (Ngày 24 E-F3): trình duyệt luôn gửi Origin khi POST.
function originMatches(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  return originHost === host;
}

export async function GET(): Promise<Response> {
  return new Response(
    "Xác nhận số liệu giảm cần xác thực lại — dùng nút “Xác nhận số liệu giảm là đúng” trong Cài đặt → Sao lưu.",
    { status: 405, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } },
  );
}

type ConfirmCountsBody = {
  password?: unknown;
  totpCode?: unknown;
  /** Ngày 30 A: hold.at lúc admin mở trang — chống xác nhận nhầm số đã đổi. */
  holdAt?: unknown;
};

export async function POST(request: Request): Promise<Response> {
  if (!originMatches(request)) {
    return new Response("Yêu cầu không hợp lệ.", {
      status: 403,
      headers: NO_STORE,
    });
  }

  // S1 + giới hạn tốc độ (fail-closed); chưa đăng nhập → 401,
  // phiên chờ xác minh 2FA cũng 401.
  const auth = await authorizeExportDownload(request);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as ConfirmCountsBody | null;
  if (body === null || typeof body !== "object") {
    return new Response("Dữ liệu gửi lên không hợp lệ.", {
      status: 400,
      headers: { ...NO_STORE, "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const password = typeof body.password === "string" ? body.password : "";
  const totpCode =
    typeof body.totpCode === "string" ? body.totpCode.trim() : "";
  // Ngày 31 A: holdAt thiếu/sai kiểu → "" để confirmBackupCountsDrop
  // từ chối (hold-changed) và route trả 409 — không còn đường bỏ
  // qua kiểm tra bằng request không kèm holdAt.
  const holdAt = typeof body.holdAt === "string" ? body.holdAt : "";

  // Xác thực lại TRƯỚC khi mở khóa; thất bại → không làm gì.
  const ipHash = hashIp(clientIpFromHeaders(request.headers));
  const reauth = await verifyExportReauth({ password, totpCode, ipHash });
  if (!reauth.ok) {
    try {
      await db.settingsAudit.create({
        data: {
          key: "backup:counts-confirmed",
          oldValue: null,
          newValue: "Xác thực lại thất bại khi xác nhận số liệu giảm.",
          updatedBy: "admin",
        },
      });
    } catch (error) {
      console.error(
        "[backup:confirm-counts] Không ghi được nhật ký xác thực thất bại:",
        error instanceof Error ? error.message : error,
      );
    }
    const headers: Record<string, string> = { ...NO_STORE, "Content-Type": "text/plain; charset=utf-8" };
    if (reauth.status === 429) headers["Retry-After"] = "900";
    return new Response(reauth.message, { status: reauth.status, headers });
  }

  const confirmed = await confirmBackupCountsDrop(holdAt);
  if (!confirmed.ok) {
    // Ngày 30 A: trạng thái giữ đã đổi từ lúc admin mở trang →
    // 409 + yêu cầu tải lại, để không xác nhận nhầm số chưa thấy.
    if (confirmed.reason === "hold-changed") {
      return new Response(
        "Trạng thái giữ đã đổi từ lúc bạn mở trang — tải lại trang rồi xác nhận lại số liệu mới.",
        { status: 409, headers: NO_STORE },
      );
    }
    return new Response("Không có trạng thái tạm giữ nào để xác nhận.", {
      status: 400,
      headers: NO_STORE,
    });
  }
  return NextResponse.json(
    { ok: true, confirmedAt: confirmed.confirmedAt },
    { headers: NO_STORE },
  );
}
