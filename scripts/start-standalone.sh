#!/usr/bin/env bash
# Khởi động server standalone cho probe CDP (Ngày 16 #4).
#
# Tự làm, theo đúng thứ tự:
#   1. Dừng server cũ đang nghe trên cùng cổng — CHỈ khi đó là server
#      do chính script này khởi động trước đó (Ngày 45 Ưu tiên 3,
#      phát hiện 3): PID trên cổng phải khớp PID đã ghi trong file
#      .next/standalone-server.pid VÀ tiến trình đó phải là server
#      standalone của repo này (cwd là .next/standalone của repo +
#      tên tiến trình là "next-server" — Next tự đổi tên tiến trình nên
#      cmdline không còn chứa đường dẫn server.js, đã kiểm thực tế
#      Ngày 45). Nếu cổng do tiến trình khác giữ thì DỪNG LẠI và báo
#      (exit 1), KHÔNG tự tắt server của người khác.
#   2. Xóa cache đĩa của standalone (.next/standalone/.next/cache)
#      để server mới đọc cài đặt từ DB, không dùng cache cũ
#      (bài học Ngày 15: sửa site_settings bằng SQL không làm mất
#      hiệu lực unstable_cache).
#   3. Copy .next/static -> .next/standalone/.next/static và
#      public -> .next/standalone/public SAU build (next build tạo
#      lại toàn bộ .next/standalone/ nên copy cũ bị mất).
#   4. Khởi động server (node --env-file=.env).
#   5. Chờ trang chủ trả 200, rồi kiểm một chunk JS mà trang chủ
#      tham chiếu trả 200 — chỉ khi đó mới cho probe CDP chạy
#      (tránh FAIL giả Ngày 15: server thiếu CSS/JS, trang không
#      hydrate, form submit native).
#
# Cách dùng: bash scripts/start-standalone.sh [PORT]  (mặc định 3443)
#   PORT cũng đọc từ biến môi trường PORT nếu không truyền tham số.
#   Cổng mặc định 3443 là cổng RIÊNG của battery (Ngày 45): không trùng
#   :3000 của SeeCar / `next dev` mặc định, không trùng 3442 của server
#   riêng trong phép kiểm không lộ settings. Mọi bước battery đều dùng
#   cổng này (verify.sh, test-security.mjs, test:head).
#   NODE_BIN: đường dẫn node dùng để chạy server (mặc định
#   ~/tools/node22/bin/node nếu có, không thì `node` trên PATH).
# Thoát 0 khi server lên + chunk 200; thoát 1 kèm lý do khi lỗi.
# Log server: .next/standalone-server.log (nằm trong .next, đã gitignore).
# PID server đang chạy: .next/standalone-server.pid (ghi sau khi server
# lên, lấy PID thật đang nghe trên cổng từ `ss` — không dùng PID của
# tiến trình setsid/nohup, để verify.sh / test-security.mjs đối chiếu
# đúng trước khi kill).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PORT="${1:-${PORT:-3443}}"
# QUAN TRỌNG (Ngày 45): PHẢI export PORT — server standalone của Next đọc
# cổng từ biến môi trường PORT; nếu không export, node không thấy PORT và
# server rơi về mặc định 3000 (đã gây EADDRINUSE khi :3000 đã có server khác
# giữ — tái hiện khi chạy test:security lần đầu với cổng 3443). Trước Ngày 45
# lỗi này bị che vì cổng mặc định trùng đúng 3000.
export PORT
LOG="$ROOT/.next/standalone-server.log"
PID_FILE="$ROOT/.next/standalone-server.pid"

if [ -x "$HOME/tools/node22/bin/node" ]; then
  NODE_BIN="${NODE_BIN:-$HOME/tools/node22/bin/node}"
else
  NODE_BIN="${NODE_BIN:-node}"
fi

fail() {
  echo "start-standalone: LỖI: $*" >&2
  exit 1
}

