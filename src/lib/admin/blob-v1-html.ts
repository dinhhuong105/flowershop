// Trích src của thẻ <img> trong HTML (Ngày 56 P2) — parse thẻ +
// thuộc tính, KHÔNG dùng html.includes.
//
// LỖI GỐC (verdict Claude Ngày 55): harness V1.1 chỉ assert
// html.includes(url) nên URL nằm trong <meta> hay JSON-LD cũng đủ
// làm test xanh, dù ảnh không hiện ở trang.
//
// Quy tắc: chỉ tính URL nằm trong thuộc tính src của thẻ <img>
// (không tính srcset, meta, JSON-LD, link hay chữ thường). Bỏ qua
// nội dung trong <!-- --> và <script>/<style> để URL trong chú
// thích hay JSON-LD không được tính nhầm.

const COMMENT_RE = /<!--[\s\S]*?-->/g;
const SCRIPT_STYLE_RE = /<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;

/** Giải mã thực thể HTML thường gặp trong giá trị thuộc tính (vd &amp; trong URL có query). */
export function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_m, dec: string) =>
      String.fromCodePoint(Number.parseInt(dec, 10)),
    );
}

/** Trích src của mọi thẻ <img> trong HTML, theo thứ tự xuất hiện. */
export function extractImgSrcs(html: string): string[] {
  const cleaned = html.replace(COMMENT_RE, "").replace(SCRIPT_STYLE_RE, "");
  const srcs: string[] = [];
  const tagRe = /<img\b[^>]*>/gi;
  let tagMatch: RegExpExecArray | null;
  while ((tagMatch = tagRe.exec(cleaned)) !== null) {
    const tag = tagMatch[0];
    // Quét thuộc tính: tên="giá trị" | tên='giá trị' | tên=giá trị | tên.
    // Giới hạn: giá trị thuộc tính chứa dấu > sẽ cắt thẻ sớm —
    // HTML trang sản phẩm thật không có trường hợp này.
    const attrRe = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let attrMatch: RegExpExecArray | null;
    while ((attrMatch = attrRe.exec(tag)) !== null) {
      if (attrMatch[1].toLowerCase() !== "src") continue;
      const raw = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? "";
      srcs.push(decodeHtmlEntities(raw).trim());
    }
  }
  return srcs;
}

/** true khi URL cho trước nằm trong src của ít nhất một thẻ <img>. */
export function isImageShownInImgTag(html: string, url: string): boolean {
  return extractImgSrcs(html).includes(url.trim());
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "(url lỗi)";
  }
}

/**
 * Ném lỗi rõ ràng khi URL không nằm trong src của thẻ <img>.
 * Thông báo chỉ ghi host (không ghi URL Blob đầy đủ — URL có thể lộ store id).
 */
export function assertImageShownInImgTag(html: string, url: string, label = "ảnh"): void {
  const srcs = extractImgSrcs(html);
  if (srcs.includes(url.trim())) return;
  const shown =
    srcs.length > 0
      ? ` (tìm thấy ${srcs.length} thẻ <img>, vd: ${srcs
          .slice(0, 3)
          .map((s) => hostOf(s))
          .join(", ")})`
      : " (không tìm thấy thẻ <img> nào)";
  throw new Error(
    `${label}: URL host ${hostOf(url)} không nằm trong src của thẻ <img>${shown}. ` +
      `URL trong <meta>/JSON-LD không tính — ảnh phải hiện thật ở trang.`,
  );
}
