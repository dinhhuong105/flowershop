// Tải bản sao lưu tươi (Ngày 27 Phần C): POST /api/admin/backup/download.
// Mỗi lần tải phải nhập lại mật khẩu admin (và mã TOTP khi 2FA
// đang bật) — DÙNG LẠI verifyExportReauth, không viết logic xác
// thực lại. Giới hạn tốc độ + phiên admin qua
// authorizeExportDownload (mẫu route xuất CSV). Ghi nhật ký vào
// settings_audit (khóa backup:download, chỉ số byte — không ghi
// nội dung, không ghi mật khẩu/mã).
//
// Tạo backup TƯƠI tại thời điểm bấm (không trả bản cũ trên Blob).
// Ngày 29 E — sửa chú thích sai ở đây: createBackup đã tạo TRỌN
// buffer mã hóa trong RAM rồi mới trả (xem src/lib/backup/index.ts),
// việc stream theo từng khối 64 KiB chỉ là cách đẩy buffer đó ra
// phản hồi, không phải "không giữ toàn bộ tệp trong RAM". Với dữ
// liệu hiện tại (vài chục KB) điều này không thành vấn đề; nếu sau
// này tệp lớn tới mức RAM là vấn đề thì phải viết lại createBackup
// thành streaming thật, không chỉ đổi chú thích.
// GET → 405 (mật khẩu không bao giờ đi qua URL).

import { db } from "@/lib/db";
import { createBackup } from "@/lib/backup";
import {
  authorizeExportDownload,
  verifyExportReauth,
} from "@/lib/admin/export";
import { clientIpFromHeaders, getAdminSession } from "@/lib/admin/auth";
import { hashIp } from "@/lib/admin/rate-limit";

export const dynamic = "force-dynamic";

// Ngày 29 C: tạo bản sao lưu tươi có thể chạy lâu (đọc toàn bộ
// DB) — tối đa 300s khi project đã bật fluid compute (xem chú
// thích ở route cron; nếu chưa bật thì deploy lỗi giới hạn và phải
// quay về 60).
export const maxDuration = 300;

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
  const session = await getAdminSession().catch(() => null);
  if (!session) {
    return new Response("Chưa đăng nhập.", {
      status: 401,
      headers: { "Cache-Control": "no-store" },
    });
  }
  return new Response(
    "Tải bản sao lưu cần xác thực lại — dùng nút “Tải bản sao lưu” trong Cài đặt → Sao lưu.",
    { status: 405, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } },
  );
}

type BackupDownloadBody = {
  password?: unknown;
  totpCode?: unknown;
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

  const body = (await request.json().catch(() => null)) as BackupDownloadBody | null;
  if (body === null || typeof body !== "object") {
    return new Response("Dữ liệu gửi lên không hợp lệ.", {
      status: 400,
      headers: { ...NO_STORE, "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const password = typeof body.password === "string" ? body.password : "";
  const totpCode =
    typeof body.totpCode === "string" ? body.totpCode.trim() : "";

  // Xác thực lại TRƯỚC khi chạm dữ liệu; thất bại → không tạo tệp.
  const ipHash = hashIp(clientIpFromHeaders(request.headers));
  const reauth = await verifyExportReauth({ password, totpCode, ipHash });
  if (!reauth.ok) {
    // Thất bại xác thực lại cũng ghi nhật ký (không ghi mật khẩu/mã,
    // không ghi nội dung); lỗi ghi thì chỉ log — việc tải vốn đã bị
    // từ chối.
    try {
      await db.settingsAudit.create({
        data: {
          key: "backup:download",
          oldValue: null,
          newValue: "Xác thực lại thất bại khi tải bản sao lưu.",
          updatedBy: "admin",
        },
      });
    } catch (error) {
      console.error(
        "[backup:download] Không ghi được nhật ký xác thực thất bại:",
        error instanceof Error ? error.message : error,
      );
    }
    const headers: Record<string, string> = { ...NO_STORE, "Content-Type": "text/plain; charset=utf-8" };
    if (reauth.status === 429) headers["Retry-After"] = "900";
    return new Response(reauth.message, { status: reauth.status, headers });
  }

  let backup;
  try {
    backup = await createBackup();
  } catch (error) {
    // Thiếu/sai BACKUP_ENCRYPTION_KEY → không tạo tệp, không lộ
    // chi tiết khóa (chỉ ghi log server).
    console.error(
      "[backup:download] Không tạo được bản sao lưu:",
      error instanceof Error ? error.message : error,
    );
    return new Response("Chưa cấu hình khóa sao lưu, không tạo được bản sao lưu.", {
      status: 503,
      headers: NO_STORE,
    });
  }

  try {
    await db.settingsAudit.create({
      data: {
        key: "backup:download",
        oldValue: null,
        newValue: `Tải bản sao lưu: ${backup.byteSize} byte.`,
        updatedBy: "admin",
      },
    });
  } catch {
    return new Response("Không ghi được nhật ký tải — thử lại sau.", {
      status: 503,
      headers: NO_STORE,
    });
  }

  // Stream từng khối 64 KiB từ buffer đã tạo sẵn trong RAM (không
  // phải streaming thật — xem chú thích đầu tệp).
  const buffer = backup.buffer;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const CHUNK = 64 * 1024;
      for (let offset = 0; offset < buffer.length; offset += CHUNK) {
        controller.enqueue(buffer.subarray(offset, Math.min(offset + CHUNK, buffer.length)));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${backup.fileName}"`,
      "Content-Length": String(backup.byteSize),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
