// Ngày 29 E: cột Json bắt buộc null → Prisma.JsonNull, cột Json
// nullable null → Prisma.DbNull. (Claude chỉ: deserializeRow gán
// DbNull cho MỌI cột Json, kể cả cột bắt buộc ImportMapping.mappingJson
// — nếu cột đó từng chứa JSON null, khôi phục sẽ lỗi vi phạm NOT NULL.)
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import { deserializeRow } from "./restore";

describe("Ngày 29 E — deserializeRow phân biệt Json bắt buộc / nullable", () => {
  it("cột Json BẮT BUỘC null → Prisma.JsonNull (giữ JSON null, không thành SQL NULL)", () => {
    const row = deserializeRow("ImportMapping", { sourceName: "x", mappingJson: null });
    assert.equal(row.mappingJson, Prisma.JsonNull);
  });

  it("cột Json nullable null → Prisma.DbNull (giữ SQL NULL, như fixup Ngày 28)", () => {
    const row = deserializeRow("ImportRow", { id: 1, payload: null });
    assert.equal(row.payload, Prisma.DbNull);
  });

  it("cột Json bắt buộc có giá trị thật → giữ nguyên", () => {
    const row = deserializeRow("ImportMapping", { sourceName: "x", mappingJson: { a: 1 } });
    assert.deepEqual(row.mappingJson, { a: 1 });
  });
});
