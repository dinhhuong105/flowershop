// Test thuần cho evaluateReadiness (Ngày 24 v2-C): đầu vào giả → kết quả.
// Không chạm DB. Mỗi bộ kiểm có ít nhất một ca pass/fail/warn.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  evaluateReadiness,
  type ReadinessInput,
} from "./readiness";

function baseInput(overrides: Partial<ReadinessInput> = {}): ReadinessInput {
  return {
    siteName: "Hoa Tươi Demo",
    hotline: "",
    zalo: "",
    address: "",
    logo: "",
    favicon: "",
    bankCode: "",
    accountNumber: "",
    accountName: "",
    bankEnabled: false,
    totpEnabled: false,
    totpKeyAvailable: false,
    totpEscapeHatchOn: false,
    storageKind: "unconfigured",
    zones: [
      { fee: 25000, isActive: true },
      { fee: 35000, isActive: true },
      { fee: 50000, isActive: true },
      { fee: 70000, isActive: true },
    ],
    productOnSale: 0,
    productPlaceholder: 0,
    productNoDescription: 0,
    productPending: 0,
    policyPages: [
      { slug: "chinh-sach-giao-hang-thanh-toan", isPublished: false },
      { slug: "chinh-sach-doi-tra", isPublished: false },
      { slug: "gioi-thieu", isPublished: false },
    ],
    legacyReplacedPaths: [],
    defaultDescription: "Hoa tươi, lan hồ điệp và giỏ quà trái cây giao tận nơi.",
    defaultOgImage: "",
    titleTemplate: "%s | {siteName}",
    siteHost: "localhost:3000",
    allowIndexing: false,
    emailNotifyEnabled: false,
    emailConfigured: false,
    testData: { products: 0, categories: 0, pages: 0, orders: 0, examples: [] },
    ...overrides,
  };
}

function readyInput(overrides: Partial<ReadinessInput> = {}): ReadinessInput {
  return baseInput({
    siteName: "Hoa Tươi Thật",
    hotline: "0901234567",
    zalo: "0901234567",
    address: "123 Đường Hoa, Quận 1",
    logo: "/uploads/logo.png",
    favicon: "/uploads/favicon.png",
    bankCode: "970416",
    accountNumber: "1234567890",
    accountName: "NGUYEN VAN A",
    bankEnabled: true,
    totpEnabled: true,
    totpKeyAvailable: true,
    storageKind: "blob",
    zones: [
      { fee: 30000, isActive: true },
      { fee: 45000, isActive: true },
    ],
    productOnSale: 12,
    productPlaceholder: 0,
    productNoDescription: 0,
    productPending: 0,
    policyPages: [
      { slug: "chinh-sach-giao-hang-thanh-toan", isPublished: true },
      { slug: "chinh-sach-doi-tra", isPublished: true },
      { slug: "gioi-thieu", isPublished: true },
    ],
    legacyReplacedPaths: ["/about", "/faq", "/policy"],
    defaultDescription: "Shop hoa tươi giao tận nơi trong ngày.",
    defaultOgImage: "/uploads/og.jpg",
    titleTemplate: "%s – Hoa Tươi Thật",
    siteHost: "hoatuoithat.vn",
    allowIndexing: true,
    testData: { products: 0, categories: 0, pages: 0, orders: 0, examples: [] },
    ...overrides,
  });
}

const statusOf = (input: ReadinessInput, id: string) =>
  evaluateReadiness(input).checks.find((c) => c.id === id)?.status;

const detailOf = (input: ReadinessInput, id: string) =>
  evaluateReadiness(input).checks.find((c) => c.id === id)?.detail;

