#!/usr/bin/env bash
# Cổng kiểm tra toàn bộ trước khi đẩy (Ngày 24 A6):
#   npm run verify
# Chạy tuần tự: typecheck → lint → unit → test:db → build →
# test:security (kèm migrate diff). Bước nào rớt thì dừng ngay và
# thoát khác 0; mỗi bước in PASS/FAIL + thời gian.
#
# Lưu ý (bài học Ngày 23/24):
# - Build khi server standalone đang chạy sẽ xóa
#   .next/standalone-server.log → test:security báo S4 FAIL giả,
#   nên script dừng server trên cổng 3000 trước bước build (lấy PID
#   chính xác từ ss). Sau verify, khởi động lại bằng
#   bash scripts/start-standalone.sh 3000.
# - test:security dừng server đang chạy khi xong; test-db không còn để
#   lại seo.allowIndexing=true (Ngày 38-1: settings.db.test.ts trả DB
#   về trạng thái đầu vào trong after(), e2e-db.db.test.ts tự đặt
#   false trong before() rồi trả lại trong after()).
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

PORT="${PORT:-3000}"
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

stop_server_on_port() {
  local pid
  pid="$(ss -ltnp 2>/dev/null | grep ":${PORT} " | grep -oP 'pid=\K[0-9]+' | head -1 || true)"
  if [ -n "$pid" ]; then
    echo "verify: dừng server standalone cũ (PID $pid) trên cổng $PORT trước khi build..."
    kill "$pid" 2>/dev/null || true
    for _ in 1 2 3 4 5 6 7 8 9 10; do
      ss -ltn 2>/dev/null | grep -q ":${PORT} " || break
      sleep 1
    done
    if ss -ltn 2>/dev/null | grep -q ":${PORT} "; then
      echo "verify: FAIL — cổng $PORT vẫn bận sau khi dừng PID $pid."
      exit 1
    fi
  fi
}

run_step "typecheck" npm run typecheck
run_step "lint" npm run lint
run_step "unit" npm test

stop_server_on_port
run_step "test-db" npm run test:db
run_step "build" npm run build
run_step "test-security" npm run test:security

echo "== verify: TÓM TẮT =="
printf '%s\n' "${RESULTS[@]}"
echo "verify: TẤT CẢ PASS — nhớ khởi động lại server: bash scripts/start-standalone.sh $PORT"
