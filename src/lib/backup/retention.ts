// Giữ bản sao lưu + chặn xóa khi dữ liệu giảm mạnh (Ngày 29 A, B).
//
// Toàn bộ logic chọn/xóa là HÀM THUẦN (không chạm DB hay Blob) để
// test mô phỏng được; cron chỉ gọi với danh sách Blob thật
// (xem uploadBackupToBlob trong blob.ts).
//
// Luật giữ (A):
//   - Số đơn/SP ghi TRONG TÊN TỆP: backup-<stamp>-o<đơn>-p<sp>-<32 hex>.bin
//     (mốc so sánh phải nằm ở Blob — DB bị xóa là mất luôn mốc).
//   - Mốc = giá trị LỚN NHẤT từng chỉ số trong các bản đang có
//     (không chỉ bản liền trước — nếu không, hôm sau bản thấp thành
//     mốc và bản tốt bị xóa). Tên cũ không có số thì bỏ qua khi tính
//     mốc, nhưng vẫn theo luật giữ.
//   - Giữ lại (không xóa bất kỳ bản nào) khi đơn HOẶC sản phẩm của
//     bản mới dưới 50% mốc (mốc từ 10 trở lên), hoặc về 0 khi mốc
//     lớn hơn 0. Ngưỡng 10 để shop còn ít dữ liệu không báo giả.
//   - Bản mới vẫn tải lên và tính là thành công.
//   - Ngày 30 A: sau khi admin xác nhận, mốc = max(số đã xác
//     nhận, các bản tải lên sau lúc xác nhận). Không có số đã xác
//     nhận (bản ghi thiếu/hỏng/định dạng cũ) thì mốc tính từ mọi
//     bản — quay về giữ (phía an toàn).
// Luật giữ theo tuần (B):
//   - Giữ 14 bản mới nhất như cũ, cộng bản mới nhất của mỗi tuần cho
//     8 tuần gần nhất NẰM HOÀN TOÀN NGOÀI 14 bản đó (tuần ISO, tính
//     theo giờ VN). Tối đa 22 bản. Tuần đã có bản trong 14 mới nhất
//     thì không giữ thêm bản tuần đó (tuần đó đã được phủ).
//   - Hàm chọn bản xóa dùng chung cho A và B.

export const BACKUP_RETENTION_KEEP_LATEST = 14;
export const BACKUP_RETENTION_WEEKLY_COUNT = 8;
export const BACKUP_RETENTION_MAX_TOTAL =
  BACKUP_RETENTION_KEEP_LATEST + BACKUP_RETENTION_WEEKLY_COUNT;
// Mốc dưới ngưỡng này không báo giảm (trừ về 0) — shop còn ít dữ
// liệu thì một lần dọn mẫu cũng đủ dưới 50%.
export const BACKUP_DROP_MIN_BASELINE = 10;
export const BACKUP_DROP_RATIO = 0.5;

export type BackupCounts = { orders: number; products: number };
export type RetentionBlob = { url: string; uploadedAt: Date };

// Parse số đơn/SP từ tên tệp mới. Tên cũ (không có -o/-p-) → null.
export function parseBackupFileCounts(fileName: string): BackupCounts | null {
  const m = /-o(\d+)-p(\d+)-[0-9a-f]{32}\.bin$/.exec(fileName);
  if (!m) return null;
  return { orders: Number(m[1]), products: Number(m[2]) };
}

// Lấy tên tệp từ URL Blob (đường dẫn) rồi parse số liệu.
export function backupCountsFromUrl(url: string): BackupCounts | null {
  let path = url;
  try {
    path = new URL(url).pathname;
  } catch {
    // Không phải URL tuyệt đối — coi toàn bộ chuỗi là đường dẫn.
  }
  const fileName = path.split("/").pop() ?? "";
  return parseBackupFileCounts(fileName);
}

// Mốc = max từng chỉ số trong các bản đang có. sinceMs (nếu có):
// chỉ tính bản tải lên từ thời điểm đó trở đi (sau khi admin xác
// nhận số liệu giảm là đúng — xem backup.countsConfirmedAt).
// Ngày 30 A: confirmedCounts (nếu có) là số đơn/SP admin đã xác
// nhận — mốc sàn: mốc = max(số đã xác nhận, các bản sau at). Không
// có nó, lần sao lưu đầu sau xác nhận tự làm mốc cho mình (chỉ có
// chính bản mới sau at) và lỗ giữ biến mất.
export function computeBaseline(
  entries: RetentionBlob[],
  sinceMs?: number,
  confirmedCounts?: BackupCounts,
): BackupCounts {
  let orders = confirmedCounts?.orders ?? 0;
  let products = confirmedCounts?.products ?? 0;
  for (const entry of entries) {
    if (sinceMs !== undefined && entry.uploadedAt.getTime() < sinceMs) continue;
    const counts = backupCountsFromUrl(entry.url);
    if (!counts) continue;
    orders = Math.max(orders, counts.orders);
    products = Math.max(products, counts.products);
  }
  return { orders, products };
}

