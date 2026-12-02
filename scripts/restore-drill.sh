#!/usr/bin/env bash
# Diễn tập khôi phục từ bản sao lưu — chuẩn bị cho mục A (Ngày 37-3).
# Khôi phục vào DB trống riêng (mặc định hoa_shop_drill), KHÔNG đụng
# DB chính; đối chiếu baseline 21 SP / 3 đơn / 4 danh mục; in PASS/FAIL;
# xóa DB tạm sau khi xong (kể cả khi rớt).
#
# Cách dùng:
#   BACKUP_ENCRYPTION_KEY=<khóa> bash scripts/restore-drill.sh <file-ban-sao-luu.bin> [ten-db-tam]
#
# Khóa mã hóa CHỈ đi qua biến môi trường (lấy từ password manager của
# Henry khi chạy với bản live) — không dán khóa vào chat/file/log.
# Từ chối chạy khi DATABASE_URL không phải localhost.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [ -z "${BACKUP_ENCRYPTION_KEY:-}" ]; then
  echo "restore-drill: thiếu BACKUP_ENCRYPTION_KEY trong môi trường — lấy từ password manager, không dán vào file."
  exit 2
fi
if [ $# -lt 1 ]; then
  echo "Dùng: BACKUP_ENCRYPTION_KEY=<khóa> bash scripts/restore-drill.sh <file-ban-sao-luu.bin> [ten-db-tam]"
  exit 2
fi

./node_modules/.bin/tsx scripts/restore-drill.mts "$@"
