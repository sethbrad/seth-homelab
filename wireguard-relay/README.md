# WireGuard Relay & Caddy Ingress (AWS Lightsail)

Managed in two layers so routine host/config updates never recreate the VM or wipe `wg-easy` state:

1. **AWS CDK (`lib/`):** Debian 12 `micro_3_0` instance (`wg-easy-relay`, tag `project=wireguard-relay`), static IP (`wireguard-relay-ip`), firewall, Route 53 (`<domain>` `A`, `www` `CNAME`), SSM hybrid IAM role (`wireguard-relay-ssm-role`), and frozen Day-0 stub ([`lib/relay-user-data.sh`](./lib/relay-user-data.sh)) that auto-clones this repo and runs `scripts/bootstrap.sh`.
2. **Host stack & scripts (`docker-compose.yml`, `scripts/`):** `wg-easy` v15 (`ghcr.io/wg-easy/wg-easy:15`) in Docker `network_mode: host` (so host Caddy, `status-probe.sh`, and host iptables interact directly with `wg0`), native Caddy systemd ingress, persistent `HOMELAB-INPUT` firewall, a 5-minute git-pull CD timer (`deploy.sh`), a 60s status probe (`status-probe.sh`), and optional **SSM (`pnpm ssm` / `pnpm wg:ui`)** access (`install-ssm.sh`).

**Firewall:**

- **AWS Lightsail:** UDP `51820` (WireGuard), TCP `80` (ACME/redirect), TCP+UDP `443` (HTTPS/HTTP3), TCP `22` (`lightsail-connect` only). Port `51821` is closed publicly.
- **Host (`homelab-firewall.service`):** Drops TCP `22` on `wg0`; restricts `wg-easy` UI (`51821/tcp`) strictly to `lo` (`pnpm wg:ui` via SSM) and `wg0` (`http://10.8.0.1:51821` over WireGuard).

**Peer endpoint:** `<domain>:51820` (unproxied Route 53 `A` record → `RelayStaticIp`).

**Persistent state:** `/var/lib/wg-easy` (`chmod 700`) stores `wg-easy.db` (SQLite) and the generated `wg0.conf`.

## Managing WireGuard Peers (`wg-easy` v15)

`wg-easy` runs **only on the Lightsail relay**; peered home devices (`pi`, `nas`, `pc`) and remote laptops/phones use standard native WireGuard clients with `.conf` files or QR codes exported from the relay UI.

### First-Time Setup (New Relay)

