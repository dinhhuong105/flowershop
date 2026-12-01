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
  "migration": "20261130170000_day26_d_policy_drafts",
  "models": ["SiteSetting", "ShippingZone", "..."],
  "rowCounts": { "Product": 21, "Order": 3 },
  "contentSha256": "<hex sha256 của JSONL gốc>",
  "commit": "<VERCEL_GIT_COMMIT_SHA, trống nếu không có>"
}
```

## Tên tệp

`backup-<yyyyMMdd-HHmmss>-<32 ký tự hex>.bin` (16 byte ngẫu nhiên;
v1 chỉ có 6 ký tự hex).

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
hai về đều thành JS `null`). Nhờ đó JSON null và SQL NULL đều khôi
phục thành SQL NULL; không phân biệt được hai trạng thái sau một vòng
tròn sao lưu/khôi phục (test canh R1/R2 trong `restore.db.test.ts`
kiểm điều này bằng `IS NULL`). `Prisma.DbNull`/`JsonNull` không xuất
hiện trong dữ liệu đọc từ DB nên `serializeValue` không cần xử lý
riêng hai giá trị này.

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
