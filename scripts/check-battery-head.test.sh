#!/usr/bin/env bash
# Test red-first cho scripts/check-battery-head.sh — Ngày 66 P3(a).
#
# Checker đối chiếu một log battery với cây sẽ đẩy: log phải ghi HEAD
# lúc bắt đầu VÀ lúc kết thúc đều bằng SHA đích, cây làm việc sạch,
# EXIT=0. Dùng log giả trong thư mục tạm (không cần chạy battery thật).
#
# Chạy:  bash scripts/check-battery-head.test.sh
# Thoát 0 khi cả 13 trường hợp đúng kỳ vọng, 1 khi có trường hợp sai.
set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$SCRIPT_DIR/.."
CHECK="$REPO/scripts/check-battery-head.sh"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

GOOD_SHA="2936ae9422156890ddce1136df8a9f7c8ed05d04"
OTHER_SHA="19827c16b7c059f84f560aacfb80047d363da830"
# Lưu ý (Ngày 68 P1): checker chuẩn hóa SHA đích bằng git rev-parse nên
# SHA đích trong test PHẢI là commit thật trong repo; SHA giả ("aaaa…")
# không giải quyết được và checker FAIL đúng. HEAD trong log giả thì
# không bị rev-parse nên có thể là commit thật bất kỳ.

# Log battery giả đúng mẫu run-battery.sh ghi.
# $6 (tùy chọn): các dòng "git status --porcelain" (mỗi dòng cách nhau bằng \n).
make_log() {
  local file="$1" head_start="$2" head_end="$3" tree="$4" code="$5" status="${6:-}"
  {
    echo "== battery bắt đầu: 2026-12-07 09:00:00 giờ VN =="
    echo "== HEAD: $head_start =="
    echo "== cây làm việc: $tree =="
    if [ -n "$status" ]; then
      echo "== git status --porcelain: =="
      printf '%b\n' "$status"
      echo "== hash diff (gồm file mới chưa commit): 0123456789abcdef =="
    fi
    echo "== log từng bước: $TMP/run =="
    if [ "$head_end" != "THIEU" ]; then
      echo "== HEAD lúc kết thúc: $head_end =="
    fi
    echo "== battery kết thúc: 2026-12-07 09:15:00 giờ VN =="
    echo "EXIT=$code"
  } > "$file"
}

PASS=0; FAIL=0
check() { # check <tên> <kỳ-vọng-exit: 0|1> <lệnh...>
  local name="$1" want="$2"; shift 2
  if "$@" > "$TMP/out.txt" 2>&1; then got=0; else got=1; fi
  if [ "$got" = "$want" ]; then
    PASS=$((PASS + 1)); echo "PASS: $name"
  else
    FAIL=$((FAIL + 1)); echo "FAIL: $name (muốn exit $want, được $got)"; cat "$TMP/out.txt"
  fi
}

GOOD="$TMP/good.log"; make_log "$GOOD" "$GOOD_SHA" "$GOOD_SHA" "sạch" 0
check "log tốt: HEAD đầu = HEAD cuối = SHA đích, cây sạch, EXIT=0 → PASS" 0 "$CHECK" "$GOOD" "$GOOD_SHA"

# Ca kiểm Ngày 68 P1: SHA rút gọn / đầy đủ. Dùng commit thật trong repo
# (GOOD_SHA / OTHER_SHA ở trên) để git rev-parse chuẩn hóa được tiền tố.
REAL_FULL="$GOOD_SHA"
REAL_SHORT="2936ae9"
OTHER_SHORT="19827c1"
REAL_LOG="$TMP/real.log"; make_log "$REAL_LOG" "$REAL_FULL" "$REAL_FULL" "sạch" 0
check "SHA rút gọn đúng (2936ae9 → 2936ae9…) → PASS" 0 "$CHECK" "$REAL_LOG" "$REAL_SHORT"
check "SHA rút gọn sai (19827c1 = commit khác) → FAIL" 1 "$CHECK" "$REAL_LOG" "$OTHER_SHORT"
check "SHA đầy đủ đúng (40 ký tự, commit thật) → PASS" 0 "$CHECK" "$REAL_LOG" "$REAL_FULL"

WRONG_START="$TMP/wrong-start.log"; make_log "$WRONG_START" "$OTHER_SHA" "$OTHER_SHA" "sạch" 0
check "HEAD đầu ≠ SHA đích → FAIL" 1 "$CHECK" "$WRONG_START" "$GOOD_SHA"

CHANGED="$TMP/changed.log"; make_log "$CHANGED" "$GOOD_SHA" "$OTHER_SHA" "sạch" 0
check "HEAD đổi trong lúc battery chạy (đầu ≠ cuối) → FAIL" 1 "$CHECK" "$CHANGED" "$GOOD_SHA"

BAD_EXIT="$TMP/bad-exit.log"; make_log "$BAD_EXIT" "$GOOD_SHA" "$GOOD_SHA" "sạch" 1
check "EXIT≠0 → FAIL" 1 "$CHECK" "$BAD_EXIT" "$GOOD_SHA"

DIRTY="$TMP/dirty.log"; make_log "$DIRTY" "$GOOD_SHA" "$GOOD_SHA" "có thay đổi chưa commit" 0 'M  src/lib/foo.ts'
check "cây bẩn (file tracked đổi) → FAIL" 1 "$CHECK" "$DIRTY" "$GOOD_SHA"

WF_ONLY="$TMP/wf-only.log"; make_log "$WF_ONLY" "$GOOD_SHA" "$GOOD_SHA" "có thay đổi chưa commit" 0 '?? .github/workflows/'
check "cây chỉ bẩn .github/workflows/ chưa commit (ngoại lệ đứng ci.yml) → PASS" 0 "$CHECK" "$WF_ONLY" "$GOOD_SHA"

WF_PLUS="$TMP/wf-plus.log"; make_log "$WF_PLUS" "$GOOD_SHA" "$GOOD_SHA" "có thay đổi chưa commit" 0 '?? .github/workflows/\nM  src/lib/foo.ts'
check "cây bẩn .github/workflows/ + file khác → FAIL" 1 "$CHECK" "$WF_PLUS" "$GOOD_SHA"

OLD="$TMP/old.log"; make_log "$OLD" "$GOOD_SHA" "THIEU" "sạch" 0
check "log cũ thiếu dòng HEAD lúc kết thúc → FAIL (không xác minh được)" 1 "$CHECK" "$OLD" "$GOOD_SHA"

check "log không tồn tại → FAIL" 1 "$CHECK" "$TMP/khong-co.log" "$GOOD_SHA"
check "thiếu đối số → usage, FAIL" 1 "$CHECK" "$GOOD"

echo "check-battery-head.test: $PASS PASS, $FAIL FAIL"
[ "$FAIL" -eq 0 ]