// Số mới có giảm mạnh so với mốc không? "Dưới 50%" là nhỏ hơn
// nghiêm ngặt — đúng 50% thì không giữ.
export function isSharpDrop(baseline: BackupCounts, next: BackupCounts): boolean {
  const drops = (base: number, value: number): boolean =>
    (base >= BACKUP_DROP_MIN_BASELINE && value < base * BACKUP_DROP_RATIO) ||
    (base > 0 && value === 0);
  return drops(baseline.orders, next.orders) || drops(baseline.products, next.products);
}

// Tuần ISO theo giờ VN: "YYYY-Www". Giờ VN = UTC+7 nên cộng 7 giờ
// rồi đọc theo UTC. Năm ISO là năm của thứ Năm trong tuần.
export function vnIsoWeekKey(date: Date): string {
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const day = new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()));
  const weekday = (day.getUTCDay() + 6) % 7; // 0 = thứ Hai
  const thursday = new Date(day.getTime() + (3 - weekday) * 86_400_000);
  const isoYear = thursday.getUTCFullYear();
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Weekday = (jan4.getUTCDay() + 6) % 7;
  const firstThursday = new Date(jan4.getTime() + (3 - jan4Weekday) * 86_400_000);
  const week = 1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * 86_400_000));
  return `${isoYear}-W${String(week).padStart(2, "0")}`;
}

export type RetentionDecision = {
  /** URL các bản được xóa (rỗng khi đang giữ). */
  toDelete: string[];
  /** true khi số mới giảm mạnh → không xóa bản nào. */
  held: boolean;
  /** Mốc đã dùng để xét giữ (max từng chỉ số). */
  baseline: BackupCounts;
};

function sortNewestFirst(entries: RetentionBlob[]): RetentionBlob[] {
  return [...entries].sort(
    (a, b) =>
      b.uploadedAt.getTime() - a.uploadedAt.getTime() || b.url.localeCompare(a.url),
  );
}

// Chọn bản xóa (hàm thuần, dùng chung A + B). entries là toàn bộ
// bản đang có TRÊN BLOB (gồm cả bản mới vừa tải — bản mới là mới
// nhất nên không bao giờ lọt vào diện xóa; và mốc max không đổi
// khi tính cả nó vì giữ chỉ kích hoạt khi số mới < 50% mốc).
export function selectBackupsToDelete(
  entries: RetentionBlob[],
  opts: {
    /** Số đơn/SP của bản mới vừa tải (để xét giữ). Thiếu → không xét giữ. */
    newCounts?: BackupCounts;
    /** Chỉ tính mốc từ các bản tải lên từ thời điểm này (ms). */
    confirmedAtMs?: number;
    /** Ngày 30 A: số đơn/SP admin đã xác nhận — mốc sàn. */
    confirmedCounts?: BackupCounts;
    keepLatest?: number;
    weeklyKeep?: number;
  } = {},
): RetentionDecision {
  const keepLatest = opts.keepLatest ?? BACKUP_RETENTION_KEEP_LATEST;
  const weeklyKeep = opts.weeklyKeep ?? BACKUP_RETENTION_WEEKLY_COUNT;
  const baseline = computeBaseline(entries, opts.confirmedAtMs, opts.confirmedCounts);
  const held =
    opts.newCounts !== undefined && isSharpDrop(baseline, opts.newCounts);
  if (held) return { toDelete: [], held: true, baseline };

  const sorted = sortNewestFirst(entries);
  const keep = new Set<string>();
  for (const entry of sorted.slice(0, keepLatest)) keep.add(entry.url);
  // Tuần đã có bản trong 14 mới nhất thì không giữ thêm.
  const weeksInLatest = new Set(
    sorted.slice(0, keepLatest).map((e) => vnIsoWeekKey(e.uploadedAt)),
  );
  const byWeek = new Map<string, RetentionBlob[]>();
  for (const entry of sorted.slice(keepLatest)) {
    const key = vnIsoWeekKey(entry.uploadedAt);
    if (weeksInLatest.has(key)) continue;
    const list = byWeek.get(key);
    if (list) list.push(entry);
    else byWeek.set(key, [entry]);
  }
  // 8 tuần gần nhất (key "YYYY-Www" sắp theo thứ tự từ điển đúng
  // thứ tự thời gian); mỗi tuần giữ bản mới nhất của tuần đó.
  const recentWeeks = [...byWeek.keys()].sort().reverse().slice(0, weeklyKeep);
  for (const key of recentWeeks) {
    const newest = byWeek.get(key)?.[0];
    if (newest) keep.add(newest.url);
  }
  return {
    toDelete: sorted.filter((e) => !keep.has(e.url)).map((e) => e.url),
    held: false,
    baseline,
  };
}
