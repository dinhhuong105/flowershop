#!/usr/bin/env bash
# Cổng kiểm tra toàn bộ trước khi đẩy (Ngày 24 A6):
#   npm run verify
# Chạy tuần tự: typecheck → lint → unit → og-image → build → test:db →
# test:security (kèm migrate diff). Bước nào rớt thì dừng ngay và
# thoát khác 0; mỗi bước in PASS/FAIL + thời gian.
#
# Ngày 55 P2: build chạy TRƯỚC test-db để khối HTTP của test quyền
# (bulk-toggle-auth.db.test.ts) kiểm đúng bản build mới — trước đây
# test-db chạy trước build nên khối HTTP kiểm build cũ còn lại, và
# tự bỏ qua nếu chưa có build (battery lần đầu sau khi gỡ requireAdmin
# vẫn có thể xanh).
#
# Lưu ý (bài học Ngày 23/24):
# - Build khi server standalone đang chạy sẽ xóa
#   .next/standalone-server.log → test:security báo S4 FAIL giả,
#   nên script dừng server trên cổng battery (3443, Ngày 45) trước
#   bước build — CHỈ khi đó là server do chính battery khởi động
#   (đối chiếu PID trên cổng với file .next/standalone-server.pid +
#   cwd là .next/standalone của repo + tên tiến trình bắt đầu bằng
#   "next-server"). Nếu cổng do tiến
#   trình khác giữ thì DỪNG LẠI và báo, KHÔNG tự tắt. Sau verify,
#   khởi động lại bằng bash scripts/start-standalone.sh 3443.
# - test:security dừng server đang chạy khi xong; test-db không còn để
#   lại seo.allowIndexing=true (Ngày 38-1: settings.db.test.ts trả DB
#   về trạng thái đầu vào trong after(), e2e-db.db.test.ts tự đặt
#   false trong before() rồi trả lại trong after()).
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

PORT="${PORT:-3443}"
PID_FILE="$ROOT/.next/standalone-server.pid"
declare -a RESULTS=()

# Đọc seo.allowIndexing hiện tại qua CLI baseline (chẩn đoán Ngày
# 38-3); không làm rớt bước nếu đọc không được.
allow_indexing_value() {
  ./node_modules/.bin/tsx e2e/lib/e2e-db.ts baseline 2>/dev/null \
    | grep -o '"allowIndexing":"[^"]*"' | head -1 | sed 's/"allowIndexing":"//; s/"//' \
    || echo "(không đọc được)"
}

run_step() {
  local name="$1"; shift
  echo "== verify: $name =="
  local start end elapsed
  start="$(date +%s)"
  if [ "$name" = "test-db" ]; then
    echo "verify: allowIndexing trước test-db: $(allow_indexing_value)"
  fi
  if "$@" > "/tmp/verify-$name.log" 2>&1; then
    end="$(date +%s)"
    elapsed=$((end - start))
    if [ "$name" = "test-db" ]; then
      echo "verify: allowIndexing sau test-db: $(allow_indexing_value)"
      # Chặn tự động (Ngày 38-4): tóm tắt "fail 0" vẫn có thể giấu lỗi
      # ở hook after() — log có mục "failing tests" thì bước FAIL.
      if ! bash scripts/check-test-db-log.sh "/tmp/verify-$name.log"; then
        echo "verify: $name — FAIL (${elapsed}s) — log có mục 'failing tests' dù tóm tắt fail 0"
        RESULTS+=("$name: FAIL (${elapsed}s)")
        echo "== verify: TÓM TẮT =="
        printf '%s\n' "${RESULTS[@]}"
        exit 1
      fi
    fi
    echo "verify: $name — PASS (${elapsed}s)"
    RESULTS+=("$name: PASS (${elapsed}s)")
  else
    end="$(date +%s)"
    elapsed=$((end - start))
    if [ "$name" = "test-db" ]; then
      echo "verify: allowIndexing sau test-db: $(allow_indexing_value)"
    fi
    echo "verify: $name — FAIL (${elapsed}s) — xem /tmp/verify-$name.log"
    RESULTS+=("$name: FAIL (${elapsed}s)")
    echo "== verify: TÓM TẮT =="
    printf '%s\n' "${RESULTS[@]}"
    exit 1
  fi
}