describe("evaluateReadiness (Ngày 24 v2-C)", () => {
  it("đầu vào sẵn sàng hết → 13/13 (mục lập chỉ mục trung tính, không tính)", () => {
    const r = evaluateReadiness(readyInput());
    assert.equal(r.totalCount, 13);
    assert.equal(r.readyCount, 13);
    assert.deepEqual(r.priorities, []);
    assert.equal(statusOf(readyInput(), "indexing"), "info");
    assert.equal(statusOf(readyInput(), "fixed-pages"), "pass");
  });

  it("đầu vào mặc định → chỉ dữ liệu thử đạt (1/13), ưu tiên liệt kê mục Chưa trước", () => {
    const r = evaluateReadiness(baseInput());
    assert.equal(r.totalCount, 13);
    assert.equal(r.readyCount, 1);
    assert.equal(statusOf(baseInput(), "test-data"), "pass");
    assert.equal(statusOf(baseInput(), "site-name"), "fail");
    assert.equal(statusOf(baseInput(), "contact"), "fail");
    assert.equal(statusOf(baseInput(), "logo-favicon"), "fail");
    assert.equal(statusOf(baseInput(), "bank"), "fail");
    assert.equal(statusOf(baseInput(), "totp"), "fail");
    assert.equal(statusOf(baseInput(), "storage"), "fail");
    assert.equal(statusOf(baseInput(), "zones"), "warn");
    assert.equal(statusOf(baseInput(), "products"), "fail");
    assert.equal(statusOf(baseInput(), "policy-pages"), "fail");
    assert.equal(statusOf(baseInput(), "seo"), "fail");
    assert.equal(statusOf(baseInput(), "domain"), "warn");
    assert.equal(statusOf(baseInput(), "indexing"), "info");
    // Ưu tiên (Ngày 25 B2): theo thứ tự phụ thuộc — nơi lưu ảnh trước
    // tên shop, 2FA trước ngân hàng — không theo mức độ.
    assert.deepEqual(r.priorities, [
      "Cấu hình nơi lưu ảnh (Blob)",
      "Đặt tên shop thật",
      "Nhập hotline, Zalo và địa chỉ",
      "Tải logo và favicon",
      "Nhập khu vực và phí giao hàng thật",
      "Nhập sản phẩm thật (kèm ảnh thật)",
      "Xuất bản 3 trang chính sách",
      "Xuất bản trang tĩnh thay thế",
      "Nhập mô tả, ảnh OG và mẫu tiêu đề thật",
      "Cấu hình tên miền riêng trên Vercel",
      "Bật 2FA cho tài khoản quản trị",
      "Cấu hình và bật chuyển khoản",
    ]);
  });

  it("ngân hàng: chưa cấu hình → fail; đã cấu hình chưa bật → fail; bật nhưng chưa 2FA → warn; đủ → pass", () => {
    assert.equal(statusOf(baseInput({ bankCode: "970416", accountNumber: "1", accountName: "A" }), "bank"), "fail");
    assert.equal(
      statusOf(baseInput({ bankCode: "970416", accountNumber: "1", accountName: "A", bankEnabled: true }), "bank"),
      "warn",
    );
    assert.equal(
      statusOf(
        baseInput({ bankCode: "970416", accountNumber: "1", accountName: "A", bankEnabled: true, totpEnabled: true, totpKeyAvailable: true }),
        "bank",
      ),
      "pass",
    );
  });

  it("2FA: bật nhưng khóa không dùng được → fail (không được tính là pass)", () => {
    assert.equal(
      statusOf(baseInput({ totpEnabled: true, totpKeyAvailable: false }), "totp"),
      "fail",
    );
    assert.equal(
      statusOf(baseInput({ totpEnabled: true, totpKeyAvailable: true }), "totp"),
      "pass",
    );
  });

  it("2FA: cửa thoát hiểm đang BẬT → warn cho cả mục 2FA lẫn ngân hàng (Ngày 24 E-F2)", () => {
    const input = readyInput({ totpEscapeHatchOn: true });
    assert.equal(statusOf(input, "totp"), "warn");
    assert.equal(statusOf(input, "bank"), "warn");
    assert.equal(
      detailOf(input, "totp"),
      "2FA đã bật nhưng cửa thoát hiểm (ADMIN_TOTP_DISABLE=1) đang BẬT — 2FA xem như tắt. Tắt biến này rồi redeploy.",
    );
  });

  it("thông báo email (Ngày 26 Phần C): luôn info, không tính vào tỉ lệ đạt", () => {
    const off = evaluateReadiness(baseInput());
    assert.equal(statusOf(baseInput(), "email-notify"), "info");
    assert.equal(
      detailOf(baseInput(), "email-notify"),
      "Thông báo email đang TẮT (mặc định) — đơn mới không gửi email.",
    );
    assert.equal(
      detailOf(baseInput({ emailNotifyEnabled: true }), "email-notify"),
      "Thông báo email đang BẬT nhưng chưa cấu hình SMTP_URL/EMAIL_FROM nên chưa gửi được email nào.",
    );
    assert.equal(
      detailOf(baseInput({ emailNotifyEnabled: true, emailConfigured: true }), "email-notify"),
      "Thông báo email đang BẬT và SMTP đã cấu hình.",
    );
    // Mục info không làm thay đổi readyCount/totalCount.
    const on = evaluateReadiness(baseInput({ emailNotifyEnabled: true, emailConfigured: true }));
    assert.equal(on.readyCount, off.readyCount);
    assert.equal(on.totalCount, off.totalCount);
  });

  it("logo/favicon: chỉ một cái → warn; đủ hai → pass", () => {
    assert.equal(statusOf(baseInput({ logo: "/uploads/logo.png" }), "logo-favicon"), "warn");
    assert.equal(
      statusOf(baseInput({ logo: "/uploads/logo.png", favicon: "/uploads/favicon.png" }), "logo-favicon"),
      "pass",
    );
  });

  it("khu vực: không khu vực nào bật → fail; phí khác bộ mẫu → pass", () => {
    assert.equal(
      statusOf(baseInput({ zones: [{ fee: 25000, isActive: false }] }), "zones"),
      "fail",
    );
    assert.equal(
      statusOf(baseInput({ zones: [{ fee: 30000, isActive: true }] }), "zones"),
      "pass",
    );
  });

  it("sản phẩm: chưa có SP bán → fail; có SP bán nhưng còn ảnh mẫu → warn; sạch → pass", () => {
    assert.equal(statusOf(baseInput({ productOnSale: 5, productPlaceholder: 2 }), "products"), "warn");
    assert.equal(statusOf(baseInput({ productOnSale: 5, productPending: 1 }), "products"), "warn");
    assert.equal(statusOf(baseInput({ productOnSale: 5 }), "products"), "pass");
  });

  it("trang chính sách: 2/3 → warn và nêu tên trang thiếu; 3/3 → pass", () => {
    const two = baseInput({
      policyPages: [
        { slug: "chinh-sach-giao-hang-thanh-toan", isPublished: true },
        { slug: "chinh-sach-doi-tra", isPublished: true },
        { slug: "gioi-thieu", isPublished: false },
      ],
    });
    assert.equal(statusOf(two, "policy-pages"), "warn");
    assert.ok(
      evaluateReadiness(two).checks.find((c) => c.id === "policy-pages")?.detail.includes("Giới thiệu"),
    );
  });

  it("trang chính sách: có bản nháp còn chỗ trống → fail nhưng ghi 'đã có bản nháp, N chỗ cần điền' (Ngày 26 Phần D)", () => {
    const detail = detailOf(baseInput({ policyDraftPlaceholders: 13 }), "policy-pages");
    assert.equal(statusOf(baseInput({ policyDraftPlaceholders: 13 }), "policy-pages"), "fail");
    assert.equal(
      detail,
      "Đã có bản nháp, 13 chỗ cần điền — điền đủ các chỗ [CẦN ĐIỀN: ...] rồi mới xuất bản được.",
    );
    // Không có chỗ trống thì vẫn giữ câu cũ.
    assert.equal(
      detailOf(baseInput(), "policy-pages"),
      "Chưa xuất bản trang chính sách nào (cần 3 trang: Giao hàng & thanh toán, Đổi trả, Giới thiệu).",
    );
  });

  it("trang chính sách: xuất bản 2/3 mà bản nháp còn chỗ trống → warn và ghi số chỗ (Ngày 26 Phần D)", () => {
    const two = baseInput({
      policyPages: [
        { slug: "chinh-sach-giao-hang-thanh-toan", isPublished: true },
        { slug: "chinh-sach-doi-tra", isPublished: true },
        { slug: "gioi-thieu", isPublished: false },
      ],
      policyDraftPlaceholders: 3,
    });
    assert.equal(statusOf(two, "policy-pages"), "warn");
    assert.ok(
      detailOf(two, "policy-pages")?.includes("Bản nháp còn 3 chỗ cần điền."),
    );
  });

  it("SEO: đổi 1/3 → warn; đổi đủ 3 → pass", () => {
    assert.equal(statusOf(baseInput({ defaultOgImage: "/uploads/og.jpg" }), "seo"), "warn");
    assert.equal(
      statusOf(
        baseInput({
          defaultDescription: "Mô tả thật.",
          defaultOgImage: "/uploads/og.jpg",
          titleTemplate: "%s – Shop Thật",
        }),
        "seo",
      ),
      "pass",
    );
  });

  it("tên miền: vercel.app/localhost → warn và chỉ hiện host; tên miền riêng → pass", () => {
    assert.equal(statusOf(baseInput({ siteHost: "flowershop-steel.vercel.app" }), "domain"), "warn");
    assert.equal(statusOf(baseInput({ siteHost: "hoatuoithat.vn" }), "domain"), "pass");
  });

  it("dữ liệu thử: có sót → fail và nêu số lượng + ví dụ; không sót → pass", () => {
    const dirty = baseInput({
      testData: { products: 2, categories: 0, pages: 1, orders: 1, examples: ["Bó Hoa Mẫu Hồng"] },
    });
    assert.equal(statusOf(dirty, "test-data"), "fail");
    const detail = evaluateReadiness(dirty).checks.find((c) => c.id === "test-data")?.detail ?? "";
    assert.ok(detail.includes("Sản phẩm: 2"));
    assert.ok(detail.includes("Đơn hàng: 1"));
    assert.ok(detail.includes("Bó Hoa Mẫu Hồng"));
  });

  it("sao lưu tự động (Ngày 27 Phần C): chưa từng sao lưu → warn nhưng KHÔNG tính vào tổng", () => {
    const r = evaluateReadiness(baseInput());
    assert.equal(statusOf(baseInput(), "auto-backup"), "warn");
    assert.equal(r.totalCount, 13, "mục chưa có sao lưu thật không được tính vào tổng");
    assert.equal(r.readyCount, 1);
    assert.ok(
      (detailOf(baseInput(), "auto-backup") ?? "").includes("Chưa có lần sao lưu tự động nào"),
    );
    // Mục chưa có sao lưu thật cũng không lọt vào ưu tiên.
    assert.ok(!r.priorities.includes("Đặt sao lưu tự động"));
  });

  it("sao lưu tự động: mới dưới 36 giờ → pass VÀ tính vào tổng; cũ hơn 36 giờ → warn và tính vào tổng", () => {
    const now = new Date("2026-11-30T12:00:00.000Z");
    const recent = baseInput({
      now,
      lastAutoBackupAt: new Date(now.getTime() - 10 * 60 * 60 * 1000).toISOString(),
    });
    assert.equal(statusOf(recent, "auto-backup"), "pass");
    const rRecent = evaluateReadiness(recent);
    assert.equal(rRecent.totalCount, 14, "có sao lưu thật thì mục được tính vào tổng");
    assert.equal(rRecent.readyCount, 2);
    const stale = baseInput({
      now,
      lastAutoBackupAt: new Date(now.getTime() - 40 * 60 * 60 * 1000).toISOString(),
    });
    assert.equal(statusOf(stale, "auto-backup"), "warn");
    const rStale = evaluateReadiness(stale);
    assert.equal(rStale.totalCount, 14);
    assert.equal(rStale.readyCount, 1);
    assert.ok(
      (detailOf(stale, "auto-backup") ?? "").includes("hơn 36 giờ"),
    );
  });

  it("sao lưu tự động (Ngày 28 B4): đã cấu hình đủ biến mà chưa lần nào thành công → warn VÀ tính vào tổng", () => {
    const input = baseInput({ backupConfigured: true });
    assert.equal(statusOf(input, "auto-backup"), "warn");
    const r = evaluateReadiness(input);
    assert.equal(r.totalCount, 14, "đã cấu hình mà chưa thành công thì mục được tính vào tổng");
    assert.ok(
      (detailOf(input, "auto-backup") ?? "").toLowerCase().includes("đã cấu hình"),
      "chi tiết phải nói rõ đã cấu hình đủ biến mà chưa thành công lần nào",
    );
  });

  it("KHÔNG lộ bí mật: báo cáo không chứa số tài khoản, mã ngân hàng hay token", () => {
    const r = evaluateReadiness(
      readyInput({ accountNumber: "999988887777", bankCode: "970499" }),
    );
    const text = JSON.stringify(r);
    assert.ok(!text.includes("999988887777"), "số tài khoản không được xuất hiện");
    assert.ok(!text.includes("970499"), "mã ngân hàng không được xuất hiện");
  });

  it("ưu tiên không trùng lặp nhãn sửa", () => {
    const r = evaluateReadiness(baseInput());
    assert.equal(new Set(r.priorities).size, r.priorities.length);
  });
});