# 0. Kiểm build đã có chưa (không tự build ở đây — build là bước riêng).
[ -f "$ROOT/.next/standalone/server.js" ] || fail "chưa có .next/standalone/server.js — chạy 'npm run build' trước."
[ -d "$ROOT/.next/static" ] || fail "chưa có .next/static — chạy 'npm run build' trước."
[ -d "$ROOT/public" ] || fail "thiếu thư mục public."
[ -f "$ROOT/.env" ] || fail "thiếu file .env (DATABASE_URL, ADMIN_PASSWORD_HASH...)."

# 1. Dừng server cũ trên cùng cổng — CHỈ khi đó là server của chính
#    mình (Ngày 45 Ưu tiên 3, phát hiện 3). Đối chiếu 2 lớp trước khi kill:
#      (a) PID đang giữ cổng (từ `ss`) phải khớp PID đã ghi trong
#          $PID_FILE lúc khởi động trước đó;
#      (b) tiến trình đó phải là server standalone của repo này
#          (cwd là $ROOT/.next/standalone + tên tiến trình bắt đầu bằng
#          "next-server" — chống PID bị hệ điều hành tái sử dụng cho
#          tiến trình khác).
#    Nếu cổng do tiến trình khác giữ (hoặc không có file PID để đối
#    chiếu) thì DỪNG LẠI và báo, KHÔNG tự tắt. File PID cũ (stale) mà
#    cổng đã trống thì xóa rồi chạy tiếp.
pid_on_port() {
  ss -ltnp 2>/dev/null | grep ":${PORT} " | grep -oP 'pid=\K[0-9]+' | head -1 || true
}
is_own_standalone_server() {
  local pid="$1"
  [ -n "$pid" ] || return 1
  # Next standalone tự đổi tên tiến trình thành "next-server (v...)" nên
  # /proc/<pid>/cmdline KHÔNG còn chứa đường dẫn server.js (đã kiểm thực
  # tế Ngày 45) — đối chiếu bằng 2 dấu khác: cwd của tiến trình phải là
  # $ROOT/.next/standalone (server.js tự chdir vào đó khi chạy) và
  # cmdline phải bắt đầu bằng "next-server".
  [ -r "/proc/$pid/cmdline" ] || return 1
  local cwd
  cwd="$(readlink "/proc/$pid/cwd" 2>/dev/null || true)"
  [ "$cwd" = "$ROOT/.next/standalone" ] || return 1
  tr '\0' ' ' < "/proc/$pid/cmdline" 2>/dev/null | grep -q "^next-server"
}
OLD_PID="$(pid_on_port)"
if [ -n "$OLD_PID" ]; then
  RECORDED_PID="$(cat "$PID_FILE" 2>/dev/null | tr -d '[:space:]' || true)"
  if [ "$OLD_PID" = "$RECORDED_PID" ] && is_own_standalone_server "$OLD_PID"; then
    echo "start-standalone: dừng server cũ của mình (PID $OLD_PID, khớp file PID) trên cổng $PORT..."
    kill "$OLD_PID" 2>/dev/null || true
    for _ in $(seq 1 10); do
      ss -ltn 2>/dev/null | grep -q ":${PORT} " || break
      sleep 0.5
    done
    ss -ltn 2>/dev/null | grep -q ":${PORT} " && fail "cổng $PORT vẫn bận sau khi dừng PID $OLD_PID."
  else
    fail "cổng $PORT đang bị tiến trình khác giữ (PID $OLD_PID, file PID ghi: ${RECORDED_PID:-"(không có)"}) — KHÔNG tự tắt server của người khác. Dừng tay tiến trình đó rồi chạy lại."
  fi
else
  # Cổng trống: file PID cũ (nếu có) là stale, xóa để lần sau khỏi nhầm.
  rm -f "$PID_FILE"
fi

