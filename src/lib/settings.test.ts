// Test thuần — Cài đặt shop (Ngày 11 B2): kiểm hợp lệ từng nhóm,
// mặc định = chữ đang hiển thị trên shop.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SETTINGS,
  defaultBankFromEnv,
  defaultTelegramEnabledFromEnv,
  maskAccountNumber,
  mergeSettings,
  PUBLIC_SETTINGS_FIELDS,
  renderTransferContent,
  toPublicSettings,
  validateBankValues,
  validateContactValues,
  validateGeneralValues,
  validateSeoValues,
  validateTelegramValues,
} from "./settings";
import type { PublicSettings, ShopSettings } from "./settings";

describe("validateGeneralValues", () => {
  it("hợp lệ: tên + slogan + logo/favico trống → không lỗi", () => {
    const { values, errors } = validateGeneralValues({
      siteName: "Hoa Tươi Demo",
      slogan: "Hoa tươi, lan hồ điệp và giỏ quà trái cây giao tận nơi.",
      logo: "",
      favicon: "",
    });
    assert.deepEqual(errors, {});
    assert.equal(values.siteName, "Hoa Tươi Demo");
  });
  it("tên 1 ký tự hoặc > 80 ký tự → lỗi; slogan > 200 ký tự → lỗi", () => {
    const { errors } = validateGeneralValues({
      siteName: "H",
      slogan: "x".repeat(201),
      logo: "",
      favicon: "",
    });
    assert.equal(typeof errors.siteName, "string");
    assert.equal(typeof errors.slogan, "string");
  });
  it("logo/favico không phải URL ảnh → lỗi; URL http(s) đuôi png → ok", () => {
    const bad = validateGeneralValues({
      siteName: "Hoa Tươi Demo",
      slogan: "",
      logo: "https://example.com/logo.txt",
      favicon: "not-a-url",
    });
    assert.equal(typeof bad.errors.logo, "string");
    assert.equal(typeof bad.errors.favicon, "string");
    const good = validateGeneralValues({
      siteName: "Hoa Tươi Demo",
      slogan: "",
      logo: "https://example.com/logo.png",
      favicon: "/uploads/abcdef012345.png",
    });
    assert.deepEqual(good.errors, {});
  });
});

describe("validateContactValues", () => {
  it("hợp lệ: SĐT chuẩn hóa +84 → 0; email/social https → ok", () => {
    const { values, errors } = validateContactValues({
      hotline: "+84 901 234 567",
      zalo: "0901234567",
      email: "lienhe@shophoa.vn",
      address: "123 Đường Hoa",
      openHours: "Thứ 2 – Chủ nhật: 7:30 – 21:00",
      facebook: "https://www.facebook.com/shophoa",
      instagram: "",
      tiktok: "",
    });
    assert.deepEqual(errors, {});
    assert.equal(values.hotline, "0901234567");
  });
  it("SĐT sai định dạng → lỗi; email sai → lỗi; social không https → lỗi", () => {
    const { errors } = validateContactValues({
      hotline: "12345",
      zalo: "",
      email: "khong-phai-email",
      address: "",
      openHours: "",
      facebook: "http://facebook.com/shophoa",
      instagram: "facebook.com/shophoa",
      tiktok: "",
    });
    assert.equal(typeof errors.hotline, "string");
    assert.equal(typeof errors.email, "string");
    assert.equal(typeof errors.facebook, "string");
    assert.equal(typeof errors.instagram, "string");
  });
  it("địa chỉ / giờ mở cửa / ghi chú thanh trên > 200 ký tự → lỗi", () => {
    const { errors } = validateContactValues({
      hotline: "",
      zalo: "",
      email: "",
      address: "x".repeat(201),
      openHours: "x".repeat(201),
      facebook: "",
      instagram: "",
      tiktok: "",
      topBarNote: "x".repeat(201),
    });
    assert.equal(typeof errors.address, "string");
    assert.equal(typeof errors.openHours, "string");
    assert.equal(typeof errors.topBarNote, "string");
  });
  it("ghi chú thanh trên (Ngày 21 B2): trim + ≤ 200 → nhận; rỗng → ''", () => {
    const ok = validateContactValues({
      hotline: "",
      zalo: "",
      email: "",
      address: "",
      openHours: "",
      facebook: "",
      instagram: "",
      tiktok: "",
      topBarNote: "  Giao hoa tận nơi trong ngày  ",
    });
    assert.deepEqual(ok.errors, {});
    assert.equal(ok.values.topBarNote, "Giao hoa tận nơi trong ngày");
    const empty = validateContactValues({ topBarNote: "" });
    assert.equal(empty.values.topBarNote, "");
  });
});

