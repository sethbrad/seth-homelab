# Immich on Home NAS (OpenMediaVault 8)

Run Immich via Docker Compose (`openmediavault-compose` / Docker Engine) on the
**OpenMediaVault 8 (Debian 13)** NAS directly over local **Btrfs** storage.
Immich is currently **VPN-only over WireGuard** (`10.8.0.4:2283` on
`wgnet_homelab`) with **machine learning (ML) disabled**; optional public HTTPS
proxying through the Lightsail relay (`wireguard-relay/`) is deferred.

See [../README.arch.md](../README.arch.md) for topology and the WireGuard IP plan,
and [../README.security.md](../README.security.md) for the security model and key-only SSH setup.

## Hardware Requirements

- **CPU:** AVX2-capable x86-64 (e.g. 6th-gen Core i5-6500 / i7-6700, 65 W TDP) — non-AVX2 CPUs can crash vector/ML containers (`SIGILL`).
- **RAM:** 8 GB min (ML is currently disabled on the NAS; if enabled later, keep ML/thumbnail concurrency at `1` with default lightweight models); 16 GB recommended if services contend for memory.

## Setup Flow

1. **Btrfs storage:** Create dedicated directories/subvolumes on the mounted Btrfs data pool (`/srv/dev-disk-by-uuid-...`) for Immich media (`library`, `upload`, `profile`, `thumbs`, `encoded-video`, `backups`) plus a local (ideally SSD) `pgdata` directory — never on a network mount.
2. **Docker Compose → Immich:** Deploy the Immich Compose stack (`immich-server`, Postgres/VectorChord, Valkey — with `immich-machine-learning` currently disabled) via OMV Compose or CLI, map the host paths above, optionally pass `/dev/dri` (Intel QuickSync), and publish only the web port (default `2283`; keep Postgres `5432` and Valkey `6379` internal to the Docker network).
3. **WireGuard (`10.8.0.4/32`, `wgnet_homelab`):** Peer the NAS directly with the Lightsail relay (`10.8.0.1`, endpoint `<domain>:51820`) via `openmediavault-wireguard` **Custom Config** (`wgnet_homelab`) using [`../wireguard-relay/configs/peered-lan-device.conf.example`](../wireguard-relay/configs/peered-lan-device.conf.example) and [`../wireguard-relay/configs/relay-peer.conf.example`](../wireguard-relay/configs/relay-peer.conf.example). Do not port-forward on the home router, keep SSH key-only via the OMV Web UI, and restrict `INPUT` and `DOCKER-USER` rules on `wgnet_homelab` (blocking SMB `139`/`445`, NFS/RPC `111`/`2049`, and any `wgnet_homelab` → LAN forwarding since Docker enables `ip_forward = 1`).
4. **Optional Public HTTPS via Caddy + DNS (deferred — VPN-only for now):**
   - Confirm Immich's admin account is configured and `wgnet_homelab` / `DOCKER-USER` rules are verified before exposing publicly.
   - Add `photos.<domain>` (`A` → `RelayStaticIp`) in CDK/Route 53.
   - Harden (security headers) and uncomment the `photos` block in [../wireguard-relay/Caddyfile](../wireguard-relay/Caddyfile) and push to `master` (`homelab-deploy.timer` validates and reloads Caddy automatically).
   - Set `IMMICH_ENABLED="true"` in `/etc/homelab-status.conf` on the relay.
5. **Backups (TBD):** Immich DB dumps (`backups` directory), Btrfs snapshots, and offsite 3-2-1 sync (external drive / B2 / S3).

## Future Offload Options

- **Remote ML:** Enable ML later by pointing Immich Remote ML at a desktop GPU or temporary cloud VM (ML is currently disabled on the NAS).
- **Cloud compute:** Run Immich/Postgres/Valkey + NVMe caches on a cloud VPS, mounting originals from the NAS over WireGuard.
