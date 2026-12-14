#!/usr/bin/env bash
# Cài phần mềm lên máy chủ Ubuntu (Oracle Cloud…) lần đầu. Chạy một lần:
#   curl -fsSLO https://raw.githubusercontent.com/Rongdo04/QuanLyLichDay/main/deploy/cai-dat-may-chu.sh
#   sudo TEN_MIEN=lich.example.com bash cai-dat-may-chu.sh
# Biến tùy chọn:
#   TEN_MIEN  tên miền trỏ về máy này (bỏ trống = vào bằng địa chỉ IP, chưa có HTTPS)
#   REPO      địa chỉ repo; repo riêng tư thì dùng dạng git@github.com:<chủ>/<repo>.git (script tạo deploy key)
#   NHANH     nhánh chạy thật (mặc định main)
main() {
  set -euo pipefail
  [ "$(id -u)" -eq 0 ] || { echo "Hãy chạy bằng sudo"; exit 1; }
  local REPO=${REPO:-https://github.com/Rongdo04/QuanLyLichDay.git}
  local NHANH=${NHANH:-main}
  local TEN_MIEN=${TEN_MIEN:-_}
  local APP_DIR=/opt/qlld/app DATA_DIR=/var/lib/qlld/data APP_USER=qlld

  echo "== 1. Cài Node.js 22, git, nginx, công cụ build"
  if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  fi
  apt-get update
  DEBIAN_FRONTEND=noninteractive apt-get install -y nodejs git nginx build-essential python3 curl iptables-persistent

  echo "== 2. Tạo người dùng $APP_USER và thư mục"
  id "$APP_USER" >/dev/null 2>&1 || useradd --system --home-dir /var/lib/qlld --create-home --shell /usr/sbin/nologin "$APP_USER"
  chay() { runuser -u "$APP_USER" -- env HOME=/var/lib/qlld "$@"; }
  mkdir -p "$DATA_DIR" /opt/qlld
  chown -R "$APP_USER:$APP_USER" /var/lib/qlld /opt/qlld

  if [[ "$REPO" == git@* ]]; then
    local KHOA=/var/lib/qlld/.ssh/id_ed25519
    if [ ! -f "$KHOA" ]; then
      chay mkdir -p /var/lib/qlld/.ssh
      chay ssh-keygen -t ed25519 -N '' -f "$KHOA" -C "qlld-deploy" >/dev/null
      chay sh -c 'ssh-keyscan github.com >> ~/.ssh/known_hosts 2>/dev/null'
      echo
      echo "Thêm khóa sau vào GitHub: repo → Settings → Deploy keys → Add deploy key (chỉ cần quyền đọc):"
      cat "$KHOA.pub"
      read -rp "Thêm xong thì nhấn Enter… " _
    fi
  fi

  echo "== 3. Lấy mã nguồn"
  if [ ! -d "$APP_DIR/.git" ]; then
    chay git clone --branch "$NHANH" "$REPO" "$APP_DIR"
  fi
  if [ ! -f "$APP_DIR/.env" ]; then
    chay cp "$APP_DIR/.env.example" "$APP_DIR/.env"
    chmod 600 "$APP_DIR/.env"
    echo "!! Đã tạo $APP_DIR/.env từ mẫu: nhớ sửa mật khẩu siêu quản trị (sudo nano $APP_DIR/.env)"
  fi

  echo "== 4. Dịch vụ systemd"
  cp "$APP_DIR/deploy/qlld.service" /etc/systemd/system/qlld.service
  systemctl daemon-reload
  systemctl enable qlld

  echo "== 5. Nginx"
  sed "s/TEN_MIEN/$TEN_MIEN/" "$APP_DIR/deploy/nginx-qlld.conf" > /etc/nginx/sites-available/qlld
  ln -sf /etc/nginx/sites-available/qlld /etc/nginx/sites-enabled/qlld
  rm -f /etc/nginx/sites-enabled/default
  nginx -t
  systemctl enable nginx
  systemctl restart nginx

  echo "== 6. Mở cổng 80/443 (image Ubuntu của Oracle chặn sẵn bằng iptables)"
  for cong in 80 443; do
    iptables -C INPUT -p tcp --dport "$cong" -j ACCEPT 2>/dev/null || iptables -I INPUT 6 -p tcp --dport "$cong" -j ACCEPT
  done
  netfilter-persistent save

  echo "== 7. Build và chạy lần đầu"
  NHANH="$NHANH" bash "$APP_DIR/deploy/deploy.sh"

  echo
  echo "Xong. Còn lại:"
  echo " - Sửa $APP_DIR/.env (mật khẩu siêu quản trị, GEMINI_API_KEY) rồi: sudo systemctl restart qlld"
  echo " - Oracle Cloud: VCN → Security List → mở Ingress TCP 80 và 443"
  [ "$TEN_MIEN" != "_" ] && echo " - HTTPS: sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d $TEN_MIEN"
  echo " - Cập nhật thủ công: sudo bash $APP_DIR/deploy/deploy.sh (GitHub Actions tự làm khi push lên $NHANH)"
}
main "$@"
