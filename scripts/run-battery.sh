#!/usr/bin/env bash
# Chạy battery dài (verify:full) và ghi log vào thư mục bền vững trong
# workspace — KHÔNG dùng /tmp (VM thay là mất log), kèm dòng EXIT=<mã>
# + timestamp ở cuối. Ngày 36 B: biện pháp cứng chống lỗi chờ tín hiệu
# (§8.1 — đọc log theo mốc cố định mỗi 5 phút, không "chờ tín hiệu").
# Ngày 40-5 (truy vết): đầu log ghi HEAD + trạng thái cây làm việc, để
# một battery EXIT=0 luôn gắn được với đúng mã nguồn đã chạy; cây bẩn
# thì ghi kèm hash sha256 của toàn bộ diff, gồm cả file mới chưa commit.
# Ngày 66 P3(a): cuối log ghi thêm HEAD lúc kết thúc + CẢNH BÁO nếu HEAD
# đổi trong lúc chạy; scripts/check-battery-head.sh đối chiếu log với
# cây sẽ đẩy (HEAD đầu = HEAD cuối = SHA đích, cây sạch — ngoại lệ đứng:
# chỉ bẩn `.github/workflows/` chưa commit vẫn PASS vì ci.yml không bao
# giờ được commit, token GitHub thiếu scope workflow — EXIT=0).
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

# Truy vết (Ngày 40, Ưu tiên 5): HEAD + trạng thái cây làm việc tại lúc
# battery bắt đầu. Cây sạch = `git status --porcelain` rỗng. Cây bẩn
# thì hash sha256 của toàn bộ diff: `git diff HEAD` (đổi trên file đã
# track, cả staged lẫn unstaged) CỘNG nội dung từng file mới chưa
# commit — file mới không có trong `git diff` nên phải băm riêng, mỗi
# file kèm đường dẫn để đổi tên file cũng đổi hash. Không dùng
# `git add --intent-to-add` (sẽ sửa index của repo). Nếu không phải
# repo git thì ghi rõ "(không xác định)" thay vì nhận vơ là sạch.
if git -C "$ROOT" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  HEAD_SHA="$(git -C "$ROOT" rev-parse HEAD)"
  STATUS_LINES="$(git -C "$ROOT" status --porcelain)"
  if [ -z "$STATUS_LINES" ]; then
    TREE_STATE="sạch"
    TREE_HASH=""
  else
    TREE_STATE="có thay đổi chưa commit"
    TREE_HASH="$(
      {
        git -C "$ROOT" diff HEAD 2>/dev/null
        git -C "$ROOT" ls-files --others --exclude-standard -z 2>/dev/null |
          while IFS= read -r -d '' f; do
            printf -- '--- file mới chưa commit: %s\n' "$f"
            sha256sum "$ROOT/$f" 2>/dev/null
          done
      } | sha256sum | cut -d' ' -f1
    )"
  fi
else
  HEAD_SHA="(không phải repo git)"
  STATUS_LINES=""
  TREE_STATE="(không xác định)"
  TREE_HASH=""
fi

{
  echo "== battery bắt đầu: $START =="
  echo "== lệnh: npm run verify:full (từ $ROOT) =="
  echo "== PID battery: $$ (file: $PID_FILE) =="
  echo "== HEAD: $HEAD_SHA =="
  echo "== cây làm việc: $TREE_STATE =="
  if [ "$TREE_STATE" = "có thay đổi chưa commit" ]; then
    echo "== git status --porcelain: =="
    printf '%s\n' "$STATUS_LINES"
    echo "== hash diff (gồm file mới chưa commit): $TREE_HASH =="
  fi
  echo "== log từng bước: $RUN_DIR =="
} > "$LOG"

cd "$ROOT"

