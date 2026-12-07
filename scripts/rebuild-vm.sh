#!/usr/bin/env bash
# Dựng lại hạ tầng VM sau khi máy ảo bị thay, bằng MỘT lệnh — gói công
# thức đã dùng tay nhiều lần (Ngày 28–35). Idempotent: chạy lại trên VM
# đã dựng xong vẫn exit 0 (mọi bước đều bỏ qua phần đã có sẵn).
#
# Cách dùng:
#   bash scripts/rebuild-vm.sh
#
# Các bước:
#   1. gỡ mirror apt cogentco (kẹt apt-get update) nếu còn
#   2. cài postgresql-16 + Chrome đúng bản 158.0.8127.107 nếu thiếu/sai
#   3. khởi động PostgreSQL 16
#   4. tạo role + DB (~/workspace/rebuild-flower-db.mjs, IF NOT EXISTS)
#   5. prisma migrate deploy
#   6. npm run db:seed (upsert — chạy lại không tạo trùng)
#   7. scripts/recreate-test-data.ts (bỏ qua dữ liệu đã có)
#   8. đặt seo.allowIndexing=false (lập chỉ mục chỉ bật lúc go-live)
#   9. tự kiểm cuối: baseline phải 21 SP / 3 đơn / 4 danh mục,
#      allowIndexing=false, hai khóa sao lưu không tồn tại.
#      In PASS/FAIL từng mục + "TỰ KIỂM: PASS/FAIL", exit 0 chỉ khi
#      mọi bước + tự kiểm đều đạt.
#
# Không in DATABASE_URL hay mật khẩu ra stdout/log. Lệnh đọc .env chỉ
# chạy qua script .mjs/tsx có sẵn, không dùng `node -e` đọc .env thô.
set -uo pipefail

# Ghi log MỌI lần chạy ra file (bài học Ngày 73: lần rebuild đầu kết thúc
# FAIL nhưng không có log file để đối chiếu bước nào lỗi). Log nằm NGOÀI
# repo (~/workspace/rebuild-logs/) để không làm bẩn cây làm việc.
LOG_DIR="$HOME/workspace/rebuild-logs"
mkdir -p "$LOG_DIR"
LOG="$LOG_DIR/rebuild-vm-$(date -u +%Y%m%d-%H%M%S)-$$.log"
exec > >(tee -a "$LOG") 2>&1
echo "rebuild-vm: log → $LOG"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

EXPECTED_CHROME="158.0.8127.107"
FAILED=0
step() { echo "== rebuild-vm: $1 =="; }
fail() { echo "rebuild-vm: FAIL — $1"; FAILED=1; }

# --- 1. Gỡ mirror apt cogentco (kẹt apt-get update hàng chục phút) ---
step "1/9 gỡ mirror cogentco nếu còn"
SOURCES="/etc/apt/sources.list.d/ubuntu.sources"
if [ -f "$SOURCES" ] && grep -q "mirror.cogentco.com" "$SOURCES"; then
  if sudo -n sed -i 's| http://mirror.cogentco.com/pub/linux/ubuntu||g' "$SOURCES"; then
    echo "rebuild-vm: đã gỡ cogentco khỏi $SOURCES"
  else
    fail "không sửa được $SOURCES (cần sudo không mật khẩu)"
  fi
else
  echo "rebuild-vm: không có cogentco, bỏ qua"
fi

# --- 2. PostgreSQL 16 + Chrome (chỉ cài khi thiếu/sai bản) ---
step "2/9 kiểm tra postgresql-16 + Chrome"
NEED_APT=0
if ! dpkg -s postgresql-16 >/dev/null 2>&1; then
  echo "rebuild-vm: postgresql-16 chưa có"
  NEED_APT=1
else
  echo "rebuild-vm: postgresql-16 đã có"
fi
CHROME_VER="$(google-chrome --version 2>/dev/null | grep -oP '[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+' || true)"
if [ "$CHROME_VER" = "$EXPECTED_CHROME" ]; then
  echo "rebuild-vm: Chrome $CHROME_VER đúng bản, bỏ qua"
elif [ -n "$CHROME_VER" ]; then
  echo "rebuild-vm: CẢNH BÁO Chrome đang là $CHROME_VER (muốn $EXPECTED_CHROME) — giữ nguyên, không ép hạ cấp"
else
  echo "rebuild-vm: Chrome chưa có — cài từ gói stable của Google"
  NEED_APT=1
  DEB_DIR="$(mktemp -d)"
  trap 'rm -rf "$DEB_DIR"' EXIT
  if curl -fsSL -o "$DEB_DIR/google-chrome.deb" "https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb"; then
    sudo -n dpkg -i "$DEB_DIR/google-chrome.deb" >/dev/null 2>&1 || sudo -n apt-get install -f -y >/dev/null 2>&1 || true
    CHROME_VER="$(google-chrome --version 2>/dev/null | grep -oP '[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+' || true)"
    if [ -z "$CHROME_VER" ]; then
      fail "cài Chrome thất bại"
    elif [ "$CHROME_VER" != "$EXPECTED_CHROME" ]; then
      echo "rebuild-vm: CẢNH BÁO Chrome mới cài là $CHROME_VER (muốn $EXPECTED_CHROME) — Google đã đẩy stable mới hơn"
    else
      echo "rebuild-vm: Chrome $CHROME_VER đã cài"
    fi
  else
    fail "không tải được gói Chrome (kiểm tra mạng)"
  fi
