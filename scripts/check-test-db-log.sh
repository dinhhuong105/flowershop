#!/usr/bin/env bash
# Chặn tự động (Ngày 38-4): log test-db chứa mục "failing tests" thì
# FAIL, bất kể tóm tắt "fail 0" — tóm tắt node:test chỉ đếm khối `it`,
# lỗi ở hook after() không tăng `fail` (bài học Ngày 37 §10.5: hai lần
# đọc "chạy lại xanh" là sai vì chỉ nhìn tóm tắt).
#
# Cách dùng: bash scripts/check-test-db-log.sh <file-log>
#   thoát 0 = sạch (không có mục failing tests)
#   thoát 1 = có mục failing tests
#   thoát 2 = không có file log
set -uo pipefail

LOG="${1:-}"
if [ -z "$LOG" ] || [ ! -f "$LOG" ]; then
  echo "check-test-db-log: không có file log: ${LOG:-"(trống)"}"
  exit 2
fi
if grep -q "✖ failing tests:" "$LOG"; then
  echo "check-test-db-log: FAIL — log có mục 'failing tests' (xem $LOG):"
  grep -A3 "✖ failing tests:" "$LOG" | head -8
  exit 1
fi
echo "check-test-db-log: OK — không có mục 'failing tests'."
exit 0
