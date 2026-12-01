// Test cho Ngày 29 A + B — giữ bản sao lưu + chặn xóa khi dữ liệu
// giảm mạnh. Hàm thuần trong src/lib/backup/retention.ts, viết
// test đỏ TRƯỚC khi cài đặt (theo đặc tả: A, B, C viết test đỏ
// trước). Chạy bằng `npm test` (unit, không cần DB).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BACKUP_RETENTION_KEEP_LATEST,
  BACKUP_RETENTION_MAX_TOTAL,
  computeBaseline,
  isSharpDrop,
  parseBackupFileCounts,
  backupCountsFromUrl,
  selectBackupsToDelete,
  vnIsoWeekKey,
  type RetentionBlob,
} from "./retention";

const HEX32 = "a".repeat(32);

function blob(url: string, uploadedAt: string): RetentionBlob {
  return { url, uploadedAt: new Date(uploadedAt) };
}

describe("Ngày 29 A — số đơn/SP trong tên tệp", () => {
  it("parseBackupFileCounts: tên mới -o<đơn>-p<sp>-<32 hex> → đúng số", () => {
    assert.deepEqual(
      parseBackupFileCounts(`backup-20261201-020000-o21-p3-${HEX32}.bin`),
      { orders: 21, products: 3 },
    );
    assert.deepEqual(
      parseBackupFileCounts(`backup-20261201-020000-o0-p0-${HEX32}.bin`),
      { orders: 0, products: 0 },
    );
  });

  it("parseBackupFileCounts: tên cũ không có số → null (bỏ qua khi tính mốc)", () => {
    assert.equal(parseBackupFileCounts(`backup-20261201-020000-${HEX32}.bin`), null);
    assert.equal(parseBackupFileCounts("backup-old-00.bin"), null);
    assert.equal(parseBackupFileCounts("backup-20261201-020000-o21-p3-short.bin"), null);
    assert.equal(parseBackupFileCounts("khong-phai-backup.bin"), null);
  });

  it("backupCountsFromUrl: lấy tên tệp từ URL Blob rồi parse", () => {
    assert.deepEqual(
      backupCountsFromUrl(`https://blob.example/backups/backup-20261201-020000-o5-p7-${HEX32}.bin`),
      { orders: 5, products: 7 },
    );
    assert.equal(
      backupCountsFromUrl("https://blob.example/backups/backup-20261201-020000-abcdef.bin"),
      null,
    );
  });
});

describe("Ngày 29 A — mốc = max từng chỉ số, không chỉ bản liền trước", () => {
  it("computeBaseline: max đơn và max SP riêng (không lấy cùng một bản)", () => {
    const entries = [
      blob(`https://b/backup-20261101-020000-o100-p10-${HEX32}.bin`, "2026-11-01T02:00:00Z"),
      blob(`https://b/backup-20261102-020000-o10-p100-${HEX32}.bin`, "2026-11-02T02:00:00Z"),
      blob(`https://b/backup-20261103-020000-o50-p50-${HEX32}.bin`, "2026-11-03T02:00:00Z"),
    ];
    assert.deepEqual(computeBaseline(entries), { orders: 100, products: 100 });
  });

  it("computeBaseline: bỏ qua tên cũ không có số; rỗng → 0/0", () => {
    const entries = [
      blob("https://b/backup-old-00.bin", "2026-11-01T02:00:00Z"),
      blob(`https://b/backup-20261102-020000-o7-p9-${HEX32}.bin`, "2026-11-02T02:00:00Z"),
    ];
    assert.deepEqual(computeBaseline(entries), { orders: 7, products: 9 });
    assert.deepEqual(computeBaseline([]), { orders: 0, products: 0 });
  });

  it("computeBaseline: sinceMs chỉ tính bản từ thời điểm xác nhận trở đi", () => {
    const entries = [
      blob(`https://b/backup-20261101-020000-o100-p100-${HEX32}.bin`, "2026-11-01T02:00:00Z"),
      blob(`https://b/backup-20261105-020000-o20-p20-${HEX32}.bin`, "2026-11-05T02:00:00Z"),
    ];
    const since = Date.parse("2026-11-03T00:00:00Z");
    assert.deepEqual(computeBaseline(entries, since), { orders: 20, products: 20 });
    assert.deepEqual(computeBaseline(entries, undefined), { orders: 100, products: 100 });
  });
});

