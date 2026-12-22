# Immich on Home NAS (TrueNAS)

Documentation for running **Immich** natively as a **TrueNAS SCALE (TrueNAS
Community Edition)** app on the home server, with public HTTPS access proxied
through the Lightsail WireGuard relay (`wireguard-relay/`).

See [../README.arch.md](../README.arch.md) for the overall homelab topology and
WireGuard IP plan.

## Why TrueNAS App (No Custom Compose Needed)

Modern TrueNAS SCALE (24.10+ / TrueNAS Community Edition) runs Docker natively
and includes an official **Immich** app in its Apps catalog. Using the built-in
TrueNAS app manages `immich-server`, `immich-machine-learning`, PostgreSQL
(with VectorChord), and Valkey directly alongside ZFS storage, without
maintaining a separate Docker Compose stack or mounting media over WireGuard.

## Hardware Prerequisites (HP 280 G2 / `HP 2B5E`)

- **CPU (upgrade required):** The stock Intel Pentium G4400 (2C/2T) lacks
  AVX/AVX2, which causes severe bottlenecks or `SIGILL` crashes with Immich ML
  and vector search containers. Upgrade to a drop-in **6th-gen Skylake**
  LGA 1151 CPU within the board's **65 W TDP** limit:
  - **Intel Core i5-6500** (4C/4T, 65 W, AVX2, QuickSync) — budget pick
  - **Intel Core i7-6700** (4C/8T, 65 W, AVX2, QuickSync) — faster ML/thumbnail backfills
  - *Avoid 7th-gen CPUs (BIOS-locked on HP 280 G2) and 91 W `K` chips.*
- **RAM:** Starting with the existing **8 GB DDR4** (TrueNAS SCALE's minimum).
  Keep Immich ML concurrency low (e.g., `1`) and stick to default/lightweight
  models (or disable unused ML features like Smart Search / Facial Recognition
  in Immich settings). If ZFS ARC + apps ever feel tight later, the `HP 2B5E`
  has 2 UDIMM slots (DDR4-2133/2400, max 32 GB) for an easy 16 GB upgrade.

## Planned TrueNAS Setup Flow

1. **Create dedicated ZFS datasets** before installing the app so snapshots and
   backups stay clean:
   - **Media / Library dataset** (e.g., `pool/immich/library`, `upload`,
     `profile`, `thumbs`, `encoded-video`, `backups`) on the main storage pool.
   - **PostgreSQL dataset** (e.g., `pool/immich/pgdata`) — ideally on an SSD
     pool/dataset if available, with `recordsize=16K` (or default if kept
     simple) and never over a network mount.
2. **Install Immich from the TrueNAS Apps catalog:**
   - Map the app's storage volumes (`library`, `upload`, `thumbs`,
     `encoded-video`, `profile`, `backups`, `pgData`) to the ZFS datasets
     created above (host paths).
   - Enable Intel QuickSync (`/dev/dri` GPU passthrough) if you want hardware
     video transcoding.
   - Note the web UI port assigned by TrueNAS (typically `30041` by default, or
     `2283` if configured).
3. **Connect the NAS to the WireGuard mesh (`10.8.0.4/32`):**
   - Join the TrueNAS host directly to the Lightsail WireGuard relay
     (`10.8.0.1`) so public traffic reaches Immich in a single relay hop.
4. **Expose publicly via Caddy on the Lightsail relay (TBD):**
   - Point `photos.<your-domain>` DNS to the Lightsail static IP.
   - Configure Caddy on the relay (`10.8.0.1`) to reverse-proxy HTTPS traffic to
     Immich over WireGuard (`10.8.0.4:<immich-port>`).
   - Open TCP ports 80 and 443 in `wireguard-relay/` CDK once Caddy is ready.
   - Do **not** port-forward Immich directly on the home router.
5. **Backups (TBD):**
   - Enable Immich's built-in scheduled database dumps (into the `backups`
     dataset) plus ZFS snapshots and offsite 3-2-1 replication (e.g., external
     drive and/or Backblaze B2 / S3).

## Possible Future Upgrade Path: Cloud Immich / Remote ML

Running Immich on the home TrueNAS server keeps cost (~$5/mo total for the
Lightsail relay) and complexity low. If home compute or ISP upload bandwidth
ever becomes a bottleneck, two upgrade paths remain open:

- **Remote Machine Learning:** Keep Immich + storage on TrueNAS, and point
  Immich's ML endpoint at a faster desktop GPU or temporary cloud VM during
  large photo/video backfills.
- **Cloud-Hosted Immich Compute:** Move `immich-server`, ML, Postgres, and
  Valkey (plus local NVMe `thumbs/` and `encoded-video/`) onto a cloud VPS
  (e.g., OVHcloud US VPS or Oracle Cloud Always Free) and mount only the
  originals from the Home NAS over WireGuard.