fi
if [ "$NEED_APT" = "1" ]; then
  if sudo -n apt-get update && sudo -n apt-get install -y postgresql-16; then
    echo "rebuild-vm: apt update + cài postgresql-16 xong"
  else
    fail "apt-get update/install thất bại"
  fi
fi

# --- 3. Khởi động PostgreSQL 16 ---
step "3/9 khởi động PostgreSQL 16"
if pg_lsclusters 2>/dev/null | grep -q "^16.*online"; then
  echo "rebuild-vm: PostgreSQL 16 đã online"
elif sudo -n pg_ctlcluster 16 main start 2>/dev/null && pg_lsclusters 2>/dev/null | grep -q "^16.*online"; then
  echo "rebuild-vm: PostgreSQL 16 đã khởi động"
else
  fail "không khởi động được PostgreSQL 16"
fi

# --- 4. Tạo role + DB (IF NOT EXISTS) ---
step "4/9 tạo role + DB"
if [ -f "$HOME/workspace/rebuild-flower-db.mjs" ]; then
  if node "$HOME/workspace/rebuild-flower-db.mjs"; then
    echo "rebuild-vm: role + DB sẵn sàng"
  else
    fail "rebuild-flower-db.mjs thất bại"
  fi
else
  fail "không thấy ~/workspace/rebuild-flower-db.mjs"
fi

# --- 5. Migrate ---
step "5/9 prisma migrate deploy"
if ./node_modules/.bin/prisma migrate deploy; then
  echo "rebuild-vm: migrate deploy xong"
else
  fail "prisma migrate deploy thất bại"
fi

# --- 6. Seed (upsert) ---
step "6/9 npm run db:seed"
if npm run db:seed; then
  echo "rebuild-vm: seed xong"
else
  fail "db:seed thất bại"
fi

# --- 7. Dữ liệu test Ngày 7 (bỏ qua dữ liệu đã có) ---
step "7/9 recreate-test-data"
if ./node_modules/.bin/tsx scripts/recreate-test-data.ts; then
  echo "rebuild-vm: recreate-test-data xong"
else
  fail "recreate-test-data thất bại"
fi

# --- 8. Tắt lập chỉ mục (chỉ bật lúc go-live) ---
step "8/9 đặt seo.allowIndexing=false"
if printf "%s\n" \
  "UPDATE site_settings SET value = 'false' WHERE \"key\" = 'seo.allowIndexing';" \
  "INSERT INTO site_settings (\"key\", value) SELECT 'seo.allowIndexing', 'false' WHERE NOT EXISTS (SELECT 1 FROM site_settings WHERE \"key\" = 'seo.allowIndexing');" \
  | ./node_modules/.bin/prisma db execute --schema prisma/schema.prisma --stdin; then
  echo "rebuild-vm: allowIndexing=false đã đặt"
else
  fail "không đặt được seo.allowIndexing=false"
fi

# --- 9. Tự kiểm cuối: baseline 21/3/4, allowIndexing=false, 2 khóa sao lưu vắng ---
step "9/9 tự kiểm baseline"
BASELINE_JSON="$(./node_modules/.bin/tsx --env-file=.env e2e/lib/e2e-db.ts baseline 2>/dev/null || true)"
if [ -z "$BASELINE_JSON" ]; then
  fail "không đọc được baseline (e2e-db.ts baseline thất bại)"
else
  echo "rebuild-vm: baseline JSON: $BASELINE_JSON"
  SELFCHECK="$(printf '%s' "$BASELINE_JSON" | node --input-type=module -e '
import fs from "node:fs";
const j = JSON.parse(fs.readFileSync(0, "utf8"));
const checks = [
  ["products", j.products, 21],
  ["orders", j.orders, 3],
  ["categories", j.categories, 4],
  ["allowIndexing", j.allowIndexing, "false"],
  ["backupHold", j.backupHold, false],
  ["backupCountsConfirmedAt", j.backupCountsConfirmedAt, false],
];
let ok = true;
for (const [name, got, want] of checks) {
  const pass = got === want;
  if (!pass) ok = false;
  console.log(`tự kiểm ${name}: ${pass ? "PASS" : "FAIL"} (nhận ${JSON.stringify(got)}, muốn ${JSON.stringify(want)})`);
}
console.log(ok ? "TỰ KIỂM: PASS" : "TỰ KIỂM: FAIL");
process.exit(ok ? 0 : 1);
')"
  echo "$SELFCHECK"
  if [ "$SELFCHECK" = "${SELFCHECK%TỰ KIỂM: PASS}" ]; then
    fail "tự kiểm baseline không đạt"
  fi
fi

if [ "$FAILED" = "1" ]; then
  echo "rebuild-vm: KẾT QUẢ: FAIL — xem các bước FAIL ở trên"
  exit 1
fi
echo "rebuild-vm: KẾT QUẢ: PASS — VM đã dựng xong, baseline đúng"
exit 0