# 2. Xóa cache đĩa của standalone (server mới đọc DB, không dùng cache cũ).
rm -rf "$ROOT/.next/standalone/.next/cache"

# 3. Copy static + public vào standalone (SAU build).
rm -rf "$ROOT/.next/standalone/.next/static" "$ROOT/.next/standalone/public"
cp -r "$ROOT/.next/static" "$ROOT/.next/standalone/.next/static"
cp -r "$ROOT/public" "$ROOT/.next/standalone/public"
echo "start-standalone: đã copy .next/static + public vào standalone."

# 4. Khởi động server (nền, tách khỏi terminal hiện tại).
# SITE_URL phải khớp cổng server đang nghe (Ngày 45): .env ghi
# SITE_URL=http://localhost:3000 (cổng dev mặc định) nhưng battery chạy
# trên cổng riêng 3443; nếu không ghi đè, canonical/og:image và URL ảnh
# upload sẽ trỏ :3000 trong khi server phục vụ trên :3443 → test:head
# FAIL (canonical sai origin so với đường chuẩn) và DELETE ảnh 400 (URL
# không khớp origin cấu hình). Biến môi trường của tiến trình thắng
# --env-file=.env của Node nên export ở đây là đủ; file .env gốc
# KHÔNG bị sửa.
cd "$ROOT"
export SITE_URL="http://localhost:${PORT}"
setsid nohup "$NODE_BIN" --env-file=.env .next/standalone/server.js > "$LOG" 2>&1 < /dev/null &
NEW_PID=$!
echo "start-standalone: server đang khởi động (PID $NEW_PID, log $LOG)..."

# 5. Chờ trang chủ trả 200 (tối đa 30 giây).
UP=""
for _ in $(seq 1 30); do
  CODE="$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:${PORT}/" || true)"
  if [ "$CODE" = "200" ]; then UP="1"; break; fi
  sleep 1
done
if [ -z "$UP" ]; then
  kill "$NEW_PID" 2>/dev/null || true
  rm -f "$PID_FILE"
  echo "--- 20 dòng cuối log server ---" >&2
  tail -20 "$LOG" >&2 || true
  fail "server không trả 200 sau 30 giây (xem log $LOG)."
fi
echo "start-standalone: trang chủ trả 200."

# 6. Kiểm một chunk JS mà trang chủ tham chiếu trả 200.
CHUNK="$(curl -s "http://localhost:${PORT}/" | grep -o '/_next/static/chunks/[^"]*\.js' | head -1 || true)"
[ -n "$CHUNK" ] || fail "không tìm thấy chunk JS nào trong HTML trang chủ."
CHUNK_CODE="$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:${PORT}${CHUNK}")"
[ "$CHUNK_CODE" = "200" ] || fail "chunk $CHUNK trả $CHUNK_CODE (kỳ vọng 200)."
echo "start-standalone: chunk $CHUNK trả 200."

# Ghi PID thật đang nghe trên cổng (từ `ss`) vào file PID — đây là PID
# mà verify.sh / test-security.mjs đối chiếu trước khi kill (Ngày 45).
# Không dùng NEW_PID (PID của tiến trình setsid/nohup) để tránh lệch
# nếu setsid fork.
LISTEN_PID="$(pid_on_port)"
if [ -n "$LISTEN_PID" ] && is_own_standalone_server "$LISTEN_PID"; then
  echo "$LISTEN_PID" > "$PID_FILE"
  echo "start-standalone: OK — server PID $LISTEN_PID trên cổng $PORT (file PID: $PID_FILE)."
else
  kill "$NEW_PID" 2>/dev/null || true
  rm -f "$PID_FILE"
  fail "server trả 200 nhưng không xác định được PID của chính mình đang nghe trên cổng $PORT qua ss / cwd / tên tiến trình (NEW_PID=$NEW_PID) — đã dừng server vừa khởi động vì không ghi được file PID để dừng an toàn sau này."
fi