1. Register SSM once (see [Interactive Access](#interactive-access-pnpm-ssm--pnpm-wgui)) and open the UI over loopback:

   ```powershell
   pnpm wg:ui
   ```

2. Browse to `http://localhost:51821` and complete the `wg-easy` v15 setup wizard:
   - **Admin account:** Set a strong password and enable **2FA (TOTP)** in Admin settings.
   - **Host / Port:** `seth-minecraft-server.com` / `51820`.
   - **IPv4 CIDR:** `10.8.0.0/24` (relay automatically binds `10.8.0.1`).
   - **Default Allowed IPs:** `10.8.0.0/24` *(split-tunnel by default — never leave `0.0.0.0/0` globally so home peers keep local/internet routing)*.
   - **Default DNS:** leave **blank** *(prevents overriding Pi-hole / local LAN DNS on home peers)*.
   - **Persistent Keepalive:** `25`.
3. Once initialized, `wg-easy` brings up `wg0` (`10.8.0.1/24`), making the UI also reachable over WireGuard at `http://10.8.0.1:51821`.

### Adding a New Peer

1. Open `http://10.8.0.1:51821` over WireGuard (or run `pnpm wg:ui` via SSM).
2. Click **New Client**, name the device, and assign a fixed IP if it is an infrastructure host (`.2` Pi, `.4` NAS, `.5` PC; `.3` and `.10+` for remote devices — see [../README.arch.md](../README.arch.md)).
3. Verify per-client settings:
   - **Server Allowed IPs:** leave scoped to the peer's single `/32` — **never** add a home LAN subnet (e.g., `192.168.1.0/24`).
   - **Client Allowed IPs:** keep `10.8.0.0/24` for split-tunnel (or set `0.0.0.0/0` + a DNS server per-client on a remote phone/laptop if full-tunnel is desired).
4. **Apply on the device:**
   - **Remote mobile/laptop:** scan the QR code or download the `.conf` file.
   - **Peered home LAN device (`pi`, `nas`, `pc`):** download the `.conf`, verify `Address = <PEER_WG_IP>/32`, `AllowedIPs = 10.8.0.0/24`, `PersistentKeepalive = 25`, and no `DNS =` line, then apply the host's WireGuard firewall + key-only SSH rules per [../README.security.md](../README.security.md).
5. Confirm a live handshake in the `wg-easy` dashboard (or `sudo wg show` on the relay).

### Backup & Restore (`wg-easy.db`)

Because `wg-easy` v15 stores server/client keys and settings in SQLite, always snapshot via SQLite's online `.backup` command rather than copying the live file directly:

```bash
# Safe backup on the relay (via `pnpm ssm`)
sudo install -d -m 700 /var/backups/wg-easy
sudo sqlite3 /var/lib/wg-easy/wg-easy.db ".backup '/var/backups/wg-easy/wg-easy-$(date -u +%Y%m%d).db'"
sudo chmod 600 /var/backups/wg-easy/wg-easy-*.db
```

To restore onto a rebuilt relay, stop the container (`docker compose -f /opt/seth-homelab/wireguard-relay/docker-compose.yml down`), place the backup at `/var/lib/wg-easy/wg-easy.db` (`chmod 600`), and run `docker compose -f /opt/seth-homelab/wireguard-relay/docker-compose.yml up -d`.

## Requirements

- Node.js 22.18+ and `pnpm`
- AWS credentials (Lightsail, Route 53, IAM, SSM) and CDK bootstrapped in the target account/region
- AWS CLI + Session Manager plugin (for `pnpm ssm` and `pnpm wg:ui`)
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

Outputs: `RelayStaticIp`, `WireGuardEndpoint` (raw IP fallback; peers should normally use `<domain>:51820`), `SsmRoleName`. Tear down with `pnpm exec cdk destroy`.

## Host Bootstrap & Auto-Deploy (`scripts/`)

Keep [`lib/relay-user-data.sh`](./lib/relay-user-data.sh) frozen. [`docker-compose.yml`](./docker-compose.yml) and [`Caddyfile`](./Caddyfile) are the sources of truth on the relay.

### Bootstrap (Automatic on Lightsail; Manual on Any Debian 12+ VPS)

Fresh Lightsail instances run `bootstrap.sh` automatically on Day 0 via `lib/relay-user-data.sh`. On a non-CDK Debian 12+ VPS (or to re-converge manually):

```bash
sudo apt-get update && sudo apt-get install -y git
sudo git clone https://github.com/sethbrad/seth-homelab.git /opt/seth-homelab
sudo bash /opt/seth-homelab/wireguard-relay/scripts/bootstrap.sh
```

`bootstrap.sh` is idempotent: it installs Docker Engine + Compose v2, Caddy, unattended upgrades, `iptables`, `wireguard-tools`, and `sqlite3`; configures a 1 GB swapfile and WireGuard kernel sysctls; hardens SSH and installs `homelab-firewall.service`; installs both `systemd` timers; and runs an initial deploy + probe.

### Auto-Deploy (CD)

Every 5 minutes, `homelab-deploy.timer` runs `scripts/deploy.sh`:

- Exits immediately if `HEAD == origin/master`.
- On new commits, resets `/opt/seth-homelab` to `origin/master`, validates and reconciles `docker-compose.yml` (only recreating `wg-easy` when the compose file changed or the container stopped, preserving `/var/lib/wg-easy`), syncs `splash/` → `/var/www/splash/` (preserving `status.json`), and formats + validates `Caddyfile` before reloading Caddy.
- Edits to `scripts/status-probe.sh` or `scripts/deploy.sh` take effect automatically on the next pull.

Trigger immediately or check logs via SSM / CloudShell:

```bash
sudo bash /opt/seth-homelab/wireguard-relay/scripts/deploy.sh --force
sudo journalctl -u homelab-deploy -n 30 --no-pager
```

### Interactive Access (`pnpm ssm` & `pnpm wg:ui`)

1. Run `pnpm ssm:activate` locally to create a single-use hybrid activation.
2. Paste the printed `sudo bash /opt/seth-homelab/wireguard-relay/scripts/install-ssm.sh ...` command on the relay (via Lightsail CloudShell).
3. Connect anytime with `pnpm ssm` (shell) or `pnpm wg:ui` (forwards `http://localhost:51821` to `wg-easy`).

### Scripts

- **`bootstrap.sh`** — Idempotent relay setup (Docker CE, Caddy, swapfile, sysctls, unattended upgrades, SSH hardening, `homelab-firewall.service`, timers).
- **`deploy.sh`** — Pull-based CD script run by `homelab-deploy.timer` (or manually with `--force`).
- **`status-probe.sh`** — 60s probe checking `wg0`, `wg-easy` loopback HTTP, Caddy, and peers, writing `/var/www/splash/status.json` (edit `/etc/homelab-status.conf` to toggle `IMMICH_ENABLED="true"`).
- **`install-ssm.sh`** — Optional SSM hybrid agent registration for `pnpm ssm` and `pnpm wg:ui`.
