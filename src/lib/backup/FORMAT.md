# Định dạng tệp sao lưu — Ngày 28 Phần C (FORMAT v2)

Tệp `.bin` do `createBackup()` tạo. Toàn bộ nội dung (kể cả header
JSON) được mô tả đầy đủ trong docstring đầu
`src/lib/backup/index.ts` — file này là bản tóm tắt để phần B
(khôi phục) tra nhanh; nếu hai nơi lệch nhau, docstring trong
`index.ts` là chuẩn.

## Envelope (nhị phân)

```
[0..4)   magic "HFBK"
[4]      version byte = 0x02 (v2)
[5..9)   headerLen: uint32 big-endian
[9..9+N) header JSON (UTF-8)
[..+12)  IV AES-256-GCM, 12 byte ngẫu nhiên
[..+16)  auth tag GCM, 16 byte
[còn lại] ciphertext = AES-256-GCM(BACKUP_ENCRYPTION_KEY, IV)
          của gzip(JSONL, mtime=0)
```

**Xác thực header (v2):** GCM `setAAD` trên đúng các byte
magic + version + headerLen + header (dạng nhị phân). Đổi bất kỳ
trường header nào (`migration`, `createdAt`, `rowCounts`,
`contentSha256`, `commit`, `formatVersion`, `models`) cũng làm
giải mã thất bại — lỗi GCM tag, không phải lỗi riêng từng trường.

**Tương thích ngược:** tệp v1 (version byte `0x01`, không có AAD)
vẫn đọc được. Header của v1 KHÔNG được xác thực:
`decryptBackup` in cảnh báo "header của bản v1 không được xác
thực" và trả `headerAuthenticated: false` (v2 trả `true`).

## Header JSON (chỉ metadata, không chứa dữ liệu khách)

```json
{
  "formatVersion": "2",
  "createdAt": "2026-11-30T11:00:00.000Z",
  "migration": "20261206082924_voucher_redemption_refund",
  "models": ["SiteSetting", "ShippingZone", "..."],
  "rowCounts": { "Product": 21, "Order": 3 },
  "contentSha256": "<hex sha256 của JSONL gốc>",
  "commit": "<VERCEL_GIT_COMMIT_SHA, trống nếu không có>"
}
```

## Tên tệp

`backup-<yyyyMMdd-HHmmss>-o<đơn>-p<sản phẩm>-<32 ký tự hex>.bin`
(16 byte ngẫu nhiên; v1 chỉ có 6 ký tự hex). Số đơn/SP trong tên
là **mốc so sánh** (Ngày 29 A): mốc = giá trị lớn nhất từng chỉ số
trong các bản đang có trên Blob; tên cũ không có số thì bỏ qua khi
tính mốc nhưng vẫn theo luật giữ.

## Giữ bản (Ngày 29 A + B)

- Giữ **14 bản mới nhất** + **bản mới nhất mỗi tuần** (tuần ISO,
  giờ VN) cho **8 tuần gần nhất nằm hoàn toàn ngoài 14 bản đó** —
  tối đa 22 bản. Việc chọn bản xóa là hàm thuần
  `selectBackupsToDelete` trong `retention.ts` (dùng chung cho cả
  hai luật, test mô phỏng 120 ngày trong `retention.test.ts`).
- **Giữ lại toàn bộ khi số mới giảm mạnh:** nếu bản mới có số đơn
  hoặc SP < 50% mốc (mốc ≥ 10) hoặc về 0 khi mốc > 0 thì KHÔNG
  XÓA bản cũ nào; bản mới vẫn tải lên + tính thành công,
  `/api/health/backup` giữ 200. Tổng quan + trang Sao lưu cảnh báo
  "đang tạm giữ bản cũ" kèm số mốc + số mới. Mở khóa bằng nút
  "Xác nhận số liệu giảm là đúng" (xác thực lại như nút tải, ghi
  `settings_audit`, lưu thời điểm xác nhận; mốc chỉ tính bản từ đó
  trở đi; mất xác nhận thì quay về giữ).

## Dấu vết khi bị ngắt (Ngày 29 C)

Trước khi tạo bản, cron ghi `backup.lastAttempt` trạng thái
`running`; khi kết thúc ghi đè bằng `ok`/`error` kèm `durationMs`
(thời gian chạy, ms). Lần thử `running` quá 10 phút mà chưa kết
thúc thì coi là **bị ngắt giữa chừng** — Tổng quan + trang Sao lưu
cảnh báo. Route cron + route tải đặt `maxDuration = 300` (cần
project bật fluid compute trên Vercel; nếu chưa bật thì deploy
lỗi giới hạn và phải quay về 60, xem `docs/van-hanh.md` §5).

## JSONL (sau giải mã + gunzip)

