// Khôi phục bản sao lưu (Ngày 27 Phần B) — đọc tệp do Phần A tạo
// (envelope "HFBK", xem docstring đầu src/lib/backup/index.ts) và
// ghi lại vào DB ĐÃ MIGRATE và TRỐNG, trong MỘT transaction.
//
// Quy tắc an toàn:
//   - Mặc định DRY-RUN: chỉ giải mã + đọc số liệu, KHÔNG ghi gì.
//   - --confirm: chỉ ghi khi MỌI bảng trong EXPORTED_MODELS đều
//     trống. Bảng nào có dữ liệu thì TỪ CHỐI toàn bộ, liệt kê rõ
//     từng bảng + số hàng, không trộn lặng, không xóa dữ liệu có
//     sẵn. Ngoại lệ duy nhất (Ngày 28 D1): --clear-migration-rows
//     dọn trong cùng transaction ĐÚNG các hàng do migration chèn
//     (xem MIGRATION_INSERTED_ROWS), in ra trước khi xóa; còn hàng
//     nào khác thì vẫn từ chối. Không có cờ --force.
//   - Giữ nguyên ID và thời gian (createdAt/updatedAt...), đặt lại
//     sequence Postgres của mọi bảng có id autoincrement về max(id)
//     sau khi chèn, đúng thứ tự khóa ngoại theo EXPORTED_MODELS,
//     kể cả danh mục cha–con (Category tự tham chiếu parentId:
//     sắp xếp topo theo parentId, cha trước con sau).
//   - Từ chối khi: sai khóa, tệp bị sửa/cụt, phiên bản lạ,
//     migration không khớp migration mới nhất đã áp dụng trong DB
//     đích (đọc _prisma_migrations). Mọi lỗi đều throw với thông
//     báo tiếng Việt rõ ràng; lỗi trong lúc ghi → rollback toàn bộ.

import { Prisma, type PrismaClient } from "@prisma/client";
import {
  EXPORTED_MODELS,
  decryptBackup,
  serializeValue,
  type BackupHeader,
  type BackupTables,
  type DecryptedBackup,
  type ExportedModelName,
} from "./index";

// Tên bảng thật trong Postgres (@@map) + kiểu trường, lấy từ DMMF
// để không phải hard-code theo schema.
const DMMF_MODELS = new Map(
  Prisma.dmmf.datamodel.models.map((m) => [m.name, m]),
);

export function tableNameFor(model: string): string {
  return DMMF_MODELS.get(model)?.dbName ?? model;
}

// Chuyển một hàng đã giải mã (JSON thuần: Date → ISO string,
// Decimal/BigInt → string, Bytes → base64) về lại kiểu Prisma
// để createMany nhận. Dựa vào kiểu trường trong DMMF.
export function deserializeRow(
  model: string,
  row: Record<string, unknown>,
): Record<string, unknown> {
  const fields = new Map(
    (DMMF_MODELS.get(model)?.fields ?? []).map((f) => [f.name, f]),
  );
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (value === null || value === undefined) {
      // Fixup Ngày 28 R2: null trần đưa vào createMany ở cột Json?
      // Prisma ghi thành JSON null, KHÔNG phải SQL NULL (kiểm bằng
      // SQL IS NULL mới thấy — Prisma client đọc cả hai về đều thành
      // JS null). Cột Json? mà null thì phải dùng Prisma.DbNull để
      // giữ đúng SQL NULL (vd ImportRow.payload đã dọn). Ngày 29 E:
      // cột Json BẮT BUỘC (ImportMapping.mappingJson) thì ngược lại
      // — DbNull là SQL NULL, vi phạm NOT NULL khi khôi phục; phải
      // dùng Prisma.JsonNull để giữ JSON null. Các cột khác null
      // trần vẫn đúng (String?/Int?/DateTime? → SQL NULL).
      const field = fields.get(key);
      if (field?.type === "Json") {
        out[key] = field.isRequired ? Prisma.JsonNull : Prisma.DbNull;
        continue;
      }
      out[key] = null;
      continue;
    }
    const field = fields.get(key);
    if (!field || field.kind !== "scalar") {
      out[key] = value;
      continue;
    }
    if (field.type === "DateTime" && typeof value === "string") {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        throw new Error(`backup: giá trị ngày không hợp lệ ở ${model}.${key} (${value})`);
      }
      out[key] = date;
    } else if (field.type === "Decimal" && typeof value === "string") {
      out[key] = new Prisma.Decimal(value);
    } else if (field.type === "BigInt" && typeof value === "string") {
      out[key] = BigInt(value);
    } else if (field.type === "Bytes" && typeof value === "string") {
      out[key] = Buffer.from(value, "base64");
    } else {
      out[key] = value;
    }
  }
  return out;
}

