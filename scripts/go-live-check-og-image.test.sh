#!/usr/bin/env bash
# Test red-first cho home-og-image — Ngày 46, ưu tiên 2.
#
# Chỉ assert dòng home-og-image trong output của scripts/go-live-check.sh
# (các dòng HTTPS/sitemap/... sẽ FAIL trên localhost, không assert).
#
# Cách giả lập:
#   - Server giả cục bộ (python3 -m http.server) phục vụ home.html
#     theo từng trường hợp (+ /uploads/x.jpg thật cho trường hợp 10).
#   - curl giả trong PATH của test: URL trỏ về server cục bộ thì
#     chuyển cho curl thật; URL ảnh ngoài thì trả mã HTTP +
#     Content-Type giả theo FAKE_IMG_CODE / FAKE_IMG_TYPE.
#
# Chạy:  bash scripts/go-live-check-og-image.test.sh
# Thoát 0 khi cả 18 trường hợp đúng kỳ vọng, 1 khi có trường hợp sai.
# Trường hợp 12–13 thêm Ngày 47 (Ưu tiên 2): đoạn .. thường và
# dạng mã hóa %2e trong path og:image phải FAIL.
# Trường hợp 14–18 thêm Ngày 48 (Ưu tiên 2): cắt query/fragment
# khỏi path trước khi xét (14–16), bổ sung bao phủ đoạn . và %2E
# hoa (17–18).
set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$SCRIPT_DIR/.."
CHECK="$REPO/scripts/go-live-check.sh"

# Host Blob của dự án — CHỈ là dữ liệu test, KHÔNG hard-code vào script.
BLOB="sv2gh55kprjxi3pk.public.blob.vercel-storage.com"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# --- curl giả ---
FAKEBIN="$TMP/fakebin"
mkdir -p "$FAKEBIN"
cat > "$FAKEBIN/curl" <<'EOF'
#!/usr/bin/env bash
# curl giả cho test og-image: URL local -> curl thật, URL khác -> giả.
REAL_CURL=/usr/bin/curl
url="${@: -1}"
case "$url" in
  http://127.0.0.1:*|http://localhost:*)
    exec "$REAL_CURL" "$@"
    ;;
esac
code="${FAKE_IMG_CODE:-404}"
ctype="${FAKE_IMG_TYPE:-text/html}"
hdr=""; body=""
while [ $# -gt 0 ]; do
  case "$1" in
    -D) hdr="$2"; shift 2 ;;
    -o) body="$2"; shift 2 ;;
    *) shift ;;
  esac
done
[ -n "$hdr" ] && printf 'HTTP/1.1 %s X\r\nContent-Type: %s\r\n\r\n' "$code" "$ctype" > "$hdr"
[ -n "$body" ] && : > "$body"
printf '%s' "$code"
exit 0
EOF
chmod +x "$FAKEBIN/curl"

# Ảnh JPEG 1x1 thật (cho trường hợp 10, server cục bộ phục vụ).
printf 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' | base64 -d > "$TMP/x.png"
# (đặt tên x.jpg để python http.server đoán Content-Type image/jpeg)

free_port() {
  python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()'
}

VN_NOW="$(date -u -d "@$(( $(date +%s) + 25200 ))" '+%Y-%m-%d %H:%M:%S VN')"
echo "Test home-og-image — $VN_NOW"
echo "Script: $CHECK"
echo

PASS_N=0
FAIL_N=0

