#!/bin/bash
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

if [ "$(id -u)" -ne 0 ]; then
  echo "Please run as root (e.g. sudo bash $0)" >&2
  exit 1
fi

# Install Caddy from the native Debian repository (idempotent; zero third-party repos)
apt-get update
apt-get install -y caddy

# Prepare static web root for the landing & status page
install -d -m 755 /var/www/splash

# Only replace the stock Caddy welcome file; preserve any customized Caddyfile on re-runs.
if [ ! -f /etc/caddy/Caddyfile ] || grep -q 'The Caddyfile is an easy way to configure' /etc/caddy/Caddyfile; then
  cat > /etc/caddy/Caddyfile <<'EOF'
# Placeholder until wireguard-relay/Caddyfile is deployed and DNS A records point to RelayStaticIp.
EOF
  chmod 644 /etc/caddy/Caddyfile
  # Keep Caddy stopped until DNS is pointed and wireguard-relay/Caddyfile is pushed.
  systemctl disable --now caddy
  echo "Caddy installed (disabled until Caddyfile is deployed and enabled)."
else
  echo "Caddy installed/updated; existing /etc/caddy/Caddyfile preserved."
fi
