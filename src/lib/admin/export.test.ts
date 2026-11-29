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
  escapeCsvCell,
  exportFileName,
  exportFilterSummary,
  formatVnDate,
  formatVnDateTime,
  neutralizeFormulaCell,
  vnDateRangeToUtc,
} from "./export";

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