// Sắp xếp danh mục theo topo parentId (cha trước con sau). Cây chỉ
// một cấp theo schema, nhưng sắp xếp topo chung để an toàn nếu sau
// này sâu hơn; phát hiện chu trình thì từ chối.
export function topoSortCategories(
  rows: Record<string, unknown>[],
): Record<string, unknown>[] {
  const byId = new Map<number, Record<string, unknown>>();
  for (const row of rows) byId.set(row.id as number, row);
  const sorted: Record<string, unknown>[] = [];
  const visiting = new Set<number>();
  const done = new Set<number>();
  const visit = (id: number): void => {
    if (done.has(id)) return;
    if (visiting.has(id)) {
      throw new Error("backup: danh mục có chu trình parentId, không khôi phục được");
    }
    const row = byId.get(id);
    if (!row) return;
    visiting.add(id);
    const parentId = row.parentId as number | null;
    if (parentId !== null && parentId !== undefined && byId.has(parentId)) {
      visit(parentId);
    }
    visiting.delete(id);
    done.add(id);
    sorted.push(row);
  };
  for (const row of rows) visit(row.id as number);
  return sorted;
}

// Migration mới nhất đã áp dụng trong DB đích (theo started_at).
export async function getLatestAppliedMigration(
  client: PrismaClient,
): Promise<string | null> {
  const rows = await client.$queryRaw<{ migration_name: string }[]>(
    Prisma.sql`SELECT migration_name FROM _prisma_migrations ORDER BY started_at DESC, migration_name DESC LIMIT 1`,
  );
  return rows.length === 0 ? null : rows[0].migration_name;
}

export async function countExportedTables(
  client: PrismaClient,
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  const delegates = client as unknown as Record<string, { count: () => Promise<number> }>;
  for (const model of EXPORTED_MODELS) {
    const delegate = model.charAt(0).toLowerCase() + model.slice(1);
    counts[model] = await delegates[delegate].count();
  }
  return counts;
}

export type RestoreResult = {
  header: BackupHeader;
  dryRun: boolean;
  // Số hàng sẽ ghi (dry-run) hoặc đã ghi (confirm), theo header.
  counts: Record<string, number>;
  // Số hàng đếm lại sau khi ghi (chỉ khi --confirm).
  verifiedCounts?: Record<string, number>;
  nonEmptyTables?: Array<{ model: string; count: number }>;
  // Ngày 28 D1: các hàng do migration chèn đã dọn (confirm) hoặc
  // sẽ dọn (dry-run) khi dùng --clear-migration-rows.
  clearedMigrationRows?: ClearedMigrationRow[];
  // Ngày 28 C2: true khi header của tệp được GCM xác thực (v2),
  // false với tệp v1 (đọc được nhưng header không xác thực).
  headerAuthenticated: boolean;
};

// Ngày 28 D1 — các hàng do migration chèn sẵn trên DB vừa
// `migrate deploy` (chưa seed). Danh sách này PHẢI khớp test canh
// D2 (DB mới migrate chỉ có đúng các hàng này) — migration nào
// chèn thêm hàng thì cập nhật CẢ HAI chỗ, không sửa một nơi.
// Hiện chỉ có 1 trang `chinh-sach-bao-mat` (migration
// 20261206082924_voucher_redemption_refund).
export type MigrationInsertedRow = {
  model: ExportedModelName;
  /** Khóa duy nhất để nhận diện hàng (vd slug của Page). */
  where: Record<string, unknown>;
  label: string;
};
export const MIGRATION_INSERTED_ROWS: MigrationInsertedRow[] = [
  { model: "Page", where: { slug: "chinh-sach-bao-mat" }, label: "Page slug=chinh-sach-bao-mat" },
];

export type ClearedMigrationRow = { model: string; id: number; label: string };

// Tìm các hàng migration đã biết đang có trong DB đích (theo
// khóa duy nhất trong MIGRATION_INSERTED_ROWS).
export async function findMigrationRows(
  client: PrismaClient,
): Promise<ClearedMigrationRow[]> {
  const found: ClearedMigrationRow[] = [];
  const delegates = client as unknown as Record<
    string,
    { findMany: (args: { where: Record<string, unknown>; select: { id: true } }) => Promise<{ id: number }[]> }
  >;
  for (const known of MIGRATION_INSERTED_ROWS) {
    const delegate = known.model.charAt(0).toLowerCase() + known.model.slice(1);
    const rows = await delegates[delegate].findMany({
      where: known.where,
      select: { id: true },
    });
    for (const row of rows) {
      found.push({ model: known.model, id: row.id, label: known.label });
    }
  }
  return found;
}

