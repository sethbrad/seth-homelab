# Immich on Home NAS (TrueNAS)

Documentation for running **Immich** natively as a **TrueNAS SCALE (TrueNAS
Community Edition)** app on the home server, with public HTTPS access proxied
through the Lightsail WireGuard relay (`wireguard-relay/`).

See [../README.arch.md](../README.arch.md) for the overall homelab topology and
WireGuard IP plan.

## Why TrueNAS App

Modern TrueNAS SCALE (24.10+ / TrueNAS Community Edition) runs Docker natively
and includes an official **Immich** app in its Apps catalog. Using the built-in
app manages `immich-server`, `immich-machine-learning`, PostgreSQL
(VectorChord), and Valkey directly alongside ZFS storage without maintaining a
separate Docker Compose stack or mounting media over WireGuard.

## Hardware Prerequisites

- **CPU:** Requires an **AVX2-capable** x86-64 processor (e.g., drop-in 6th-gen
  Intel Core i5-6500 or i7-6700, 65 W TDP) — older non-AVX2 CPUs bottleneck ML
  and can trigger `SIGILL` crashes in vector/ML containers.
- **RAM:** 8 GB minimum for TrueNAS SCALE. Keep Immich ML/thumbnail job
  concurrency at `1` and use default lightweight models (or disable unused ML
  features). Upgrade to 16 GB later if ZFS ARC and apps compete for memory.

## Planned TrueNAS Setup Flow

1. **Create dedicated ZFS datasets** before installing the app so snapshots and
   backups stay clean:
   - **Media / Library datasets** (`library`, `upload`, `profile`, `thumbs`,
     `encoded-video`, `backups`) on the main storage pool.
   - **PostgreSQL dataset** (`pgdata`) — ideally on an SSD pool/dataset if
     available, never over a network mount.
2. **Install Immich from the TrueNAS Apps catalog:**
   - Map all app storage volumes to the host-path ZFS datasets above.
   - Optionally pass through Intel QuickSync (`/dev/dri`) for hardware video
     transcoding.
   - Note the web UI port assigned by TrueNAS (typically `30041` by default, or
     `2283` if configured).
3. **Connect the NAS to the WireGuard mesh (`10.8.0.4/32`):**
   - Join TrueNAS directly to the Lightsail relay (`10.8.0.1`) so public
     traffic reaches Immich in a single hop.
4. **Expose publicly via Caddy on the Lightsail relay (once live):**
   - Point `photos.seth-minecraft-server.com` (`A` record, DNS-only) to
     `RelayStaticIp`.
   - Uncomment the `photos.seth-minecraft-server.com` block in
     [../wireguard-relay/Caddyfile](../wireguard-relay/Caddyfile), push it to
     `/etc/caddy/Caddyfile`, and reload Caddy.
   - Set `IMMICH_ENABLED="true"` in `/etc/homelab-status.conf` on the relay so
     the status page starts probing Immich.
   - Do **not** port-forward Immich directly on the home router.
5. **Backups (TBD):**
   - Enable Immich's scheduled database dumps (`backups` dataset) plus ZFS
     snapshots and offsite 3-2-1 replication (external drive and/or Backblaze
     B2 / S3).

## Possible Future Upgrade Path: Cloud Immich / Remote ML

- **Remote Machine Learning:** Keep Immich and storage on TrueNAS, and point
  Immich's ML endpoint at a faster desktop GPU or temporary cloud VM during
  large backfills.
- **Cloud-Hosted Immich Compute:** Move Immich compute, Postgres, Valkey, and
  local NVMe thumbnail/transcode caches onto a cloud VPS and mount only the
  originals from the Home NAS over WireGuard.