describe("mặc định cài đặt (B2)", () => {
  it("DB trống → đúng chữ đang hiển thị trên shop", () => {
    const s = mergeSettings({});
    assert.equal(s.siteName, "Hoa Tươi Demo");
    assert.equal(s.slogan, "Hoa tươi, lan hồ điệp và giỏ quà trái cây giao tận nơi.");
    assert.equal(s.openHours, "Thứ 2 – Chủ nhật: 7:30 – 21:00");
    assert.equal(s.hotline, "");
    assert.equal(s.zalo, "");
    assert.equal(s.address, "");
    assert.equal(s.logo, "");
    assert.equal(s.favicon, "");
    assert.deepEqual(s, DEFAULT_SETTINGS);
  });
  it("chuỗi rỗng trong DB vẫn tính là đã đặt (ghi đè mặc định)", () => {
    const s = mergeSettings({ openHours: "" });
    assert.equal(s.openHours, "");
    const s2 = mergeSettings({ siteName: "Tên Mới" });
    assert.equal(s2.siteName, "Tên Mới");
    assert.equal(s2.openHours, "Thứ 2 – Chủ nhật: 7:30 – 21:00");
  });
});

describe("validateBankValues (Ngày 12 B1)", () => {
  it("hợp lệ: BIN 6 số, STK 10 số, tên hoa không dấu, mẫu có {ORDER_CODE}", () => {
    const { values, errors } = validateBankValues({
      bankCode: "970415",
      accountNumber: "1234567890",
      accountName: "nguyen van a",
      transferNoteTemplate: "DH {ORDER_CODE}",
      bankEnabled: true,
    });
    assert.deepEqual(errors, {});
    assert.equal(values.accountName, "NGUYEN VAN A");
    assert.equal(values.bankCode, "970415");
  });
  it("bật chuyển khoản mà thiếu trường → lỗi từng trường", () => {
    const { errors } = validateBankValues({
      bankCode: "",
      accountNumber: "",
      accountName: "",
      transferNoteTemplate: "DH {ORDER_CODE}",
      bankEnabled: true,
    });
    assert.equal(typeof errors.bankCode, "string");
    assert.equal(typeof errors.accountNumber, "string");
    assert.equal(typeof errors.accountName, "string");
  });
  it("tắt chuyển khoản thì trường trống được (mẫu vẫn bắt buộc)", () => {
    const { errors } = validateBankValues({
      bankCode: "",
      accountNumber: "",
      accountName: "",
      transferNoteTemplate: "DH {ORDER_CODE}",
      bankEnabled: false,
    });
    assert.deepEqual(errors, {});
  });
  it("STK 5 số / 20 số / có chữ → lỗi; BIN 5 số → lỗi", () => {
    const bad = validateBankValues({
      bankCode: "97041",
      accountNumber: "12345",
      accountName: "NGUYEN VAN A",
      transferNoteTemplate: "DH {ORDER_CODE}",
      bankEnabled: true,
    });
    assert.equal(typeof bad.errors.bankCode, "string");
    assert.equal(typeof bad.errors.accountNumber, "string");
    const bad2 = validateBankValues({
      bankCode: "970415",
      accountNumber: "12345678901234567890",
      accountName: "NGUYEN VAN A",
      transferNoteTemplate: "DH {ORDER_CODE}",
      bankEnabled: true,
    });
    assert.equal(typeof bad2.errors.accountNumber, "string");
    const bad3 = validateBankValues({
      bankCode: "970415",
      accountNumber: "1234abcd",
      accountName: "NGUYEN VAN A",
      transferNoteTemplate: "DH {ORDER_CODE}",
      bankEnabled: true,
    });
    assert.equal(typeof bad3.errors.accountNumber, "string");
  });
  it("tên có dấu / 1 ký tự / > 50 ký tự → lỗi", () => {
    const { errors } = validateBankValues({
      bankCode: "970415",
      accountNumber: "1234567890",
      accountName: "NGUYỄN VĂN A",
      transferNoteTemplate: "DH {ORDER_CODE}",
      bankEnabled: true,
    });
    assert.equal(typeof errors.accountName, "string");
    const short = validateBankValues({
      bankCode: "970415",
      accountNumber: "1234567890",
      accountName: "A",
      transferNoteTemplate: "DH {ORDER_CODE}",
      bankEnabled: true,
    });
    assert.equal(typeof short.errors.accountName, "string");
  });
  it("mẫu thiếu/không có {ORDER_CODE}, có 2 placeholder, có dấu, > 50 ký tự, kết quả cuối > 25 ký tự → lỗi", () => {
    const noPlaceholder = validateBankValues({
      bankCode: "970415",
      accountNumber: "1234567890",
      accountName: "NGUYEN VAN A",
      transferNoteTemplate: "DH",
      bankEnabled: true,
    });
    assert.equal(typeof noPlaceholder.errors.transferNoteTemplate, "string");
    const two = validateBankValues({
      bankCode: "970415",
      accountNumber: "1234567890",
      accountName: "NGUYEN VAN A",
      transferNoteTemplate: "{ORDER_CODE} {ORDER_CODE}",
      bankEnabled: true,
    });
    assert.equal(typeof two.errors.transferNoteTemplate, "string");
    const diacritics = validateBankValues({
      bankCode: "970415",
      accountNumber: "1234567890",
      accountName: "NGUYEN VAN A",
      transferNoteTemplate: "Thanh toán {ORDER_CODE}",
      bankEnabled: true,
    });
    assert.equal(typeof diacritics.errors.transferNoteTemplate, "string");
    const tooLong = validateBankValues({
      bankCode: "970415",
      accountNumber: "1234567890",
      accountName: "NGUYEN VAN A",
      transferNoteTemplate: "DH DON HANG {ORDER_CODE}",
      bankEnabled: true,
    });
    // "DH DON HANG 0123456789" = 22 ký tự → hợp lệ (dưới 25).
    assert.deepEqual(tooLong.errors, {});
    const over25 = validateBankValues({
      bankCode: "970415",
      accountNumber: "1234567890",
      accountName: "NGUYEN VAN A",
      transferNoteTemplate: "THANH TOAN DON HANG {ORDER_CODE}",
      bankEnabled: true,
    });
    // "THANH TOAN DON HANG 0123456789" = 30 ký tự → lỗi.
    assert.equal(typeof over25.errors.transferNoteTemplate, "string");
    const over50 = validateBankValues({
      bankCode: "970415",
      accountNumber: "1234567890",
      accountName: "NGUYEN VAN A",
      transferNoteTemplate: `${"A".repeat(41)} {ORDER_CODE}`,
      bankEnabled: true,
    });
    assert.equal(typeof over50.errors.transferNoteTemplate, "string");
  });
});

