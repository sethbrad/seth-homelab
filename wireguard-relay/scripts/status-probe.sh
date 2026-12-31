#!/bin/bash
set -euo pipefail

SITE_TITLE="Seth's Homelab"
NAS_WG_IP="10.8.0.4"
PI_WG_IP="10.8.0.2"
IMMICH_ENABLED="false"
IMMICH_PING_URL="http://10.8.0.4:2283/api/server/ping"
IMMICH_PUBLIC_URL="https://photos.seth-minecraft-server.com"
WG_UI_URL="http://127.0.0.1:51821/"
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
  local out ms
  if out="$(ping -c 1 -W 2 "$1" 2>/dev/null)"; then
    ms="$(printf '%s\n' "$out" | awk -F'time=' 'NF>1 { split($2, a, " "); printf "%d", a[1] + 0.5; exit }')"
    printf 'up %s\n' "${ms:-null}"
  else
    printf 'down null\n'
  fi
}

# 1. Edge Relay (wg0 interface + wg-easy UI + Caddy — no Docker socket needed)
wg_up=0; ui_up=0; caddy_up=0
if ip link show dev wg0 >/dev/null 2>&1; then wg_up=1; fi
if curl -fsSL --max-time 2 -o /dev/null "$WG_UI_URL" 2>/dev/null; then ui_up=1; fi
if systemctl is-active --quiet caddy; then caddy_up=1; fi
if [ "$wg_up" -eq 1 ] && [ "$ui_up" -eq 1 ] && [ "$caddy_up" -eq 1 ]; then
  relay_status="up"
elif [ "$wg_up" -eq 1 ] || [ "$ui_up" -eq 1 ] || [ "$caddy_up" -eq 1 ]; then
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
  immich_url_json="\"$(json_escape "$IMMICH_PUBLIC_URL")\""
else
  immich_status="planned"
  immich_ms="null"
  immich_desc="Self-hosted photo & video library (not live yet)"
  immich_url_json="null"
fi

# 3. Home NAS & Raspberry Pi (ICMP over WireGuard)
read -r nas_status nas_ms < <(probe_ping "$NAS_WG_IP")
read -r pi_status pi_ms < <(probe_ping "$PI_WG_IP")

tmp_file="${OUTPUT_PATH}.tmp"
cat > "$tmp_file" <<JSON
{
  "site_title": "$(json_escape "$SITE_TITLE")",
  "generated_at": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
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
      "description": "On-demand game server — wakes on join via Minecraft client (private address)",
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
      "url": $immich_url_json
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
      "name": "DNS & Sync",
      "description": "LAN-only DNS & file synchronization",
      "status": "$pi_status",
      "latency_ms": $pi_ms,
      "url": null
    }
  ]
}
JSON

chmod 644 "$tmp_file"
mv -f "$tmp_file" "$OUTPUT_PATH"
