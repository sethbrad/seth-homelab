# WireGuard Relay & Caddy Ingress on AWS Lightsail

This directory manages the Lightsail relay in two layers so you can add
services incrementally without recreating the VM:

1. **AWS CDK (`lib/`):** Provisions the Debian 12 `nano_3_0` Lightsail
   instance, static IP (`wireguard-relay-ip`), firewall ports, Route 53 DNS
   records (`seth-minecraft-server.com` `A` → static IP and
   `www.seth-minecraft-server.com` `CNAME` → apex), and the frozen Day-0
   WireGuard bootstrap ([lib/wireguard-user-data.sh](./lib/wireguard-user-data.sh)).
   Because `wireguard-user-data.sh` stays frozen, future `cdk deploy` runs
   update ports and DNS in place instead of replacing the instance and wiping
   WireGuard keys/peers.
2. **Incremental host scripts (`scripts/`):** Standalone, idempotent scripts
   you run on the relay over SSH as you add capabilities:
   - [`scripts/01-install-caddy.sh`](./scripts/01-install-caddy.sh) — Caddy reverse proxy & `/var/www/splash` web root
   - [`scripts/02-auto-updates.sh`](./scripts/02-auto-updates.sh) — Automatic Debian + Caddy updates via `unattended-upgrades`
   - [`scripts/03-status-page.sh`](./scripts/03-status-page.sh) — Zero-RAM systemd timer probing homelab services into `/var/www/splash/status.json` for [`splash/index.html`](./splash/index.html)

Firewall rules opened by the stack:

- **UDP 51820** (`0.0.0.0/0`): WireGuard VPN tunnel traffic.
- **TCP 80** (`0.0.0.0/0`): Let's Encrypt HTTP-01 ACME challenges and HTTP → HTTPS redirects.
- **TCP 443** & **UDP 443** (`0.0.0.0/0`): HTTPS (HTTP/1.1, HTTP/2, HTTP/3) via Caddy.
- **TCP 22** (`lightsail-connect` alias only): Lightsail browser-based SSH client; not open to the public internet.

The stack tags the instance with `project=wireguard-relay` (Lightsail static
IPs do not support CloudFormation tags; it is named `wireguard-relay-ip`).

The server starts with no WireGuard peers configured. Use Lightsail's
browser-based SSH console (SSH, not SSM) to add initial peers and optionally
add your SSH public key to `~/.ssh/authorized_keys` so you can SSH directly to
`10.8.0.1` over WireGuard. The server private key stays on the instance at
`/etc/wireguard/server_private.key` and is never emitted as a CDK output.

For the overall homelab architecture (including routing to Immich on the Home
NAS), see [../README.arch.md](../README.arch.md). For a LAN-only Pi-hole setup
(no WireGuard required), plus optional instructions and sample configs for
making Pi-hole available over the VPN, see
[../pihole/README.md](../pihole/README.md).

## Requirements

- Node.js and `pnpm`
- AWS CLI credentials configured for an account with Lightsail and Route 53 permissions
- Existing Route 53 hosted zone for `seth-minecraft-server.com`
- AWS CDK bootstrap completed in the target account and region

## Deploy Infrastructure (CDK)

From this directory, install dependencies and build:

```powershell
pnpm install
pnpm run build
```

Set `CDK_DEFAULT_REGION` to a region that supports Lightsail, then bootstrap
CDK if needed and deploy:

```powershell
$env:CDK_DEFAULT_REGION = "us-east-1"
pnpm exec cdk bootstrap
pnpm exec cdk diff
pnpm exec cdk deploy
```

> **Route 53 note:** The stack looks up the existing `seth-minecraft-server.com`
> hosted zone automatically via `HostedZone.fromLookup` (or you can pass an
> explicit ID via `$env:HOSTED_ZONE_ID = "Z..."` or `-c hostedZoneId=Z...` for
> offline `cdk synth`). Before the first deploy, check Route 53 and remove any
> pre-existing manual `A`/`AAAA` record on `seth-minecraft-server.com` or
> `CNAME` on `www.seth-minecraft-server.com` so CloudFormation can take
> ownership without a conflict.

The stack manages `seth-minecraft-server.com` (`A`) and
`www.seth-minecraft-server.com` (`CNAME`), and outputs `RelayStaticIp` and
`WireGuardEndpoint`.

## Incremental Setup Scripts (`scripts/`)

Add new relay features as numbered, idempotent scripts in `scripts/` rather
than editing `lib/wireguard-user-data.sh`. [`Caddyfile`](./Caddyfile) is the
live source of truth pushed to `/etc/caddy/Caddyfile` (no secrets).

### One-time prerequisite: enable SSH over WireGuard

After `cdk deploy`, open **Connect using SSH** in the Lightsail console once to:
1. Add your workstation's WireGuard peer to `/etc/wireguard/wg0.conf` and restart `wg-quick@wg0`.
2. Append your workstation's SSH public key to `~/.ssh/authorized_keys`.

### Upload and run scripts over WireGuard SSH

With WireGuard connected, copy `scripts/`, `splash/`, and `Caddyfile` up and
run whichever script you want over SSH:

```powershell
scp -r .\scripts .\splash .\Caddyfile admin@10.8.0.1:~/relay-deploy/
ssh admin@10.8.0.1
```

