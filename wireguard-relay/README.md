# WireGuard Relay & Caddy Ingress (AWS Lightsail)

Managed in two layers so host changes never recreate the VM or wipe WireGuard keys:

1. **AWS CDK (`lib/`):** Debian 12 `nano_3_0` instance (`project=wireguard-relay`), static IP (`wireguard-relay-ip`), firewall, Route 53 (`<domain>` `A`, `www` `CNAME`), SSM hybrid IAM role (`wireguard-relay-ssm-role`), and frozen Day-0 bootstrap ([`lib/wireguard-user-data.sh`](./lib/wireguard-user-data.sh)).
2. **Host scripts (`scripts/`):** Idempotent post-boot scripts run on the relay via **SSM (`pnpm ssm`)** or **CloudShell** from a local clone of this repo — Caddy, unattended upgrades, status probe, and SSM agent registration.

**Firewall:** UDP `51820` (WireGuard), TCP `80` (ACME/redirect), TCP+UDP `443` (HTTPS/HTTP3), TCP `22` (`lightsail-connect` only).

**Peer endpoint:** `<domain>:51820` (unproxied Route 53 `A` record → `RelayStaticIp`; resolved by WireGuard when a peer starts its tunnel).

The VM boots with no WireGuard peers; its private key stays at `/etc/wireguard/server_private.key` (never exported).

## Requirements

- Node.js 22.18+ and `pnpm`
- AWS credentials (Lightsail, Route 53, IAM, SSM) and CDK bootstrapped in the target account/region
- AWS CLI + Session Manager plugin (for `pnpm ssm`)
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

## Host Setup & Maintenance (`scripts/`)

Add host features as numbered scripts in `scripts/` — keep `lib/wireguard-user-data.sh` frozen. [`Caddyfile`](./Caddyfile) is the live source of truth for `/etc/caddy/Caddyfile`.

General relay maintenance is done via **SSM (`pnpm ssm`)** or **CloudShell**, working from a local git clone of this repo on the relay.

### Initial Setup (CloudShell)

1. Open a shell on the relay via **CloudShell**, install `git` if needed, and clone this repo onto the relay:

   ```bash
   sudo apt-get update && sudo apt-get install -y git
   git clone https://github.com/sethbrad/seth-homelab.git ~/seth-homelab
   cd ~/seth-homelab/wireguard-relay
   ```

2. Run the one-time host scripts, install `splash/` and `Caddyfile`, and enable Caddy:

   ```bash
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

3. Register the relay with **AWS SSM** so future maintenance runs directly via `pnpm ssm`:
   - Run `pnpm ssm:activate` to generate a single-use hybrid activation.
   - Paste the printed `sudo bash scripts/04-install-ssm.sh ...` command on the relay.
   - Connect anytime thereafter with `pnpm ssm`.

### Routine Maintenance (SSM / CloudShell + `git pull`)

`01`–`04` and `cdk deploy` are one-time setup. For routine updates, connect via **`pnpm ssm`** or **CloudShell**, pull the local clone, and apply only what changed:

```bash
cd ~/seth-homelab && git pull && cd wireguard-relay
```

- **`splash/` only** *(static files update immediately — no Caddy reload needed)*:

  ```bash
  sudo cp -r splash/. /var/www/splash/
  ```

- **`Caddyfile` only** *(format, validate, zero-downtime reload)*:

  ```bash
  sudo install -m 644 Caddyfile /etc/caddy/Caddyfile && sudo caddy fmt --overwrite /etc/caddy/Caddyfile && sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy
  ```

- **Script updates** *(e.g. `03-status-page.sh` probe changes)*: re-run the modified script (`sudo bash scripts/03-status-page.sh`); all host scripts are idempotent and preserve `/etc/homelab-status.conf`.

### Scripts

- **`01-install-caddy.sh`** — Installs Debian-native Caddy, creates `/var/www/splash`, preserves any customized `/etc/caddy/Caddyfile`, and leaves `caddy` disabled until you install `Caddyfile` and start it above.
- **`02-auto-updates.sh`** — Configures `unattended-upgrades` (`/etc/apt/apt.conf.d/20auto-upgrades`, `52unattended-upgrades-local`) for Debian 12 updates, autoremove, and `09:00` UTC reboots when required. Test with `sudo unattended-upgrade --dry-run -v`.
- **`03-status-page.sh` + `splash/`** — Installs `/usr/local/bin/homelab-status-probe.sh` + 60s `homelab-status.timer` writing `/var/www/splash/status.json` (no internal IPs; Minecraft stays static `on-demand` so ECS isn't woken; edit `/etc/homelab-status.conf` to toggle `IMMICH_ENABLED="true"` or targets).
- **`04-install-ssm.sh`** — Installs and registers `amazon-ssm-agent` via an SSM hybrid activation. After `pnpm run deploy` (which creates `wireguard-relay-ssm-role`), run `pnpm ssm:activate`, paste the printed `sudo bash scripts/04-install-ssm.sh ...` command on the relay, then connect anytime with `pnpm ssm` (requires AWS CLI + Session Manager plugin).
