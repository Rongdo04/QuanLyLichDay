#!/usr/bin/env bash
# Cập nhật phần mềm trên máy chủ lên bản mới nhất của nhánh main (hoặc đúng commit được chỉ định).
# Chạy bằng quyền root:  sudo bash /opt/qlld/app/deploy/deploy.sh [commit]
# GitHub Actions gọi lệnh này qua SSH sau khi test đạt. Lỗi ở bất kỳ bước nào → quay lại bản đang chạy.
#
# Dữ liệu (DATA_DIR=/var/lib/qlld/data) và file .env không bị đụng tới.

# Cả script nằm trong hàm: git reset bên dưới có thể đổi chính file này khi đang chạy,
# bash phải đọc hết trước khi thực hiện.
main() {
  set -euo pipefail
  local APP_DIR=${APP_DIR:-/opt/qlld/app}
  local APP_USER=${APP_USER:-qlld}
  local DICH_VU=${DICH_VU:-qlld}
  local NHANH=${NHANH:-main}
  local PORT=${PORT:-3000}
  local DICH=${1:-origin/$NHANH}

  # HOME của người dùng phần mềm để npm / git ghi cache đúng chỗ
  chay() { runuser -u "$APP_USER" -- env HOME="$(getent passwd "$APP_USER" | cut -d: -f6)" "$@"; }
  cho_san_sang() {
    for _ in $(seq 1 30); do
      curl -fsS "http://127.0.0.1:$PORT/api/suc-khoe" >/dev/null 2>&1 && return 0
      sleep 1
    done
    return 1
  }
  # File dịch vụ trong repo đổi (thêm biến môi trường…) thì cài lại cho systemd
  cap_nhat_dich_vu() {
    local MAU="$APP_DIR/deploy/$DICH_VU.service" DICH_DEN="/etc/systemd/system/$DICH_VU.service"
    [ -f "$MAU" ] || return 0
    cmp -s "$MAU" "$DICH_DEN" && return 0
    echo "Cập nhật file dịch vụ $DICH_DEN"
    cp "$MAU" "$DICH_DEN" && systemctl daemon-reload
  }
  # Nối bằng && vì set -e không có tác dụng trong hàm được gọi ở điều kiện của if
  dung_ban() {
    cd "$APP_DIR" &&
      chay git reset --hard --quiet "$1" &&
      chay npm ci --no-audit --no-fund &&
      chay npm run build &&
      cap_nhat_dich_vu &&
      systemctl restart "$DICH_VU" &&
      cho_san_sang
  }

  [ "$(id -u)" -eq 0 ] || { echo "Hãy chạy bằng sudo"; exit 1; }
  cd "$APP_DIR"
  local CU
  CU=$(chay git rev-parse HEAD)
  chay git fetch --quiet origin "$NHANH"
  local MOI
  MOI=$(chay git rev-parse "$DICH")
  echo "Đang chạy: ${CU:0:7} → cập nhật lên: ${MOI:0:7}"

  if dung_ban "$MOI"; then
    echo "Đã cập nhật lên ${MOI:0:7}, phần mềm đang chạy."
  else
    echo "Cập nhật không thành công, quay lại bản ${CU:0:7}…" >&2
    journalctl -u "$DICH_VU" -n 30 --no-pager >&2 || true
    if dung_ban "$CU"; then echo "Đã quay lại bản ${CU:0:7}." >&2; else echo "Quay lại cũng không được, cần xem máy chủ!" >&2; fi
    exit 1
  fi
}
main "$@"
