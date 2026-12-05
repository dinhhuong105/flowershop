// Test siết V1.1 (Ngày 56 P2, mock — không cần token): URL ảnh
// phải nằm trong src của thẻ <img>, không chỉ xuất hiện đâu đó
// trong HTML.
//
// Đối chứng: HTML chỉ có URL trong <meta> hoặc JSON-LD thì helper
// phải trả false / assert phải ném — đó chính là lỗ hổng của
// html.includes() cũ (được ghi nhận rõ trong test đầu tiên).

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertImageShownInImgTag,
  extractImgSrcs,
  isImageShownInImgTag,
} from "./blob-v1-html";

const URL_D = "https://mock-store.blob.vercel-storage.com/uploads/abcdef123456-d.webp";

describe("blob-v1 html <img> (Ngày 56 P2, mock — không cần token)", () => {
  it("URL trong src của <img> → tìm thấy (dạng chuẩn của Gallery)", () => {
    const html = `<main><img alt="Bó hoa" src="${URL_D}" width="800" height="600"></main>`;
    assert.deepEqual(extractImgSrcs(html), [URL_D]);
    assert.equal(isImageShownInImgTag(html, URL_D), true);
    assertImageShownInImgTag(html, URL_D, "V1-JPG");
  });

  it("đối chứng: URL chỉ trong <meta> hoặc JSON-LD → FAIL (lỗ hổng của html.includes cũ)", () => {
    const metaOnly = `<head><meta property="og:image" content="${URL_D}"></head><body>Không có ảnh</body>`;
    const jsonLdOnly =
      `<head><script type="application/ld+json">{"@type":"Product","image":"${URL_D}"}</script></head><body></body>`;
    const linkOnly = `<head><link rel="preload" as="image" href="${URL_D}"></head><body></body>`;
    const textOnly = `<body>Xem ảnh tại ${URL_D}</body>`;
    // Ghi nhận lỗ hổng cũ: includes() cho cả 4 trường hợp này là true.
    for (const html of [metaOnly, jsonLdOnly, linkOnly, textOnly]) {
      assert.equal(html.includes(URL_D), true, "includes() cũ vẫn xanh — đó là lỗ hổng");
      assert.equal(isImageShownInImgTag(html, URL_D), false);
      assert.throws(
        () => assertImageShownInImgTag(html, URL_D, "V1-JPG"),
        /không nằm trong src của thẻ <img>/,
      );
    }
  });

  it("đối chứng: URL chỉ trong srcset (không có src) → FAIL", () => {
    const html = `<img srcset="${URL_D} 800w" sizes="100vw" alt="Bó hoa">`;
    assert.equal(isImageShownInImgTag(html, URL_D), false);
    assert.throws(
      () => assertImageShownInImgTag(html, URL_D, "V1-JPG"),
      /không nằm trong src của thẻ <img>/,
    );
  });

  it("đối chứng: URL trong <!-- --> hay <script> thường → không tính", () => {
    const commented = `<!-- <img src="${URL_D}"> --><p>Không có ảnh thật</p>`;
    assert.deepEqual(extractImgSrcs(commented), []);
    assert.equal(isImageShownInImgTag(commented, URL_D), false);
    const scripted = `<script>const u = "${URL_D}";</script><p>Không có ảnh thật</p>`;
    assert.equal(isImageShownInImgTag(scripted, URL_D), false);
  });

  it("trích src: nháy đơn, không nháy, chữ hoa, khoảng trắng, &amp; trong query", () => {
    const withQuery = "https://mock-store.blob.vercel-storage.com/uploads/a-d.webp?v=1&w=2";
    const html =
      `<IMG SRC='${URL_D}'>` +
      `<img src=${URL_D}>` +
      `<img  src = "https://mock-store.blob.vercel-storage.com/uploads/a-d.webp?v=1&amp;w=2" >` +
      `<img alt="không src">`;
    assert.deepEqual(extractImgSrcs(html), [URL_D, URL_D, withQuery]);
    assert.equal(isImageShownInImgTag(html, withQuery), true);
  });

  it("assert ném lỗi rõ ràng, chỉ ghi host (không lộ URL Blob đầy đủ)", () => {
    const html = `<body><img src="https://khac.example.com/x.webp"></body>`;
    assert.throws(
      () => assertImageShownInImgTag(html, URL_D, "V1-JPG"),
      (err: unknown) =>
        err instanceof Error &&
        /V1-JPG/.test(err.message) &&
        /mock-store\.blob\.vercel-storage\.com/.test(err.message) &&
        !err.message.includes("abcdef123456"),
    );
  });
});
