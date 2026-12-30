# WireGuard Relay & Caddy Ingress (AWS Lightsail)

See [../README.arch.md](../README.arch.md#devices-and-services) for the topology, relay services/ports, and WireGuard IP plan, and [../README.security.md](../README.security.md) for the security model.

Managed in two layers so host updates never recreate the VM or wipe `/etc/wireguard/server_private.key`:

1. **AWS CDK (`lib/`):** Debian 12 `nano_3_0` instance (`project=wireguard-relay`), static IP (`wireguard-relay-ip`), Lightsail firewall, Route 53 (`<domain>` `A`, `www` `CNAME`), SSM IAM role, and frozen Day-0 bootstrap (`lib/wireguard-user-data.sh`).
2. **Host scripts (`scripts/`):** `bootstrap.sh` (idempotent setup), `deploy.sh` (5m `systemd` pull CD), `status-probe.sh` (60s probe → `/var/www/splash/status.json`), and `install-ssm.sh` (optional SSM agent).

## Adding a WireGuard Peer

1. **Pick a free IP** from [../README.arch.md](../README.arch.md#devices-and-services) (`.1`–`.9` fixed hosts; `.3`, `.10+` remote devices).
2. **Generate a unique keypair on the device:**
   - Linux/macOS: `umask 077; wg genkey | tee private.key | wg pubkey > public.key`
   - Windows/mobile app: create an empty tunnel and copy its **Public key**.
3. **Register on the relay** (`pnpm ssm` or CloudShell; relay pubkey at `/etc/wireguard/server_public.key`): append a `[Peer]` block from [`configs/relay-peer.conf.example`](./configs/relay-peer.conf.example) with `AllowedIPs = <PEER_WG_IP>/32` (never a home LAN CIDR) to `/etc/wireguard/wg0.conf`, then apply:

   ```bash
   sudo wg syncconf wg0 <(sudo wg-quick strip wg0)
   sudo wg show
   ```

4. **Configure the device** from [`configs/peered-lan-device.conf.example`](./configs/peered-lan-device.conf.example) (home hosts) or [`configs/remote-device.conf.example`](./configs/remote-device.conf.example) (remote clients) with `Endpoint = <domain>:51820` and `AllowedIPs = 10.8.0.0/24`.
5. **Verify:** Run `ping 10.8.0.1`, confirm handshake in `sudo wg show`, and enforce `ip_forward = 0` (or `DOCKER-USER` drop on Docker hosts) + host firewall/SSH rules in [../README.security.md](../README.security.md).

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

Keep `lib/wireguard-user-data.sh` frozen; [`Caddyfile`](./Caddyfile) is the source of truth for `/etc/caddy/Caddyfile`.

```bash
# Bootstrap fresh or existing Debian 12+ relay (on non-CDK VPS, run lib/wireguard-user-data.sh once first)
sudo apt-get update && sudo apt-get install -y git
sudo git clone https://github.com/sethbrad/seth-homelab.git /opt/seth-homelab
sudo bash /opt/seth-homelab/wireguard-relay/scripts/bootstrap.sh
```

`bootstrap.sh` is idempotent: installs `caddy`/`unattended-upgrades`, hardens SSH (`wg0` port `22` dropped + key-only `sshd`), installs `homelab-deploy.timer` (5m pull of `master`, syncs `splash/` preserving `status.json`, formats/validates `Caddyfile` before reload) and `homelab-status.timer` (60s probe; set `IMMICH_ENABLED="true"` in `/etc/homelab-status.conf` when public).

```bash
# Manual deploy / logs
sudo bash /opt/seth-homelab/wireguard-relay/scripts/deploy.sh --force
sudo journalctl -u homelab-deploy -n 30 --no-pager
```

**Optional SSM (`pnpm ssm`):** Run `pnpm ssm:activate` locally, run the printed `sudo bash .../install-ssm.sh ...` command via CloudShell, then connect with `pnpm ssm`.
