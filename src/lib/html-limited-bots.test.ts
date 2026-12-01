// Test Ngày 30 E — htmlLimitedBots trong next.config.ts phải khớp
// danh sách mặc định của Next 15.5.29 (cấu hình này THAY THẾ danh
// sách mặc định, không gộp — thiếu mẫu nào là bot đó nhận HTML
// stream, metadata trôi khỏi <head>).
//
// Đối chiếu trực tiếp với regex mặc định của Next
// (next/dist/shared/lib/router/utils/html-bots.js): với mỗi UA mẫu,
// regex của repo phải cho cùng kết quả khớp/không-khớp với mặc
// định. Thêm Chrome-Lighthouse (chủ ý thêm ngoài mặc định) vẫn
// phải khớp. Chạy bằng `npm test` (unit, không cần DB).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as nextConfigModule from "../../next.config";
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots.js";

const config = (
  nextConfigModule as unknown as {
    default: { htmlLimitedBots?: RegExp };
    htmlLimitedBots?: RegExp;
  }
).default ?? (nextConfigModule as unknown as { htmlLimitedBots?: RegExp });
const ours = config.htmlLimitedBots;
assert.ok(ours instanceof RegExp, "next.config.ts phải khai htmlLimitedBots");

// UA mẫu: mỗi token trong danh sách mặc định của Next + phần thêm
// chủ ý (Chrome-Lighthouse) + vài UA trình duyệt thường (phải
// KHÔNG khớp — kể cả Googlebot, vốn là bot DOM riêng, không nằm
// trong danh sách html-limited).
const SAMPLES: Array<{ ua: string; limited: boolean }> = [
  { ua: "AdsBot-Google (+http://www.google.com/adsbot.html)", limited: true },
  { ua: "Mediapartners-Google", limited: true },
  { ua: "Storebot-Google", limited: true },
  { ua: "Google-PageRenderer", limited: true },
  { ua: "Google-InspectionTool", limited: true },
  { ua: "Twitterbot/1.0", limited: true },
  { ua: "Chrome-Lighthouse", limited: true },
  { ua: "Slurp", limited: true },
  { ua: "DuckDuckBot/1.0", limited: true },
  { ua: "baiduspider", limited: true },
  { ua: "yandex", limited: true },
  { ua: "sogou", limited: true },
  { ua: "bitlybot", limited: true },
  { ua: "tumblr", limited: true },
  { ua: "vkShare", limited: true },
  { ua: "quora link preview", limited: true },
  { ua: "redditbot/1.0", limited: true },
  { ua: "ia_archiver", limited: true },
  { ua: "Bingbot/2.0", limited: true },
  { ua: "BingPreview/1.0", limited: true },
  { ua: "applebot", limited: true },
  { ua: "facebookexternalhit/1.1", limited: true },
  { ua: "facebookcatalog/1.0", limited: true },
  { ua: "LinkedInBot/1.0", limited: true },
  { ua: "Slackbot-LinkExpanding 1.0", limited: true },
  { ua: "Discordbot/2.0", limited: true },
  { ua: "WhatsApp/2.0", limited: true },
  { ua: "SkypeUriPreview", limited: true },
  { ua: "Yeti/1.1", limited: true },
  { ua: "googleweblight", limited: true },
  {
    ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    limited: false,
  },
  {
    ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    limited: false,
  },
  { ua: "Googlebot/2.1 (+http://www.google.com/bot.html)", limited: false },
];

describe("Ngày 30 E — htmlLimitedBots khớp mặc định của Next", () => {
  it("mọi UA mẫu: regex của repo cho cùng kết quả với regex mặc định của Next", () => {
    for (const { ua, limited } of SAMPLES) {
      assert.equal(
        HTML_LIMITED_BOT_UA_RE.test(ua),
        limited,
        `mặc định của Next phải ${limited ? "khớp" : "không khớp"} ${ua}`,
      );
      assert.equal(
        ours.test(ua),
        limited,
        `regex của repo phải ${limited ? "khớp" : "không khớp"} ${ua}`,
      );
    }
  });

  it("giữ mẫu generic của Google — không rút gọn về tên cụ thể", () => {
    assert.ok(
      ours.source.includes("[\\w-]+-Google"),
      "phải giữ mẫu generic [\\w-]+-Google (AdsBot-Google, Storebot-Google, ...)",
    );
    assert.ok(
      ours.source.includes("Google-[\\w-]+"),
      "phải giữ mẫu generic Google-[\\w-]+ (Google-PageRenderer, Google-InspectionTool, ...)",
    );
  });
});