Một dòng một hàng, theo thứ tự `models` trong header, trong mỗi
bảng theo khóa chính tăng dần:

```json
{"model":"Product","row":{"id":1,"name":"...","createdAt":"2026-11-30T04:00:00.000Z","price":250000}}
```

Tuần tự hóa giá trị: Date → ISO, Decimal → string, BigInt → string,
Bytes → base64, null giữ nguyên, Json/mảng/object đệ quy.

**JSON null và SQL NULL (Fixup Ngày 28, đã kiểm chứng):** khi đọc từ
DB, Prisma trả về `null` thuần cho cả hai trạng thái — cột `Json?`
chứa JSON null lẫn cột `Json?` là SQL NULL (vd `ImportRow.payload`
đã dọn bởi `cleanupStaleImportRowPayloads`) — nên trong tệp JSONL cả
hai đều là `null`. Khi khôi phục, `deserializeRow` map `null` ở cột
`Json` thành `Prisma.DbNull` (không đưa null trần: null trần vào
`createMany` ở cột `Json?` Prisma ghi thành JSON null, không phải SQL
NULL — chỉ phân biệt được bằng SQL `IS NULL`, vì Prisma client đọc cả
hai về đều thành JS `null`). **Ngoại lệ Ngày 29 E:** cột `Json` BẮT
BUỘC (`ImportMapping.mappingJson`, cột Json bắt buộc duy nhất) thì
`null` map thành `Prisma.JsonNull` — DbNull là SQL NULL, vi phạm
NOT NULL khi khôi phục. Nhờ đó JSON null và SQL NULL đều khôi
phục thành SQL NULL ở cột nullable; không phân biệt được hai trạng
thái sau một vòng tròn sao lưu/khôi phục (test canh R1/R2 trong
`restore.db.test.ts` kiểm điều này bằng `IS NULL`). `Prisma.DbNull`/`JsonNull` không xuất
hiện trong dữ liệu đọc từ DB nên `serializeValue` không cần xử lý
riêng hai giá trị này.

## Bản sao lưu cũ (tạo trước migration mới) — Ngày 58 P2.2

`restoreBackup` từ chối khi `migration` trong header bản sao lưu
khác migration mới nhất đã áp dụng ở DB đích (luật có sẵn, xem
`restore.ts`) — bản sao lưu tạo trước migration mới KHÔNG khôi
phục thẳng được bằng code mới. Hai cách:

1. **Khôi phục bằng code cũ rồi migrate lên (giữ được dữ liệu cũ):**
   - Checkout commit ngay trước migration mới. Ví dụ: bản sao lưu
     tạo trước migration `20261206002527_add_vouchers` (thêm bảng
     `Voucher`/`VoucherRedemption`, commit `8e279d7` Ngày 57 B)
     thì dùng `5339a90` (Ngày 56, tổ tiên của `8e279d7`, chưa có
     migration này — kiểm bằng `git ls-tree -r --name-only
     5339a90 -- prisma/migrations/`).
   - Dựng DB đích trống bằng code đó: `prisma migrate deploy`
     (DB đích có đúng migration của bản sao lưu).
   - Khôi phục bản sao lưu bằng code đó (script `backup:restore`
     hoặc `restoreBackup`).
   - Quay về code mới rồi `prisma migrate deploy` để lên migration
     mới nhất — dữ liệu cũ được giữ nguyên, sequence đặt lại theo
     `max(id)` ở bước khôi phục.
2. **Dùng bản sao lưu mới:** tạo bản sao lưu mới sau khi đã
   `migrate deploy` lên migration mới nhất rồi khôi phục thẳng —
   đơn giản nhất khi DB nguồn vẫn còn.

Test vòng đủ có dữ liệu `Voucher` + `VoucherRedemption` (kiểm cả
sequence hai bảng) nằm ở `restore.db.test.ts` ("Ngày 58 P2.2").

## Khóa

`BACKUP_ENCRYPTION_KEY`: base64, đúng 32 byte, PHẢI KHÁC
`AUTH_ENCRYPTION_KEY`. Mất khóa = mất mọi bản sao lưu (không có
đường khôi phục). Xem `getBackupKey()` trong `index.ts` về các
lỗi: thiếu env, sai base64, sai độ dài, trùng khóa AUTH.

## Bảng

- Gồm (17): xem `EXPORTED_MODELS` trong `index.ts` — gồm
  `AdminTwoFactor` để khôi phục không làm 2FA tắt lặng.
- Loại (4): `AdminSession`, `AdminPendingSession`,
  `AdminLoginAttempt`, `RateLimitEvent` (phiên + chống lạm dụng).
- Ảnh Blob KHÔNG nằm trong tệp này (chỉ URL ảnh trong các hàng).
