// Test thuần cho xuất CSV (Ngày 24 C) — không cần DB:
//   npm test
// Các ca kiểm: thoát ô CSV, vô hiệu công thức (ô bắt đầu bằng
// =, +, -, @, tab, CR), BOM UTF-8, định dạng ngày giờ VN, tên tệp,
// URL ảnh tuyệt đối, tóm tắt bộ lọc cho nhật ký (q bị che).

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  absoluteImageUrl,
  buildCsv,
  buildExportOrdersCsv,
  escapeCsvCell,
  exportFileName,
  exportFilterSummary,
  EXPORT_MAX_DAYS,
  EXPORT_ORDERS_MAX_ROWS,
  formatVnDate,
  formatVnDateTime,
  neutralizeFormulaCell,
  validateExportDateRange,
  vnDateRangeToUtc,
  type ExportOrderRow,
} from "./export";

// Ngày 53 V2 — giới hạn xuất đơn (92 ngày / 5.000 hàng); route trả
// 400 khi vượt (dùng đúng 2 hằng này).
describe("giới hạn xuất đơn (Ngày 53 V2)", () => {
  it("tối đa 92 ngày, tối đa 5.000 hàng mỗi lần xuất", () => {
    assert.equal(EXPORT_MAX_DAYS, 92);
    assert.equal(EXPORT_ORDERS_MAX_ROWS, 5000);
  });
});

describe("neutralizeFormulaCell", () => {
  it("thêm dấu nháy đơn trước ô bắt đầu bằng =, +, -, @, tab, CR", () => {
    assert.equal(neutralizeFormulaCell("=1+1"), "'=1+1");
    assert.equal(neutralizeFormulaCell("+84901234567"), "'+84901234567");
    assert.equal(neutralizeFormulaCell("-5"), "'-5");
    assert.equal(neutralizeFormulaCell("@SUM(A1:A2)"), "'@SUM(A1:A2)");
    assert.equal(neutralizeFormulaCell("\t=cmd"), "'\t=cmd");
    assert.equal(neutralizeFormulaCell("\r=cmd"), "'\r=cmd");
  });
  it("không đổi ô thường, ô rỗng, hay công thức ở giữa ô", () => {
    assert.equal(neutralizeFormulaCell("Hoa hồng"), "Hoa hồng");
    assert.equal(neutralizeFormulaCell(""), "");
    assert.equal(neutralizeFormulaCell("a=b"), "a=b");
    assert.equal(neutralizeFormulaCell("  =1+1"), "  =1+1");
  });
});

describe("escapeCsvCell", () => {
  it("trích dẫn ô chứa phẩy, nháy kép, xuống dòng; nhân đôi nháy kép", () => {
    assert.equal(escapeCsvCell("a,b"), '"a,b"');
    assert.equal(escapeCsvCell('a"b'), '"a""b"');
    assert.equal(escapeCsvCell("a\nb"), '"a\nb"');
    assert.equal(escapeCsvCell("a\rb"), '"a\rb"');
  });
  it("vô hiệu công thức trước khi trích dẫn", () => {
    assert.equal(escapeCsvCell("=cmd,x"), "\"'=cmd,x\"");
    assert.equal(escapeCsvCell("=a\"b"), "\"'=a\"\"b\"");
  });
  it("số thành chuỗi, null/undefined thành rỗng", () => {
    assert.equal(escapeCsvCell(250000), "250000");
    assert.equal(escapeCsvCell(null), "");
    assert.equal(escapeCsvCell(undefined), "");
  });
});

describe("buildCsv", () => {
  it("có BOM UTF-8, tiêu đề + hàng, dòng kết thúc CRLF", () => {
    const csv = buildCsv(["Tên", "Giá"], [["Hoa, hồng", 250000]]);
    assert.ok(csv.startsWith("\uFEFF"), "thiếu BOM");
    assert.equal(csv, "\uFEFFTên,Giá\r\n\"Hoa, hồng\",250000\r\n");
  });
  it("không hàng vẫn có tiêu đề + BOM", () => {
    assert.equal(buildCsv(["Mã đơn"], []), "\uFEFFMã đơn\r\n");
  });
});

