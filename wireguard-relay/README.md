# WireGuard Relay & Caddy Ingress (AWS Lightsail)

Managed in two layers so host changes never recreate the VM or wipe WireGuard keys:

1. **AWS CDK (`lib/`):** Debian 12 `nano_3_0` instance (`project=wireguard-relay`), static IP (`wireguard-relay-ip`), firewall, Route 53 (`<domain>` `A`, `www` `CNAME`), and frozen Day-0 bootstrap ([`lib/wireguard-user-data.sh`](./lib/wireguard-user-data.sh)).
2. **Host scripts (`scripts/`):** Idempotent post-boot scripts run over SSH — Caddy, unattended upgrades, and the status probe.

**Firewall:** UDP `51820` (WireGuard), TCP `80` (ACME/redirect), TCP+UDP `443` (HTTPS/HTTP3), TCP `22` (`lightsail-connect` only).

**Peer endpoint:** `<domain>:51820` (unproxied Route 53 `A` record → `RelayStaticIp`; resolved by WireGuard when a peer starts its tunnel).

The VM boots with no WireGuard peers; its private key stays at `/etc/wireguard/server_private.key` (never exported).

## Requirements

- Node.js 22.18+ and `pnpm`
- AWS credentials (Lightsail + Route 53) and CDK bootstrapped in the target account/region
- Existing Route 53 hosted zone for `<domain>`

## Deploy (CDK)

```powershell
pnpm install
pnpm build

$env:CDK_DEFAULT_REGION = "us-east-1"
pnpm exec cdk bootstrap   # first time only
pnpm diff
pnpm run deploy
```

> Remove any pre-existing manual `A`/`AAAA` (apex) or `CNAME` (`www`) records in Route 53 before the first deploy. For offline `pnpm synth`, pass `$env:HOSTED_ZONE_ID = "Z..."` or `pnpm synth -- -c hostedZoneId=Z...`.

Outputs: `RelayStaticIp`, `WireGuardEndpoint` (raw IP fallback; peers should normally use `<domain>:51820`). Tear down with `pnpm exec cdk destroy`.

## Host Setup (`scripts/`)

Add host features as numbered scripts in `scripts/` — keep `lib/wireguard-user-data.sh` frozen. [`Caddyfile`](./Caddyfile) is the live source of truth for `/etc/caddy/Caddyfile`.

1. **One-time via Lightsail browser SSH:** add your workstation's WireGuard peer to `/etc/wireguard/wg0.conf`, restart `wg-quick@wg0`, and append your SSH public key to `~/.ssh/authorized_keys`.
2. **Upload & run over WireGuard (`10.8.0.1`):**

```powershell
scp -r .\scripts .\splash .\Caddyfile admin@10.8.0.1:~/relay-deploy/
ssh admin@10.8.0.1
```

```bash
cd ~/relay-deploy
sudo bash scripts/01-install-caddy.sh
sudo bash scripts/02-auto-updates.sh
sudo bash scripts/03-status-page.sh

# Copy static status page (preserves /var/www/splash/status.json)
sudo cp -r splash/. /var/www/splash/
sudo chmod -R a+rX /var/www/splash

# Install Caddyfile, format/validate, and enable Caddy (01-install-caddy.sh leaves it disabled)
sudo install -m 644 Caddyfile /etc/caddy/Caddyfile
sudo caddy fmt --overwrite /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl enable --now caddy

# Verify Caddy & TLS certs
sudo systemctl status caddy --no-pager
sudo journalctl -u caddy -n 30 --no-pager
```

### Routine Updates (No Script Re-Runs Needed)

`01`–`03` and `cdk deploy` are one-time setup. For later edits (after `scp` or `git pull` on the relay):

- **`splash/` only** *(static files update immediately — no Caddy reload needed)*:
  ```bash
  sudo cp -r ~/relay-deploy/splash/. /var/www/splash/
  ```
- **`Caddyfile` only** *(format, validate, zero-downtime reload)*:
  ```bash
  sudo install -m 644 ~/relay-deploy/Caddyfile /etc/caddy/Caddyfile && sudo caddy fmt --overwrite /etc/caddy/Caddyfile && sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy
  ```

### Scripts

- **`01-install-caddy.sh`** — Installs Debian-native Caddy, creates `/var/www/splash`, preserves any customized `/etc/caddy/Caddyfile`, and leaves `caddy` disabled until you install `Caddyfile` and start it above.
- **`02-auto-updates.sh`** — Configures `unattended-upgrades` (`/etc/apt/apt.conf.d/20auto-upgrades`, `52unattended-upgrades-local`) for Debian 12 updates, autoremove, and `09:00` UTC reboots when required. Test with `sudo unattended-upgrade --dry-run -v`.
- **`03-status-page.sh` + `splash/`** — Installs `/usr/local/bin/homelab-status-probe.sh` + 60s `homelab-status.timer` writing `/var/www/splash/status.json` (no internal IPs; Minecraft stays static `on-demand` so ECS isn't woken; edit `/etc/homelab-status.conf` to toggle `IMMICH_ENABLED="true"` or targets).

### Optional: Scoped Agent SSH

For non-interactive agent ops over WireGuard without `admin` root:

- Add a dedicated key + `~/.ssh/config` alias (`Host relay`, `HostName 10.8.0.1`, `User agent-ops`, `BatchMode yes`, `ConnectTimeout 5`).
- Pin `/home/agent-ops/.ssh/authorized_keys` to your WireGuard IP: `from="10.8.0.3",no-port-forwarding,no-X11-forwarding ssh-ed25519 <PUBKEY> relay-agent`.
- Grant `systemd-journal,adm` for read-only logs, plus write access to `/var/www/splash` and a narrow `/etc/sudoers.d/agent-ops` allowlist (`caddy validate`, `systemctl reload caddy`, `homelab-status-probe.sh`) — never `ALL` or `/etc/wireguard/server_private.key`.
