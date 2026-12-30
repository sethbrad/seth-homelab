# Immich on Home NAS (OpenMediaVault 8)

Setup guide for Immich via Docker Compose on OpenMediaVault 8. See [../README.arch.md](../README.arch.md#devices-and-services) for services, ports, and WG IP, and [../README.security.md](../README.security.md) for firewall/SSH hardening.

## Hardware Requirements

- **CPU:** AVX2-capable x86-64 (non-AVX2 CPUs can crash vector/ML containers with `SIGILL`).
- **RAM:** 8 GB min (keep ML/thumbnail concurrency at `1` if ML is enabled later); 16 GB recommended.

## Setup Flow

1. **Btrfs storage:** Create directories/subvolumes on the local Btrfs pool (`/srv/dev-disk-by-uuid-...`) for Immich media (`library`, `upload`, `profile`, `thumbs`, `encoded-video`, `backups`) plus a local (ideally SSD) `pgdata` path — never a network mount.
2. **Docker Compose:** Deploy Immich (`immich-server`, Postgres/VectorChord, Valkey; `immich-machine-learning` disabled) via `openmediavault-compose`, optionally pass `/dev/dri` (QuickSync), and publish only `2283` (keep Postgres `5432` & Valkey `6379` internal).
3. **WireGuard (`wgnet_homelab`):** Download the `nas` (`10.8.0.4`) `.conf` from `wg-easy` per [../wireguard-relay/README.md](../wireguard-relay/README.md#adding-a-wireguard-peer) (verify `/32`, `AllowedIPs = 10.8.0.0/24`, `PersistentKeepalive = 25`, no `DNS =` line) and paste into `openmediavault-wireguard` Custom Config. No router port forwarding; apply `INPUT`/`DOCKER-USER` and OMV Web UI SSH rules per [../README.security.md](../README.security.md).
4. **Public HTTPS via Caddy (deferred):** After locking down the Immich admin account and `DOCKER-USER` rules, add `photos.<domain>` in CDK, harden/uncomment `photos` in [../wireguard-relay/Caddyfile](../wireguard-relay/Caddyfile), and set `IMMICH_ENABLED="true"` in `/etc/homelab-status.conf`.
5. **Backups (pending):** Schedule Immich DB dumps, Btrfs snapshots, and offsite 3-2-1 sync (external drive / B2 / S3).