// Kiểm tra DB đích chỉ chứa đúng các hàng migration đã biết (không
// có hàng nào khác). Trả về các hàng sẽ dọn; có hàng lạ thì throw
// với thông báo từ chối như cũ (không xóa gì).
function assertOnlyMigrationRows(
  nonEmpty: Array<{ model: string; count: number }>,
  found: ClearedMigrationRow[],
): void {
  const foundByModel = new Map<string, number>();
  for (const row of found) {
    foundByModel.set(row.model, (foundByModel.get(row.model) ?? 0) + 1);
  }
  const extra = nonEmpty.filter(
    (t) => (foundByModel.get(t.model) ?? 0) !== t.count,
  );
  if (extra.length > 0) {
    const detail = extra
      .map(
        (t) =>
          `${t.model} (${t.count} hàng, chỉ ${foundByModel.get(t.model) ?? 0} hàng do migration chèn)`,
      )
      .join(", ");
    throw new Error(
      `backup: từ chối khôi phục — DB đích không trống, đã có dữ liệu ở: ${detail}. Khôi phục chỉ ghi vào DB trống; không trộn dữ liệu và không xóa dữ liệu có sẵn (dùng --clear-migration-rows chỉ dọn đúng hàng do migration chèn).`,
    );
  }
}

// Ngày 28 A2: giới hạn transaction khôi phục — chạy 40–50 truy
// vấn nối tiếp (chèn + đặt lại sequence + đếm lại) nên cần timeout
// dài hơn sao lưu nhiều. Mặc định Prisma (maxWait 2s, timeout 5s)
// làm khôi phục chết giữa chừng khi DB chậm.
export const RESTORE_TRANSACTION_OPTIONS = {
  maxWait: 30_000,
  timeout: 300_000,
} as const;

// Ngày 28 A5: chèn theo lô để transaction khôi phục không giữ
// một câu lệnh chèn quá lớn khi bảng có hàng nghìn hàng.
export const RESTORE_BATCH_SIZE = 500;

