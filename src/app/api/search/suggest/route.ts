import { NextResponse } from "next/server";
import { searchSuggestions } from "@/lib/search";
import { checkRateLimitFailOpen } from "@/lib/rate-limit";
import { clientIpFromHeaders } from "@/lib/admin/ip";
import { hashIp } from "@/lib/admin/rate-limit";

// Gợi ý tìm kiếm (Ngày 23 E): tối đa 6 sản phẩm đang bán khi gõ ≥ 2
// ký tự; chỉ trả name/slug/price (giá hiển thị)/image + categorySlug
// để UI điều hướng. q ≤ 100 ký tự (quá dài → []); giới hạn tốc độ
// fail-open 120 lần/phút/IP (S9; bộ đếm DB lỗi thì vẫn cho qua, chỉ
// tìm kiếm công khai mới dùng fail-open). Cache-Control: public,
// max-age=30 (gợi ý không chứa dữ liệu riêng tư). Lỗi trả JSON
// { error } với mã 400/500, không lộ chi tiết nội bộ.
const SUGGEST_CACHE = { "Cache-Control": "public, max-age=30" };
const SUGGEST_RATE_LIMIT = 120;
const SUGGEST_RATE_WINDOW_MS = 60_000;

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") ?? "";
    if (q.length > 100) {
      return NextResponse.json([], { headers: SUGGEST_CACHE });
    }
    const ipHash = hashIp(clientIpFromHeaders(request.headers));
    const limited = await checkRateLimitFailOpen({
      key: `suggest:ip:${ipHash}`,
      limit: SUGGEST_RATE_LIMIT,
      windowMs: SUGGEST_RATE_WINDOW_MS,
    });
    if (!limited.allowed) {
      return NextResponse.json(
        {
          error: limited.counterUnavailable
            ? "Hệ thống đang bận, vui lòng thử lại sau."
            : "Quá nhiều yêu cầu, vui lòng thử lại sau.",
        },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(limited.retryAfterSeconds),
          },
        },
      );
    }
    const suggestions = await searchSuggestions(q);
    return NextResponse.json(suggestions, { headers: SUGGEST_CACHE });
  } catch {
    return NextResponse.json(
      { error: "Không thể tải gợi ý tìm kiếm." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
