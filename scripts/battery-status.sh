#!/usr/bin/env bash
# Đọc trạng thái battery từ log trong thư mục bền vững (Ngày 37-1).
# In MỘT trong năm trạng thái — dùng để poll mỗi 5 phút thay vì chờ
# tín hiệu báo xong (lỗi quy trình lặp lại Ngày 28, 33, 35, 36):
#   RUNNING — battery đang chạy (kèm bước hiện tại + log đứng bao lâu)
#   DONE EXIT=n — battery đã dừng (n=0 đạt, n≠0 rớt)
#   STALLED — log đứng yên quá 10 phút mà chưa có dòng EXIT= và không
#     có PID nào để kiểm (log của battery cũ, trước Ngày 39-2)
#   PROCESS DEAD — log đứng yên quá 5 phút mà chưa có EXIT= và tiến
#     trình battery đã chết (kiểm PID trong dòng đầu log, fallback
#     battery.pid cạnh log; ca runtime restart Ngày 38: log đứng mà
#     script vẫn báo RUNNING)
#   HUNG — PID còn sống nhưng log đứng yên ≥15 phút mà chưa có EXIT=
#     (Ngày 40): tiến trình kẹt mà không chết, PROCESS DEAD không bắt
#     được. Ngưỡng 15 phút = hơn 2 lần bước đơn lẻ dài nhất đo được
#     trong log Ngày 39 (e2e quality 378–379s ≈ 6,3 phút; test-db
#     110s ≈ 1,8 phút), đủ biên cho máy chậm hơn mà vẫn bắt kẹt thật.
#     (Đặc tả ghi "~12 phút" cho quality — đo lại cả 2 lần chạy Ngày
#     39 chỉ 378–379s; ngưỡng 15 phút vẫn giữ vì >2× số đo thực.)
#
# Cách dùng:
#   bash scripts/battery-status.sh [ĐƯỜNG_DẪN_LOG]
# Mặc định: file verify-full*.log mới nhất trong ~/workspace/day*-shots/.
# Mã thoát: 0 = DONE EXIT=0; 1 = RUNNING / STALLED / PROCESS DEAD /
# HUNG / DONE EXIT≠0; 2 = không có log.
# PID: ưu tiên dòng "== PID battery: <pid> (file: …) ==" ở đầu log
# (run-battery.sh ghi từ Ngày 39) — PID gắn với ĐÚNG log này, tránh
# đọc nhầm PID của lần chạy mới hơn đã ghi đè battery.pid dùng chung
# theo thư mục (Ngày 40). battery.pid chỉ là fallback cho log cũ
# (trước Ngày 39) không có dòng PID; nếu cả hai tồn tại mà khác nhau
# thì PID trong log thắng. GIỮ fallback (không bỏ hẳn): log trước
# Ngày 39 vẫn cần nó để phân biệt PROCESS DEAD với STALLED, và với
# log có dòng PID thì fallback không bao giờ được dùng nên không còn
# nguy cơ đọc nhầm. (Ngày 41: cả ba trạng thái RUNNING, PROCESS DEAD
# và HUNG đều in nguồn PID — trước đây chỉ HUNG in.)
# Chỉ tra PID khi log đã đứng quá 5 phút; nếu tiến
# trình còn sống thì vẫn báo RUNNING dù log đứng lâu (bước dài không
# ghi log), trừ khi đứng ≥15 phút thì báo HUNG.
# Mọi mốc giờ in ra đều là giờ VN (VM không có zoneinfo Asia/Saigon,
# nên cộng tay 7 giờ từ UTC — xem ~/AGENTS.md).
set -uo pipefail

vn_now() {
  date -u -d "@$(( $(date -u +%s) + 25200 ))" '+%Y-%m-%d %H:%M:%S giờ VN'
}

find_latest_log() {
  ls -t "$HOME"/workspace/day*-shots/verify-full*.log 2>/dev/null | head -1 || true
}

LOG="${1:-$(find_latest_log)}"
if [ -z "$LOG" ] || [ ! -f "$LOG" ]; then
  echo "NO LOG — không thấy file log battery (đã tìm: ${1:-~/workspace/day*-shots/verify-full*.log})"
  exit 2
fi

# Dòng EXIT= ở cuối log (run-battery.sh ghi khi battery xong).
EXIT_LINE="$(grep -E '^EXIT=[0-9]+$' "$LOG" | tail -1 || true)"
if [ -n "$EXIT_LINE" ]; then
  CODE="${EXIT_LINE#EXIT=}"
  START="$(grep -m1 '^== battery bắt đầu:' "$LOG" | sed 's/^== battery bắt đầu: //; s/ ==$//')"
  END="$(grep -m1 '^== battery kết thúc:' "$LOG" | sed 's/^== battery kết thúc: //; s/ ==$//')"
  echo "DONE EXIT=$CODE — log: $LOG"
  echo "  bắt đầu: ${START:-?} | kết thúc: ${END:-?}"
  [ "$CODE" = "0" ] && exit 0 || exit 1