// Giải mã + kiểm tra điều kiện khôi phục. Khi dryRun=true thì chỉ
// đọc (giải mã, migration, đếm bảng), KHÔNG ghi gì vào DB.
// Khi dryRun=false thì ghi trong MỘT transaction: lỗi bất kỳ →
// rollback toàn bộ, DB giữ nguyên.
// clearMigrationRows (Ngày 28 D1): khi --confirm, dọn TRONG CÙNG
// transaction đúng các hàng do migration chèn (xem
// MIGRATION_INSERTED_ROWS), in ra trước khi xóa; còn bất kỳ hàng
// nào khác thì vẫn từ chối như cũ. Dry-run + cờ: chỉ báo hàng sẽ
// dọn, không xóa, không từ chối.
export async function restoreBackup(
  client: PrismaClient,
  buffer: Buffer,
  opts: { dryRun?: boolean; clearMigrationRows?: boolean } = {},
): Promise<RestoreResult> {
  const dryRun = opts.dryRun ?? true;
  const clearMigrationRows = opts.clearMigrationRows ?? false;
  const { header, tables, headerAuthenticated }: DecryptedBackup = decryptBackup(buffer);

  // 1. Migration phải khớp migration mới nhất đã áp dụng ở DB đích.
  const latest = await getLatestAppliedMigration(client);
  if (latest === null) {
    throw new Error(
      "backup: DB đích chưa áp dụng migration nào — chạy `prisma migrate deploy` trước khi khôi phục",
    );
  }
  if (header.migration !== latest) {
    throw new Error(
      `backup: migration không khớp — bản sao lưu từ migration ${header.migration}, DB đích đang ở ${latest}. Chỉ khôi phục vào DB đã migrate đúng phiên bản này.`,
    );
  }

  // 2. Đếm dữ liệu hiện có ở DB đích.
  const existing = await countExportedTables(client);
  const nonEmpty = EXPORTED_MODELS.filter((m) => existing[m] > 0).map((m) => ({
    model: m,
    count: existing[m],
  }));

  if (dryRun) {
    const clearedMigrationRows = clearMigrationRows
      ? await findMigrationRows(client)
      : undefined;
    return {
      header,
      dryRun: true,
      counts: { ...header.rowCounts },
      nonEmptyTables: nonEmpty,
      headerAuthenticated,
      ...(clearedMigrationRows !== undefined ? { clearedMigrationRows } : {}),
    };
  }

  // 3. --confirm: DB đích phải TRỐNG hoàn toàn (kể cả hàng do
  // migration/seed chèn sẵn). Có dữ liệu thì từ chối toàn bộ.
  // Ngày 28 D1: với --clear-migration-rows, chỉ dọn đúng các hàng
  // do migration chèn; còn hàng nào khác thì vẫn từ chối.
  let toClear: ClearedMigrationRow[] = [];
  if (nonEmpty.length > 0) {
    if (!clearMigrationRows) {
      const detail = nonEmpty.map((t) => `${t.model} (${t.count} hàng)`).join(", ");
      throw new Error(
        `backup: từ chối khôi phục — DB đích không trống, đã có dữ liệu ở: ${detail}. Khôi phục chỉ ghi vào DB trống; không trộn dữ liệu và không xóa dữ liệu có sẵn.`,
      );
    }
    toClear = await findMigrationRows(client);
    assertOnlyMigrationRows(nonEmpty, toClear);
    console.log(
      `[backup:restore] Sẽ dọn ${toClear.length} hàng do migration chèn trước khi khôi phục:`,
    );
    for (const row of toClear) {
      console.log(`  - ${row.label} (id=${row.id})`);
    }
  }

  // 4. Ghi trong MỘT transaction: dọn hàng migration (nếu có) rồi
  // chèn theo EXPORTED_MODELS (cha-trước-con-sau), Category topo
  // theo parentId, rồi đặt lại sequence, rồi đếm lại đối chiếu
  // header. Lỗi bất kỳ → rollback toàn bộ, kể cả phần dọn.
  const verifiedCounts = await client.$transaction(async (tx) => {
    const delegates = tx as unknown as Record<
      string,
      {
        createMany: (args: { data: Record<string, unknown>[] }) => Promise<unknown>;
        deleteMany: (args: { where: { id: number } }) => Promise<unknown>;
      }
    >;
    for (const row of toClear) {
      const delegate = row.model.charAt(0).toLowerCase() + row.model.slice(1);
      await delegates[delegate].deleteMany({ where: { id: row.id } });
    }
    for (const model of EXPORTED_MODELS) {
      const rows = tables[model] ?? [];
      if (rows.length === 0) continue;
      const data = rows.map((row) => deserializeRow(model, row));
      const ordered = model === "Category" ? topoSortCategories(data) : data;
      // Ngày 28 A5: chèn theo lô 500 hàng (giữ đúng thứ tự đã sắp).
      for (let offset = 0; offset < ordered.length; offset += RESTORE_BATCH_SIZE) {
        await delegates[model.charAt(0).toLowerCase() + model.slice(1)].createMany({
          data: ordered.slice(offset, offset + RESTORE_BATCH_SIZE),
        });
      }
    }
    // Đặt lại sequence Postgres của mọi bảng có id autoincrement
    // về max(id) sau khi chèn (rỗng → 1, chưa gọi → hàng mới lấy 1).
    for (const model of EXPORTED_MODELS) {
      const dmmfModel = DMMF_MODELS.get(model);
      const idField = dmmfModel?.fields.find((f) => f.isId);
      const isSerial =
        idField?.type === "Int" &&
        typeof idField.default === "object" &&
        idField.default !== null &&
        (idField.default as { name?: string }).name === "autoincrement";
      if (!isSerial) continue;
      const table = tableNameFor(model);
      // Tên bảng/sequence lấy từ DMMF của chính repo (không phải
      // dữ liệu người dùng) nên dùng Prisma.raw cho định danh.
      await tx.$queryRaw(
        Prisma.sql`SELECT setval(pg_get_serial_sequence(${Prisma.raw(`'${table}'`)}, 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM ${Prisma.raw(`"${table}"`)}`,
      );
    }
    // Đếm lại từng bảng đối chiếu header — lệch thì throw để
    // rollback toàn bộ.
    const after: Record<string, number> = {};
    const countDelegates = tx as unknown as Record<string, { count: () => Promise<number> }>;
    for (const model of EXPORTED_MODELS) {
      const delegate = model.charAt(0).toLowerCase() + model.slice(1);
      after[model] = await countDelegates[delegate].count();
      if (after[model] !== header.rowCounts[model]) {
        throw new Error(
          `backup: số hàng bảng ${model} sau khôi phục (${after[model]}) khác header (${header.rowCounts[model]}) — đã rollback toàn bộ`,
        );
      }
    }
    return after;
  }, RESTORE_TRANSACTION_OPTIONS);

  return {
    header,
    dryRun: false,
    counts: { ...header.rowCounts },
    verifiedCounts,
    headerAuthenticated,
    ...(toClear.length > 0 ? { clearedMigrationRows: toClear } : {}),
  };
}

// Tiện ích cho script so sánh diễn tập: tuần tự hóa một hàng DB
// thành JSON ổn định (dùng chung serializeValue của Phần A).
export function stableRowJson(row: Record<string, unknown>): string {
  return JSON.stringify(serializeValue(row));
}

export type { BackupTables, ExportedModelName };
