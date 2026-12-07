#!/usr/bin/env bash
# db-failure-hint.sh — Ngày 72 P1 (tùy chọn, test-only).
#
# Khi precheck DB của run-battery.sh không tới được DB (EXIT=3), in thêm
# MỘT dòng chẩn đoán để người đọc log không nhầm với lỗi test:
#   - Probe báo "Can't reach database server" VÀ không còn cluster
#     Postgres nào (pg_lsclusters trống) → VM vừa bị thay:
#     "VM mới, cần rebuild baseline".
#   - "Can't reach database server" VÀ cluster còn nhưng down
#     → "Postgres chưa chạy".
#   - "Can't reach database server" VÀ cluster đang online
#     → gợi ý kiểm tra DATABASE_URL (host/port), KHÔNG kết luận VM mới.
#   - Lý do khác (vd: sai mật khẩu) hoặc lý do rỗng → không in gì thêm
#     (dòng "DB không kết nối được: <lý do>" của run-battery.sh đã đủ).
#
# Giao diện: db-failure-hint.sh "<lý do>" "<đầu ra pg_lsclusters>"
# ($2 bỏ trống thì đọc pg_lsclusters thật; test truyền $2 giả để không
# cần chạm Postgres thật. Lưu ý: $2 truyền rỗng tường minh nghĩa là
# "không còn cluster", khác với bỏ trống $2.)
#
# Chạy:  bash scripts/db-failure-hint.sh "<lý do>" ["<pg_lsclusters>"]
# Thoát 0 luôn (chỉ in gợi ý, không quyết định gì).
if [ "$#" -ge 2 ]; then
  CLUSTERS="$2"
else
  CLUSTERS="$(pg_lsclusters 2>/dev/null || true)"
fi
REASON="${1:-}"

case "$REASON" in
  *"Can't reach database server"*)
    if ! printf '%s\n' "$CLUSTERS" | grep -qE '^[0-9]+[[:space:]]'; then
      echo "== VM mới (không còn cluster Postgres) — cần rebuild baseline: bash scripts/rebuild-vm.sh =="
    elif printf '%s\n' "$CLUSTERS" | grep -qE '[[:space:]]down[[:space:]]'; then
      echo "== Postgres chưa chạy — thử: pg_ctlcluster 16 main start; nếu VM vừa bị thay thì chạy bash scripts/rebuild-vm.sh =="
    else
      echo "== Postgres đang chạy nhưng probe không tới được DB — kiểm tra DATABASE_URL (host/port) trong .env =="
    fi
    ;;
esac
exit 0
