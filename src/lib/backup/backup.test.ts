// Test thuần sao lưu (Ngày 27 Phần A) — không cần DB.
// Chạy: npx tsx --test src/lib/backup/backup.test.ts
// Các ca kiểm: khóa (thiếu/sai/trùng AUTH), round-trip mã hóa,
// sai khóa, sửa 1 byte, cắt cụt, header + số hàng, test canh DMMF.
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { describe, it, before, after } from "node:test";
import { Prisma } from "@prisma/client";
import {
  BACKUP_FORMAT_VERSION,
  EXPORTED_MODELS,
  EXCLUDED_MODELS,
  decryptBackup,
  encryptBackupPayload,
  getBackupKey,
  serializeValue,
  wakeDatabase,
} from "./index";

const BACKUP_KEY = randomBytes(32).toString("base64");
const AUTH_KEY = randomBytes(32).toString("base64");

let savedBackupKey: string | undefined;
let savedAuthKey: string | undefined;

before(() => {
  savedBackupKey = process.env.BACKUP_ENCRYPTION_KEY;
  savedAuthKey = process.env.AUTH_ENCRYPTION_KEY;
  process.env.BACKUP_ENCRYPTION_KEY = BACKUP_KEY;
  process.env.AUTH_ENCRYPTION_KEY = AUTH_KEY;
});

after(() => {
  if (savedBackupKey === undefined) delete process.env.BACKUP_ENCRYPTION_KEY;
  else process.env.BACKUP_ENCRYPTION_KEY = savedBackupKey;
  if (savedAuthKey === undefined) delete process.env.AUTH_ENCRYPTION_KEY;
  else process.env.AUTH_ENCRYPTION_KEY = savedAuthKey;
});

function sampleTables() {
  return {
    Product: [
      {
        id: 2,
        name: "Hoa hồng đỏ",
        price: new Prisma.Decimal("250000"),
        big: BigInt("9007199254740993"),
        photo: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
        createdAt: new Date("2026-11-30T04:00:00.000Z"),
        salePrice: null,
        tags: ["sinh-nhat"],
        meta: { note: "mẫu", at: new Date("2026-11-29T00:00:00.000Z") },
      },
      { id: 1, name: "Hoa cúc vàng", price: new Prisma.Decimal("120000"), createdAt: new Date("2026-11-30T03:00:00.000Z") },
    ],
    Category: [{ id: 1, name: "Hoa sinh nhật", slug: "hoa-sinh-nhat" }],
  };
}

describe("getBackupKey", () => {
  it("khóa hợp lệ 32 byte, khác AUTH → trả Buffer 32 byte", () => {
    const key = getBackupKey();
    assert.equal(key.length, 32);
    assert.equal(key.toString("base64"), BACKUP_KEY);
  });

  it("thiếu BACKUP_ENCRYPTION_KEY → lỗi rõ ràng", () => {
    delete process.env.BACKUP_ENCRYPTION_KEY;
    assert.throws(() => getBackupKey(), /thiếu BACKUP_ENCRYPTION_KEY/);
    process.env.BACKUP_ENCRYPTION_KEY = BACKUP_KEY;
  });

  it("sai base64 → lỗi", () => {
    process.env.BACKUP_ENCRYPTION_KEY = "!!!khong-phai-base64!!!";
    assert.throws(() => getBackupKey(), /không phải base64 hợp lệ/);
    process.env.BACKUP_ENCRYPTION_KEY = BACKUP_KEY;
  });

  it("sai độ dài (16 byte) → lỗi", () => {
    process.env.BACKUP_ENCRYPTION_KEY = randomBytes(16).toString("base64");
    assert.throws(() => getBackupKey(), /đúng 32 byte/);
    process.env.BACKUP_ENCRYPTION_KEY = BACKUP_KEY;
  });

  it("trùng AUTH_ENCRYPTION_KEY → lỗi", () => {
    process.env.BACKUP_ENCRYPTION_KEY = AUTH_KEY;
    assert.throws(() => getBackupKey(), /trùng AUTH_ENCRYPTION_KEY/);
    process.env.BACKUP_ENCRYPTION_KEY = BACKUP_KEY;
  });

  it("thiếu AUTH_ENCRYPTION_KEY → lỗi (không xác minh được khác nhau)", () => {
    delete process.env.AUTH_ENCRYPTION_KEY;
    assert.throws(() => getBackupKey(), /không xác minh được.*AUTH_ENCRYPTION_KEY/);
    process.env.AUTH_ENCRYPTION_KEY = AUTH_KEY;
  });
});

