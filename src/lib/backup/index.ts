// Lõi sao lưu (Ngày 27 Phần A): đọc toàn bộ dữ liệu qua một
// Prisma transaction RepeatableRead → JSONL → gzip → AES-256-GCM.
//
// ĐỊNH DẠNG TỆP SAO LƯU (FORMAT v2, Ngày 28 C) — phần B (khôi
// phục) đọc theo đúng mô tả này; mọi thay đổi định dạng PHẢI tăng
// BACKUP_FORMAT_VERSION và cập nhật cả file FORMAT.md này.
//
//   Envelope (nhị phân, nối liền nhau, không có khoảng đệm):
//     [0..4)    magic: 4 byte ASCII "HFBK"
//     [4]      version: 1 byte = 0x02 (0x01 vẫn đọc được — xem
//                dưới; khác → decryptBackup từ chối)
//     [5..9)   headerLen: uint32 big-endian, độ dài header JSON (byte)
//     [9..9+N) header: JSON UTF-8 (xem BackupHeader dưới đây)
//     [9+N..9+N+12)  IV: 12 byte ngẫu nhiên (AES-256-GCM)
//     [..+16)   auth tag GCM: 16 byte
//     [còn lại] ciphertext: AES-256-GCM(key, IV) của gzip(JSONL)
//
//   Xác thực header (v2): GCM setAAD trên đúng các byte
//   magic + version + headerLen + header (dạng nhị phân, không
//   phải JSON đã parse lại) — đổi bất kỳ trường header nào
//   (migration, createdAt, rowCounts...) cũng làm giải mã thất
//   bại. Tệp v1 (byte 0x01, không có AAD) vẫn đọc được nhưng
//   header KHÔNG được xác thực: decryptBackup in cảnh báo
//   "header của bản v1 không được xác thực" và trả
//   headerAuthenticated=false.
//
//   Header (BackupHeader, JSON, KHÔNG chứa dữ liệu khách — chỉ
//   metadata, an toàn để in ra log):
//     {
//       "formatVersion": "2",
//       "createdAt": "2026-11-30T11:00:00.000Z",   // ISO UTC lúc tạo
//       "migration": "20261206082924_voucher_redemption_refund",
//       "models": ["SiteSetting", "ShippingZone", ...], // thứ tự xuất
//       "rowCounts": { "Product": 21, "Order": 3, ... }, // đủ EXPORTED
//       "contentSha256": "<hex sha256 của JSONL gốc, trước khi gzip>",
//       "commit": "<VERCEL_GIT_COMMIT_SHA, trống nếu không có>"
//     }
//
//   Tên tệp: backup-<yyyyMMdd-HHmmss>-o<đơn>-p<sp>-<32 ký tự hex>.bin
//   (Ngày 29 A: số đơn/SP ghi TRONG TÊN TỆP — mốc so sánh khi xét
//   giữ phải nằm ở Blob, vì DB bị xóa là mất luôn mốc; tên cũ
//   không có số thì bỏ qua khi tính mốc nhưng vẫn theo luật giữ).
//
//   JSONL (nội dung đã giải nén, trước khi gzip): một dòng một hàng,
//   theo đúng thứ tự `models` trong header, trong mỗi bảng sắp xếp
//   ổn định theo khóa chính tăng dần:
//     {"model":"Product","row":{...}}
//     {"model":"Product","row":{...}}
//     {"model":"Order","row":{...}}
//   Tuần tự hóa từng giá trị (serializeValue):
//     Date → chuỗi ISO (vd "2026-11-30T11:00:00.000Z")
//     Decimal → chuỗi thập phân (vd "12.34")
//     BigInt → chuỗi thập phân
//     Bytes → base64
//     null → null (giữ nguyên)
//     Json / mảng / object lồng nhau → đệ quy như trên
//   gzip dùng mtime=0 để cùng một nội dung cho cùng một JSONL
//   (chỉ khác IV ngẫu nhiên nên ciphertext vẫn khác nhau mỗi lần).
//
//   Khóa: env BACKUP_ENCRYPTION_KEY, base64 đúng 32 byte, PHẢI KHÁC
//   AUTH_ENCRYPTION_KEY (so theo byte đã giải mã). Thiếu/sai/trùng
//   → getBackupKey() throw lỗi rõ ràng, KHÔNG tạo tệp, KHÔNG BAO
//   GIỜ ghi bản rõ (plaintext JSONL) ra đĩa hay log.
//
//   LOẠI KHỎI BẢN SAO LƯU (EXCLUDED_MODELS): phiên + chống lạm dụng
//   (AdminSession, AdminPendingSession, AdminLoginAttempt,
//   RateLimitEvent) — khôi phục không được đem phiên cũ về. MỌI
//   model còn lại đều có mặt, gồm AdminTwoFactor (để khôi phục
//   không làm 2FA tắt lặng).
//
//   Test canh DMMF (backup.test.ts): mọi model trong Prisma DMMF
//   phải nằm trong EXPORTED_MODELS hoặc EXCLUDED_MODELS — thêm bảng
//   mới mà quên liệt kê thì test đỏ.

