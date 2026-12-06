#!/usr/bin/env bash
# One-time setup for a fresh Ubuntu server (e.g. Oracle Cloud Always Free).
# Installs Docker, opens ports 80/443, and starts Jogaar with HTTPS.
#
#   curl -fsSL https://raw.githubusercontent.com/kmmehedihassan/Jogaar/master/deploy/setup-server.sh | bash
#
# Safe to run again: it updates the code and restarts the app.
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/kmmehedihassan/Jogaar.git}"
APP_DIR="${APP_DIR:-$HOME/Jogaar}"

echo "==> Installing Docker (if needed)"
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER" || true
fi

echo "==> Opening ports 80 and 443 in the server firewall"
# Oracle's Ubuntu images block everything except SSH with iptables.
if command -v iptables >/dev/null 2>&1; then
  for port in 80 443; do
    if ! sudo iptables -C INPUT -p tcp -m state --state NEW --dport "$port" -j ACCEPT 2>/dev/null; then
      # Insert just before Oracle's catch-all REJECT rule (or append if there is none).
      reject_line="$(sudo iptables -L INPUT --line-numbers -n | awk '/REJECT/ {print $1; exit}')"
      if [ -n "$reject_line" ]; then
        sudo iptables -I INPUT "$reject_line" -p tcp -m state --state NEW --dport "$port" -j ACCEPT
      else
        sudo iptables -A INPUT -p tcp -m state --state NEW --dport "$port" -j ACCEPT
      fi
    fi
  done
  # Keep the rules after a reboot.
  if command -v netfilter-persistent >/dev/null 2>&1; then sudo netfilter-persistent save; fi
fi

echo "==> Getting the code"
if [ -d "$APP_DIR/.git" ]; then
  # Always match GitHub's master exactly (your settings in deploy/.env are not tracked, so they stay).
  git -C "$APP_DIR" fetch --quiet origin master
  git -C "$APP_DIR" reset --quiet --hard origin/master
else
  sudo apt-get install -y git >/dev/null 2>&1 || true
  git clone "$REPO_URL" "$APP_DIR"
fi
cd "$APP_DIR/deploy"

if [ ! -f .env ]; then
  cp .env.example .env
  IP="$(curl -fsS https://api.ipify.org || curl -fsS https://ifconfig.me)"
  sed -i "s/^DOMAIN=.*/DOMAIN=${IP//./-}.sslip.io/" .env
  read -r -p "Admin email (the account you'll sign up with): " ADMIN </dev/tty || ADMIN=""
  sed -i "s/^ADMIN_EMAILS=.*/ADMIN_EMAILS=${ADMIN}/" .env
fi
DOMAIN="$(grep '^DOMAIN=' .env | cut -d= -f2)"

echo "==> Building and starting (the first build takes a few minutes)"
sudo docker compose --env-file .env up -d --build

echo
echo "Done! Jogaar will be live at: https://${DOMAIN}"
echo "(The HTTPS certificate can take a minute to arrive on the first start.)"
echo "Settings: $APP_DIR/deploy/.env  — after editing, run this script again."