describe("serializeValue", () => {
  it("Date → ISO, Decimal/BigInt → string, Bytes → base64, null giữ nguyên", () => {
    assert.equal(serializeValue(new Date("2026-11-30T04:00:00.000Z")), "2026-11-30T04:00:00.000Z");
    assert.equal(serializeValue(new Prisma.Decimal("12.34")), "12.34");
    assert.equal(serializeValue(BigInt(42)), "42");
    assert.equal(serializeValue(Buffer.from([0x01, 0x02])), "AQI=");
    assert.equal(serializeValue(null), null);
    assert.equal(serializeValue("x"), "x");
    assert.equal(serializeValue(7), 7);
  });
});

describe("encrypt/decrypt round-trip", () => {
  it("round-trip: header đủ trường, số hàng khớp, dữ liệu khớp (đã tuần tự hóa)", () => {
    const { buffer, header, byteSize, fileName } = encryptBackupPayload(
      sampleTables(),
      "20261130170000_day26_d_policy_drafts",
    );
    assert.equal(byteSize, buffer.length);
    assert.match(fileName, /^backup-\d{8}-\d{6}-[0-9a-f]{6}\.bin$/);
    assert.equal(header.formatVersion, BACKUP_FORMAT_VERSION);
    assert.equal(header.migration, "20261130170000_day26_d_policy_drafts");
    assert.match(header.createdAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    assert.deepEqual(header.models, [...EXPORTED_MODELS]);
    assert.equal(header.rowCounts.Product, 2);
    assert.equal(header.rowCounts.Category, 1);
    assert.equal(header.rowCounts.Order, 0);
    assert.match(header.contentSha256, /^[0-9a-f]{64}$/);
    // Tệp mã hóa không chứa tên SP dạng rõ.
    assert.equal(buffer.includes(Buffer.from("Hoa hồng đỏ", "utf8")), false);

    const { header: h2, tables } = decryptBackup(buffer);
    assert.deepEqual(h2, header);
    assert.equal(tables.Product.length, 2);
    const p2 = tables.Product.find((r) => r.id === 2);
    assert.ok(p2);
    assert.equal(p2.name, "Hoa hồng đỏ");
    assert.equal(p2.price, "250000");
    assert.equal(p2.big, "9007199254740993");
    assert.equal(p2.photo, Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString("base64"));
    assert.equal(p2.createdAt, "2026-11-30T04:00:00.000Z");
    assert.equal(p2.salePrice, null);
    assert.deepEqual(p2.tags, ["sinh-nhat"]);
    assert.deepEqual(p2.meta, { note: "mẫu", at: "2026-11-29T00:00:00.000Z" });
    assert.equal(tables.Category[0].slug, "hoa-sinh-nhat");
    assert.equal(tables.Order.length, 0);
  });

  it("hai lần mã hóa cùng dữ liệu cho ciphertext khác nhau (IV ngẫu nhiên)", () => {
    const a = encryptBackupPayload(sampleTables(), "m1");
    const b = encryptBackupPayload(sampleTables(), "m1");
    assert.notDeepEqual(a.buffer, b.buffer);
    // Nhưng nội dung giải ra giống nhau.
    assert.deepEqual(decryptBackup(a.buffer).tables, decryptBackup(b.buffer).tables);
  });

  it("sai khóa → lỗi", () => {
    const { buffer } = encryptBackupPayload(sampleTables(), "m1");
    process.env.BACKUP_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    assert.throws(() => decryptBackup(buffer), /giải mã thất bại/);
    process.env.BACKUP_ENCRYPTION_KEY = BACKUP_KEY;
  });

  it("sửa 1 byte giữa tệp (ciphertext) → lỗi (GCM auth tag)", () => {
    const { buffer } = encryptBackupPayload(sampleTables(), "m1");
    const tampered = Buffer.from(buffer);
    tampered[tampered.length - 1] ^= 0x01;
    assert.throws(() => decryptBackup(tampered), /giải mã thất bại/);
  });

  it("sửa 1 byte trong header → lỗi", () => {
    const { buffer } = encryptBackupPayload(sampleTables(), "m1");
    const tampered = Buffer.from(buffer);
    tampered[12] ^= 0x01; // trong vùng header JSON
    assert.throws(() => decryptBackup(tampered), /header|giải mã|không khớp|phiên bản/);
  });

  it("cắt cụt tệp → lỗi", () => {
    const { buffer } = encryptBackupPayload(sampleTables(), "m1");
    assert.throws(() => decryptBackup(buffer.subarray(0, buffer.length - 10)), /giải mã thất bại|cắt cụt/);
    assert.throws(() => decryptBackup(buffer.subarray(0, 10)), /quá ngắn|cắt cụt/);
    assert.throws(() => decryptBackup(Buffer.alloc(0)), /quá ngắn|cắt cụt/);
  });

  it("tệp không phải bản sao lưu (sai magic) → lỗi", () => {
    const { buffer } = encryptBackupPayload(sampleTables(), "m1");
    const fake = Buffer.from(buffer);
    fake[0] = 0x58; // 'X'
    assert.throws(() => decryptBackup(fake), /sai magic/);
  });
});

// Test canh DMMF (Ngày 27 A): mọi model trong Prisma DMMF phải nằm
// trong EXPORTED_MODELS hoặc EXCLUDED_MODELS. Thêm bảng mới mà quên
// liệt kê vào một trong hai danh sách thì test này đỏ.
describe("DMMF coverage", () => {
  it("mọi model đều được gồm hoặc loại, không trùng, AdminTwoFactor được gồm", () => {
    const dmmfModels = Prisma.dmmf.datamodel.models.map((m) => m.name);
    assert.ok(dmmfModels.length >= 21, `kỳ vọng ≥21 model, thấy ${dmmfModels.length}`);
    const exported = new Set<string>(EXPORTED_MODELS);
    const excluded = new Set<string>(EXCLUDED_MODELS);
    for (const name of exported) {
      assert.ok(!excluded.has(name), `${name} vừa gồm vừa loại`);
      assert.ok(dmmfModels.includes(name), `${name} không có trong DMMF`);
    }
    for (const name of excluded) {
      assert.ok(dmmfModels.includes(name), `${name} không có trong DMMF`);
    }
    for (const name of dmmfModels) {
      assert.ok(
        exported.has(name) || excluded.has(name),
        `model ${name} chưa liệt kê trong EXPORTED_MODELS hay EXCLUDED_MODELS`,
      );
    }
    assert.deepEqual([...excluded].sort(), [
      "AdminLoginAttempt",
      "AdminPendingSession",
      "AdminSession",
      "RateLimitEvent",
    ]);
    assert.ok(exported.has("AdminTwoFactor"), "AdminTwoFactor phải được gồm (khôi phục không tắt 2FA lặng)");
    assert.equal(exported.size + excluded.size, dmmfModels.length);
  });
});

// Ngày 28 A4 — đánh thức DB (truy vấn nhẹ có thử lại, tối đa 3 lần).
describe("wakeDatabase", () => {
  it("lỗi 2 lần rồi thành công → không ném, đã thử đúng 3 lần", async () => {
    let calls = 0;
    const stub = {
      $queryRaw: async () => {
        calls += 1;
        if (calls < 3) throw new Error("mock DB đang ngủ");
        return [{ x: 1 }];
      },
    };
    await wakeDatabase(stub as never);
    assert.equal(calls, 3);
  });

  it("lỗi cả 3 lần → ném lỗi rõ ràng sau đúng 3 lần thử", async () => {
    let calls = 0;
    const stub = {
      $queryRaw: async () => {
        calls += 1;
        throw new Error("mock DB chết hẳn");
      },
    };
    await assert.rejects(wakeDatabase(stub as never), /không đánh thức được DB sau 3 lần thử/);
    assert.equal(calls, 3);
  });
});
