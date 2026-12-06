import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Không lộ "X-Powered-By: Next.js" (Ngày 17 S10).
  poweredByHeader: false,
  // Đảm bảo query engine của Prisma được đưa vào bản standalone.
  outputFileTracingIncludes: {
    "/**": ["./node_modules/.prisma/client/**/*"],
  },
  // F-6 (thử): trả HTML đầy đủ cho bot chỉ cần HTML — Lighthouse dùng
  // user-agent Chrome-Lighthouse nên trang /hoa-tuoi (và trang chi tiết)
  // có thể được đo SEO đúng hơn. Regex = danh sách mặc định của Next
  // 15.5.29 (node_modules/next/dist/shared/lib/router/utils/html-bots.js)
  // + thêm Chrome-Lighthouse. CHỈ ở cấp cao nhất của NextConfig, KHÔNG nằm
  // trong `experimental` (Next 15.5 đặt ở đây). Kết quả đo ở báo cáo
  // Ngày 4 (D4-30/F-6).
  // Ngày 30 E: cấu hình này THAY THẾ danh sách mặc định (không gộp),
  // nên phải giữ đủ các mẫu của mặc định. Hai mẫu generic
  // `[\w-]+-Google` (Mediapartners-Google, AdsBot-Google,
  // Storebot-Google, ...) và `Google-[\w-]+` (Google-PageRenderer,
  // Google-InspectionTool, ...) bao mọi crawler Google — đừng rút
  // gọn về tên cụ thể rồi để lọt bot khác. Test
  // src/lib/html-limited-bots.test.ts đối chiếu với regex mặc định
  // của Next để không lệch lại.
  htmlLimitedBots:
    /[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight/i,
  // Trang đơn hàng chứa thông tin cá nhân: không cho cache (mục 7 Ngày 5).
  // Trang quản trị đơn cũng vậy (Ngày 8 D8-11).
  // Ngày 17 S1: no-store cho TOÀN BỘ khu vực quản trị + /login
  // (trước đây chỉ /admin, /admin/orders, /admin/orders/*).
  async headers() {
    return [
      {
        // Ngày 20 B1: tra cứu đơn chứa thông tin cá nhân — no-store
        // (đã có) + X-Robots-Tag: noindex (mới). Trang cũng có
        // metadata robots index:false; header là lớp thứ hai để bot
        // không lập chỉ mục cả khi chỉ đọc header.
        source: "/order/:code",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "X-Robots-Tag", value: "noindex" },
        ],
      },
      {
        // Ngày 57 A: trang tra cứu đơn công khai cũng chứa thông tin
        // cá nhân (trạng thái đơn của khách) — no-store + noindex như
        // trang /order/:code.
        source: "/tra-cuu-don-hang",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "X-Robots-Tag", value: "noindex" },
        ],
      },
      {
        source: "/login",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        // Ngày 19 Phần C: màn nhập mã TOTP cũng là dữ liệu quản trị.
        source: "/login/verify",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        source: "/admin/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        // Ngày 17 N1: route kiểm tra đơn mới cũng là dữ liệu quản
        // trị (route tự đặt header no-store; đây là lớp thứ hai).
        source: "/api/admin/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
  // URL cũ (tiếng Việt) → URL mới (tiếng Anh), 301 vĩnh viễn —
  // quyết định của Henry 23/11 (Ngày 7, xem "Khác đặc tả" báo cáo
  // Ngày 7). Đặt trong src/middleware.ts (redirects() của Next.js
  // trả 308, không đúng 301 yêu cầu). Đây là chỗ DUY NHẤT trong code
  // còn nhắc URL cũ.
};

export default nextConfig;
