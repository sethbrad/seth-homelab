#!/bin/bash
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

if [ "$(id -u)" -ne 0 ]; then
  echo "Please run as root (e.g. sudo bash $0)" >&2
  exit 1
fi

# Install Debian unattended-upgrades (idempotent)
apt-get update
apt-get install -y unattended-upgrades

# Enable daily package list refresh, unattended upgrades, and weekly cache cleanup
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Download-Upgradeable-Packages "1";
APT::Periodic::AutocleanInterval "7";
APT::Periodic::Unattended-Upgrade "1";
EOF
chmod 644 /etc/apt/apt.conf.d/20auto-upgrades

# Drop-in override (appends to /etc/apt/apt.conf.d/50unattended-upgrades without editing package defaults)
cat > /etc/apt/apt.conf.d/52unattended-upgrades-local <<'EOF'
Unattended-Upgrade::Origins-Pattern {
    // Debian stable updates in addition to the default Debian + Debian-Security origins
    // (covers WireGuard, native Debian Caddy, and system packages with zero third-party repos)
    "origin=Debian,codename=${distro_codename}-updates";
};

// Keep the small Lightsail disk clean of old kernels and orphaned dependencies
Unattended-Upgrade::Remove-Unused-Kernel-Packages "true";
Unattended-Upgrade::Remove-New-Unused-Dependencies "true";
Unattended-Upgrade::Remove-Unused-Dependencies "true";

// Reboot overnight when kernel/libc updates require it (09:00 UTC ~= 3:00-4:00 AM US Central)
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-WithUsers "true";
Unattended-Upgrade::Automatic-Reboot-Time "09:00";
EOF
chmod 644 /etc/apt/apt.conf.d/52unattended-upgrades-local

systemctl enable --now apt-daily.timer apt-daily-upgrade.timer

# Validate syntax and verify the configured origins resolve cleanly
unattended-upgrade --dry-run
echo "Unattended upgrades configured and verified."