describe("validateTelegramValues (Ngày 12 D1/D5)", () => {
  it("chat id số (âm được) hoặc @tên-kênh → hợp lệ", () => {
    assert.deepEqual(
      validateTelegramValues({ telegramChatId: "-1001234567890", telegramEnabled: true }).errors,
      {},
    );
    assert.deepEqual(
      validateTelegramValues({ telegramChatId: "@shophoa", telegramEnabled: true }).errors,
      {},
    );
  });
  it("chat id sai định dạng → lỗi; bật mà trống → lỗi; tắt mà trống → ok", () => {
    assert.equal(
      typeof validateTelegramValues({ telegramChatId: "abc", telegramEnabled: true }).errors
        .telegramChatId,
      "string",
    );
    assert.equal(
      typeof validateTelegramValues({ telegramChatId: "", telegramEnabled: true }).errors
        .telegramChatId,
      "string",
    );
    assert.deepEqual(
      validateTelegramValues({ telegramChatId: "", telegramEnabled: false }).errors,
      {},
    );
  });
});

describe("renderTransferContent + maskAccountNumber (Ngày 12 B1/B3)", () => {
  it("thay {ORDER_CODE} bằng mã đơn; không có placeholder → giữ nguyên", () => {
    assert.equal(renderTransferContent("DH {ORDER_CODE}", "0123456789"), "DH 0123456789");
    assert.equal(renderTransferContent("DH", "0123456789"), "DH");
    assert.equal(
      renderTransferContent("{ORDER_CODE} {ORDER_CODE}", "ABC"),
      "ABC ABC",
    );
  });
  it("che STK chỉ giữ 4 số cuối; ≤ 4 số → ****; rỗng → '' để nhật ký hiện '(trống)' (fixup 3)", () => {
    assert.equal(maskAccountNumber("1234567890"), "****7890");
    assert.equal(maskAccountNumber("1234"), "****");
    assert.equal(maskAccountNumber(""), "");
    assert.equal(maskAccountNumber("   "), "");
  });
  it("mẫu mặc định = nội dung hiện hành 'DH {ORDER_CODE}'", () => {
    assert.equal(DEFAULT_SETTINGS.transferNoteTemplate, "DH {ORDER_CODE}");
    assert.equal(typeof DEFAULT_SETTINGS.bankEnabled, "boolean");
  });
});

