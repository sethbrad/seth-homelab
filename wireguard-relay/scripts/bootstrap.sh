#!/bin/bash
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

if [ "$(id -u)" -ne 0 ]; then
  echo "Please run as root (e.g. sudo bash $0)" >&2
  exit 1
fi

REPO_URL="${HOMELAB_REPO_URL:-https://github.com/sethbrad/seth-homelab.git}"
REPO_DIR="${HOMELAB_REPO_DIR:-/opt/seth-homelab}"
BRANCH="${HOMELAB_BRANCH:-master}"
SCRIPTS_DIR="${REPO_DIR}/wireguard-relay/scripts"

# 1. Base packages + Docker Engine (Compose v2)
apt-get update
apt-get install -y ca-certificates curl git caddy unattended-upgrades \
  iputils-ping iptables wireguard-tools sqlite3

if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  # shellcheck disable=SC1091
  codename="$(. /etc/os-release && printf '%s' "$VERSION_CODENAME")"
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian ${codename} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
fi
systemctl enable --now docker

# 2. Swapfile (1 GB headroom) + WireGuard kernel sysctls (required for host-mode wg-easy)
if [ ! -f /swapfile ]; then
  fallocate -l 1G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
fi
if ! grep -q '^/swapfile ' /etc/fstab; then
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

cat > /etc/sysctl.d/99-homelab.conf <<'EOF'
net.ipv4.ip_forward=1
net.ipv4.conf.all.src_valid_mark=1
vm.swappiness=10
EOF
sysctl --system >/dev/null

# 3. Sync repo checkout at /opt/seth-homelab
if [ ! -d "${REPO_DIR}/.git" ]; then
  git clone --branch "$BRANCH" "$REPO_URL" "$REPO_DIR"
else
  git -c "safe.directory=${REPO_DIR}" -C "$REPO_DIR" fetch --quiet origin "$BRANCH"
  git -c "safe.directory=${REPO_DIR}" -C "$REPO_DIR" reset --hard --quiet "origin/${BRANCH}"
fi

# 4. Unattended security & stable updates (09:00 UTC reboot if required)
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Download-Upgradeable-Packages "1";
APT::Periodic::AutocleanInterval "7";
APT::Periodic::Unattended-Upgrade "1";
EOF

cat > /etc/apt/apt.conf.d/52unattended-upgrades-local <<'EOF'
Unattended-Upgrade::Origins-Pattern {
    "origin=Debian,codename=${distro_codename}-updates";
};
Unattended-Upgrade::Remove-Unused-Kernel-Packages "true";
Unattended-Upgrade::Remove-New-Unused-Dependencies "true";
Unattended-Upgrade::Remove-Unused-Dependencies "true";
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-WithUsers "true";
Unattended-Upgrade::Automatic-Reboot-Time "09:00";
EOF
chmod 644 /etc/apt/apt.conf.d/20auto-upgrades /etc/apt/apt.conf.d/52unattended-upgrades-local
systemctl enable --now apt-daily.timer apt-daily-upgrade.timer

# 5. Harden SSH (key-only; SSM unaffected) + persistent host firewall (drop wg0:22, lock 51821 to lo & wg0)
if [ -d /etc/ssh/sshd_config.d ] && command -v sshd >/dev/null 2>&1; then
  cat > /etc/ssh/sshd_config.d/99-homelab-hardening.conf <<'EOF'
PubkeyAuthentication yes
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitEmptyPasswords no
PermitRootLogin no
AllowAgentForwarding no
X11Forwarding no
MaxAuthTries 3
EOF
  chmod 644 /etc/ssh/sshd_config.d/99-homelab-hardening.conf
  if sshd -t && systemctl is-active --quiet ssh; then
    systemctl reload ssh
  fi
fi

cat > /etc/systemd/system/homelab-firewall.service <<'EOF'
[Unit]
Description=Apply homelab relay host firewall rules
After=network-pre.target
Before=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/bin/bash -c 'iptables -N HOMELAB-INPUT 2>/dev/null || iptables -F HOMELAB-INPUT; iptables -A HOMELAB-INPUT -i wg0 -p tcp --dport 22 -j DROP; iptables -A HOMELAB-INPUT -i lo -p tcp --dport 51821 -j ACCEPT; iptables -A HOMELAB-INPUT -i wg0 -p tcp --dport 51821 -j ACCEPT; iptables -A HOMELAB-INPUT -p tcp --dport 51821 -j DROP; iptables -C INPUT -j HOMELAB-INPUT 2>/dev/null || iptables -I INPUT 1 -j HOMELAB-INPUT'

[Install]
WantedBy=multi-user.target
EOF

# 6. Prepare wg-easy state dir, web root, and default status probe config
install -d -m 700 /var/lib/wg-easy
install -d -m 755 /var/www/splash
if [ ! -f /etc/homelab-status.conf ]; then
  cat > /etc/homelab-status.conf <<'EOF'
SITE_TITLE="Seth's Homelab"
NAS_WG_IP="10.8.0.4"
PI_WG_IP="10.8.0.2"
IMMICH_ENABLED="false"
IMMICH_PING_URL="http://10.8.0.4:2283/api/server/ping"
IMMICH_PUBLIC_URL="https://photos.seth-minecraft-server.com"
EOF
  chmod 644 /etc/homelab-status.conf
fi

# 7. Install systemd status & git-pull CD timers
cat > /etc/systemd/system/homelab-status.service <<EOF
[Unit]
Description=Probe homelab services and write /var/www/splash/status.json
After=network-online.target docker.service

[Service]
Type=oneshot
ExecStart=/bin/bash ${SCRIPTS_DIR}/status-probe.sh
ProtectSystem=strict
ReadWritePaths=/var/www/splash
ProtectHome=true
PrivateTmp=true
NoNewPrivileges=true
EOF

cat > /etc/systemd/system/homelab-status.timer <<'EOF'
[Unit]
Description=Run homelab status probe every 60 seconds

[Timer]
OnBootSec=15s
OnUnitActiveSec=60s
AccuracySec=5s

[Install]
WantedBy=timers.target
EOF

cat > /etc/systemd/system/homelab-deploy.service <<EOF
[Unit]
Description=Pull and apply seth-homelab relay updates from GitHub
After=network-online.target docker.service
Wants=network-online.target

[Service]
Type=oneshot
Environment=HOMELAB_REPO_DIR=${REPO_DIR}
Environment=HOMELAB_BRANCH=${BRANCH}
ExecStart=/bin/bash ${SCRIPTS_DIR}/deploy.sh
EOF

cat > /etc/systemd/system/homelab-deploy.timer <<'EOF'
[Unit]
Description=Check for seth-homelab relay updates every 5 minutes

[Timer]
OnBootSec=1min
OnUnitActiveSec=5min
RandomizedDelaySec=15s
Persistent=true

[Install]
WantedBy=timers.target
EOF

chmod 644 /etc/systemd/system/homelab-firewall.service \
  /etc/systemd/system/homelab-status.service \
  /etc/systemd/system/homelab-status.timer \
  /etc/systemd/system/homelab-deploy.service \
  /etc/systemd/system/homelab-deploy.timer

systemctl daemon-reload
systemctl enable --now homelab-firewall.service homelab-status.timer homelab-deploy.timer

# 8. Start wg-easy, apply splash/ + Caddyfile, and write initial status.json
HOMELAB_REPO_DIR="$REPO_DIR" HOMELAB_BRANCH="$BRANCH" bash "${SCRIPTS_DIR}/deploy.sh" --force
bash "${SCRIPTS_DIR}/status-probe.sh"

echo "Relay bootstrap complete."