describe("thứ tự ưu tiên theo phụ thuộc (Ngày 25 B2)", () => {
  const indexOf = (r: ReturnType<typeof evaluateReadiness>, label: string) =>
    r.priorities.indexOf(label);

  it("chỉ ngân hàng + 2FA chưa đạt → 2FA đứng trước ngân hàng", () => {
    const r = evaluateReadiness(readyInput({ totpEnabled: false, bankEnabled: false }));
    assert.ok(indexOf(r, "Bật 2FA cho tài khoản quản trị") >= 0);
    assert.ok(indexOf(r, "Cấu hình và bật chuyển khoản") >= 0);
    assert.ok(
      indexOf(r, "Bật 2FA cho tài khoản quản trị") < indexOf(r, "Cấu hình và bật chuyển khoản"),
    );
  });

  it("chỉ logo + nơi lưu ảnh chưa đạt → nơi lưu ảnh đứng trước logo", () => {
    const r = evaluateReadiness(
      readyInput({ storageKind: "unconfigured", logo: "", favicon: "" }),
    );
    assert.ok(
      indexOf(r, "Cấu hình nơi lưu ảnh (Blob)") < indexOf(r, "Tải logo và favicon"),
    );
  });

  it("điều kiện tiên quyết chỉ 'Cần xem' vẫn đứng trước mục sau 'Chưa'", () => {
    // Lưu đĩa (warn) trước logo chưa đặt (fail); 2FA warn (cửa thoát
    // hiểm) trước ngân hàng fail — mức độ không thắng phụ thuộc.
    const r = evaluateReadiness(
      readyInput({ storageKind: "disk", logo: "", favicon: "", totpEscapeHatchOn: true, bankEnabled: false }),
    );
    assert.ok(
      indexOf(r, "Cấu hình nơi lưu ảnh (Blob)") < indexOf(r, "Tải logo và favicon"),
    );
    assert.ok(
      indexOf(r, "Bật 2FA cho tài khoản quản trị") < indexOf(r, "Cấu hình và bật chuyển khoản"),
    );
  });

  it("điều kiện đã đạt thì mục phụ thuộc vẫn giữ đúng vị trí trong chuỗi", () => {
    // Nơi lưu ảnh đạt, logo chưa → logo vẫn ở vị trí sau tên shop.
    const r = evaluateReadiness(readyInput({ logo: "", favicon: "" }));
    assert.deepEqual(r.priorities, ["Tải logo và favicon"]);
    // 2FA đạt, ngân hàng chưa bật → chỉ còn ngân hàng, ở cuối chuỗi.
    const r2 = evaluateReadiness(readyInput({ bankEnabled: false }));
    assert.deepEqual(r2.priorities, ["Cấu hình và bật chuyển khoản"]);
  });

  it("dọn dữ liệu thử (không có trong chuỗi đặc tả) đứng cuối cùng", () => {
    const r = evaluateReadiness(
      baseInput({
        testData: { products: 1, categories: 0, pages: 0, orders: 0, examples: [] },
      }),
    );
    assert.equal(r.priorities[r.priorities.length - 1], "Dọn dữ liệu thử còn sót");
  });

  it("mục đã đạt và mục trung tính không lọt vào ưu tiên", () => {
    const r = evaluateReadiness(readyInput());
    assert.deepEqual(r.priorities, []);
  });
});