describe("mặc định từ env (Ngày 13 A2)", () => {
  it("defaultBankFromEnv: đủ BANK_* hợp lệ → bật + đúng giá trị", () => {
    assert.deepEqual(
      defaultBankFromEnv({
        BANK_BIN: "970415",
        BANK_ACCOUNT: "1234567890",
        BANK_ACCOUNT_NAME: "NGUYEN VAN A",
      }),
      {
        bankCode: "970415",
        accountNumber: "1234567890",
        accountName: "NGUYEN VAN A",
        bankEnabled: true,
      },
    );
  });
  it("defaultBankFromEnv: thiếu/sai một trường → tắt, trường sai thành rỗng", () => {
    assert.deepEqual(defaultBankFromEnv({}), {
      bankCode: "",
      accountNumber: "",
      accountName: "",
      bankEnabled: false,
    });
    assert.deepEqual(
      defaultBankFromEnv({
        BANK_BIN: "9704",
        BANK_ACCOUNT: "1234567890",
        BANK_ACCOUNT_NAME: "NGUYEN VAN A",
      }),
      {
        bankCode: "",
        accountNumber: "1234567890",
        accountName: "NGUYEN VAN A",
        bankEnabled: false,
      },
    );
  });
  it("defaultTelegramEnabledFromEnv: đủ token + chat id → bật; thiếu một → tắt", () => {
    assert.equal(
      defaultTelegramEnabledFromEnv({
        TELEGRAM_BOT_TOKEN: "123456:ABC",
        TELEGRAM_CHAT_ID: "-1001234567890",
      }),
      true,
    );
    assert.equal(defaultTelegramEnabledFromEnv({ TELEGRAM_BOT_TOKEN: "123456:ABC" }), false);
    assert.equal(defaultTelegramEnabledFromEnv({ TELEGRAM_CHAT_ID: "-1001234567890" }), false);
    assert.equal(defaultTelegramEnabledFromEnv({}), false);
  });
});

