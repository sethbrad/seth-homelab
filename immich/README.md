# Immich on Home NAS (TrueNAS SCALE)

Run Immich via the official **TrueNAS SCALE (24.10+)** app (`immich-server`,
`immich-machine-learning`, Postgres/VectorChord, Valkey) directly over local ZFS
storage, with public HTTPS proxied through the Lightsail relay (`wireguard-relay/`).

See [../README.arch.md](../README.arch.md) for topology and the WireGuard IP plan.

## Hardware Requirements

- **CPU:** AVX2-capable x86-64 (e.g. 6th-gen Core i5-6500 / i7-6700, 65 W TDP) — non-AVX2 CPUs can crash vector/ML containers (`SIGILL`).
- **RAM:** 8 GB min (keep ML/thumbnail concurrency at `1`, default lightweight models); 16 GB recommended if ZFS ARC contends with apps.

## Setup Flow

1. **ZFS datasets:** Create dedicated media datasets (`library`, `upload`, `profile`, `thumbs`, `encoded-video`, `backups`) plus a local (ideally SSD) `pgdata` dataset — never on a network mount.
2. **TrueNAS Apps → Immich:** Map volumes to the host-path datasets above, optionally pass `/dev/dri` (Intel QuickSync), and note the web port (default `30041`, or `2283`).
3. **WireGuard (`10.8.0.4/32`):** Peer TrueNAS directly with the Lightsail relay (`10.8.0.1`, endpoint `<domain>:51820`) for single-hop proxying. Do not port-forward on the home router.
4. **Caddy + DNS:**
   - Add `photos.<domain>` (`A` → `RelayStaticIp`) in CDK/Route 53.
   - Uncomment the `photos` block in [../wireguard-relay/Caddyfile](../wireguard-relay/Caddyfile), pull on the relay (via SSM or CloudShell), install to `/etc/caddy/Caddyfile`, and reload Caddy.
   - Set `IMMICH_ENABLED="true"` in `/etc/homelab-status.conf` on the relay.
5. **Backups (TBD):** Immich DB dumps (`backups` dataset), ZFS snapshots, and offsite 3-2-1 sync (external drive / B2 / S3).

## Future Offload Options

- **Remote ML:** Point Immich ML at a desktop GPU or temporary cloud VM for heavy backfills.
- **Cloud compute:** Run Immich/Postgres/Valkey + NVMe caches on a cloud VPS, mounting originals from the NAS over WireGuard.
