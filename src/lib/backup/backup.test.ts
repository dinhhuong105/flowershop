// Test thuần sao lưu (Ngày 27 Phần A) — không cần DB.
// Chạy: npx tsx --test src/lib/backup/backup.test.ts
// Các ca kiểm: khóa (thiếu/sai/trùng AUTH), round-trip mã hóa,
// sai khóa, sửa 1 byte, cắt cụt, header + số hàng, test canh DMMF.
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import path from "node:path";
import { gzipSync, type ZlibOptions } from "node:zlib";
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

// Tên migration mới nhất — đọc từ thư mục prisma/migrations (Ngày 61
// P3): không hardcode nữa, để lần sau thêm migration test vẫn xanh
// mà không cần sửa test. Thư mục migration có dạng <timestamp>_<tên>.
function latestMigrationName(): string {
  const names = readdirSync(path.join(process.cwd(), "prisma/migrations"), {
    withFileTypes: true,
  })
    .filter((d) => d.isDirectory() && /^\d+_/.test(d.name))
    .map((d) => d.name)
    .sort();
  assert.ok(names.length > 0, "phải có ít nhất một migration");
  return names[names.length - 1];
}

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
    const latestMigration = latestMigrationName();
    const { buffer, header, byteSize, fileName } = encryptBackupPayload(
      sampleTables(),
      latestMigration,
    );
    assert.equal(byteSize, buffer.length);
    assert.match(fileName, /^backup-\d{8}-\d{6}-o\d+-p\d+-[0-9a-f]{32}\.bin$/);
    assert.equal(header.formatVersion, BACKUP_FORMAT_VERSION);
    assert.equal(header.migration, latestMigration);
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

// Ngày 28 C — định dạng v2: header được GCM xác thực (setAAD).
describe("định dạng v2 (Ngày 28 C)", () => {
  // Đóng lại envelope với header đã sửa một trường (giữ nguyên
  // IV/tag/ciphertext) — v2 phải từ chối vì header nằm trong AAD.
  function rebuildWithHeader(
    buffer: Buffer,
    mutate: (h: Record<string, unknown>) => void,
  ): Buffer {
    const headerLen = buffer.readUInt32BE(5);
    const headerStart = 9;
    const header = JSON.parse(
      buffer.subarray(headerStart, headerStart + headerLen).toString("utf8"),
    ) as Record<string, unknown>;
    mutate(header);
    const newHeaderJson = Buffer.from(JSON.stringify(header), "utf8");
    const newHeaderLen = Buffer.alloc(4);
    newHeaderLen.writeUInt32BE(newHeaderJson.length, 0);
    const tail = buffer.subarray(headerStart + headerLen); // IV + tag + ciphertext
    return Buffer.concat([
      buffer.subarray(0, 4),
      Buffer.from([buffer[4]]),
      newHeaderLen,
      newHeaderJson,
      tail,
    ]);
  }

  // Dựng một tệp v1 (không AAD) từ các bảng đã giải mã của một tệp
  // v2 — dùng làm mẫu v1 cho test tương thích ngược.
  function buildV1Buffer(buffer: Buffer): Buffer {
    const { header, tables } = decryptBackup(buffer);
    const lines: string[] = [];
    for (const model of EXPORTED_MODELS) {
      for (const row of tables[model] ?? []) lines.push(JSON.stringify({ model, row }));
    }
    const jsonl = lines.length === 0 ? "" : lines.join("\n") + "\n";
    const v1Header = {
      formatVersion: "1",
      createdAt: header.createdAt,
      migration: header.migration,
      models: header.models,
      rowCounts: header.rowCounts,
      contentSha256: createHash("sha256").update(jsonl, "utf8").digest("hex"),
    };
    const headerJson = Buffer.from(JSON.stringify(v1Header), "utf8");
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", getBackupKey(), iv);
    const ciphertext = Buffer.concat([
      cipher.update(gzipSync(jsonl, { level: 9, mtime: 0 } as ZlibOptions)),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    const headerLen = Buffer.alloc(4);
    headerLen.writeUInt32BE(headerJson.length, 0);
    return Buffer.concat([
      Buffer.from("HFBK", "ascii"),
      Buffer.from([1]),
      headerLen,
      headerJson,
      iv,
      tag,
      ciphertext,
    ]);
  }

  it("v2: version byte 0x02, formatVersion '2', header có commit, tên tệp hậu tố 32 hex", () => {
    const { buffer, header, fileName } = encryptBackupPayload(sampleTables(), "m1");
    assert.equal(buffer[4], 0x02);
    assert.equal(header.formatVersion, "2");
    assert.equal(header.commit, "", "local không có VERCEL_GIT_COMMIT_SHA thì commit trống");
    assert.match(fileName, /^backup-\d{8}-\d{6}-o\d+-p\d+-[0-9a-f]{32}\.bin$/);
    const { header: h2, headerAuthenticated } = decryptBackup(buffer);
    assert.equal(h2.formatVersion, "2");
    assert.equal(headerAuthenticated, true);
  });

  it("v2: VERCEL_GIT_COMMIT_SHA có thì header.commit ghi đúng", () => {
    const saved = process.env.VERCEL_GIT_COMMIT_SHA;
    process.env.VERCEL_GIT_COMMIT_SHA = "abc123def456";
    try {
      const { header } = encryptBackupPayload(sampleTables(), "m1");
      assert.equal(header.commit, "abc123def456");
    } finally {
      if (saved === undefined) delete process.env.VERCEL_GIT_COMMIT_SHA;
      else process.env.VERCEL_GIT_COMMIT_SHA = saved;
    }
  });

  it("sửa từng trường header → v2 từ chối (header nằm trong AAD)", () => {
    const { buffer } = encryptBackupPayload(sampleTables(), "m1");
    const cases: Array<[string, (h: Record<string, unknown>) => void]> = [
      ["migration", (h) => { h.migration = "99999999999999_migration_khac"; }],
      ["createdAt", (h) => { h.createdAt = "2000-01-01T00:00:00.000Z"; }],
      ["formatVersion", (h) => { h.formatVersion = "1"; }],
      ["rowCounts", (h) => {
        h.rowCounts = { ...(h.rowCounts as Record<string, number>), Product: 99 };
      }],
      ["models", (h) => { h.models = ["Product"]; }],
      ["contentSha256", (h) => { h.contentSha256 = "0".repeat(64); }],
      ["commit", (h) => { h.commit = "deadbeef"; }],
    ];
    for (const [field, mutate] of cases) {
      assert.throws(
        () => decryptBackup(rebuildWithHeader(buffer, mutate)),
        /giải mã thất bại|phiên bản|không khớp/,
        `sửa trường ${field} phải bị từ chối`,
      );
    }
  });

  it("tệp v1 mẫu vẫn đọc được, headerAuthenticated=false, in cảnh báo", () => {
    const { buffer } = encryptBackupPayload(sampleTables(), "m1");
    const v1 = buildV1Buffer(buffer);
    assert.equal(v1[4], 0x01);
    const origWarn = console.warn;
    let warned = "";
    console.warn = (...args: unknown[]) => {
      warned += args.join(" ");
    };
    try {
      const { header, tables, headerAuthenticated } = decryptBackup(v1);
      assert.equal(header.formatVersion, "1");
      assert.equal(headerAuthenticated, false);
      assert.equal(tables.Product.length, 2);
      assert.equal(tables.Category.length, 1);
    } finally {
      console.warn = origWarn;
    }
    assert.match(warned, /header của bản v1 không được xác thực/);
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
