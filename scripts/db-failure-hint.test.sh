#!/usr/bin/env bash
# Test red-first cho scripts/db-failure-hint.sh — Ngày 72 P1 (tùy chọn).
#
# Khi precheck DB của run-battery.sh không tới được DB (EXIT=3), helper này
# in thêm MỘT dòng chẩn đoán để tránh nhầm với lỗi test:
#   - "Can't reach database server" + không còn cluster Postgres
#     → "VM mới, cần rebuild baseline" (VM đã bị thay).
#   - "Can't reach database server" + cluster còn nhưng down
#     → "Postgres chưa chạy".
#   - "Can't reach database server" + cluster đang online
#     → gợi ý kiểm tra DATABASE_URL (host/port), KHÔNG kết luận VM mới.
#   - Lý do khác (vd: sai mật khẩu) hoặc lý do rỗng → không in gì thêm
#     (dòng "DB không kết nối được: <lý do>" của run-battery.sh đã đủ).
#
# Giao diện: db-failure-hint.sh "<lý do>" "<đầu ra pg_lsclusters>"
# ($2 bỏ trống thì đọc pg_lsclusters thật; test truyền $2 giả để không
# cần chạm Postgres thật.)
#
# Chạy:  bash scripts/db-failure-hint.test.sh
# Thoát 0 khi cả 5 trường hợp đúng kỳ vọng, 1 khi có trường hợp sai.
set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$SCRIPT_DIR/.."
HINT="$REPO/scripts/db-failure-hint.sh"

PASS=0
FAIL=0

# $1: tên ca; $2: kỳ vọng ("VM_MOI" | "PG_DOWN" | "GENERIC" | "EMPTY"); $3: lý do; $4: pg_lsclusters giả
check() {
  local name="$1" expect="$2" reason="$3" clusters="$4"
  local out
  out="$("$HINT" "$reason" "$clusters" 2>&1)"
  local ok=0
  case "$expect" in
    VM_MOI)   [[ "$out" == *"VM mới"* && "$out" == *"rebuild-vm.sh"* ]] && ok=1 ;;
    PG_DOWN)  [[ "$out" == *"Postgres chưa chạy"* && "$out" != *"VM mới"* ]] && ok=1 ;;
    GENERIC)  [[ -n "$out" && "$out" != *"VM mới"* && "$out" == *"DATABASE_URL"* ]] && ok=1 ;;
    EMPTY)    [[ -z "$out" ]] && ok=1 ;;
  esac
  if [ "$ok" = 1 ]; then
    PASS=$((PASS + 1)); echo "PASS: $name"
  else
    FAIL=$((FAIL + 1)); echo "FAIL: $name — đầu ra: [$out]"
  fi
}

REACH='Can'"'"'t reach database server at `localhost:5432`'
AUTH='password authentication failed for user "hoa"'
CLUSTER_DOWN='Ver Cluster Port Status Owner    Data directory              Log file
16  main    5432 down   postgres /var/lib/postgresql/16/main /var/log/postgresql/postgresql-16-main.log'
CLUSTER_UP='Ver Cluster Port Status Owner    Data directory              Log file
16  main    5432 online postgres /var/lib/postgresql/16/main /var/log/postgresql/postgresql-16-main.log'

check "khong-toi-duoc + khong-con-cluster -> VM moi" VM_MOI "$REACH" ""
check "khong-toi-duoc + cluster-down -> Postgres chua chay" PG_DOWN "$REACH" "$CLUSTER_DOWN"
check "khong-toi-duoc + cluster-online -> goi-y DATABASE_URL" GENERIC "$REACH" "$CLUSTER_UP"
check "sai-mat-khau -> khong in them" EMPTY "$AUTH" ""
check "ly-do-rong -> khong in them" EMPTY "" ""

echo "TỔNG: $PASS PASS, $FAIL FAIL"
[ "$FAIL" = 0 ]
