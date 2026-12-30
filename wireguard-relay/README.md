# WireGuard Relay & Caddy Ingress (AWS Lightsail)

See [../README.arch.md](../README.arch.md#devices-and-services) for the topology, relay services/ports, and WireGuard IP plan, and [../README.security.md](../README.security.md) for the security model.

Managed in two layers so routine host updates never recreate the VM or wipe `/var/lib/wg-easy`:

1. **AWS CDK (`lib/`):** Debian 12 `micro_3_0` instance (`wg-easy-relay`, tag `project=wireguard-relay`), static IP (`wireguard-relay-ip`), Lightsail firewall, Route 53 (`<domain>` `A`, `www` `CNAME`), SSM IAM role, and frozen Day-0 stub ([`lib/relay-user-data.sh`](./lib/relay-user-data.sh)) that clones this repo and runs `scripts/bootstrap.sh`.
2. **Host stack & scripts (`docker-compose.yml`, `scripts/`):** `wg-easy` v15 (`ghcr.io/wg-easy/wg-easy:15`, Docker `network_mode: host` so native Caddy, `status-probe.sh`, and `HOMELAB-INPUT` iptables share `wg0`), `bootstrap.sh` (idempotent setup), `deploy.sh` (5m `systemd` pull CD), `status-probe.sh` (60s probe → `/var/www/splash/status.json`), and `install-ssm.sh` (SSM agent).

## First-Time Setup (`wg-easy` v15)

`wg-easy` runs **only on the Lightsail relay**; peered home devices (`pi`, `nas`, `pc`) and remote clients use native WireGuard clients with `.conf` / QR exports.

1. Register SSM once (below) and open the UI over loopback: `pnpm wg:ui` → `http://localhost:51821`.
2. Complete the setup wizard:
   - **Admin account:** strong password + enable **TOTP 2FA** in Admin settings.
   - **Host / Port:** `seth-minecraft-server.com` / `51820`.
   - **IPv4 CIDR:** `10.8.0.0/24` (relay automatically binds `10.8.0.1`).
   - **Default Allowed IPs:** `10.8.0.0/24` *(split-tunnel — never leave `0.0.0.0/0` globally)*; **Default DNS:** leave **blank**; **Persistent Keepalive:** `25`.
3. Once initialized, `wg0` (`10.8.0.1/24`) comes up and the UI is also reachable over WireGuard at `http://10.8.0.1:51821`.

## Adding a WireGuard Peer

1. Open `http://10.8.0.1:51821` over WG (or `pnpm wg:ui` via SSM) and click **New Client**.
2. Assign fixed IPs for infrastructure hosts from [../README.arch.md](../README.arch.md#devices-and-services) (`.2` Pi, `.4` NAS, `.5` PC; `.3`, `.10+` remote devices).
3. Keep **Server Allowed IPs** scoped to the peer's single `/32` (never a home LAN CIDR) and **Client Allowed IPs** at `10.8.0.0/24` (or override a single remote client to `0.0.0.0/0` + DNS for full-tunnel).
4. **Apply on the device:**
   - **Mobile/laptop:** scan the QR code or download the `.conf`.
   - **Peered home host (`pi`, `nas`, `pc`):** download the `.conf`, verify `Address = <IP>/32`, `AllowedIPs = 10.8.0.0/24`, `PersistentKeepalive = 25`, and no `DNS =` line, then apply the host firewall + key-only SSH rules in [../README.security.md](../README.security.md).
5. Confirm a live handshake in `wg-easy` (or `sudo wg show` on the relay).

### Backup & Restore (`wg-easy.db`)

Snapshot SQLite safely via `.backup` rather than copying the live file:

```bash
sudo install -d -m 700 /var/backups/wg-easy
sudo sqlite3 /var/lib/wg-easy/wg-easy.db ".backup '/var/backups/wg-easy/wg-easy-$(date -u +%Y%m%d).db'"
sudo chmod 600 /var/backups/wg-easy/wg-easy-*.db
```

To restore, run `docker compose -f /opt/seth-homelab/wireguard-relay/docker-compose.yml down`, place the backup at `/var/lib/wg-easy/wg-easy.db` (`chmod 600`), and run `up -d`.

## Deploy (CDK)

Requires Node.js 22.18+, `pnpm`, AWS credentials (Lightsail, Route 53, IAM, SSM), and an existing Route 53 hosted zone for `<domain>`.

```powershell
pnpm install
pnpm build
$env:CDK_DEFAULT_REGION = "us-east-1"
pnpm exec cdk bootstrap   # first time only
pnpm diff
pnpm run deploy
```

> Remove any pre-existing apex `A`/`AAAA` or `www` `CNAME` records before first deploy. For offline `pnpm synth`, set `$env:HOSTED_ZONE_ID = "Z..."`. Tear down with `pnpm exec cdk destroy`.

## Host Bootstrap, Auto-Deploy & SSM

Keep [`lib/relay-user-data.sh`](./lib/relay-user-data.sh) frozen; [`docker-compose.yml`](./docker-compose.yml) and [`Caddyfile`](./Caddyfile) are the sources of truth. Fresh Lightsail VMs run `bootstrap.sh` automatically on Day 0. On a non-CDK Debian 12+ VPS:

```bash
sudo apt-get update && sudo apt-get install -y git
sudo git clone https://github.com/sethbrad/seth-homelab.git /opt/seth-homelab
sudo bash /opt/seth-homelab/wireguard-relay/scripts/bootstrap.sh
```

`bootstrap.sh` is idempotent: installs Docker CE + Compose v2, Caddy, `unattended-upgrades`, `wireguard-tools`, and `sqlite3`; adds a 1 GB swapfile + WG kernel sysctls; hardens SSH and installs `homelab-firewall.service` (drops `wg0` TCP `22`; locks TCP `51821` to `lo` & `wg0`); and enables `homelab-deploy.timer` (5m pull of `master`, reconciles `docker-compose.yml`, syncs `splash/` preserving `status.json`, formats/validates `Caddyfile` before reload) and `homelab-status.timer` (60s probe checking `wg0`, `wg-easy`, Caddy, and peers; set `IMMICH_ENABLED="true"` in `/etc/homelab-status.conf` when public).

```bash
# Manual deploy / logs
sudo bash /opt/seth-homelab/wireguard-relay/scripts/deploy.sh --force
sudo journalctl -u homelab-deploy -n 30 --no-pager
```

**SSM (`pnpm ssm` & `pnpm wg:ui`):** Run `pnpm ssm:activate` locally, run the printed `sudo bash .../install-ssm.sh ...` command via CloudShell, then connect with `pnpm ssm` (shell) or `pnpm wg:ui` (forwards `http://localhost:51821`).
