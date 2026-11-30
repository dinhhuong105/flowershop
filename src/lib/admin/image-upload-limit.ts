// Giới hạn tốc độ tải ảnh (Ngày 26 A3): 60 ảnh/giờ/phiên admin.
// Dùng bộ đếm DB dùng chung (lib/rate-limit) — ĐÓNG khi bộ đếm lỗi
// (fail-closed, theo Ngày 19 A4: upload là thao tác ghi của admin).
import { checkRateLimitFailClosed } from "@/lib/rate-limit";
import {
  MAX_UPLOADS_PER_HOUR_PER_SESSION,
  UPLOAD_RATE_LIMIT_WINDOW_MS,
} from "./upload-rules";

export function uploadRateLimitKey(sessionId: number): string {
  return `upload:session:${sessionId}`;
}

/** true khi phiên còn lượt tải trong giờ này. */
export async function checkImageUploadRateLimit(sessionId: number): Promise<{
  allowed: boolean;
  retryAfterSeconds: number;
}> {
  const r = await checkRateLimitFailClosed({
    key: uploadRateLimitKey(sessionId),
    limit: MAX_UPLOADS_PER_HOUR_PER_SESSION,
    windowMs: UPLOAD_RATE_LIMIT_WINDOW_MS,
  });
  return { allowed: r.allowed, retryAfterSeconds: r.retryAfterSeconds };
}

export const UPLOAD_RATE_LIMIT_MESSAGE =
  "Bạn đã tải quá 60 ảnh trong một giờ, vui lòng thử lại sau.";