# run_case <số> <og-image | "" = không có og:image> <image-host | "">
#           <fake-code> <fake-type> <kỳ-vọng: PASS|FAIL|INFO>
# og-image "__BASE__" được thay bằng base URL cục bộ.
run_case() {
  local num="$1" og="$2" ihost="${3:-}" fcode="${4:-200}" ftype="${5:-image/jpeg}" expect="$6"
  local casedir="$TMP/case$num"
  mkdir -p "$casedir/uploads"
  cp "$TMP/x.png" "$casedir/uploads/x.jpg"
  printf '<loc>http://x/</loc>\n' > "$casedir/sitemap.xml"
  printf 'Sitemap: http://x/sitemap.xml\n' > "$casedir/robots.txt"
  local port
  port="$(free_port)"
  local base="http://127.0.0.1:$port"
  local ogline=""
  if [ -n "$og" ]; then
    og="${og//__BASE__/$base}"
    ogline="<meta property=\"og:image\" content=\"$og\">"
  fi
  cat > "$casedir/index.html" <<EOF
<!doctype html><html><head>
<link rel="canonical" href="$base/">
$ogline
</head><body>test</body></html>
EOF
  # python http.server phục vụ index.html ở / (cần tên index.html).
  (cd "$casedir" && exec python3 -m http.server "$port" --bind 127.0.0.1 >/dev/null 2>&1) &
  local srvpid=$!
  local i
  for i in $(seq 1 50); do
    /usr/bin/curl -s -o /dev/null "http://127.0.0.1:$port/" 2>/dev/null && break
    sleep 0.1
  done
  local args=("$base")
  [ -n "$ihost" ] && args+=(--image-host "$ihost")
  local out rc
  out="$(PATH="$FAKEBIN:$PATH" FAKE_IMG_CODE="$fcode" FAKE_IMG_TYPE="$ftype" bash "$CHECK" "${args[@]}" 2>&1)"; rc=$?
  kill "$srvpid" 2>/dev/null || true
  wait "$srvpid" 2>/dev/null || true
  local line got
  line="$(printf '%s\n' "$out" | grep '^home-og-image' || echo "")"
  if [ -z "$line" ]; then
    # Script không in dòng home-og-image (vd code cũ exit 2 vì
    # không biết --image-host) — tính là không đạt kỳ vọng PASS/FAIL/INFO.
    line="(không có dòng home-og-image; script thoát $rc)"
    got="NONE"
  else
    got="$(printf '%s' "$line" | awk '{print $2}')"
  fi
  local verdict="MISMATCH"
  if [ "$got" = "$expect" ]; then verdict="OK"; PASS_N=$((PASS_N + 1)); else FAIL_N=$((FAIL_N + 1)); fi
  printf 'Case %2s: expect=%-4s got=%-4s [%s]\n' "$num" "$expect" "$got" "$verdict"
  printf '         %s\n' "$line"
}

run_case 1  "https://$BLOB/uploads/x.jpg"                      "$BLOB" 200 image/jpeg PASS
run_case 2  "https://$BLOB/uploads/x.jpg"                      ""      200 image/jpeg FAIL
run_case 3  "https://otherstore.public.blob.vercel-storage.com/uploads/x.jpg" "$BLOB" 200 image/jpeg FAIL
run_case 4  "https://$BLOB.evil.com/uploads/x.jpg"             "$BLOB" 200 image/jpeg FAIL
run_case 5  "https://evil.com/$BLOB/uploads/x.jpg"             "$BLOB" 200 image/jpeg FAIL
run_case 6  "http://$BLOB/uploads/x.jpg"                       "$BLOB" 200 image/jpeg FAIL
run_case 7  "https://$BLOB/other/x.jpg"                        "$BLOB" 200 image/jpeg FAIL
run_case 8  "https://$BLOB/uploads/x.jpg"                      "$BLOB" 404 text/html  FAIL
run_case 9  "https://$BLOB/uploads/x.jpg"                      "$BLOB" 200 text/html  FAIL
run_case 10 "__BASE__/uploads/x.jpg"                           ""      200 image/jpeg PASS
run_case 11 ""                                                 ""      200 image/jpeg INFO
run_case 12 "https://$BLOB/uploads/../other/x.jpg"             "$BLOB" 200 image/jpeg FAIL
run_case 13 "https://$BLOB/uploads/%2e%2e/other/x.jpg"         "$BLOB" 200 image/jpeg FAIL
run_case 14 "https://$BLOB/uploads/..?v=1"                     "$BLOB" 200 image/jpeg FAIL
run_case 15 "https://$BLOB/uploads/..#a"                       "$BLOB" 200 image/jpeg FAIL
run_case 16 "https://$BLOB/uploads/x.jpg?v=/.."                "$BLOB" 200 image/jpeg PASS
run_case 17 "https://$BLOB/uploads/./x.jpg"                    "$BLOB" 200 image/jpeg FAIL
run_case 18 "https://$BLOB/uploads/%2E%2E/other/x.jpg"         "$BLOB" 200 image/jpeg FAIL

echo
echo "Đúng kỳ vọng: $PASS_N/18, sai: $FAIL_N/18"
if [ "$FAIL_N" -gt 0 ]; then exit 1; fi
exit 0