import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from "node:crypto";
import { createHash } from "node:crypto";
import { gunzipSync, gzipSync, type ZlibOptions } from "node:zlib";
import { Prisma, type PrismaClient } from "@prisma/client";
import { db } from "../db";

export const BACKUP_FORMAT_VERSION = "2" as const;

// Ngày 28 C: byte phiên bản v2 trong envelope (v1 = 0x01 vẫn đọc
// được — xem decryptBackup).
export const BACKUP_FORMAT_VERSION_BYTE = 0x02;
export const BACKUP_FORMAT_VERSION_BYTE_V1 = 0x01;

// Ngày 28 A2: giới hạn transaction sao lưu. Mặc định Prisma
// (maxWait 2s, timeout 5s) không đủ khi DB chậm hoặc dữ liệu lớn
// — khôi phục chạy 40–50 truy vấn nối tiếp trong một transaction.
export const BACKUP_TRANSACTION_OPTIONS = {
  maxWait: 15_000,
  timeout: 60_000,
  isolationLevel: "RepeatableRead",
} as const;

// Ngày 28 A4: đánh thức DB bằng truy vấn nhẹ có thử lại (tối đa
// 3 lần) trước khi sao lưu — DB có thể đang ngủ lúc cron 02:00
// chạy. Ném lỗi rõ ràng nếu cả 3 lần đều thất bại.
export const BACKUP_WAKE_MAX_ATTEMPTS = 3;
export async function wakeDatabase(
  client: Pick<PrismaClient, "$queryRaw">,
  attempts: number = BACKUP_WAKE_MAX_ATTEMPTS,
): Promise<void> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await client.$queryRaw`SELECT 1 AS x`;
      return;
    } catch (error) {
      lastError = error;
      if (attempt < attempts) {
        await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
      }
    }
  }
  throw new Error(
    `backup: không đánh thức được DB sau ${attempts} lần thử: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`,
  );
}

// Thứ tự cha-trước-con-sau (để phần B khôi phục đúng thứ tự khóa
// ngoại, kể cả danh mục cha–con và ImportRow → Product/Batch).
export const EXPORTED_MODELS = [
  "SiteSetting",
  "ShippingZone",
  "Category",
  "Page",
  "NewsArticle",
  "SettingsAudit",
  "AdminTwoFactor",
  "ImportBatch",
  "ImportMapping",
  "Product",
  "ImportRow",
  "Cart",
  "CartItem",
  "Order",
  "OrderItem",
  "OrderEvent",
  "EmailOutbox",
  // Ngày 57 B: mã giảm giá — Voucher độc lập; VoucherRedemption
  // tham chiếu cả Voucher lẫn Order nên phải đứng sau cả hai.
  "Voucher",
  "VoucherRedemption",
] as const;

export const EXCLUDED_MODELS = [
  "AdminSession",
  "AdminPendingSession",
  "AdminLoginAttempt",
  "RateLimitEvent",
] as const;

export type ExportedModelName = (typeof EXPORTED_MODELS)[number];

// Khóa chính từng bảng (để sắp xếp ổn định; mặc định "id").
const MODEL_PRIMARY_KEY: Record<string, string> = {
  SiteSetting: "key",
  ImportMapping: "sourceName",
};

const GCM_IV_BYTES = 12;
const GCM_TAG_BYTES = 16;
const MAGIC = Buffer.from("HFBK", "ascii");

export type BackupHeader = {
  formatVersion: typeof BACKUP_FORMAT_VERSION;
  createdAt: string;
  migration: string;
  models: ExportedModelName[];
  rowCounts: Record<string, number>;
  contentSha256: string;
  // Ngày 28 C3: commit git lúc tạo bản sao lưu
  // (VERCEL_GIT_COMMIT_SHA, trống nếu không có — vd chạy local).
  commit: string;
};

export type BackupTables = Record<string, Record<string, unknown>[]>;

export type BackupResult = {
  buffer: Buffer;
  header: BackupHeader;
  byteSize: number;
  fileName: string;
};