describe("formatVnDate / formatVnDateTime", () => {
  it("ngày VN dạng DD/MM/YYYY", () => {
    assert.equal(formatVnDate(new Date("2026-11-29T00:00:00Z")), "29/11/2026");
    // 17:00Z = 00:00 hôm sau giờ VN.
    assert.equal(formatVnDate(new Date("2026-11-29T17:00:00Z")), "30/11/2026");
  });
  it("ngày giờ VN dạng DD/MM/YYYY HH:mm", () => {
    assert.equal(formatVnDateTime(new Date("2026-11-29T03:00:00Z")), "29/11/2026 10:00");
    assert.equal(formatVnDateTime(new Date("2026-11-29T17:00:00Z")), "30/11/2026 00:00");
  });
});

describe("exportFileName", () => {
  it("tên tệp ASCII theo giờ VN", () => {
    assert.equal(exportFileName("orders", new Date("2026-11-29T10:30:00Z")), "don-hang-20261129-1730.csv");
    assert.equal(exportFileName("products", new Date("2026-11-29T10:30:00Z")), "san-pham-20261129-1730.csv");
  });
});

describe("absoluteImageUrl", () => {
  it("thêm origin cho đường dẫn tương đối, giữ nguyên URL tuyệt đối", () => {
    assert.equal(
      absoluteImageUrl("http://localhost:3000", "/uploads/abc.webp"),
      "http://localhost:3000/uploads/abc.webp",
    );
    assert.equal(
      absoluteImageUrl("http://localhost:3000/", "https://cdn.example.com/a.png"),
      "https://cdn.example.com/a.png",
    );
  });
});

describe("vnDateRangeToUtc", () => {
  it("ngày VN 29/11 bắt đầu 17:00 UTC 28/11, hết 17:00 UTC 29/11", () => {
    const r = vnDateRangeToUtc("2026-11-29", "2026-11-29");
    assert.equal(r.fromUtc?.toISOString(), "2026-11-28T17:00:00.000Z");
    assert.equal(r.toUtcExclusive?.toISOString(), "2026-11-29T17:00:00.000Z");
  });
  it("ngày sai định dạng → không có cận", () => {
    const r = vnDateRangeToUtc("29/11/2026", "x");
    assert.equal(r.fromUtc, undefined);
    assert.equal(r.toUtcExclusive, undefined);
    const empty = vnDateRangeToUtc(undefined, undefined);
    assert.equal(empty.fromUtc, undefined);
    assert.equal(empty.toUtcExclusive, undefined);
  });
});

describe("exportFilterSummary", () => {
  it("ghi giá trị bộ lọc enum, che giá trị tìm kiếm q", () => {
    assert.equal(
      exportFilterSummary({ tab: "NEW", q: "0901234567", payment: "COD" }, ["tab", "q", "payment"]),
      "tab=NEW, q=có, payment=COD",
    );
    assert.equal(exportFilterSummary({}, ["tab", "q"]), "không lọc");
  });
});

// Ngày 53 V2 — khoảng ngày xuất đơn bắt buộc, tối đa 92 ngày.
describe("validateExportDateRange", () => {
  it("92 ngày dương lịch (chênh 91 ngày) → ok; 93 ngày → lỗi", () => {
    assert.equal(validateExportDateRange("2026-11-01", "2027-01-31").ok, true);
    const over = validateExportDateRange("2026-11-01", "2027-02-01");
    assert.equal(over.ok, false);
    if (!over.ok) assert.ok(over.error.includes("92 ngày"));
  });
  it("thiếu from/to → lỗi; sai định dạng → lỗi; từ ngày sau đến ngày → lỗi", () => {
    assert.equal(validateExportDateRange(undefined, "2026-11-30").ok, false);
    assert.equal(validateExportDateRange("2026-11-01", undefined).ok, false);
    assert.equal(validateExportDateRange("01/11/2026", "2026-11-30").ok, false);
    const reversed = validateExportDateRange("2026-11-30", "2026-11-01");
    assert.equal(reversed.ok, false);
    if (!reversed.ok) assert.ok(reversed.error.includes("trước hoặc bằng"));
  });
});

