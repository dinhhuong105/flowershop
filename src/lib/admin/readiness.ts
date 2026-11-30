// Trang "Sẵn sàng chạy thật" (Ngày 24 v2-C): kiểm tra chỉ đọc để Henry
// tự biết còn thiếu gì để mở bán, không cần chờ báo cáo.
//
// THIẾT KẾ: evaluateReadiness là hàm THUẦN (đầu vào giả → kết quả) nên
// kiểm được bằng test thuần; getReadinessData chỉ thu thập dữ liệu thô
// (≤6 truy vấn song song). KHÔNG BAO GIỜ hiển thị giá trị bí mật:
// chỉ "đã đặt/chưa đặt", số lượng, và host tên miền.
//
// Trạng thái: "pass" ✓ Đạt | "fail" ✗ Chưa | "warn" ⚠ Cần xem |
// "info" ⓘ trung tính (mục 12 lập chỉ mục — hiển thị, không tính
// vào tổng "N/M mục đã sẵn sàng").

import { siteConfig } from "@/config/site";
import { getSettings } from "@/lib/settings-cache";
import { mergeSettings, readSettingsFromDb } from "@/lib/settings";
import { getEmailEnvStatus } from "@/lib/email";
import { getStorageStatus } from "@/lib/storage";
import { POLICY_DRAFT_SLUGS, countPlaceholders } from "@/lib/policy-drafts";
import { getTotpStatus } from "@/lib/admin/totp-store";
import { getLastAutoBackupAt, isBackupConfigured } from "@/lib/backup/cron";
import { getLegacyReplacements } from "@/lib/admin/pages";
import { isTotpEscapeHatchOn } from "@/lib/admin/totp-crypto";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";

export type ReadinessStatus = "pass" | "fail" | "warn" | "info";

export type ReadinessCheck = {
  id: string;
  title: string;
  status: ReadinessStatus;
  detail: string;
  fixHref: string;
  fixLabel: string;
  // Ngày 27 Phần C — mục sao lưu tự động: khi chưa từng có lần
  // sao lưu thật thì KHÔNG tính vào điểm readiness tổng (đặt true),
  // dù trạng thái hiển thị là "warn" (Cần xem). Có sao lưu thật rồi
  // thì tính như mục thường.
  excludedFromTotal?: boolean;
};

export type ReadinessReport = {
  checks: ReadinessCheck[];
  /** Số mục Đạt trong các mục được tính (trừ mục trung tính). */
  readyCount: number;
  /** Tổng số mục được tính (trừ mục trung tính). */
  totalCount: number;
  /** Việc nên làm tiếp: nhãn sửa của mục Chưa/Cần xem, sắp theo thứ
      tự phụ thuộc PRIORITY_ORDER (Ngày 25 B2) — không theo mức độ. */
  priorities: string[];
};

// Ngày 25 B2 — thứ tự phụ thuộc của "Việc nên làm tiếp" (đặc tả):
// nơi lưu ảnh → tên shop → liên hệ → logo/favicon → khu vực & phí →
// sản phẩm thật (kèm ảnh) → trang chính sách → SEO → tên miền →
// 2FA → ngân hàng & bật chuyển khoản. Lý do: logo cần nơi lưu ảnh
// trước; bật chuyển khoản chỉ an toàn sau khi 2FA đã bật.
// "test-data" không có trong chuỗi phụ thuộc của đặc tả: dọn dữ liệu
// thử không chặn mục nào và cũng không bị mục nào chặn, nên đặt cuối
// cùng (bước dọn dẹp cuối trước khi mở bán).
export const PRIORITY_ORDER = [
  "storage",
  "site-name",
  "contact",
  "logo-favicon",
  "zones",
  "products",
  "policy-pages",
  "fixed-pages",
  "seo",
  "domain",
  "totp",
  "bank",
  "test-data",
] as const;

// Ngày 25 delta A5 — ba trang cố định cũ cần chủ shop xác nhận nội
// dung (giới thiệu /about, FAQ /faq, chính sách /policy): chỉ "đạt"
// khi cả ba đã có trang tĩnh thay thế đã xuất bản (qua legacyPath).
// /contact cũng là đường cố định cũ nhưng đặc tả chỉ nêu 3 trang này.
export const FIXED_PAGE_LEGACY_PATHS = ["/about", "/faq", "/policy"] as const;

