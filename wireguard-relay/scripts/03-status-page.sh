#!/bin/bash
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

if [ "$(id -u)" -ne 0 ]; then
  echo "Please run as root (e.g. sudo bash $0)" >&2
  exit 1
fi

# Ensure probe tools are present (tiny, no background daemons)
apt-get update
apt-get install -y curl iputils-ping

# Ensure static web root exists
install -d -m 755 /var/www/splash

# Install default probe configuration (preserve customizations on re-runs)
if [ ! -f /etc/homelab-status.conf ]; then
  cat > /etc/homelab-status.conf <<'EOF'
# Configuration for /usr/local/bin/homelab-status-probe.sh
SITE_TITLE="Seth's Homelab"

# Internal WireGuard targets (never exposed in status.json)
NAS_WG_IP="10.8.0.4"
PI_WG_IP="10.8.0.2"

# Immich Photos (set IMMICH_ENABLED="true" once TrueNAS Immich is live)
IMMICH_ENABLED="false"
IMMICH_PING_URL="http://10.8.0.4:30041/api/server/ping"
IMMICH_PUBLIC_URL="https://photos.seth-minecraft-server.com"

# Minecraft Server — on-demand ECS (never auto-probed so it does not wake the task;
# game client address only — does not serve a webpage)
MINECRAFT_HOST="minecraft.seth-minecraft-server.com"
EOF
  chmod 644 /etc/homelab-status.conf
fi

# Install lightweight probe script (runs via systemd timer; 0 MB resident RAM)
cat > /usr/local/bin/homelab-status-probe.sh <<'EOF'
#!/bin/bash
set -euo pipefail

SITE_TITLE="Seth's Homelab"
NAS_WG_IP="10.8.0.4"
PI_WG_IP="10.8.0.2"
IMMICH_ENABLED="false"
IMMICH_PING_URL="http://10.8.0.4:30041/api/server/ping"
IMMICH_PUBLIC_URL="https://photos.seth-minecraft-server.com"
MINECRAFT_HOST="minecraft.seth-minecraft-server.com"
OUTPUT_PATH="/var/www/splash/status.json"

if [ -f /etc/homelab-status.conf ]; then
  # shellcheck disable=SC1091
  . /etc/homelab-status.conf
fi

json_escape() {
  local s="$1"
  s="${s//\\/\\\\}"
  s="${s//\"/\\\"}"
  printf '%s' "$s"
}

probe_ping() {
  local ip="$1"
  local out ms
  if out="$(ping -c 1 -W 2 "$ip" 2>/dev/null)"; then
    ms="$(printf '%s\n' "$out" | awk -F'time=' 'NF>1 { split($2, a, " "); printf "%d", a[1] + 0.5; exit }')"
    if [ -n "$ms" ]; then
      printf 'up %s\n' "$ms"
    else
      printf 'up null\n'
    fi
  else
    printf 'down null\n'
  fi
}

# 1. Cloud Relay (local WireGuard + Caddy systemd services)
wg_up=0
caddy_up=0
if systemctl is-active --quiet wg-quick@wg0; then wg_up=1; fi
if systemctl is-active --quiet caddy; then caddy_up=1; fi
if [ "$wg_up" -eq 1 ] && [ "$caddy_up" -eq 1 ]; then
  relay_status="up"
elif [ "$wg_up" -eq 1 ] || [ "$caddy_up" -eq 1 ]; then
  relay_status="degraded"
else
  relay_status="down"
fi

# 2. Immich Photos (HTTP healthcheck over WireGuard once enabled)
if [ "$IMMICH_ENABLED" = "true" ]; then
  if elapsed="$(curl -fsS --max-time 3 -o /dev/null -w '%{time_total}' "$IMMICH_PING_URL" 2>/dev/null)"; then
    immich_status="up"
    immich_ms="$(awk -v t="$elapsed" 'BEGIN { printf "%d", (t * 1000) + 0.5 }')"
  else
    immich_status="down"
    immich_ms="null"
  fi
  immich_desc="Self-hosted photo & video library"
else
  immich_status="planned"
  immich_ms="null"
  immich_desc="Self-hosted photo & video library (not live yet)"
fi

# 3. Home NAS (ICMP over WireGuard)
read -r nas_status nas_ms < <(probe_ping "$NAS_WG_IP")

# 4. Home Gateway & DNS (Raspberry Pi ICMP over WireGuard)
read -r pi_status pi_ms < <(probe_ping "$PI_WG_IP")

generated_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
tmp_file="${OUTPUT_PATH}.tmp"

cat > "$tmp_file" <<JSON
{
  "site_title": "$(json_escape "$SITE_TITLE")",
  "generated_at": "$generated_at",
  "services": [
    {
      "id": "relay",
      "name": "Edge Relay",
      "description": "Public HTTPS ingress & tunnel hub",
      "status": "$relay_status",
      "latency_ms": null,
      "url": null
    },
    {
      "id": "minecraft",
      "name": "Minecraft",
      "description": "On-demand game server — connect in Minecraft client at $(json_escape "$MINECRAFT_HOST") (no webpage)",
      "status": "on-demand",
      "latency_ms": null,
      "url": null,
      "access_label": "mc client"
    },
    {
      "id": "immich",
      "name": "Photos",
      "description": "$(json_escape "$immich_desc")",
      "status": "$immich_status",
      "latency_ms": $immich_ms,
      "url": "$(json_escape "$IMMICH_PUBLIC_URL")"
    },
    {
      "id": "nas",
      "name": "Home Storage",
      "description": "Primary media storage & backups",
      "status": "$nas_status",
      "latency_ms": $nas_ms,
      "url": null
    },
    {
      "id": "pi",
      "name": "Home Gateway",
      "description": "Local DNS & file synchronization",
      "status": "$pi_status",
      "latency_ms": $pi_ms,
      "url": null
    }
  ]
}
JSON

chmod 644 "$tmp_file"
mv -f "$tmp_file" "$OUTPUT_PATH"
EOF
chmod 755 /usr/local/bin/homelab-status-probe.sh

# Systemd oneshot service + 60-second timer
cat > /etc/systemd/system/homelab-status.service <<'EOF'
[Unit]
Description=Probe homelab services and write /var/www/splash/status.json
After=network-online.target wg-quick@wg0.service

[Service]
Type=oneshot
ExecStart=/usr/local/bin/homelab-status-probe.sh
ProtectSystem=strict
ReadWritePaths=/var/www/splash
ProtectHome=true
PrivateTmp=true
NoNewPrivileges=true
EOF
chmod 644 /etc/systemd/system/homelab-status.service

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
chmod 644 /etc/systemd/system/homelab-status.timer

systemctl daemon-reload
systemctl enable --now homelab-status.timer
/usr/local/bin/homelab-status-probe.sh

echo "Homelab status probe installed and /var/www/splash/status.json generated."
