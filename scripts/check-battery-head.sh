#!/usr/bin/env bash
# Đối chiếu một log battery với cây sẽ đẩy — Ngày 66 P3(a).
#
# Bối cảnh: battery đợt đính chính Ngày 65 chạy ở HEAD 956803a (f11ec81),
# chưa có commit 09870df (§8) và 3 commit sau; chênh lệch chỉ là tài
# liệu/test nên rủi ro thấp, nhưng chênh lệch đã âm thầm — lần sau
# battery phải chạy trên đúng cây sẽ đẩy. run-battery.sh đã ghi HEAD
# lúc bắt đầu; từ Ngày 66 nó ghi thêm HEAD lúc kết thúc.
#
# Cách dùng:
#   bash scripts/check-battery-head.sh <log-battery> <sha-cây-sẽ-đẩy>
# SHA đích chấp nhận cả dạng đầy đủ 40 ký tự lẫn rút gọn (≥7 ký tự,
# ví dụ 2936ae9) — script tự chuẩn hóa bằng `git rev-parse` (Ngày 68
# P1). SHA không tồn tại / mơ hồ / không phải hex → FAIL.
# Thoát 0 chỉ khi TẤT CẢ đúng: HEAD lúc bắt đầu = SHA đích, HEAD lúc
# kết thúc = SHA đích (bằng HEAD lúc bắt đầu — không đổi trong lúc
# chạy), cây làm việc sạch lúc bắt đầu, log có EXIT=0 — NGOẠI TRỪ:
# cây chỉ bẩn ở `.github/workflows/` chưa commit (ci.yml không bao giờ
# được commit vì token GitHub thiếu scope workflow) vẫn PASS, vì đó là
# ngoại lệ đứng, không phải thay đổi code/test/tài liệu. Mọi vết bẩn
# khác vẫn FAIL. Sai điểm nào thì in rõ điểm đó và thoát 1. Log cũ
# (trước Ngày 66, thiếu dòng HEAD lúc kết thúc) không xác minh được → FAIL.
set -u

if [ "$#" -ne 2 ]; then
  echo "Cách dùng: bash scripts/check-battery-head.sh <log-battery> <sha-cây-sẽ-đẩy>" >&2
  exit 1
fi

LOG="$1"
TARGET="$2"
FAIL=0

# Chuẩn hóa SHA đích (Ngày 68 P1): chấp nhận SHA đầy đủ 40 ký tự hoặc
# rút gọn (≥7 ký tự) — git rev-parse giải quyết tiền tố thành SHA đầy
# đủ để so với HEAD trong log (log luôn ghi SHA đầy đủ). Chỉ chấp nhận
# chuỗi hex; SHA không tồn tại / mơ hồ → FAIL.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$SCRIPT_DIR/.."
if ! [[ "$TARGET" =~ ^[0-9a-fA-F]{7,40}$ ]]; then
  echo "check-battery-head: FAIL — SHA đích không hợp lệ (phải là SHA hex 7–40 ký tự): $TARGET" >&2
  exit 1
fi
TARGET_FULL="$(git -C "$REPO" rev-parse --verify "$TARGET^{commit}" 2>/dev/null)" || {
  echo "check-battery-head: FAIL — không giải quyết được SHA đích (không tồn tại hoặc mơ hồ): $TARGET" >&2
  exit 1
}
TARGET="$TARGET_FULL"

if [ ! -f "$LOG" ]; then
  echo "check-battery-head: FAIL — không có file log: $LOG" >&2
  exit 1
fi