describe("Ngày 29 A — giữ khi giảm mạnh", () => {
  it("isSharpDrop: dưới 50% mốc (mốc ≥ 10) → giữ", () => {
    assert.equal(isSharpDrop({ orders: 100, products: 100 }, { orders: 49, products: 100 }), true);
    assert.equal(isSharpDrop({ orders: 100, products: 100 }, { orders: 100, products: 49 }), true);
    assert.equal(isSharpDrop({ orders: 21, products: 21 }, { orders: 21, products: 10 }), true);
  });

  it("isSharpDrop: đúng 50% mốc → không giữ", () => {
    assert.equal(isSharpDrop({ orders: 100, products: 100 }, { orders: 50, products: 100 }), false);
  });

  it("isSharpDrop: mốc dưới 10 không báo giả (trừ về 0)", () => {
    assert.equal(isSharpDrop({ orders: 9, products: 9 }, { orders: 4, products: 4 }), false);
    assert.equal(isSharpDrop({ orders: 9, products: 9 }, { orders: 0, products: 4 }), true);
    assert.equal(isSharpDrop({ orders: 5, products: 0 }, { orders: 5, products: 0 }), false);
  });

  it("isSharpDrop: mốc 0 → không giữ", () => {
    assert.equal(isSharpDrop({ orders: 0, products: 0 }, { orders: 0, products: 0 }), false);
  });
});

describe("Ngày 29 B — tuần ISO theo giờ VN", () => {
  it("vnIsoWeekKey: ngày thường + biên tuần theo giờ VN", () => {
    // 2026-11-30T17:30Z = 2026-12-01 00:30 VN (thứ Ba) → W49.
    assert.equal(vnIsoWeekKey(new Date("2026-11-30T17:30:00Z")), "2026-W49");
    // 2026-12-06T16:59Z = 23:59 VN chủ nhật → vẫn W49.
    assert.equal(vnIsoWeekKey(new Date("2026-12-06T16:59:59Z")), "2026-W49");
    // 2026-12-06T17:00Z = 2026-12-07 00:00 VN (thứ Hai) → W50.
    assert.equal(vnIsoWeekKey(new Date("2026-12-06T17:00:00Z")), "2026-W50");
  });

  it("vnIsoWeekKey: giao năm — 01/01/2027 vẫn thuộc W53 của 2026", () => {
    assert.equal(vnIsoWeekKey(new Date("2027-01-01T03:00:00Z")), "2026-W53");
    assert.equal(vnIsoWeekKey(new Date("2027-01-03T17:00:00Z")), "2027-W01");
    assert.equal(vnIsoWeekKey(new Date("2025-12-29T02:00:00Z")), "2026-W01");
  });
});