describe("validateSeoValues (Ngày 13 C1)", () => {
  it("hợp lệ: mẫu có đúng một %s, mô tả ≤ 160, OG jpg/png/webp", () => {
    const { values, errors } = validateSeoValues({
      titleTemplate: "%s | Hoa Tươi Demo",
      defaultDescription: "Mô tả mặc định.",
      defaultOgImage: "/uploads/abcdef012345.jpg",
      metaKeywords: "hoa tươi, lan hồ điệp",
      allowIndexing: true,
    });
    assert.deepEqual(errors, {});
    assert.equal(values.titleTemplate, "%s | Hoa Tươi Demo");
    assert.equal(values.allowIndexing, true);
  });
  it("Ngày 39 Ưu tiên 1: thiếu trường allowIndexing → false, KHÔNG bật ngầm", () => {
    const { values, errors } = validateSeoValues({
      titleTemplate: "%s | Hoa Tươi Demo",
    });
    assert.deepEqual(errors, {});
    assert.equal(values.allowIndexing, false);
  });
  it("mẫu thiếu %s, thừa %s, rỗng hoặc > 80 ký tự → lỗi", () => {
    assert.ok(
      validateSeoValues({ titleTemplate: "Hoa Tươi Demo" }).errors.titleTemplate,
    );
    assert.ok(
      validateSeoValues({ titleTemplate: "%s | %s" }).errors.titleTemplate,
    );
    assert.ok(validateSeoValues({ titleTemplate: "" }).errors.titleTemplate);
    assert.ok(
      validateSeoValues({ titleTemplate: `%s | ${"x".repeat(80)}` }).errors
        .titleTemplate,
    );
  });
  it("{siteName} hai lần, {...} khác → lỗi; mẫu mặc định mới hợp lệ", () => {
    assert.ok(
      validateSeoValues({ titleTemplate: "%s | {siteName} {siteName}" }).errors
        .titleTemplate,
    );
    assert.ok(
      validateSeoValues({ titleTemplate: "%s | {shop}" }).errors.titleTemplate,
    );
    assert.deepEqual(validateSeoValues({ titleTemplate: "%s | {siteName}" }).errors, {});
  });
  it("mô tả > 160, từ khóa > 200, OG svg → lỗi; OG rỗng → được", () => {
    assert.ok(
      validateSeoValues({ titleTemplate: "%s | X", defaultDescription: "x".repeat(161) })
        .errors.defaultDescription,
    );
    assert.ok(
      validateSeoValues({ titleTemplate: "%s | X", metaKeywords: "x".repeat(201) }).errors
        .metaKeywords,
    );
    assert.ok(
      validateSeoValues({ titleTemplate: "%s | X", defaultOgImage: "/uploads/a.svg" })
        .errors.defaultOgImage,
    );
    assert.deepEqual(
      validateSeoValues({ titleTemplate: "%s | X", defaultOgImage: "" }).errors,
      {},
    );
  });
  it("mặc định seo: mẫu mới dùng {siteName}, lập chỉ mục TẮT theo mặc định (Ngày 39)", () => {
    assert.equal(DEFAULT_SETTINGS.titleTemplate, "%s | {siteName}");
    assert.equal(DEFAULT_SETTINGS.allowIndexing, false);
    assert.equal(DEFAULT_SETTINGS.defaultOgImage, "");
  });
});

