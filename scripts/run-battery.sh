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
# script này copy chúng sang cùng thư mục bền vững khi battery xong.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG="${1:-$HOME/workspace/day36-shots/verify-full36.log}"
LOGDIR="$(dirname "$LOG")"
mkdir -p "$LOGDIR"

# Mọi mốc giờ trong log dùng MỘT múi giờ, luôn ghi nhãn giờ VN
# (Ngày 37: verdict Ngày 36 điểm 4 — VM không có zoneinfo
# Asia/Saigon nên `date` trả UTC; cộng tay 7 giờ từ UTC).
vn_now() {
  date -u -d "@$(( $(date -u +%s) + 25200 ))" '+%Y-%m-%d %H:%M:%S giờ VN'
}

START="$(vn_now)"
{
  echo "== battery bắt đầu: $START =="
  echo "== lệnh: npm run verify:full (từ $ROOT) =="
} > "$LOG"

cd "$ROOT"
npm run verify:full >> "$LOG" 2>&1
CODE=$?

# Đưa log từng bước của verify.sh ra khỏi /tmp trước khi VM kịp thay.
for f in /tmp/verify-*.log; do
  [ -f "$f" ] && cp "$f" "$LOGDIR/" 2>/dev/null || true
done
# Đưa log server e2e từng suite + log e2e đầy đủ ra khỏi cây repo
# tạm (e2e/shots) sang cùng thư mục bền vững (Ngày 37-2).
for f in "$ROOT"/e2e/shots/server-*.log "$ROOT"/e2e/shots/e2e-*.log; do
  [ -f "$f" ] && cp "$f" "$LOGDIR/" 2>/dev/null || true
done

END="$(vn_now)"
{
  echo "== battery kết thúc: $END =="
  echo "EXIT=$CODE"
} >> "$LOG"

echo "battery xong: EXIT=$CODE — log: $LOG"
exit "$CODE"