describe("Ngày 29 A+B — chọn bản xóa (hàm thuần, dùng chung)", () => {
  it("≤14 bản → không xóa gì", () => {
    const entries = Array.from({ length: 14 }, (_, i) =>
      blob(`https://b/backup-202612${String(i + 1).padStart(2, "0")}-020000-o21-p21-${HEX32}.bin`, `2026-12-${String(i + 1).padStart(2, "0")}T02:00:00Z`),
    );
    const d = selectBackupsToDelete(entries, { newCounts: { orders: 21, products: 21 } });
    assert.deepEqual(d.toDelete, []);
    assert.equal(d.held, false);
  });

  it("20 bản → xóa 5 bản cũ nhất, giữ 14 mới nhất + 1 bản tuần", () => {
    // 20 bản ngày 01–20/12. 14 mới nhất là 07–20/12 (W50–W51).
    // 6 bản ngoài (01–06/12) cùng tuần W49, nằm hoàn toàn ngoài 14
    // → giữ bản mới nhất của W49 (06/12), chỉ xóa 5 bản 01–05/12.
    const entries = Array.from({ length: 20 }, (_, i) => {
      const day = new Date(Date.UTC(2026, 11, 1 + i, 2));
      return blob(
        `https://b/backup-202612${String(1 + i).padStart(2, "0")}-020000-o21-p21-${HEX32}.bin`,
        day.toISOString(),
      );
    });
    const d = selectBackupsToDelete(entries, { newCounts: { orders: 21, products: 21 } });
    assert.equal(d.toDelete.length, 5);
    // 5 bản cũ nhất là ngày 01–05/12.
    assert.ok(d.toDelete.every((u) => /2026120[1-5]-/.test(u)));
    assert.ok(!d.toDelete.some((u) => u.includes("20261206")), "06/12 là bản tuần W49, phải giữ");
  });

  it("giữ: số mới giảm mạnh → không xóa bản nào, trả mốc + held=true", () => {
    const entries = Array.from({ length: 20 }, (_, i) => {
      const day = new Date(Date.UTC(2026, 10, 1 + i, 2));
      return blob(
        `https://b/backup-202611${String(1 + i).padStart(2, "0")}-020000-o100-p100-${HEX32}.bin`,
        day.toISOString(),
      );
    });
    const d = selectBackupsToDelete(entries, { newCounts: { orders: 3, products: 21 } });
    assert.equal(d.held, true);
    assert.deepEqual(d.toDelete, []);
    assert.deepEqual(d.baseline, { orders: 100, products: 100 });
  });

  it("tuần: 14 bản mới nhất + 8 tuần ngoài → giữ tối đa 22", () => {
    // 14 bản mới nhất: mỗi ngày 1 bản, 14 ngày cuối (W50–W51).
    // Trước đó: mỗi tuần 3 bản, 9 tuần (W41–W49, 05/10–30/11).
    const entries: RetentionBlob[] = [];
    for (let i = 0; i < 14; i++) {
      const day = new Date(Date.UTC(2026, 11, 7 + i, 2)); // 07–20/12/2026
      entries.push(
        blob(`https://b/backup-202612${String(7 + i).padStart(2, "0")}-020000-o21-p21-${HEX32}.bin`, day.toISOString()),
      );
    }
    for (let w = 0; w < 9; w++) {
      for (let k = 0; k < 3; k++) {
        const day = new Date(Date.UTC(2026, 9, 5 + w * 7 + k, 2)); // từ 05/10/2026, mỗi tuần 3 bản
        entries.push(
          blob(
            `https://b/backup-${day.toISOString().slice(0, 10).replaceAll("-", "")}-020000-o21-p21-${HEX32}.bin`,
            day.toISOString(),
          ),
        );
      }
    }
    const d = selectBackupsToDelete(entries, { newCounts: { orders: 21, products: 21 } });
    const kept = entries.length - d.toDelete.length;
    assert.ok(kept <= BACKUP_RETENTION_MAX_TOTAL, `giữ tối đa 22, thực tế ${kept}`);
    assert.ok(kept >= BACKUP_RETENTION_KEEP_LATEST + 1, "phải giữ thêm bản tuần");
    // 14 bản mới nhất không bao giờ bị xóa.
    const sorted = [...entries].sort(
      (a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime() || b.url.localeCompare(a.url),
    );
    for (const newest of sorted.slice(0, 14)) {
      assert.ok(!d.toDelete.includes(newest.url), `bản mới ${newest.url} không được xóa`);
    }
  });

  it("tuần: tuần có 1 bản trong 14 mới nhất thì KHÔNG giữ thêm bản tuần đó", () => {
    // 14 bản mới nhất trải 2 tuần: 10 bản tuần W50 + 4 bản tuần W49.
    // Ngoài ra tuần W49 còn 2 bản cũ hơn → không giữ thêm (W49 đã có mặt trong 14).
    // Tuần W48 có 2 bản, nằm hoàn toàn ngoài 14 → giữ bản mới nhất của W48.
    const entries: RetentionBlob[] = [];
    const add = (iso: string) => {
      entries.push(blob(`https://b/backup-${iso}-020000-o21-p21-${HEX32}.bin`, `${iso.slice(0, 4)}-${iso.slice(4, 6)}-${iso.slice(6, 8)}T02:00:00Z`));
    };
    // 14 bản mới nhất = 14 ngày gần nhất: 03–16/12 (W49: 03–06/12,
    // W50: 07–13/12, W51: 14–16/12) — W49 có 4 bản trong 14.
    for (const day of [3, 4, 5, 6]) add(`202612${String(day).padStart(2, "0")}`);
    for (const day of [7, 8, 9, 10, 11, 12, 13]) add(`202612${String(day).padStart(2, "0")}`);
    for (const day of [14, 15, 16]) add(`202612${String(day).padStart(2, "0")}`);
    // W49 còn 3 bản cũ hơn (30/11, 01, 02/12) → ngoài 14 nhưng cùng
    // tuần W49 → KHÔNG giữ thêm
    add("20261130");
    add("20261201");
    add("20261202");
    // W48 (23–29/11): 23, 24/11 → nằm hoàn toàn ngoài 14 → giữ bản mới nhất (24/11)
    add("20261123");
    add("20261124");
    // Tổng 19 bản: 14 mới nhất + 5 ngoài (30/11, 01, 02/12 + 23, 24/11)
    assert.equal(entries.length, 19);
    const d = selectBackupsToDelete(entries, { newCounts: { orders: 21, products: 21 } });
    // Xóa 30/11, 01, 02/12 (cùng tuần W49 đã có mặt trong 14) và
    // 23/11 (chỉ giữ bản mới nhất của tuần W48); giữ 24/11 (W48).
    assert.ok(d.toDelete.some((u) => u.includes("20261130")), "30/11 phải bị xóa");
    assert.ok(d.toDelete.some((u) => u.includes("20261201")), "01/12 phải bị xóa");
    assert.ok(d.toDelete.some((u) => u.includes("20261202")), "02/12 phải bị xóa");
    assert.ok(d.toDelete.some((u) => u.includes("20261123")), "23/11 phải bị xóa (chỉ giữ bản mới nhất tuần)");
    assert.ok(!d.toDelete.some((u) => u.includes("20261124")), "24/11 (W48) phải được giữ");
  });
});

describe("Ngày 30 A — mốc sau xác nhận (số đã xác nhận làm mốc sàn)", () => {
  it("computeBaseline: mốc = max(số đã xác nhận, các bản sau at)", () => {
    const entries = [
      blob(`https://b/backup-20261101-020000-o100-p100-${HEX32}.bin`, "2026-11-01T02:00:00Z"),
      blob(`https://b/backup-20261105-020000-o20-p20-${HEX32}.bin`, "2026-11-05T02:00:00Z"),
    ];
    const since = Date.parse("2026-11-03T00:00:00Z");
    // Chỉ tính bản sau at thì mốc là 20/20 — nhưng đã xác nhận
    // 100/40 nên mốc sàn phải là 100/40.
    assert.deepEqual(computeBaseline(entries, since, { orders: 100, products: 40 }), {
      orders: 100,
      products: 40,
    });
    // Bản sau at cao hơn số đã xác nhận thì mốc lấy bản đó.
    assert.deepEqual(computeBaseline(entries, since, { orders: 20, products: 20 }), {
      orders: 20,
      products: 20,
    });
    // Không có số đã xác nhận → như cũ (chỉ tính bản sau at).
    assert.deepEqual(computeBaseline(entries, since), { orders: 20, products: 20 });
  });

  it("selectBackupsToDelete: xác nhận 100/40 rồi bản kế 0/0 → phải GIỮ, 0 xóa", () => {
    // 20 bản tốt o100-p100 (trước lúc xác nhận).
    const entries = Array.from({ length: 20 }, (_, i) => {
      const day = new Date(Date.UTC(2026, 10, 1 + i, 2));
      return blob(
        `https://b/backup-202611${String(1 + i).padStart(2, "0")}-020000-o100-p100-${HEX32}.bin`,
        day.toISOString(),
      );
    });
    // Bản mới 0/0 (mất dữ liệu) + xác nhận lúc sau 20 bản tốt.
    const confirmedAtMs = Date.parse("2026-11-21T00:00:00Z");
    const d = selectBackupsToDelete(
      [
        ...entries,
        blob(`https://b/backup-20261121-020000-o0-p0-${HEX32}.bin`, "2026-11-21T02:00:00Z"),
      ],
      {
        newCounts: { orders: 0, products: 0 },
        confirmedAtMs,
        confirmedCounts: { orders: 100, products: 40 },
      },
    );
    assert.equal(d.held, true, "mất dữ liệu sau khi xác nhận vẫn phải giữ");
    assert.deepEqual(d.toDelete, []);
    assert.deepEqual(d.baseline, { orders: 100, products: 40 });
  });

  it("selectBackupsToDelete: xác nhận 100/40 rồi bản kế 100/40 → dọn bình thường", () => {
    const entries = Array.from({ length: 20 }, (_, i) => {
      const day = new Date(Date.UTC(2026, 10, 1 + i, 2));
      return blob(
        `https://b/backup-202611${String(1 + i).padStart(2, "0")}-020000-o100-p100-${HEX32}.bin`,
        day.toISOString(),
      );
    });
    const confirmedAtMs = Date.parse("2026-11-21T00:00:00Z");
    const d = selectBackupsToDelete(
      [
        ...entries,
        blob(`https://b/backup-20261121-020000-o100-p40-${HEX32}.bin`, "2026-11-21T02:00:00Z"),
      ],
      {
        newCounts: { orders: 100, products: 40 },
        confirmedAtMs,
        confirmedCounts: { orders: 100, products: 40 },
      },
    );
    assert.equal(d.held, false, "số liệu đúng mức đã xác nhận thì không giữ");
    assert.ok(d.toDelete.length > 0, "phải dọn lại bình thường");
  });
});

describe("Ngày 29 B — mô phỏng chạy hằng ngày 120 ngày", () => {
  it("mỗi ngày kiểm: giữ ≤22, 14 mới nhất luôn còn, bản tuần đúng luật", () => {
    // Bắt đầu 2026-11-01 (chủ nhật), 120 ngày → qua giao năm 2026→2027.
    // Ngày lỡ: mỗi ngày thứ 7 trong chu kỳ (không chạy). Ngày chạy 2 lần:
    // mỗi ngày thứ 11 (thêm 1 bản buổi tối). Số liệu ổn định o21-p21.
    let all: RetentionBlob[] = [];
    const created: RetentionBlob[] = [];
    const start = Date.UTC(2026, 10, 1, 2);
    const DAY = 24 * 60 * 60 * 1000;
    for (let day = 0; day < 120; day++) {
      const dayMs = start + day * DAY;
      if (day % 7 === 6) continue; // ngày lỡ
      const runs = day % 11 === 10 ? 2 : 1;
      for (let r = 0; r < runs; r++) {
        const at = new Date(dayMs + r * 12 * 60 * 60 * 1000);
        const stamp = at.toISOString().slice(0, 10).replaceAll("-", "");
        const entry = blob(
          `https://b/backup-${stamp}-0${200 + r}00-o21-p21-${HEX32}.bin`,
          at.toISOString(),
        );
        all.push(entry);
        created.push(entry);
      }
      // Áp dụng luật chọn/xóa ngay cuối ngày, như cron thật.
      const d = selectBackupsToDelete(all, { newCounts: { orders: 21, products: 21 } });
      const deleted = new Set(d.toDelete);
      all = all.filter((b) => !deleted.has(b.url));
      // Bất biến sau mỗi ngày:
      assert.ok(all.length <= BACKUP_RETENTION_MAX_TOTAL, `ngày ${day}: giữ ${all.length} > 22`);
      // 14 bản mới nhất trong toàn bộ lịch sử tạo phải còn đủ
      // (không bao giờ xóa bản mới — kể cả khi có bản tuần).
      const newest14 = [...created]
        .sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime() || b.url.localeCompare(a.url))
        .slice(0, 14);
      for (const n of newest14) {
        assert.ok(
          all.some((b) => b.url === n.url),
          `ngày ${day}: bản mới ${n.url} bị xóa mất`,
        );
      }
    }
    // Cuối 120 ngày: vẫn ≤22 và có cả bản tuần cũ.
    assert.ok(all.length <= BACKUP_RETENTION_MAX_TOTAL);
    assert.ok(all.length >= 15, `phải giữ thêm bản tuần ngoài 14 mới nhất, thực tế ${all.length}`);
    const weeks = new Set(all.map((b) => vnIsoWeekKey(b.uploadedAt)));
    assert.ok(weeks.size >= 9, `phải phủ ≥9 tuần (14 mới + 8 tuần), thực tế ${weeks.size}`);
  });
});
