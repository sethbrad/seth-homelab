# WireGuard Relay & Caddy Ingress (AWS Lightsail)

Managed in two layers so host changes never recreate the VM or wipe WireGuard keys:

1. **AWS CDK (`lib/`):** Debian 12 `nano_3_0` instance (`project=wireguard-relay`), static IP (`wireguard-relay-ip`), firewall, Route 53 (`<domain>` `A`, `www` `CNAME`), SSM hybrid IAM role (`wireguard-relay-ssm-role`), and frozen Day-0 bootstrap ([`lib/wireguard-user-data.sh`](./lib/wireguard-user-data.sh)).
2. **Host scripts (`scripts/`):** Provider-agnostic `bootstrap.sh`, a 5-minute `systemd` git-pull CD timer (`deploy.sh`), a 60s status probe (`status-probe.sh`), and optional **SSM (`pnpm ssm`)** access (`install-ssm.sh`).

**Firewall:** UDP `51820` (WireGuard), TCP `80` (ACME/redirect), TCP+UDP `443` (HTTPS/HTTP3), TCP `22` (`lightsail-connect` only).

**Peer endpoint:** `<domain>:51820` (unproxied Route 53 `A` record → `RelayStaticIp`; resolved by WireGuard when a peer starts its tunnel).

The VM boots with no WireGuard peers; its private key stays at `/etc/wireguard/server_private.key` (never exported).

## Generic WireGuard Peer Templates (`configs/`)

See [../README.security.md](../README.security.md) for the security model (`ip_forward = 0` on all home peers, uniform `10.8.0.0/24` peers, key-only SSH):

- [`configs/peered-lan-device.conf.example`](./configs/peered-lan-device.conf.example) — Home LAN hosts peered to the relay (Pi, NAS, PC workstation).
- [`configs/remote-device.conf.example`](./configs/remote-device.conf.example) — Remote client devices (laptop, phone, tablet).
- [`configs/relay-peer.conf.example`](./configs/relay-peer.conf.example) — `[Peer]` block to append to `/etc/wireguard/wg0.conf` on the Lightsail relay.

### Adding a New WireGuard Peer

1. **Pick a free IP** from the `10.8.0.0/24` table in [../README.arch.md](../README.arch.md) (`.1`–`.9` for infrastructure/fixed hosts; `.3` and `.10+` for remote devices).
2. **Generate a unique keypair on the new device** (never share private keys across devices):
   - Linux/macOS: `umask 077; wg genkey | tee private.key | wg pubkey > public.key`
   - Windows/mobile WireGuard app: create an empty tunnel (auto-generates keypair) and copy the **Public key**.
3. **Register the peer on the Lightsail relay** (via `pnpm ssm` or CloudShell):
   - Grab the relay's public key if needed: `sudo cat /etc/wireguard/server_public.key`.
   - Append a `[Peer]` block from [`configs/relay-peer.conf.example`](./configs/relay-peer.conf.example) with `AllowedIPs = <PEER_WG_IP>/32` (never add a home LAN subnet) to `/etc/wireguard/wg0.conf`.
   - Apply cleanly without dropping existing tunnels (or restart):

     ```bash
     sudo wg syncconf wg0 <(sudo wg-quick strip wg0)
     # or: sudo systemctl restart wg-quick@wg0
     sudo wg show
     ```

4. **Configure the new device** using [`configs/peered-lan-device.conf.example`](./configs/peered-lan-device.conf.example) (home servers/PC) or [`configs/remote-device.conf.example`](./configs/remote-device.conf.example) (laptop/phone/tablet) with `Endpoint = <domain>:51820` and `AllowedIPs = 10.8.0.0/24`.
5. **Verify:** Bring up the tunnel, run `ping 10.8.0.1`, and confirm a recent handshake in `sudo wg show` on the relay. For peered LAN devices, verify `ip_forward = 0` (or block WG → LAN forwarding via `DOCKER-USER` on Docker hosts such as OMV's `wgnet_homelab`) and apply the host WireGuard firewall (`wg0` / `wgnet_homelab` / `wg_homelab`) + key-only SSH rules in [../README.security.md](../README.security.md).

## Requirements

- Node.js 22.18+ and `pnpm`
- AWS credentials (Lightsail, Route 53, IAM, SSM) and CDK bootstrapped in the target account/region
- AWS CLI + Session Manager plugin (optional, for `pnpm ssm`)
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

Keep `lib/wireguard-user-data.sh` frozen. [`Caddyfile`](./Caddyfile) is the source of truth for `/etc/caddy/Caddyfile`.

### Bootstrap (Fresh or Existing Relay)

Works on Lightsail or any Debian 12+ VPS *(on a non-CDK VPS, also run `lib/wireguard-user-data.sh` once for WireGuard)*:

```bash
sudo apt-get update && sudo apt-get install -y git
sudo git clone https://github.com/sethbrad/seth-homelab.git /opt/seth-homelab
sudo bash /opt/seth-homelab/wireguard-relay/scripts/bootstrap.sh
```

`bootstrap.sh` is idempotent: it installs packages (`caddy`, `unattended-upgrades`, `git`, `curl`, `iputils-ping`), configures overnight security updates, locks down relay SSH (`wg0` TCP `22` blocked in `wg0.conf` + key-only `sshd`), sets up `/opt/seth-homelab`, installs both `systemd` timers, and runs an initial deploy + probe.

### Auto-Deploy (CD)

Every 5 minutes, `homelab-deploy.timer` runs `scripts/deploy.sh`:

- Exits immediately if `HEAD == origin/master`.
- On new commits, resets `/opt/seth-homelab` to `origin/master`, syncs `splash/` → `/var/www/splash/` (preserving `status.json`), and formats + validates `Caddyfile` *before* replacing `/etc/caddy/Caddyfile` and reloading Caddy.
- Edits to `scripts/status-probe.sh` or `scripts/deploy.sh` take effect automatically on the next pull.

Trigger immediately or check logs via SSM / CloudShell:

```bash
sudo bash /opt/seth-homelab/wireguard-relay/scripts/deploy.sh --force
sudo journalctl -u homelab-deploy -n 30 --no-pager
```

### Interactive Access (`pnpm ssm`)

Optional convenience for opening a shell directly from your terminal without WireGuard or public port 22:

1. Run `pnpm ssm:activate` locally to create a single-use hybrid activation.
2. Paste the printed `sudo bash /opt/seth-homelab/wireguard-relay/scripts/install-ssm.sh ...` command on the relay (via CloudShell).
3. Connect anytime with `pnpm ssm`.

### Scripts

- **`bootstrap.sh`** — One-command idempotent relay setup (packages, unattended upgrades, `/opt/seth-homelab`, `homelab-status.timer`, `homelab-deploy.timer`).
- **`deploy.sh`** — Pull-based CD script run by `homelab-deploy.timer` (or manually with `--force`).
- **`status-probe.sh`** — 60s probe writing `/var/www/splash/status.json` (edit `/etc/homelab-status.conf` to toggle `IMMICH_ENABLED="true"`).
- **`install-ssm.sh`** — Optional SSM hybrid agent registration for `pnpm ssm`.