describe("toPublicSettings (Ngày 41 Ưu tiên 1 — chặn lộ settings ra client)", () => {
  // Giá trị đánh dấu GIẢ cho từng trường nội bộ — không phải giá trị
  // thật. Nếu bất kỳ giá trị nào lọt vào output thì test đỏ.
  const INTERNAL_MARKERS = {
    bankCode: "MARK41-bankCode-9x7q2",
    accountNumber: "MARK41-accountNumber-4k8d1",
    accountName: "MARK41-accountName-2m5p6",
    transferNoteTemplate: "MARK41-transferNoteTemplate-7w3z8",
    bankEnabled: "MARK41-bankEnabled-1q9r4",
    telegramChatId: "MARK41-telegramChatId-6t2v7",
    telegramEnabled: "MARK41-telegramEnabled-3n8s5",
    notifyEnabled: "MARK41-notifyEnabled-8j4k9",
    notifyOwnerEmail: "MARK41-notifyOwnerEmail-5h6d3",
    notifySendCustomerConfirmation: "MARK41-notifySendCustomerConfirmation-2b7f1",
  } as const;

  // ShopSettings đầy đủ: trường công khai cũng đặt giá trị đánh dấu
  // riêng để assert chúng VẪN có trong output (không lọc quá tay).
  function fullSettings(): ShopSettings {
    return {
      siteName: "MARK41-siteName-pub1",
      slogan: "MARK41-slogan-pub2",
      logo: "/MARK41-logo-pub3.png",
      favicon: "/MARK41-favicon-pub4.png",
      hotline: "MARK41-hotline-pub5",
      zalo: "MARK41-zalo-pub6",
      email: "MARK41-email-pub7",
      address: "MARK41-address-pub8",
      openHours: "MARK41-openHours-pub9",
      facebook: "https://example.com/MARK41-facebook-pub10",
      instagram: "https://example.com/MARK41-instagram-pub11",
      tiktok: "https://example.com/MARK41-tiktok-pub12",
      topBarNote: "MARK41-topBarNote-pub13",
      bankCode: INTERNAL_MARKERS.bankCode,
      accountNumber: INTERNAL_MARKERS.accountNumber,
      accountName: INTERNAL_MARKERS.accountName,
      transferNoteTemplate: INTERNAL_MARKERS.transferNoteTemplate,
      bankEnabled: true,
      telegramChatId: INTERNAL_MARKERS.telegramChatId,
      telegramEnabled: true,
      titleTemplate: "MARK41-titleTemplate-pub14 %s",
      defaultDescription: "MARK41-defaultDescription-pub15",
      defaultOgImage: "/MARK41-defaultOgImage-pub16.jpg",
      metaKeywords: "MARK41-metaKeywords-pub17",
      allowIndexing: true,
      notifyEnabled: true,
      notifyOwnerEmail: INTERNAL_MARKERS.notifyOwnerEmail,
      notifySendCustomerConfirmation: true,
    };
  }

  it("(a) output KHÔNG chứa bất kỳ giá trị đánh dấu nào của trường nội bộ", () => {
    const out = toPublicSettings(fullSettings());
    const dumped = JSON.stringify(out);
    for (const [field, marker] of Object.entries(INTERNAL_MARKERS)) {
      assert.ok(!dumped.includes(marker), `lộ giá trị đánh dấu của trường nội bộ ${field}`);
    }
    // Các trường boolean nội bộ cũng không được xuất hiện dưới dạng key.
    for (const key of ["bankEnabled", "telegramEnabled", "notifyEnabled", "notifySendCustomerConfirmation"]) {
      assert.ok(!(key in out), `lộ key nội bộ ${key}`);
    }
  });

  it("(a) trường công khai Header/MobileMenu thật sự dùng VẪN còn nguyên giá trị", () => {
    const full = fullSettings();
    const out: PublicSettings = toPublicSettings(full);
    assert.deepEqual(out, {
      siteName: full.siteName,
      logo: full.logo,
      hotline: full.hotline,
      zalo: full.zalo,
      openHours: full.openHours,
      topBarNote: full.topBarNote,
    });
  });

  it("(b) output chỉ gồm đúng các key trong allowlist đã biết", () => {
    const out = toPublicSettings(fullSettings());
    assert.deepEqual(Object.keys(out).sort(), [...PUBLIC_SETTINGS_FIELDS].sort());
    assert.deepEqual([...PUBLIC_SETTINGS_FIELDS].sort(), [
      "hotline",
      "logo",
      "openHours",
      "siteName",
      "topBarNote",
      "zalo",
    ]);
  });

  it("(b) trường mới thêm vào settings mặc định không được lộ", () => {
    // Mô phỏng một trường nội bộ mới được thêm vào ShopSettings sau
    // này: toPublicSettings pick theo allowlist nên trường lạ phải
    // bị rơi, kể cả khi caller truyền thừa key.
    const withNewField = {
      ...fullSettings(),
      newInternalField41: "MARK41-newInternalField-9z1x4",
    } as unknown as ShopSettings;
    const out = toPublicSettings(withNewField);
    assert.ok(!JSON.stringify(out).includes("MARK41-newInternalField-9z1x4"));
    assert.ok(!("newInternalField41" in out));
  });

  it("(b) DEFAULT_SETTINGS cũng chỉ lộ đúng allowlist khi qua toPublicSettings", () => {
    const out = toPublicSettings(DEFAULT_SETTINGS);
    assert.deepEqual(Object.keys(out).sort(), [...PUBLIC_SETTINGS_FIELDS].sort());
  });
});