fi

# Chưa có EXIT= → đang chạy hoặc đứng. Bước hiện tại = dòng
# "== verify: ... ==" / "== e2e: suite ... ==" / "== e2e: TÓM TẮT ==" mới nhất.
STEP="$(grep -E '^== (verify: [^=]+|e2e: (suite [a-z]+|TÓM TẮT))' "$LOG" | tail -1 | sed 's/^== //; s/ ==$//')"
[ -z "$STEP" ] && STEP="(chưa vào bước nào — mới khởi động)"
NOW_EPOCH="$(date -u +%s)"
MTIME_EPOCH="$(stat -c %Y "$LOG")"
STALE_S="$(( NOW_EPOCH - MTIME_EPOCH ))"
STALE_M="$(( STALE_S / 60 ))"
START="$(grep -m1 '^== battery bắt đầu:' "$LOG" | sed 's/^== battery bắt đầu: //; s/ ==$//')"

# Tiến trình battery còn sống không? kill -0 chưa đủ: PID có thể đã
# được tái sử dụng sau khi battery chết, nên kiểm thêm dòng lệnh của
# tiến trình đó phải là battery (run-battery.sh / verify:full).
pid_alive() {
  local pid="$1" args
  case "$pid" in ''|*[!0-9]*) return 1 ;; esac
  kill -0 "$pid" 2>/dev/null || return 1
  args="$(ps -o args= -p "$pid" 2>/dev/null || true)"
  case "$args" in
    *run-battery*|*verify:full*) return 0 ;;
    *) return 1 ;;
  esac
}

if [ "$STALE_S" -ge 300 ]; then
  PID_FILE="$(dirname "$LOG")/battery.pid"
  # PID của ĐÚNG lần chạy này (Ngày 40): ưu tiên dòng đầu log — gắn
  # với log này, không bị lần chạy mới hơn ghi đè như battery.pid.
  PID="$(grep -m1 -E '^== PID battery: [0-9]+' "$LOG" | sed -E 's/^== PID battery: ([0-9]+).*/\1/')"
  PID_SOURCE="dòng đầu log"
  case "$PID" in
    ''|*[!0-9]*)
      # Không có dòng PID trong log (trước Ngày 39): fallback
      # battery.pid dùng chung theo thư mục. Với log có dòng PID thì
      # nhánh này không bao giờ chạy, nên không còn nguy cơ đọc nhầm
      # PID của lần chạy mới.
      PID=""
      if [ -f "$PID_FILE" ]; then
        PID="$(head -1 "$PID_FILE" 2>/dev/null | tr -d '[:space:]')"
        PID_SOURCE="battery.pid (fallback — log không có dòng PID)"
      fi
      ;;
  esac
  case "$PID" in
    ''|*[!0-9]*)
      # PID hỏng/rỗng ở cả hai nguồn: bỏ qua, dùng hành vi cũ bên dưới.
      ;;
    *)
      if pid_alive "$PID"; then
        if [ "$STALE_S" -ge 900 ]; then
          # HUNG (Ngày 40): tiến trình còn sống nhưng log đứng ≥15
          # phút — kẹt mà không chết, PROCESS DEAD không bắt được.
          echo "HUNG — log đứng yên ${STALE_M} phút (≥15 phút) mà chưa có EXIT=, nhưng tiến trình battery (PID $PID, nguồn: $PID_SOURCE) vẫn còn sống — log: $LOG"
          echo "  bắt đầu: ${START:-?} | bước cuối: $STEP | kiểm lúc: $(vn_now)"
          exit 1
        fi
        echo "RUNNING — log đứng ${STALE_S}s (>5 phút) nhưng tiến trình battery còn sống (PID $PID, nguồn: $PID_SOURCE) — log: $LOG"
        echo "  bắt đầu: ${START:-?} | bước hiện tại: $STEP | kiểm lúc: $(vn_now)"
        exit 1
      else
        echo "PROCESS DEAD — log đứng yên ${STALE_M} phút mà chưa có EXIT=, tiến trình battery (PID $PID, nguồn: $PID_SOURCE) đã chết — log: $LOG"
        echo "  bắt đầu: ${START:-?} | bước cuối: $STEP | kiểm lúc: $(vn_now)"
        exit 1
      fi
      ;;
  esac
  # Không có PID nào để kiểm (log của battery cũ, trước Ngày 39-2):
  # giữ hành vi cũ — STALLED sau 10 phút, RUNNING nếu chưa tới.
fi

if [ "$STALE_S" -ge 600 ]; then
  echo "STALLED — log đứng yên ${STALE_M} phút (>10 phút) mà chưa có EXIT= — log: $LOG"
  echo "  bắt đầu: ${START:-?} | bước cuối: $STEP | kiểm lúc: $(vn_now)"
  exit 1
fi

echo "RUNNING — log: $LOG"
echo "  bắt đầu: ${START:-?} | bước hiện tại: $STEP | log đứng ${STALE_S}s | kiểm lúc: $(vn_now)"
exit 1
