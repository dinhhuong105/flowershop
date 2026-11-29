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
# - test:security dừng server đang chạy khi xong; test:db đặt lại
#   seo.allowIndexing=true — đặt lại false sau lần test:db cuối
#   (xem docs/van-hanh.md).
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

PORT="${PORT:-3000}"
declare -a RESULTS=()

run_step() {
  local name="$1"; shift
  echo "== verify: $name =="
  local start end elapsed
  start="$(date +%s)"
  if "$@" > "/tmp/verify-$name.log" 2>&1; then
    end="$(date +%s)"
    elapsed=$((end - start))
    echo "verify: $name — PASS (${elapsed}s)"
    RESULTS+=("$name: PASS (${elapsed}s)")
  else
    end="$(date +%s)"
    elapsed=$((end - start))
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