// Ngày 53 V2 — 11 cột cố định theo đặc tả (mã, thời điểm đặt, trạng
// thái, thanh toán, người nhận, điện thoại, địa chỉ, tóm tắt sản
// phẩm, tiền hàng, phí ship, tổng). SĐT + địa chỉ luôn gồm; SĐT bắt
// đầu bằng "0" được thêm "'" để Excel giữ số 0 đầu (cùng quy ước
// "'" đã dùng cho SĐT bắt đầu "+").
describe("buildExportOrdersCsv (Ngày 53 V2)", () => {
  const row: ExportOrderRow = {
    code: "TEST000001",
    createdAt: new Date("2026-11-29T10:00:00Z"),
    status: "NEW",
    paymentMethod: "COD",
    receiverName: "Người Nhận",
    receiverPhone: "0901234567",
    address: "1 Đường Hoa",
    subtotal: 200000,
    shippingFee: 25000,
    itemsSummary: "Hoa hồng × 2; Hoa cúc × 1",
    discountAmount: 0,
    total: 225000,
  };
  const HEADERS_11 =
    "Mã đơn,Thời điểm đặt,Trạng thái,Thanh toán,Người nhận,Điện thoại,Địa chỉ,Tóm tắt sản phẩm,Tiền hàng,Phí ship,Tổng tiền";
  it("11 cột cố định, đủ SĐT/địa chỉ/tóm tắt SP/tiền hàng/phí ship", () => {
    const csv = buildExportOrdersCsv([row]);
    assert.ok(csv.includes(HEADERS_11), "thiếu tiêu đề 11 cột");
    assert.ok(!csv.includes("Ngày giao"), "còn cột Ngày giao đã bỏ");
    assert.ok(!csv.includes("Khu vực"), "còn cột Khu vực đã bỏ");
    assert.ok(csv.includes("TEST000001"), "thiếu mã đơn");
    assert.ok(csv.includes("Người Nhận"), "thiếu tên người nhận");
    assert.ok(csv.includes("1 Đường Hoa"), "thiếu địa chỉ");
    assert.ok(csv.includes("Hoa hồng × 2; Hoa cúc × 1"), "thiếu tóm tắt sản phẩm");
    assert.ok(csv.includes("200000"), "thiếu tiền hàng");
    assert.ok(csv.includes("25000"), "thiếu phí ship");
    assert.ok(csv.includes("225000"), "thiếu tổng tiền");
    assert.ok(csv.includes("29/11/2026 17:00"), "thiếu thời điểm đặt giờ VN");
  });
  it("SĐT bắt đầu bằng 0 được thêm nháy đơn để Excel giữ số 0 đầu", () => {
    const csv = buildExportOrdersCsv([row]);
    assert.ok(csv.includes("'0901234567"), "SĐT 0... chưa được bảo vệ số 0 đầu");
    const plus = buildExportOrdersCsv([{ ...row, receiverPhone: "+84901234567" }]);
    assert.ok(plus.includes("'+84901234567"), "SĐT bắt đầu + chưa bị vô hiệu");
  });
  // Ngày 54 P1.3 — SĐT bắt đầu bằng ký tự công thức vẫn phải bị vô
  // hiệu trong cột Điện thoại (không chỉ tên người nhận): "=...", "-...",
  // "@...", tab, CR đều phải có "'" ở đầu và không còn dạng thô ",=..."
  // trong CSV. SĐT "0..." vẫn chỉ có MỘT dấu "'" (formatPhoneCell +
  // neutralize không được thêm đôi).
  it("SĐT bắt đầu bằng ký tự công thức bị vô hiệu, SĐT 0... chỉ một dấu '", () => {
    const phones = ["=2+5+cmd", "-0900000054", "@SUM(A1:A2)", "\t=cmd", "\r=cmd"];
    for (const phone of phones) {
      const csv = buildExportOrdersCsv([{ ...row, receiverPhone: phone }]);
      assert.ok(csv.includes(`'${phone}`), `SĐT ${JSON.stringify(phone)} chưa bị vô hiệu`);
      assert.ok(!csv.includes(`,${phone}`), `SĐT ${JSON.stringify(phone)} còn nguyên dạng công thức`);
    }
    const zero = buildExportOrdersCsv([{ ...row, receiverPhone: "0900000054" }]);
    assert.ok(zero.includes("'0900000054"), "SĐT 0900000054 chưa có ' giữ số 0 đầu");
    assert.ok(!zero.includes("''0900000054"), "SĐT 090... bị thêm đôi dấu '");
  });
  it("tên người nhận bắt đầu bằng '=' bị vô hiệu", () => {
    const csv = buildExportOrdersCsv([{ ...row, receiverName: "=HYPERLINK(\"http://x\", \"bấm\")" }]);
    assert.ok(csv.includes("'=HYPERLINK"), "tên độc hại chưa bị vô hiệu");
    assert.ok(!csv.includes(",=HYPERLINK"), "công thức độc hại còn nguyên");
  });
});