# Kiểm kết nối DB NGAY ĐẦU, trước verify:full (Ngày 41, Ưu tiên 3):
# battery #2 Ngày 40 kẹt 0 CPU vì PostgreSQL chưa lên sau VM thay mà
# battery vẫn chạy tiếp vào verify. Probe dùng đúng PrismaClient mà
# test:db dùng (src/lib/db.ts) nên đọc đúng DATABASE_URL mà verify.sh
# dùng — Prisma tự đọc .env, --env-file=.env chỉ làm tường minh thêm.
# Không dùng pg_isready: phải tự tách host/port khỏi URL trong bash
# (dễ sai khi mật khẩu chứa ký tự đặc biệt) mà chỉ chứng minh được
# cổng TCP mở, không chứng minh được đăng nhập đúng hay DB tồn tại.
# Timeout 10s (probe thường xong <1s); quá 10s coi như DB sập.
# Không kết nối được thì ghi lý do + EXIT=3, KHÔNG chạy tiếp.
DB_PROBE_JS='import("./src/lib/db.ts").then(async (m) => { await m.db.$queryRawUnsafe("SELECT 1"); await m.db.$disconnect(); }).catch((e) => { const lines = String((e && e.message) || e).split("\n").map((s) => s.trim()).filter(Boolean); const reason = lines.find((s) => !s.startsWith("Invalid `prisma")) || lines[0] || "không rõ lý do"; console.error("DB-REASON: " + reason); process.exit(1); });'
DB_PROBE_OUT=""
DB_PROBE_CODE=0
DB_PROBE_OUT="$(timeout 10 ./node_modules/.bin/tsx --env-file=.env -e "$DB_PROBE_JS" 2>&1)" || DB_PROBE_CODE=$?
if [ "$DB_PROBE_CODE" -ne 0 ]; then
  DB_REASON="$(printf '%s\n' "$DB_PROBE_OUT" | grep -m1 '^DB-REASON: ' | sed 's/^DB-REASON: //')"
  if [ "$DB_PROBE_CODE" = "124" ]; then
    DB_REASON="hết timeout 10s khi kiểm kết nối DB"
  elif [ -z "$DB_REASON" ]; then
    DB_REASON="(không đọc được lý do — probe thoát mã $DB_PROBE_CODE)"
  fi
  {
    echo "== DB không kết nối được: $DB_REASON =="
    echo "== battery dừng sớm, không chạy verify:full =="
    # Ngày 72 P1: in thêm một dòng chẩn đoán để tránh nhầm với lỗi test
    # (VM bị thay ở Ngày 68 và Ngày 71 đều dừng ở đây với EXIT=3).
    # Helper chỉ kết luận "VM mới" khi không còn cluster Postgres nào.
    bash scripts/db-failure-hint.sh "$DB_REASON" "$(pg_lsclusters 2>/dev/null || true)" || true
    printf '%s\n' "$DB_PROBE_OUT" | grep -v '^DB-REASON: ' || true
  } >> "$LOG"
  CODE=3
else
  npm run verify:full >> "$LOG" 2>&1
  CODE=$?
fi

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
# Rào chắn Ngày 66 P3(a): ghi lại HEAD lúc kết thúc để đối chiếu với
# HEAD lúc bắt đầu — battery chỉ bao phủ đúng cây sẽ đẩy khi hai HEAD
# bằng nhau. Nếu HEAD đổi trong lúc chạy (ai đó commit thêm giữa
# chừng), ghi CẢNH BÁO rõ ràng; scripts/check-battery-head.sh sẽ
# FAIL khi đối chiếu log này với cây sẽ đẩy.
END_HEAD_SHA="$(git -C "$ROOT" rev-parse HEAD 2>/dev/null || echo "(không xác định)")"
{
  echo "== battery kết thúc: $END =="
  echo "== HEAD lúc kết thúc: $END_HEAD_SHA =="
  if [ "$END_HEAD_SHA" != "$HEAD_SHA" ]; then
    echo "== CẢNH BÁO: HEAD đổi trong lúc battery chạy ($HEAD_SHA → $END_HEAD_SHA) — battery KHÔNG bao phủ cây cuối; chạy lại battery trên cây sẽ đẩy =="
  fi
  echo "EXIT=$CODE"
} >> "$LOG"

# Battery đã ghi EXIT= → xóa PID file để lần sau không đọc nhầm PID cũ.
rm -f "$PID_FILE"

echo "battery xong: EXIT=$CODE — log: $LOG — log từng bước: $RUN_DIR"
exit "$CODE"