# Dòng HEAD lúc bắt đầu do run-battery.sh ghi: "== HEAD: <sha> ==".
HEAD_START="$(grep -m1 '^== HEAD: ' "$LOG" 2>/dev/null | sed 's/^== HEAD: //; s/ ==$//')"
# Dòng HEAD lúc kết thúc (từ Ngày 66): "== HEAD lúc kết thúc: <sha> ==".
HEAD_END="$(grep -m1 '^== HEAD lúc kết thúc: ' "$LOG" 2>/dev/null | sed 's/^== HEAD lúc kết thúc: //; s/ ==$//')"
TREE="$(grep -m1 '^== cây làm việc: ' "$LOG" 2>/dev/null | sed 's/^== cây làm việc: //; s/ ==$//')"
EXIT_CODE="$(grep -m1 '^EXIT=' "$LOG" 2>/dev/null | sed 's/^EXIT=//')"

if [ -z "$HEAD_START" ]; then
  echo "check-battery-head: FAIL — log không có dòng '== HEAD: ... ==' (không phải log run-battery.sh)"
  FAIL=1
elif [ "$HEAD_START" != "$TARGET" ]; then
  echo "check-battery-head: FAIL — HEAD lúc bắt đầu ($HEAD_START) ≠ cây sẽ đẩy ($TARGET)"
  FAIL=1
fi

if [ -z "$HEAD_END" ]; then
  echo "check-battery-head: FAIL — log thiếu dòng '== HEAD lúc kết thúc: ... ==' (log cũ trước Ngày 66, không xác minh được cây cuối)"
  FAIL=1
elif [ "$HEAD_END" != "$TARGET" ]; then
  echo "check-battery-head: FAIL — HEAD lúc kết thúc ($HEAD_END) ≠ cây sẽ đẩy ($TARGET)"
  FAIL=1
fi

if [ -n "$HEAD_START" ] && [ -n "$HEAD_END" ] && [ "$HEAD_START" != "$HEAD_END" ]; then
  echo "check-battery-head: FAIL — HEAD đổi trong lúc battery chạy ($HEAD_START → $HEAD_END)"
  FAIL=1
fi

if [ "$TREE" != "sạch" ]; then
  # Ngoại lệ đứng: thư mục .github/workflows/ (ci.yml) không bao giờ
  # được commit (token GitHub thiếu scope workflow) nên cây làm việc
  # luôn có dòng "?? .github/workflows/" chưa commit. Chỉ chấp nhận
  # khi ĐÓ là thay đổi chưa commit duy nhất trong log — đọc các dòng
  # status mà run-battery.sh đã ghi sau "== git status --porcelain: ==".
  STATUS_LINES="$(awk '/^== git status --porcelain: ==/{f=1; next} /^== hash diff/{f=0} f' "$LOG" 2>/dev/null)"
  NON_WORKFLOW="$(printf '%s\n' "$STATUS_LINES" | grep -v '^?? \.github/workflows/' | grep -v '^$' || true)"
  if [ -n "$STATUS_LINES" ] && [ -z "$NON_WORKFLOW" ]; then
    echo "check-battery-head: lưu ý — cây có thay đổi chưa commit nhưng chỉ là .github/workflows/ chưa commit (ngoại lệ đứng ci.yml, không đưa vào commit)"
  else
    echo "check-battery-head: FAIL — cây làm việc lúc bắt đầu không sạch (ghi: '${TREE:-"(không đọc được)"}')"
    FAIL=1
  fi
fi

if [ "$EXIT_CODE" != "0" ]; then
  echo "check-battery-head: FAIL — battery không EXIT=0 (ghi: '${EXIT_CODE:-"(không đọc được)"}')"
  FAIL=1
fi

if [ "$FAIL" -eq 0 ]; then
  if [ "$TREE" = "sạch" ]; then
    echo "check-battery-head: PASS — log $LOG bao phủ đúng cây $TARGET (HEAD đầu = HEAD cuối, cây sạch, EXIT=0)"
  else
    echo "check-battery-head: PASS — log $LOG bao phủ đúng cây $TARGET (HEAD đầu = HEAD cuối, chỉ bẩn .github/workflows/ chưa commit, EXIT=0)"
  fi
  exit 0
fi
exit 1