export const POLICY_PAGE_SLUGS = [
  "chinh-sach-giao-hang-thanh-toan",
  "chinh-sach-doi-tra",
  "gioi-thieu",
] as const;

export const POLICY_PAGE_TITLES: Record<string, string> = {
  "chinh-sach-giao-hang-thanh-toan": "Giao hàng & thanh toán",
  "chinh-sach-doi-tra": "Đổi trả",
  "gioi-thieu": "Giới thiệu",
};

export const SAMPLE_ZONE_FEES = [25000, 35000, 50000, 70000];
export const DEFAULT_SITE_NAME = "Hoa Tươi Demo";
export const DEFAULT_DESCRIPTION =
  "Hoa tươi, lan hồ điệp và giỏ quà trái cây giao tận nơi.";
export const DEFAULT_TITLE_TEMPLATE = "%s | {siteName}";

export type ReadinessInput = {
  siteName: string;
  hotline: string;
  zalo: string;
  address: string;
  logo: string;
  favicon: string;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  bankEnabled: boolean;
  totpEnabled: boolean;
  totpKeyAvailable: boolean;
  // Cửa thoát hiểm 2FA (Ngày 24 E-F2): ADMIN_TOTP_DISABLE=1 đang BẬT
  // thì 2FA xem như tắt dù đã bật — phải hiện cảnh báo, không được
  // báo "đạt" cho mục 2FA hay "2FA đã bật" cho mục ngân hàng.
  totpEscapeHatchOn: boolean;
  storageKind: "blob" | "disk" | "unconfigured";
  zones: Array<{ fee: number; isActive: boolean }>;
  productOnSale: number;
  productPlaceholder: number;
  productNoDescription: number;
  productPending: number;
  policyPages: Array<{ slug: string; isPublished: boolean }>;
  // Ngày 26 Phần D — tổng số chỗ `[CẦN ĐIỀN: ...]` còn lại trong các
  // bản nháp chính sách (giao hàng, đổi trả, bảo mật). Không có =
  // 0. Chỉ dùng để ghi chi tiết, không đổi trạng thái đạt/chưa.
  policyDraftPlaceholders?: number;
  // Ngày 25 delta A5 — các đường cố định cũ đã có trang tĩnh thay
  // thế đã xuất bản (qua legacyPath), vd ["/about", "/faq"].
  legacyReplacedPaths: string[];
  defaultDescription: string;
  defaultOgImage: string;
  titleTemplate: string;
  siteHost: string;
  allowIndexing: boolean;
  // Thông báo email (Ngày 26 Phần C): chỉ hiển thị, không tính vào
  // tỉ lệ đạt (tùy chọn).
  emailNotifyEnabled: boolean;
  emailConfigured: boolean;
  // Ngày 27 Phần C — lần sao lưu tự động thành công gần nhất
  // (site_settings key "backup.lastAutoSuccessAt", ISO UTC).
  // null/undefined = chưa từng sao lưu.
  lastAutoBackupAt?: string | null;
  // Ngày 28 B4 — đã cấu hình đủ biến sao lưu (CRON_SECRET,
  // BACKUP_ENCRYPTION_KEY, BLOB_READ_WRITE_TOKEN) hay chưa. Dùng
  // để phân biệt "chưa cấu hình nên chưa chạy" (không tính điểm)
  // với "đã cấu hình mà chưa thành công lần nào" (tính điểm).
  backupConfigured?: boolean;
  // "Giờ" dùng để tính tuổi của lần sao lưu (mặc định = giờ hiện
  // tại) — truyền vào để test được, không dùng giờ thật trong test.
  now?: Date;
  testData: {
    products: number;
    categories: number;
    pages: number;
    orders: number;
    examples: string[];
  };
};

const has = (v: string) => v.trim() !== "";

function sameFeeSet(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort((x, y) => x - y);
  const sortedB = [...b].sort((x, y) => x - y);
  return sortedA.every((v, i) => v === sortedB[i]);
}