describe("mục 14 trang cố định (Ngày 25 delta A5)", () => {
  it("chưa thay thế trang nào → warn và nêu đủ 3 đường cũ", () => {
    assert.equal(statusOf(baseInput(), "fixed-pages"), "warn");
    const detail = detailOf(baseInput(), "fixed-pages") ?? "";
    assert.ok(detail.includes("/about"));
    assert.ok(detail.includes("/faq"));
    assert.ok(detail.includes("/policy"));
  });

  it("thay thế 2/3 → warn và chỉ nêu đường còn thiếu", () => {
    const two = baseInput({ legacyReplacedPaths: ["/about", "/faq"] });
    assert.equal(statusOf(two, "fixed-pages"), "warn");
    const detail = detailOf(two, "fixed-pages") ?? "";
    assert.ok(detail.includes("/policy"));
    assert.ok(!detail.includes("/about"), "đường đã thay không được nêu là thiếu");
  });

  it("thay thế đủ 3 → pass; /contact không nằm trong 3 trang của đặc tả", () => {
    const all = baseInput({ legacyReplacedPaths: ["/about", "/faq", "/policy"] });
    assert.equal(statusOf(all, "fixed-pages"), "pass");
    const contactOnly = baseInput({ legacyReplacedPaths: ["/contact"] });
    assert.equal(statusOf(contactOnly, "fixed-pages"), "warn");
  });

  it("mục 14 được tính vào tổng (13 mục) và đứng sau trang chính sách trong ưu tiên", () => {
    const r = evaluateReadiness(baseInput());
    assert.equal(r.totalCount, 13);
    assert.ok(
      r.priorities.indexOf("Xuất bản trang tĩnh thay thế") >
        r.priorities.indexOf("Xuất bản 3 trang chính sách"),
    );
  });
});