# Dừng server standalone cũ trên cổng battery — CHỈ khi đó là server
# do chính battery khởi động (Ngày 45 Ưu tiên 3, phát hiện 3). Đối
# chiếu 2 lớp trước khi kill: (a) PID trên cổng (từ `ss`) khớp PID đã
# ghi trong $PID_FILE; (b) tiến trình đó là server standalone của repo
# này (cwd là .next/standalone của repo + tên tiến trình "next-server" —
# chống PID bị hệ điều hành tái sử dụng; Next tự đổi tên tiến trình nên
# cmdline không còn chứa đường dẫn server.js, đã kiểm thực tế Ngày 45).
# Nếu cổng do tiến trình khác giữ (hoặc không có file PID để đối chiếu)
# thì DỪNG LẠI, báo rõ, exit 1 — KHÔNG tự tắt server của người khác.
# Cổng trống thì xóa file PID cũ (stale).
stop_server_on_port() {
  local pid recorded_pid
  pid="$(ss -ltnp 2>/dev/null | grep ":${PORT} " | grep -oP 'pid=\K[0-9]+' | head -1 || true)"
  if [ -z "$pid" ]; then
    rm -f "$PID_FILE"
    return 0
  fi
  recorded_pid="$(cat "$PID_FILE" 2>/dev/null | tr -d '[:space:]' || true)"
  if [ "$pid" != "$recorded_pid" ]; then
    echo "verify: FAIL — cổng $PORT đang bị tiến trình khác giữ (PID $pid, file PID ghi: ${recorded_pid:-"(không có)"}) — KHÔNG tự tắt server của người khác. Dừng tay tiến trình đó rồi chạy lại."
    exit 1
  fi
  if [ "$(readlink "/proc/$pid/cwd" 2>/dev/null || true)" != "$ROOT/.next/standalone" ] || ! tr '\0' ' ' < "/proc/$pid/cmdline" 2>/dev/null | grep -q "^next-server"; then
    echo "verify: FAIL — PID $pid trên cổng $PORT khớp file PID nhưng cwd/tên tiến trình không phải server standalone của repo này (có thể PID đã bị tái sử dụng) — KHÔNG tự tắt. Kiểm tra tay rồi chạy lại."
    exit 1
  fi
  echo "verify: dừng server standalone của mình (PID $pid, khớp file PID) trên cổng $PORT trước khi build..."
  kill "$pid" 2>/dev/null || true
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    ss -ltn 2>/dev/null | grep -q ":${PORT} " || break
    sleep 1
  done
  if ss -ltn 2>/dev/null | grep -q ":${PORT} "; then
    echo "verify: FAIL — cổng $PORT vẫn bận sau khi dừng PID $pid."
    exit 1
  fi
  rm -f "$PID_FILE"
}

run_step "typecheck" npm run typecheck
run_step "lint" npm run lint
# Chống bỏ sót test (Ngày 63 P2): file test trên đĩa mà chưa đăng
# ký trong package.json thì FAIL ngay, trước khi chạy unit.
run_step "test-registration" npm run test:registration
# Chống rào chắn battery-head bị mục mà không ai biết (Ngày 67 P3):
# file .test.sh nằm ngoài phạm vi quét của test:registration, nên phải
# chạy trực tiếp ở đây. CI thật vẫn chưa có (ci.yml chưa được dán) —
# battery là nơi duy nhất chạy bước này, không giả vờ CI đã chạy.
run_step "test-battery-head" npm run test:battery-head
# Chống helper chẩn đoán DB bị mục mà không ai biết (Ngày 72 P1):
# file .test.sh nằm ngoài phạm vi quét của test:registration, nên phải
# chạy trực tiếp ở đây — cùng lý do như test-battery-head ở trên.
run_step "test-db-failure-hint" npm run test:db-failure-hint
# Chống đường ghi isActive lọt hàng rào (Ngày 64 P1): file src/ nào
# ghi Product.isActive ngoài danh sách cho phép thì FAIL ngay.
run_step "test-isactive-writes" npm run test:isactive-writes
run_step "unit" npm test
# Test og-image của go-live-check.sh (Ngày 47, phát hiện 2 Ngày 46):
# shell test nhanh, không cần server/DB/build nên chạy ngay sau unit.
run_step "og-image" bash scripts/go-live-check-og-image.test.sh

stop_server_on_port
run_step "build" npm run build
run_step "test-db" npm run test:db
run_step "test-security" npm run test:security

echo "== verify: TÓM TẮT =="
printf '%s\n' "${RESULTS[@]}"
echo "verify: TẤT CẢ PASS — nhớ khởi động lại server: bash scripts/start-standalone.sh $PORT"