export function evaluateReadiness(input: ReadinessInput): ReadinessReport {
  const checks: ReadinessCheck[] = [];

  // 1. Tên shop không còn mặc định.
  const nameOk = has(input.siteName) && input.siteName.trim() !== DEFAULT_SITE_NAME;
  checks.push({
    id: "site-name",
    title: "Tên shop",
    status: nameOk ? "pass" : "fail",
    detail: nameOk
      ? `Tên shop đã đặt: “${input.siteName.trim()}”.`
      : "Đang dùng tên mặc định “Hoa Tươi Demo”.",
    fixHref: "/admin/settings/general",
    fixLabel: "Đặt tên shop thật",
  });

  // 2. Hotline/Zalo/địa chỉ không còn giá trị mẫu (mặc định đã lọc → rỗng).
  const missingContact = [
    !has(input.hotline) ? "hotline" : "",
    !has(input.zalo) ? "Zalo" : "",
    !has(input.address) ? "địa chỉ" : "",
  ].filter(Boolean);
  checks.push({
    id: "contact",
    title: "Hotline / Zalo / Địa chỉ",
    status: missingContact.length === 0 ? "pass" : "fail",
    detail:
      missingContact.length === 0
        ? "Đã nhập hotline, Zalo và địa chỉ."
        : `Còn thiếu: ${missingContact.join(", ")}.`,
    fixHref: "/admin/settings/contact",
    fixLabel: "Nhập hotline, Zalo và địa chỉ",
  });

  // 3. Logo/favicon đã đặt.
  const logoOk = has(input.logo);
  const faviconOk = has(input.favicon);
  checks.push({
    id: "logo-favicon",
    title: "Logo / Favicon",
    status: logoOk && faviconOk ? "pass" : logoOk || faviconOk ? "warn" : "fail",
    detail: `Logo: ${logoOk ? "đã đặt" : "chưa đặt"}; Favicon: ${faviconOk ? "đã đặt" : "chưa đặt"}.`,
    fixHref: "/admin/settings/general",
    fixLabel: "Tải logo và favicon",
  });

  // 4. Ngân hàng đã cấu hình VÀ bật; cảnh báo nếu bật khi 2FA chưa bật.
  // Chi tiết CHỈ nói "đã đặt/chưa đặt" — không bao giờ hiện số tài khoản.
  const bankConfigured =
    has(input.bankCode) && has(input.accountNumber) && has(input.accountName);
  const bankCheck: ReadinessCheck = {
    id: "bank",
    title: "Ngân hàng & chuyển khoản",
    status: "fail",
    detail: "",
    fixHref: "/admin/settings/bank",
    fixLabel: "Cấu hình và bật chuyển khoản",
  };
  if (!bankConfigured) {
    bankCheck.detail = "Chưa cấu hình ngân hàng (thiếu mã ngân hàng, số tài khoản hoặc tên chủ tài khoản).";
  } else if (!input.bankEnabled) {
    bankCheck.detail = "Ngân hàng đã cấu hình nhưng chuyển khoản đang TẮT.";
  } else if (!input.totpEnabled) {
    bankCheck.status = "warn";
    bankCheck.detail =
      "Chuyển khoản đang BẬT nhưng 2FA chưa bật — nên bật 2FA trước khi nhận tiền thật.";
  } else if (input.totpEscapeHatchOn) {
    // Ngày 24 E-F2: cửa thoát hiểm đang BẬT thì 2FA xem như tắt.
    bankCheck.status = "warn";
    bankCheck.detail =
      "Chuyển khoản đang BẬT nhưng cửa thoát hiểm 2FA (ADMIN_TOTP_DISABLE=1) đang BẬT — 2FA xem như tắt.";
  } else {
    bankCheck.status = "pass";
    bankCheck.detail = "Ngân hàng đã cấu hình và chuyển khoản đang BẬT (2FA đã bật).";
  }
  checks.push(bankCheck);

  // 5. 2FA đã bật; khóa mã hóa có dùng được không (chỉ đúng/sai).
  const totpCheck: ReadinessCheck = {
    id: "totp",
    title: "Bảo mật 2 lớp (2FA)",
    status: "fail",
    detail: "",
    fixHref: "/admin/security",
    fixLabel: "Bật 2FA cho tài khoản quản trị",
  };
  if (input.totpEnabled && input.totpKeyAvailable && input.totpEscapeHatchOn) {
    // Ngày 24 E-F2: 2FA đã bật nhưng cửa thoát hiểm đang BẬT → 2FA
    // xem như tắt; báo "cần xem", không báo "đạt".
    totpCheck.status = "warn";
    totpCheck.detail =
      "2FA đã bật nhưng cửa thoát hiểm (ADMIN_TOTP_DISABLE=1) đang BẬT — 2FA xem như tắt. Tắt biến này rồi redeploy.";
  } else if (input.totpEnabled && input.totpKeyAvailable) {
    totpCheck.status = "pass";
    totpCheck.detail = "2FA đã bật, khóa mã hóa dùng được.";
  } else if (input.totpEnabled) {
    totpCheck.detail =
      "2FA đã bật nhưng khóa mã hóa không dùng được — chỉ đăng nhập được bằng mã khôi phục.";
  } else {
    totpCheck.detail = "2FA chưa bật cho tài khoản quản trị.";
  }
  checks.push(totpCheck);

  // 6. Nơi lưu ảnh. Blob = sẵn sàng chạy thật trên Vercel; đĩa = dùng
  // được ở local/VPS nhưng chưa phải Blob; chưa cấu hình = lỗi.
  const storageCheck: ReadinessCheck = {
    id: "storage",
    title: "Nơi lưu ảnh",
    status: "fail",
    detail: "",
    fixHref: "/admin/settings/general",
    fixLabel: "Cấu hình nơi lưu ảnh (Blob)",
  };
  if (input.storageKind === "blob") {
    storageCheck.status = "pass";
    storageCheck.detail = "Đang dùng Vercel Blob.";
  } else if (input.storageKind === "disk") {
    storageCheck.status = "warn";
    storageCheck.detail =
      "Đang lưu ảnh trên đĩa — dùng được ở máy chủ riêng, trên Vercel cần cấu hình Blob.";
  } else {
    storageCheck.detail =
      "Chưa cấu hình nơi lưu ảnh (trên Vercel cần BLOB_READ_WRITE_TOKEN).";
  }
  checks.push(storageCheck);

  // 7. Khu vực giao hàng: số khu vực đang bật; phí còn nguyên bộ mẫu không.
  const activeFees = input.zones.filter((z) => z.isActive).map((z) => z.fee);
  const zonesCheck: ReadinessCheck = {
    id: "zones",
    title: "Khu vực & phí giao hàng",
    status: "fail",
    detail: "",
    fixHref: "/admin/shipping-zones",
    fixLabel: "Nhập khu vực và phí giao hàng thật",
  };
  if (activeFees.length === 0) {
    zonesCheck.detail = "Chưa có khu vực giao hàng nào đang bật.";
  } else if (sameFeeSet(activeFees, SAMPLE_ZONE_FEES)) {
    zonesCheck.status = "warn";
    zonesCheck.detail = `${activeFees.length} khu vực đang bật nhưng phí còn nguyên bộ mẫu (25.000/35.000/50.000/70.000 ₫).`;
  } else {
    zonesCheck.status = "pass";
    zonesCheck.detail = `${activeFees.length} khu vực đang bật, phí đã khác bộ mẫu.`;
  }
  checks.push(zonesCheck);

  // 8. Sản phẩm: số đang bán; số còn dùng ảnh mẫu; số thiếu mô tả; số chờ duyệt.
  const productCheck: ReadinessCheck = {
    id: "products",
    title: "Sản phẩm",
    status: "fail",
    detail: "",
    fixHref: "/admin/products",
    fixLabel: "Nhập sản phẩm thật (kèm ảnh thật)",
  };
  productCheck.detail =
    `Đang bán: ${input.productOnSale}; dùng ảnh mẫu: ${input.productPlaceholder}; ` +
    `thiếu mô tả: ${input.productNoDescription}; chờ duyệt: ${input.productPending}.`;
  if (input.productOnSale === 0) {
    productCheck.detail = "Chưa có sản phẩm nào đang bán. " + productCheck.detail;
  } else if (
    input.productPlaceholder > 0 ||
    input.productNoDescription > 0 ||
    input.productPending > 0
  ) {
    productCheck.status = "warn";
  } else {
    productCheck.status = "pass";
  }
  checks.push(productCheck);

  // 9. Ba trang chính sách đã xuất bản.
  const published = input.policyPages.filter((p) => p.isPublished);
  const missingPages = POLICY_PAGE_SLUGS.filter(
    (slug) => !published.some((p) => p.slug === slug),
  );
  const pagesCheck: ReadinessCheck = {
    id: "policy-pages",
    title: "Trang chính sách",
    status: "fail",
    detail: "",
    fixHref: "/admin/pages",
    fixLabel: "Xuất bản 3 trang chính sách",
  };
  if (published.length === POLICY_PAGE_SLUGS.length) {
    pagesCheck.status = "pass";
    pagesCheck.detail = "Đã xuất bản đủ 3 trang: Giao hàng & thanh toán, Đổi trả, Giới thiệu.";
  } else if (published.length > 0) {
    pagesCheck.status = "warn";
    pagesCheck.detail = `Đã xuất bản ${published.length}/3. Còn thiếu: ${missingPages
      .map((s) => POLICY_PAGE_TITLES[s] ?? s)
      .join(", ")}.`;
    // Ngày 26 Phần D: bản nháp còn chỗ chưa điền thì ghi thêm số chỗ.
    const placeholders = input.policyDraftPlaceholders ?? 0;
    if (placeholders > 0) {
      pagesCheck.detail += ` Bản nháp còn ${placeholders} chỗ cần điền.`;
    }
  } else {
    // Ngày 26 Phần D: đã có bản nháp thì ghi rõ số chỗ cần điền thay
    // vì chỉ "chưa có" — chủ shop biết còn bao nhiêu chỗ phải điền.
    const placeholders = input.policyDraftPlaceholders ?? 0;
    pagesCheck.detail =
      placeholders > 0
        ? `Đã có bản nháp, ${placeholders} chỗ cần điền — điền đủ các chỗ [CẦN ĐIỀN: ...] rồi mới xuất bản được.`
        : "Chưa xuất bản trang chính sách nào (cần 3 trang: Giao hàng & thanh toán, Đổi trả, Giới thiệu).";
  }
  checks.push(pagesCheck);

  // 14. Nội dung trang cố định cần chủ shop xác nhận (delta A5):
  // ⚠ cho tới khi cả 3 trang cũ (/about, /faq, /policy) đã có trang
  // tĩnh thay thế đã xuất bản (qua legacyPath). Trang mới thay thế
  // mới là nội dung chính thức do chủ shop xác nhận; trang cũ vẫn
  // dùng chữ cứng do agent viết (xem bảng A5 trong báo cáo Ngày 25).
  const missingFixed = FIXED_PAGE_LEGACY_PATHS.filter(
    (p) => !input.legacyReplacedPaths.includes(p),
  );
  checks.push({
    id: "fixed-pages",
    title:
      "Nội dung trang cố định (giới thiệu, câu hỏi thường gặp, chính sách) cần chủ shop xác nhận",
    status: missingFixed.length === 0 ? "pass" : "warn",
    detail:
      missingFixed.length === 0
        ? "Cả 3 trang cố định đã có trang tĩnh thay thế đã xuất bản."
        : `Chưa thay thế: ${missingFixed.join(", ")} — nội dung hiện tại là chữ cứng do agent viết, cần chủ shop xác nhận.`,
    fixHref: "/admin/pages",
    fixLabel: "Xuất bản trang tĩnh thay thế",
  });

  // 10. SEO: mô tả mặc định đã khác mặc định, ảnh OG đã đặt, tiêu đề mẫu.
  const seoDone = [
    has(input.defaultDescription) && input.defaultDescription.trim() !== DEFAULT_DESCRIPTION,
    has(input.defaultOgImage),
    has(input.titleTemplate) && input.titleTemplate.trim() !== DEFAULT_TITLE_TEMPLATE,
  ];
  const seoCount = seoDone.filter(Boolean).length;
  checks.push({
    id: "seo",
    title: "SEO",
    status: seoCount === 3 ? "pass" : seoCount > 0 ? "warn" : "fail",
    detail:
      `Mô tả mặc định: ${seoDone[0] ? "đã đổi" : "chưa đổi"}; ` +
      `Ảnh OG: ${seoDone[1] ? "đã đặt" : "chưa đặt"}; ` +
      `Mẫu tiêu đề: ${seoDone[2] ? "đã đổi" : "chưa đổi"}.`,
    fixHref: "/admin/settings/seo",
    fixLabel: "Nhập mô tả, ảnh OG và mẫu tiêu đề thật",
  });

  // 11. Tên miền: chỉ hiện host, không hiện biến khác.
  const host = input.siteHost.trim();
  const isTempDomain =
    host === "" ||
    host.startsWith("localhost") ||
    host.startsWith("127.") ||
    host.endsWith(".vercel.app");
  checks.push({
    id: "domain",
    title: "Tên miền",
    status: isTempDomain ? "warn" : "pass",
    detail: isTempDomain
      ? `Đang dùng tên miền tạm: ${host || "(chưa đặt)"} — cần tên miền riêng trước khi mở bán.`
      : `Tên miền: ${host}.`,
    // Không có trang quản trị nào đổi tên miền — cấu hình trên Vercel.
    fixHref: "",
    fixLabel: "Cấu hình tên miền riêng trên Vercel",
  });

  // 12. Lập chỉ mục: hiển thị TRUNG TÍNH, không tính đạt/chưa.
  checks.push({
    id: "indexing",
    title: "Lập chỉ mục (SEO)",
    status: "info",
    detail: input.allowIndexing
      ? "Đang BẬT — công cụ tìm kiếm được lập chỉ mục trang."
      : "Đang TẮT — sẽ bật lại khi dự án hoàn thành (bước 7 checklist chạy thật).",
    fixHref: "/admin/settings/seo",
    fixLabel: "Bật/tắt lập chỉ mục ở Cài đặt SEO",
  });

  // 12b. Thông báo email (Ngày 26 Phần C): tùy chọn, hiển thị TRUNG
  // TÍNH (status "info"), không tính vào tỉ lệ đạt.
  checks.push({
    id: "email-notify",
    title: "Thông báo email",
    status: "info",
    detail: !input.emailNotifyEnabled
      ? "Thông báo email đang TẮT (mặc định) — đơn mới không gửi email."
      : !input.emailConfigured
        ? "Thông báo email đang BẬT nhưng chưa cấu hình SMTP_URL/EMAIL_FROM nên chưa gửi được email nào."
        : "Thông báo email đang BẬT và SMTP đã cấu hình.",
    fixHref: "/admin/settings/notifications",
    fixLabel: "Cấu hình thông báo email",
  });

  // 12c. Sao lưu tự động (Ngày 27 Phần C + Ngày 28 B4): lần sao
  // lưu tự động thành công gần nhất dưới 36 giờ → đạt. Chưa từng
  // sao lưu → "Cần xem" (warn). Chưa cấu hình đủ biến →
  // excludedFromTotal=true: KHÔNG tính vào điểm readiness tổng
  // (tránh bắt shop "chưa đạt" vì một việc chỉ chạy được sau khi
  // Henry đặt CRON_SECRET + BACKUP_ENCRYPTION_KEY trên Vercel).
  // Đã cấu hình đủ biến mà chưa thành công lần nào → VẪN TÍNH
  // vào điểm (warn, không excluded) — vì cron đáng lẽ đã chạy
  // được mà chưa chạy, phải thấy rõ trong điểm Sẵn sàng.
  const lastBackupMs =
    input.lastAutoBackupAt !== undefined && input.lastAutoBackupAt !== null
      ? Date.parse(input.lastAutoBackupAt)
      : NaN;
  const lastBackupOk = !Number.isNaN(lastBackupMs);
  const backupAgeMs = lastBackupOk
    ? (input.now ?? new Date()).getTime() - lastBackupMs
    : Number.POSITIVE_INFINITY;
  const BACKUP_MAX_AGE_MS = 36 * 60 * 60 * 1000;
  const backupConfigured = input.backupConfigured ?? false;
  checks.push({
    id: "auto-backup",
    title: "Sao lưu tự động",
    status: !lastBackupOk
      ? "warn"
      : backupAgeMs <= BACKUP_MAX_AGE_MS
        ? "pass"
        : "warn",
    detail: !lastBackupOk
      ? backupConfigured
        ? "Đã cấu hình đủ biến sao lưu (CRON_SECRET, BACKUP_ENCRYPTION_KEY, BLOB_READ_WRITE_TOKEN) mà chưa có lần sao lưu tự động nào thành công — kiểm tra cron trên Vercel."
        : "Chưa có lần sao lưu tự động nào thành công — cần đặt CRON_SECRET và BACKUP_ENCRYPTION_KEY trên Vercel thì cron hằng ngày (~02:00 giờ VN) mới chạy."
      : backupAgeMs <= BACKUP_MAX_AGE_MS
        ? `Sao lưu tự động thành công gần nhất cách đây ${Math.max(0, Math.round(backupAgeMs / 3600000))} giờ (dưới 36 giờ).`
        : `Lần sao lưu tự động thành công gần nhất đã cách đây hơn 36 giờ — kiểm tra cron và khóa sao lưu trên Vercel.`,
    fixHref: "/admin/settings/backup",
    fixLabel: "Đặt sao lưu tự động",
    ...(!lastBackupOk && !backupConfigured ? { excludedFromTotal: true } : {}),
  });

  // 13. Dữ liệu thử còn sót: chỉ hiện số lượng + ví dụ tên (dữ liệu
  // thử, không phải dữ liệu thật); đơn hàng chỉ hiện số lượng, không
  // hiện tên người đặt.
  const testTotal =
    input.testData.products +
    input.testData.categories +
    input.testData.pages +
    input.testData.orders;
  const testCheck: ReadinessCheck = {
    id: "test-data",
    title: "Dữ liệu thử còn sót",
    status: testTotal === 0 ? "pass" : "fail",
    detail: "",
    fixHref: "/admin/products",
    fixLabel: "Dọn dữ liệu thử còn sót",
  };
  if (testTotal === 0) {
    testCheck.detail = "Không còn sản phẩm, danh mục, trang hay đơn hàng thử.";
  } else {
    testCheck.detail =
      `Sản phẩm: ${input.testData.products}; Danh mục: ${input.testData.categories}; ` +
      `Trang: ${input.testData.pages}; Đơn hàng: ${input.testData.orders}.` +
      (input.testData.examples.length > 0
        ? ` Ví dụ: ${input.testData.examples.join(", ")}.`
        : "");
  }
  checks.push(testCheck);

  const counted = checks.filter((c) => c.status !== "info" && !c.excludedFromTotal);
  const readyCount = counted.filter((c) => c.status === "pass").length;
  // Ngày 25 B2: sắp theo thứ tự phụ thuộc PRIORITY_ORDER, không theo
  // mức độ — mục có điều kiện tiên quyết chưa đạt luôn đứng sau điều
  // kiện đó (kể cả khi điều kiện chỉ "Cần xem" còn mục sau "Chưa").
  const priorities: string[] = [];
  for (const id of PRIORITY_ORDER) {
    const c = checks.find((x) => x.id === id);
    if (c && !c.excludedFromTotal && (c.status === "fail" || c.status === "warn") && !priorities.includes(c.fixLabel)) {
      priorities.push(c.fixLabel);
    }
  }
  return { checks, readyCount, totalCount: counted.length, priorities };
}