Then on the relay:

```bash
cd ~/relay-deploy
sudo bash scripts/01-install-caddy.sh
sudo bash scripts/02-auto-updates.sh
sudo bash scripts/03-status-page.sh
```

*(If you haven't set up WireGuard SSH yet, you can also open **Connect using
SSH** in the Lightsail console and run scripts directly there.)*

### Optional: Scoped Non-Interactive SSH for Agents

To let local agents inspect or deploy over WireGuard (`10.8.0.1`) without
granting full `admin` root access:

1. **Create a dedicated key & `~/.ssh/config` alias** (with `BatchMode yes` so commands fail fast instead of hanging on prompts):

   ```sshconfig
   Host relay
       HostName 10.8.0.1
       User agent-ops
       IdentityFile ~/.ssh/id_relay_agent
       IdentitiesOnly yes
       BatchMode yes
       ConnectTimeout 5
   ```

2. **Create a least-privilege `agent-ops` user on the relay** and pin the key in `/home/agent-ops/.ssh/authorized_keys` to your workstation's WireGuard IP:

   ```text
   from="10.8.0.3",no-port-forwarding,no-X11-forwarding ssh-ed25519 <PUBKEY> relay-agent
   ```

3. **Grant minimal permissions:**
   - *Read-only debugging:* `sudo usermod -aG systemd-journal,adm agent-ops` (no `sudo`).
   - *Scoped deploys:* give write access to `/var/www/splash` and a narrow `/etc/sudoers.d/agent-ops` allowlist (e.g., `caddy validate`, `systemctl reload caddy`, `homelab-status-probe.sh`) — never `ALL` and never read access to `/etc/wireguard/server_private.key`.

### What Each Step Does

#### 1. Install & Configure Caddy (`scripts/01-install-caddy.sh`)

`01-install-caddy.sh` installs **Caddy from Debian's native repository** (zero
third-party APT repos), creates `/var/www/splash`, replaces the stock welcome
page with a safe placeholder `/etc/caddy/Caddyfile` (preserving any existing
custom `Caddyfile` on re-runs), and leaves `caddy` disabled until DNS is ready.

1. Deploy the CDK stack (`pnpm exec cdk deploy`) so Route 53 points
   `seth-minecraft-server.com` (`A`) and `www.seth-minecraft-server.com`
   (`CNAME`) to `RelayStaticIp`. *(Once TrueNAS Immich is live, add
   `photos.seth-minecraft-server.com` to the CDK stack as well.)*
2. Copy `Caddyfile` into place on the relay, validate, and enable Caddy:

   ```bash
   sudo install -m 644 ~/relay-deploy/Caddyfile /etc/caddy/Caddyfile
   sudo caddy validate --config /etc/caddy/Caddyfile
   sudo systemctl enable --now caddy
   ```

   For later edits, validate and reload without downtime:
   `sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy`.

Caddy automatically obtains and renews Let's Encrypt TLS certificates for each
configured hostname.

#### 2. Enable Automatic Updates (`scripts/02-auto-updates.sh`)

`02-auto-updates.sh` installs and configures Debian's `unattended-upgrades`
using clean APT drop-in files (`/etc/apt/apt.conf.d/20auto-upgrades` and
`/etc/apt/apt.conf.d/52unattended-upgrades-local`):

- Automatically applies **Debian 12 security + standard updates** (including
  WireGuard and native Debian Caddy).
- Removes old kernels and unused dependencies so the small Lightsail disk does
  not fill up.
- Schedules automatic reboots at **`09:00` UTC** (~3–4 AM US Central) only when
  a kernel or core library update requires one (WireGuard and Caddy restart
  automatically via systemd).

Inspect past runs on the relay at `/var/log/unattended-upgrades/unattended-upgrades.log`
or test manually with `sudo unattended-upgrade --dry-run -v`.

#### 3. Deploy the Homelab Landing & Status Page (`scripts/03-status-page.sh` + `splash/`)

Serves a lightweight status overview and service links at
`https://seth-minecraft-server.com` without running any extra resident daemon on
the 512 MB Lightsail box:

- `scripts/03-status-page.sh` installs `/usr/local/bin/homelab-status-probe.sh`
  and a 60-second `homelab-status.timer` that probes local services (`wg0` +
  `caddy`), Immich (marked `not live yet` until `IMMICH_ENABLED="true"` in
  `/etc/homelab-status.conf`), the Home NAS, and the Raspberry Pi, writing
  `/var/www/splash/status.json` atomically (no internal IPs are included).
  **Minecraft** (`minecraft.seth-minecraft-server.com`) is listed statically as
  `on-demand` and is **never auto-probed**, so it will not wake the ECS task.
- Probe targets, feature toggles (`IMMICH_ENABLED`), and public links can be
  customized on the relay in `/etc/homelab-status.conf` (preserved across
  re-runs).

Copy the uploaded `splash/` files into `/var/www/splash/` on the relay
(preserves `/var/www/splash/status.json`):

```bash
sudo cp -r ~/relay-deploy/splash/. /var/www/splash/
sudo chmod -R a+rX /var/www/splash
```

## Remove

To delete the stack and its Lightsail resources:

```powershell
pnpm exec cdk destroy
```

Lightsail charges apply while the instance and static IP are allocated.