export type DecryptedBackup = {
  header: BackupHeader;
  tables: BackupTables;
  // Ngày 28 C2: true khi header được GCM xác thực (v2), false
  // với tệp v1 (header không nằm trong AAD — vẫn đọc được nhưng
  // không tin được header).
  headerAuthenticated: boolean;
};

// Giải mã base64 "nghiêm": chuỗi phải mã hóa lại đúng chính nó
// (theo mẫu getTotpEncryptionKey ở src/lib/admin/totp-crypto.ts).
function decodeBase64Strict(raw: string): Buffer | null {
  const compact = raw.replace(/[\r\n\s]/g, "");
  if (compact === "") return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) return null;
  let decoded: Buffer;
  try {
    decoded = Buffer.from(compact, "base64");
  } catch {
    return null;
  }
  if (decoded.toString("base64") !== compact) return null;
  return decoded;
}

// Khóa sao lưu 32 byte từ env. Throw lỗi rõ ràng khi:
// thiếu env, sai base64, sai độ dài, không xác minh được khóa AUTH,
// hoặc trùng khóa AUTH (so theo byte đã giải mã, timing-safe).
export function getBackupKey(env: Record<string, string | undefined> = process.env): Buffer {
  const raw = (env.BACKUP_ENCRYPTION_KEY ?? "").trim();
  if (raw === "") {
    throw new Error(
      "backup: thiếu BACKUP_ENCRYPTION_KEY — đặt bằng `openssl rand -base64 32`, phải khác AUTH_ENCRYPTION_KEY",
    );
  }
  const key = decodeBase64Strict(raw);
  if (key === null) {
    throw new Error("backup: BACKUP_ENCRYPTION_KEY không phải base64 hợp lệ");
  }
  if (key.length !== 32) {
    throw new Error("backup: BACKUP_ENCRYPTION_KEY phải đúng 32 byte sau giải mã base64");
  }
  const authRaw = (env.AUTH_ENCRYPTION_KEY ?? "").trim();
  const authKey = authRaw === "" ? null : decodeBase64Strict(authRaw);
  if (authKey === null || authKey.length !== 32) {
    throw new Error(
      "backup: không xác minh được BACKUP_ENCRYPTION_KEY khác AUTH_ENCRYPTION_KEY (thiếu hoặc sai AUTH_ENCRYPTION_KEY)",
    );
  }
  if (timingSafeEqual(key, authKey)) {
    throw new Error(
      "backup: BACKUP_ENCRYPTION_KEY trùng AUTH_ENCRYPTION_KEY — hai khóa phải khác nhau",
    );
  }
  return key;
}

// Tuần tự hóa một giá trị DB thành JSON thuần (xem docstring đầu
// file). undefined không xuất hiện từ Prisma; gặp thì coi là null.
export function serializeValue(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "bigint") return value.toString();
  if (Buffer.isBuffer(value)) return value.toString("base64");
  if (value instanceof Uint8Array) return Buffer.from(value).toString("base64");
  if (value instanceof Prisma.Decimal) return value.toString();
  if (Array.isArray(value)) return value.map((v) => serializeValue(v));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = serializeValue(v);
    }
    return out;
  }
  return value;
}

export function serializeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) out[k] = serializeValue(v);
  return out;
}

function buildJsonl(tables: BackupTables): string {
  const lines: string[] = [];
  for (const model of EXPORTED_MODELS) {
    for (const row of tables[model] ?? []) {
      lines.push(JSON.stringify({ model, row: serializeRow(row) }));
    }
  }
  return lines.length === 0 ? "" : lines.join("\n") + "\n";
}

function backupFileName(
  createdAt: Date,
  counts: { orders: number; products: number },
): string {
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  const stamp =
    `${createdAt.getUTCFullYear()}${p(createdAt.getUTCMonth() + 1)}${p(createdAt.getUTCDate())}` +
    `-${p(createdAt.getUTCHours())}${p(createdAt.getUTCMinutes())}${p(createdAt.getUTCSeconds())}`;
  return `backup-${stamp}-o${counts.orders}-p${counts.products}-${randomBytes(16).toString("hex")}.bin`;
}