// Dấu hiệu dữ liệu thử (theo đặc tả v2-C13): [TEST], MAU-, CDP,
// "kiểm thử" trong tên/slug/tiêu đề/SKU. Cố tình KHÔNG khớp "TEST"
// trần để SP fixture TEST-001 ("Bó Hoa Đồng Tiền Thử Nghiệm") —
// fixture bắt buộc của test — không bị tính là dữ liệu thử.
const TEST_LIKE_SQL = (col: string) =>
  `(${col} ILIKE '%[TEST]%' OR ${col} ILIKE '%MAU-%' OR ${col} ILIKE '%CDP%' OR ${col} ILIKE '%kiểm thử%')`;

// Ngoài runtime Next (test tsx, script): unstable_cache ném
// "incrementalCache missing" — đọc thẳng DB, không cache. Trong
// request Next thì dùng cache như thường (mẫu readNavCategories).
async function readSettingsSafe() {
  try {
    return await getSettings();
  } catch {
    return mergeSettings(await readSettingsFromDb());
  }
}

export async function getReadinessData(): Promise<ReadinessInput> {
  const [settings, totp, productStats, policyPages, draftPages, zones, testData, legacyReplacements, lastAutoBackupAt] = await Promise.all([
    readSettingsSafe(),
    getTotpStatus(),
    db.$queryRaw<
      Array<{
        onSale: number;
        placeholder: number;
        noDescription: number;
        pending: number;
      }>
    >`
      SELECT
        COUNT(*) FILTER (WHERE "isActive" AND NOT "needsReview")::int AS "onSale",
        COUNT(*) FILTER (WHERE "images" = '{}' OR "images" IS NULL OR EXISTS (SELECT 1 FROM unnest("images") AS img WHERE img LIKE '%placeholder%'))::int AS "placeholder",
        COUNT(*) FILTER (WHERE "description" IS NULL OR "description" = '')::int AS "noDescription",
        COUNT(*) FILTER (WHERE "needsReview")::int AS "pending"
      FROM "products"
    `,
    db.page.findMany({
      where: { slug: { in: [...POLICY_PAGE_SLUGS] } },
      select: { slug: true, isPublished: true },
    }),
    // Ngày 26 Phần D: đếm chỗ [CẦN ĐIỀN trong 3 bản nháp chính sách
    // (kể cả trang Bảo mật không nằm trong 3 trang readiness).
    db.page.findMany({
      where: { slug: { in: [...POLICY_DRAFT_SLUGS] } },
      select: { content: true },
    }),
    db.shippingZone.findMany({ select: { fee: true, isActive: true } }),
    db.$queryRaw<
      Array<{
        products: number;
        categories: number;
        pages: number;
        orders: number;
        examples: string[];
      }>
    >`
      SELECT
        (SELECT COUNT(*)::int FROM "products" WHERE ${Prisma.raw(TEST_LIKE_SQL(`"name"`))} OR ${Prisma.raw(TEST_LIKE_SQL(`"slug"`))} OR "sku" ILIKE '%[TEST]%' OR "sku" ILIKE '%MAU-%' OR "sku" ILIKE '%CDP%') AS "products",
        (SELECT COUNT(*)::int FROM "categories" WHERE ${Prisma.raw(TEST_LIKE_SQL(`"name"`))} OR ${Prisma.raw(TEST_LIKE_SQL(`"slug"`))} ) AS "categories",
        (SELECT COUNT(*)::int FROM "pages" WHERE ${Prisma.raw(TEST_LIKE_SQL(`"title"`))} OR ${Prisma.raw(TEST_LIKE_SQL(`"slug"`))} ) AS "pages",
        (SELECT COUNT(*)::int FROM "orders" WHERE "senderName" ILIKE '%[TEST]%' OR "senderName" ILIKE '%kiểm thử%') AS "orders",
        (SELECT COALESCE(ARRAY_AGG("name"), '{}') FROM (SELECT "name" FROM "products" WHERE ${Prisma.raw(TEST_LIKE_SQL(`"name"`))} OR "sku" ILIKE '%MAU-%' LIMIT 3) s) AS "examples"
    `,
    getLegacyReplacements(),
    getLastAutoBackupAt(),
  ]);
  const storage = getStorageStatus();
  let siteHost = "";
  try {
    siteHost = new URL(siteConfig.url).host;
  } catch {
    siteHost = "";
  }
  const stats = productStats[0] ?? { onSale: 0, placeholder: 0, noDescription: 0, pending: 0 };
  const td = testData[0] ?? { products: 0, categories: 0, pages: 0, orders: 0, examples: [] };
  return {
    siteName: settings.siteName,
    hotline: settings.hotline,
    zalo: settings.zalo,
    address: settings.address,
    logo: settings.logo,
    favicon: settings.favicon,
    bankCode: settings.bankCode,
    accountNumber: settings.accountNumber,
    accountName: settings.accountName,
    bankEnabled: settings.bankEnabled,
    totpEnabled: totp.enabled,
    totpKeyAvailable: totp.keyAvailable,
    totpEscapeHatchOn: isTotpEscapeHatchOn(),
    storageKind:
      storage.kind === "blob" ? "blob" : storage.kind === "disk" ? "disk" : "unconfigured",
    zones: zones.map((z) => ({ fee: z.fee, isActive: z.isActive })),
    productOnSale: stats.onSale,
    productPlaceholder: stats.placeholder,
    productNoDescription: stats.noDescription,
    productPending: stats.pending,
    policyPages: policyPages.map((p) => ({ slug: p.slug, isPublished: p.isPublished })),
    policyDraftPlaceholders: draftPages.reduce(
      (n, p) => n + countPlaceholders(p.content),
      0,
    ),
    legacyReplacedPaths: [...legacyReplacements.keys()],
    defaultDescription: settings.defaultDescription,
    defaultOgImage: settings.defaultOgImage,
    titleTemplate: settings.titleTemplate,
    siteHost,
    allowIndexing: settings.allowIndexing,
    emailNotifyEnabled: settings.notifyEnabled,
    emailConfigured: getEmailEnvStatus().configured,
    lastAutoBackupAt,
    backupConfigured: isBackupConfigured(process.env),
    testData: {
      products: td.products,
      categories: td.categories,
      pages: td.pages,
      orders: td.orders,
      examples: td.examples ?? [],
    },
  };
}
