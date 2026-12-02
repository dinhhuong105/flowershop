#!/usr/bin/env bash
# Chạy battery dài (verify:full) và ghi log vào thư mục bền vững trong
# workspace — KHÔNG dùng /tmp (VM thay là mất log), kèm dòng EXIT=<mã>
# + timestamp ở cuối. Ngày 36 B: biện pháp cứng chống lỗi chờ tín hiệu
# (§8.1 — đọc log theo mốc cố định mỗi 5 phút, không "chờ tín hiệu").
#
# Cách dùng:
#   bash scripts/run-battery.sh [ĐƯỜNG_DẪN_LOG]
# Mặc định: ~/workspace/day36-shots/verify-full36.log
# Chạy nền rồi đọc log bằng lệnh riêng, ví dụ:
#   tail -20 ~/workspace/day36-shots/verify-full36.log
#
# Lưu ý: verify.sh còn ghi log từng bước ra /tmp/verify-<bước>.log;
# script này copy chúng sang thư mục con theo từng lần chạy
# (run-<timestamp>/) trong thư mục bền vững — KHÔNG ghi đè lần trước
# (Ngày 38-3: lần 3 của Ngày 37 đã ghi đè log lần 1–2, làm mất bằng
# chứng số đếm).
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG="${1:-$HOME/workspace/day36-shots/verify-full36.log}"
LOGDIR="$(dirname "$LOG")"
mkdir -p "$LOGDIR"

# PID của chính tiến trình battery (Ngày 39-2): ghi đè mỗi lần chạy để
# battery-status.sh phân biệt "log đứng vì bước dài" với "log đứng vì
# tiến trình đã chết" (ca runtime restart Ngày 38: log đứng 299s mà
# script vẫn báo RUNNING). Xóa khi battery ghi xong EXIT=, để lần sau
# không đọc nhầm PID của lần chạy cũ.
PID_FILE="$LOGDIR/battery.pid"
echo "$$" > "$PID_FILE"

# Mọi mốc giờ trong log dùng MỘT múi giờ, luôn ghi nhãn giờ VN
# (Ngày 37: verdict Ngày 36 điểm 4 — VM không có zoneinfo
# Asia/Saigon nên `date` trả UTC; cộng tay 7 giờ từ UTC).
vn_now() {
  date -u -d "@$(( $(date -u +%s) + 25200 ))" '+%Y-%m-%d %H:%M:%S giờ VN'
}

START_EPOCH="$(date -u +%s)"
RUN_ID="$(date -u -d "@$(( START_EPOCH + 25200 ))" '+%Y-%m-%d_%H-%M-%S')"
RUN_DIR="$LOGDIR/run-$RUN_ID"
mkdir -p "$RUN_DIR"

START="$(date -u -d "@$(( START_EPOCH + 25200 ))" '+%Y-%m-%d %H:%M:%S giờ VN')"
{
  echo "== battery bắt đầu: $START =="
  echo "== lệnh: npm run verify:full (từ $ROOT) =="
  echo "== PID battery: $$ (file: $PID_FILE) =="
  echo "== log từng bước: $RUN_DIR =="
} > "$LOG"

cd "$ROOT"
npm run verify:full >> "$LOG" 2>&1
CODE=$?

# Đưa log từng bước của verify.sh ra khỏi /tmp trước khi VM kịp thay.
# Vào thư mục con theo từng lần chạy (Ngày 38-3), không ghi đè.
for f in /tmp/verify-*.log; do
  [ -f "$f" ] && cp "$f" "$RUN_DIR/" 2>/dev/null || true
done
# Đưa log server e2e từng suite ra khỏi cây repo tạm (e2e/shots) sang
# cùng thư mục con (Ngày 37-2). Log e2e đầy đủ chỉ lấy file MỚI NHẤT
# (không lấy cả lịch sử e2e-*.log tích lũy trong repo).
for f in "$ROOT"/e2e/shots/server-*.log; do
  [ -f "$f" ] && cp "$f" "$RUN_DIR/" 2>/dev/null || true
done
newest_e2e="$(ls -t "$ROOT"/e2e/shots/e2e-*.log 2>/dev/null | head -1 || true)"
[ -n "$newest_e2e" ] && cp "$newest_e2e" "$RUN_DIR/" 2>/dev/null || true

END="$(vn_now)"
{
  echo "== battery kết thúc: $END =="
  echo "EXIT=$CODE"
} >> "$LOG"

# Battery đã ghi EXIT= → xóa PID file để lần sau không đọc nhầm PID cũ.
rm -f "$PID_FILE"

echo "battery xong: EXIT=$CODE — log: $LOG — log từng bước: $RUN_DIR"
exit "$CODE"
