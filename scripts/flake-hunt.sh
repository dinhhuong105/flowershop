#!/bin/bash
# Săn flake test:db — chạy tuần tự 10 lần, mỗi lần log đầy đủ ra file riêng.
# Dùng: bash scripts/flake-hunt.sh [số_lần] [thư_mục_log]
# Kết quả: tổng kết PASS/FAIL từng lần ở cuối; không coi "chạy lại cho qua" là xử lý.
set -u
cd "$(dirname "$0")/.."
RUNS="${1:-10}"
LOGDIR="${2:-$HOME/workspace/day24-shots/flake-hunt}"
mkdir -p "$LOGDIR"
export PATH="$HOME/tools/node22/bin:$PATH"
echo "flake-hunt: $RUNS lần, log ở $LOGDIR"
PASS=0; FAIL=0
for i in $(seq 1 "$RUNS"); do
  LOG="$LOGDIR/run-$i.log"
  echo "=== lần $i: $(date -u '+%H:%M:%S') UTC ===" | tee "$LOG"
  if npm run test:db -- --test-reporter=spec >> "$LOG" 2>&1; then
    echo "lần $i: PASS" | tee -a "$LOG"
    PASS=$((PASS+1))
  else
    echo "lần $i: FAIL (xem $LOG)" | tee -a "$LOG"
    FAIL=$((FAIL+1))
  fi
done
echo "=== TỔNG KẾT: PASS $PASS / FAIL $FAIL / $RUNS lần ==="
echo "PASS=$PASS FAIL=$FAIL RUNS=$RUNS"
