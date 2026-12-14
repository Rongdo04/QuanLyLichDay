#!/usr/bin/env bash
# Cập nhật phần mềm trên máy chủ lên bản mới nhất của nhánh main (hoặc đúng commit được chỉ định).
# Chạy bằng quyền root:  sudo bash /opt/qlld/app/deploy/deploy.sh [commit]
# GitHub Actions gọi lệnh này qua SSH sau khi test đạt.
#
# Các bước: lấy mã nguồn → cài thư viện → build → DỪNG phần mềm → SAO LƯU toàn bộ dữ liệu → chạy bản mới.
# Bản mới không chạy được → trả lại dữ liệu từ bản sao lưu vừa tạo (bản mới có thể đã nâng cấp
# cấu trúc dữ liệu) và quay lại mã nguồn cũ. Lỗi trước khi dừng phần mềm thì bản cũ vẫn chạy nguyên.
#
# Sao lưu: /var/lib/qlld/sao-luu-deploy/du-lieu_<thời điểm>_<commit cũ>.tar.gz, giữ GIU_LAI bản mới nhất.
# Lấy lại bằng tay: sudo systemctl stop qlld; sudo mv /var/lib/qlld/data /var/lib/qlld/data.cu;
#   sudo tar -xzf <file> -C /var/lib/qlld; sudo systemctl start qlld

# Cả script nằm trong hàm: git reset bên dưới có thể đổi chính file này khi đang chạy,
# bash phải đọc hết trước khi thực hiện.
main() {
  set -euo pipefail
  local APP_DIR=${APP_DIR:-/opt/qlld/app}
  local APP_USER=${APP_USER:-qlld}
  local DICH_VU=${DICH_VU:-qlld}
  local NHANH=${NHANH:-main}
  local PORT=${PORT:-3000}
  local DATA_DIR=${DATA_DIR:-/var/lib/qlld/data}
  local THU_MUC_SAO_LUU=${THU_MUC_SAO_LUU:-/var/lib/qlld/sao-luu-deploy}
  local GIU_LAI=${GIU_LAI:-10}
  local DICH=${1:-origin/$NHANH}
  local BAN_SAO_LUU=""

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
  chuan_bi() {
    cd "$APP_DIR" &&
      chay git reset --hard --quiet "$1" &&
      chay npm ci --no-audit --no-fund &&
      chay npm run build &&
      cap_nhat_dich_vu
  }
  khoi_dong() {
    systemctl restart "$DICH_VU" && cho_san_sang
  }
  # Phần mềm đã dừng nên các file SQLite (kể cả -wal) nhất quán, chép nguyên thư mục là đủ
  sao_luu_du_lieu() {
    mkdir -p "$THU_MUC_SAO_LUU" && chmod 700 "$THU_MUC_SAO_LUU" || return 1
    local tep
    tep="$THU_MUC_SAO_LUU/du-lieu_$(date +%Y%m%d_%H%M%S)_${CU:0:7}.tar.gz"
    tar -czf "$tep" -C "$(dirname "$DATA_DIR")" "$(basename "$DATA_DIR")" || { rm -f "$tep"; return 1; }
    BAN_SAO_LUU=$tep
    echo "Đã sao lưu dữ liệu: $tep ($(du -h "$tep" | cut -f1))"
    ls -1t "$THU_MUC_SAO_LUU"/du-lieu_*.tar.gz | tail -n +$((GIU_LAI + 1)) | xargs -r rm -f
  }
  # Trả lại dữ liệu lúc trước khi deploy; dữ liệu bản mới để riêng sang một bên, không xóa
  tra_lai_du_lieu() {
    systemctl stop "$DICH_VU" || true
    local de_rieng
    de_rieng="$DATA_DIR.loi_$(date +%Y%m%d_%H%M%S)"
    mv "$DATA_DIR" "$de_rieng" &&
      tar -xzf "$BAN_SAO_LUU" -C "$(dirname "$DATA_DIR")" &&
      echo "Đã trả lại dữ liệu từ $BAN_SAO_LUU (dữ liệu của bản lỗi để ở $de_rieng)" >&2
  }

  [ "$(id -u)" -eq 0 ] || { echo "Hãy chạy bằng sudo"; exit 1; }
  cd "$APP_DIR"
  local CU
  CU=$(chay git rev-parse HEAD)
  chay git fetch --quiet origin "$NHANH"
  local MOI
  MOI=$(chay git rev-parse "$DICH")
  echo "Đang chạy: ${CU:0:7} → cập nhật lên: ${MOI:0:7}"

  if chuan_bi "$MOI" && systemctl stop "$DICH_VU" && sao_luu_du_lieu && khoi_dong; then
    echo "Đã cập nhật lên ${MOI:0:7}, phần mềm đang chạy."
  else
    echo "Cập nhật không thành công, quay lại bản ${CU:0:7}…" >&2
    journalctl -u "$DICH_VU" -n 30 --no-pager >&2 || true
    if [ -n "$BAN_SAO_LUU" ]; then
      tra_lai_du_lieu || echo "Không trả lại được dữ liệu! Bản sao lưu: $BAN_SAO_LUU" >&2
    fi
    if chuan_bi "$CU" && khoi_dong; then echo "Đã quay lại bản ${CU:0:7}." >&2; else echo "Quay lại cũng không được, cần xem máy chủ!" >&2; fi
    exit 1
  fi
}
main "$@"