// Mã hóa các bảng (đã tuần tự hóa xong) thành tệp sao lưu.
// Thuần, không chạm DB — createBackup() lấy dữ liệu rồi gọi hàm này.
export function encryptBackupPayload(tables: BackupTables, migration: string): BackupResult {
  const key = getBackupKey();
  const createdAt = new Date();
  const rowCounts: Record<string, number> = {};
  for (const model of EXPORTED_MODELS) rowCounts[model] = (tables[model] ?? []).length;
  const jsonl = buildJsonl(tables);
  const header: BackupHeader = {
    formatVersion: BACKUP_FORMAT_VERSION,
    createdAt: createdAt.toISOString(),
    migration,
    models: [...EXPORTED_MODELS],
    rowCounts,
    contentSha256: createHash("sha256").update(jsonl, "utf8").digest("hex"),
    // Ngày 28 C3: commit git lúc tạo (trống khi chạy local).
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? "",
  };
  const headerJson = Buffer.from(JSON.stringify(header), "utf8");
  const iv = randomBytes(GCM_IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  // Ngày 28 C1: xác thực header bằng AAD trên đúng các byte
  // magic + version + headerLen + header (dạng nhị phân).
  const headerLen = Buffer.alloc(4);
  headerLen.writeUInt32BE(headerJson.length, 0);
  cipher.setAAD(
    Buffer.concat([MAGIC, Buffer.from([BACKUP_FORMAT_VERSION_BYTE]), headerLen, headerJson]),
  );
  const ciphertext = Buffer.concat([
    // mtime=0 để cùng nội dung cho cùng JSONL (xác định được);
    // @types/node 22.20.5 chưa khai mtime trong ZlibOptions nhưng
    // Node runtime hỗ trợ (xem zlib gzip docs).
    cipher.update(gzipSync(jsonl, { level: 9, mtime: 0 } as ZlibOptions)),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  if (tag.length !== GCM_TAG_BYTES) throw new Error("backup: tag GCM sai độ dài");
  const buffer = Buffer.concat([
    MAGIC,
    Buffer.from([BACKUP_FORMAT_VERSION_BYTE]),
    headerLen,
    headerJson,
    iv,
    tag,
    ciphertext,
  ]);
  return {
    buffer,
    header,
    byteSize: buffer.length,
    fileName: backupFileName(createdAt, {
      orders: rowCounts.Order ?? 0,
      products: rowCounts.Product ?? 0,
    }),
  };
}

// Giải mã + xác thực toàn vẹn một tệp sao lưu. Throw khi: sai
// magic/phiên bản, header hỏng, sai khóa, dữ liệu bị sửa (GCM tag),
// tệp cụt, JSONL hỏng, hoặc số hàng giải ra không khớp header.
// Ngày 28 C: v2 xác thực cả header bằng AAD — sửa bất kỳ trường
// header nào cũng làm giải mã thất bại. Tệp v1 vẫn đọc được
// (không AAD) nhưng header không được xác thực: in cảnh báo và
// trả headerAuthenticated=false.
export function decryptBackup(buffer: Buffer): DecryptedBackup {
  const key = getBackupKey();
  const minLen = MAGIC.length + 1 + 4 + GCM_IV_BYTES + GCM_TAG_BYTES;
  if (buffer.length < minLen) throw new Error("backup: tệp sao lưu quá ngắn hoặc bị cắt cụt");
  if (!buffer.subarray(0, MAGIC.length).equals(MAGIC)) {
    throw new Error("backup: tệp không phải bản sao lưu (sai magic)");
  }
  const versionByte = buffer[MAGIC.length];
  const isV2 = versionByte === BACKUP_FORMAT_VERSION_BYTE;
  const isV1 = versionByte === BACKUP_FORMAT_VERSION_BYTE_V1;
  if (!isV1 && !isV2) {
    throw new Error(`backup: phiên bản định dạng không hỗ trợ (byte: ${versionByte})`);
  }
  const headerLen = buffer.readUInt32BE(MAGIC.length + 1);
  const headerStart = MAGIC.length + 1 + 4;
  const ivStart = headerStart + headerLen;
  if (headerLen === 0 || ivStart + GCM_IV_BYTES + GCM_TAG_BYTES > buffer.length) {
    throw new Error("backup: tệp sao lưu bị cắt cụt (header/IV/tag không đủ)");
  }
  let header: BackupHeader;
  try {
    header = JSON.parse(buffer.subarray(headerStart, ivStart).toString("utf8")) as BackupHeader;
  } catch {
    throw new Error("backup: header JSON hỏng");
  }
  // formatVersion trong header phải khớp byte phiên bản — lệch là
  // header đã bị sửa (v2 thì AAD cũng bắt, nhưng kiểm sớm cho rõ).
  const expectedFormatVersion = isV2 ? BACKUP_FORMAT_VERSION : "1";
  if (header.formatVersion !== expectedFormatVersion) {
    throw new Error(
      `backup: phiên bản định dạng không hỗ trợ (${String(header.formatVersion)})`,
    );
  }
  // Tệp v1 không có trường commit — chuẩn hóa về "" để kiểu
  // BackupHeader luôn đủ trường.
  if (isV1) {
    header.commit = header.commit ?? "";
    console.warn("[backup] cảnh báo: header của bản v1 không được xác thực");
  }
  const iv = buffer.subarray(ivStart, ivStart + GCM_IV_BYTES);
  const tag = buffer.subarray(ivStart + GCM_IV_BYTES, ivStart + GCM_IV_BYTES + GCM_TAG_BYTES);
  const ciphertext = buffer.subarray(ivStart + GCM_IV_BYTES + GCM_TAG_BYTES);
  let jsonl: string;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    if (isV2) {
      // AAD phải đúng các byte đã mã hóa: magic + version +
      // headerLen + header (dạng nhị phân, lấy nguyên từ tệp).
      decipher.setAAD(
        Buffer.concat([
          MAGIC,
          Buffer.from([versionByte]),
          buffer.subarray(MAGIC.length + 1, headerStart),
          buffer.subarray(headerStart, ivStart),
        ]),
      );
    }
    const gzipped = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    jsonl = gunzipSync(gzipped).toString("utf8");
  } catch {
    throw new Error("backup: giải mã thất bại (sai khóa, tệp bị sửa hoặc bị cắt cụt)");
  }
  const actualSha = createHash("sha256").update(jsonl, "utf8").digest("hex");
  if (actualSha !== header.contentSha256) {
    throw new Error("backup: nội dung không khớp checksum trong header");
  }
  const tables: BackupTables = {};
  for (const model of EXPORTED_MODELS) tables[model] = [];
  if (jsonl !== "") {
    for (const line of jsonl.split("\n")) {
      if (line === "") continue;
      let parsed: { model?: unknown; row?: unknown };
      try {
        parsed = JSON.parse(line) as { model?: unknown; row?: unknown };
      } catch {
        throw new Error("backup: dòng JSONL hỏng");
      }
      if (typeof parsed.model !== "string" || !(parsed.model in tables)) {
        throw new Error("backup: dòng JSONL chứa bảng không hợp lệ");
      }
      if (typeof parsed.row !== "object" || parsed.row === null || Array.isArray(parsed.row)) {
        throw new Error("backup: dòng JSONL chứa hàng không hợp lệ");
      }
      tables[parsed.model].push(parsed.row as Record<string, unknown>);
    }
  }
  for (const model of EXPORTED_MODELS) {
    if (tables[model].length !== (header.rowCounts?.[model] ?? -1)) {
      throw new Error(`backup: số hàng bảng ${model} không khớp header`);
    }
  }
  return { header, tables, headerAuthenticated: isV2 };
}

type Delegate = {
  findMany: (args: { orderBy: Record<string, "asc"> }) => Promise<Record<string, unknown>[]>;
};

// Đọc toàn bộ dữ liệu trong MỘT transaction RepeatableRead rồi mã
// hóa thành tệp sao lưu. Không bao giờ ghi bản rõ ra đĩa/log.
// client mặc định là PrismaClient dùng chung (src/lib/db.ts).
export async function createBackup(client: PrismaClient = db): Promise<BackupResult> {
  // Validate khóa TRƯỚC khi chạm DB: khóa sai thì không làm gì cả.
  getBackupKey();
  // Ngày 28 A4: đánh thức DB trước khi sao lưu (thử lại tối đa 3 lần).
  await wakeDatabase(client);
  const { tables, migration } = await client.$transaction(
    async (tx) => {
      const mig = await tx.$queryRaw<{ migration_name: string }[]>(
        Prisma.sql`SELECT migration_name FROM _prisma_migrations ORDER BY started_at DESC, migration_name DESC LIMIT 1`,
      );
      if (mig.length === 0) {
        throw new Error("backup: chưa có migration nào được áp dụng");
      }
      const tables: BackupTables = {};
      const delegates = tx as unknown as Record<string, Delegate>;
      for (const model of EXPORTED_MODELS) {
        const delegateName = model.charAt(0).toLowerCase() + model.slice(1);
        const pk = MODEL_PRIMARY_KEY[model] ?? "id";
        tables[model] = await delegates[delegateName].findMany({
          orderBy: { [pk]: "asc" },
        });
      }
      return { tables, migration: mig[0].migration_name };
    },
    BACKUP_TRANSACTION_OPTIONS,
  );
  return encryptBackupPayload(tables, migration);
}
