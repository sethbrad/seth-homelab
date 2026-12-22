# seth-homelab Architecture

This document outlines the target architecture for `seth-homelab`: a hybrid
cloud-and-home setup where a lightweight cloud relay anchors the WireGuard mesh
and public HTTPS ingress, a Raspberry Pi serves as the home gateway/DNS/Syncthing
hub, and the home server runs TrueNAS SCALE hosting both Immich (as a native
TrueNAS app) and primary home storage.

## System Topology

```mermaid
flowchart LR
    Public["Public / Immich App"]
    Remote["Remote VPN Clients<br/>10.8.0.3+"]

    subgraph Cloud
        Relay["Cloud Relay (10.8.0.1)<br/>WireGuard Hub · Caddy (TBD)"]
    end

    subgraph Home["Home LAN"]
        Pi["Raspberry Pi (10.8.0.2)<br/>Pi-hole · Syncthing · Gateway (TBD)"]
        NAS["Home NAS / TrueNAS (10.8.0.4)<br/>Immich App · ZFS Storage · Backups (TBD)"]
        LAN["LAN Devices"]
    end

    Public -->|HTTPS| Relay
    Remote <-->|WireGuard| Relay
    Relay <-->|WireGuard| Pi
    Relay <-->|WireGuard / HTTPS Proxy| NAS
    Pi <-->|Syncthing| NAS
    LAN -->|DNS| Pi
```

## Key Traffic Flows

```mermaid
sequenceDiagram
    participant User as Public / Immich App
    participant Relay as Cloud Relay (Caddy + WG)
    participant NAS as Home NAS / TrueNAS (10.8.0.4)

    User->>Relay: HTTPS request (photos.example.com)
    Relay->>NAS: Proxy over WireGuard (10.8.0.4:<immich-port>)
    NAS->>NAS: Immich app (local Postgres / Valkey / ML / ZFS media)
    NAS-->>Relay: HTTP response
    Relay-->>User: HTTPS response
```

## WireGuard Mesh Addressing Plan (`10.8.0.0/24`)

| Node | WireGuard IP | Role |
| --- | --- | --- |
| Cloud Relay (Lightsail) | `10.8.0.1/24` | WireGuard hub, public static IP, planned Caddy ingress |
| Raspberry Pi | `10.8.0.2/24` | Pi-hole DNS, Syncthing master, planned home LAN gateway |
| Remote Clients | `10.8.0.3+` (`/32` each) | Laptops/phones using VPN DNS and private services |
| Home NAS (TrueNAS) | `10.8.0.4/32` | Immich app + ML + primary ZFS storage and backups |

## Node Breakdown

### 1. Cloud Relay (`wireguard-relay/`)

- **Current:** AWS CDK stack provisioning a Debian 12 Lightsail `nano_3_0`
  instance with a static IP, `wg-quick` on UDP 51820, and browser-only SSH via
  `lightsail-connect`.
- **TBD:**
  - Custom domain pointed at the Lightsail static IP.
  - Caddy reverse proxy (ports 80/443) for automatic TLS and public routing to
    Immich on the Home NAS (`photos.<domain>` -> `10.8.0.4:<immich-port>`).
  - Update the Lightsail firewall rules in CDK to open TCP 80 and 443 when
    Caddy is enabled.

### 2. Home NAS — TrueNAS SCALE (`immich/`, future `nas/`)

- **Role:** Primary home storage server and self-hosted Immich host (HP 280 G2
  / `HP 2B5E`, upgraded from Pentium G4400 to a 6th-gen Core i5-6500 or i7-6700
  for AVX2 + 4 cores; running on the existing 8 GB DDR4 with 16 GB as an
  optional later upgrade).
- **Current / Planned:**
  - **TrueNAS SCALE (TrueNAS Community Edition)** with ZFS storage pools.
  - **Immich App** installed from the TrueNAS Apps catalog (`immich-server`,
    `immich-machine-learning`, PostgreSQL, Valkey) backed directly by local ZFS
    datasets — no NFS/SMB-over-WireGuard mount needed.
  - **Avahi** for mDNS on the LAN and **Syncthing** storage targets.
  - **Direct WireGuard peer (`10.8.0.4`)** so the Cloud Relay proxies HTTPS
    traffic to Immich in a single hop rather than hairpinning through the Pi.
- **TBD:**
  - **Storage backup:** Automated 3-2-1 backup plan (ZFS snapshots + Immich DB
    dumps + Restic/Borg/TrueNAS Cloud Sync to an external drive and/or offsite
    object storage like Backblaze B2 / S3).
  - **Traffic analyzer:** Optional network/traffic visibility (e.g., ntopng,
    vnStat, or Prometheus + node_exporter/Grafana) to monitor WAN/WireGuard
    bandwidth.

### 3. Raspberry Pi (`pihole/`, future `pi/`)

- **Current / Planned:**
  - **Avahi** for `.local` mDNS discovery on the LAN.
  - **`wg-quick`** tunnel to the Cloud Relay (`10.8.0.2`).
  - **Pi-hole** for LAN ad blocking and local DNS (`.home.arpa`), optionally
    serving remote WireGuard clients over `10.8.0.2`.
  - **Syncthing master** for synchronizing personal files across devices and
    the NAS.
- **TBD:**
  - **Home gateway / LAN access:** Enable IP forwarding + NAT (or static route)
    on the Pi and advertise the home LAN subnet in WireGuard `AllowedIPs` so
    remote VPN peers can reach home LAN devices without installing WireGuard on
    every device.

## Possible Future Upgrade Paths

- **Remote Machine Learning for Immich:** Keep Immich and storage on TrueNAS,
  and point Immich's ML setting to a desktop GPU or temporary cloud VM for
  large bulk imports.
- **Cloud-Hosted Immich Compute:** If home compute or ISP upload bandwidth ever
  becomes a bottleneck, Immich compute (server, ML, Postgres, Valkey, and local
  NVMe thumbnail/transcode caches) can be moved to a dedicated cloud VPS (e.g.,
  OVHcloud US or Oracle Cloud Always Free) with originals mounted from the Home
  NAS over WireGuard.

## Should Any of This Use Ansible?

**Short answer:** Yes, Ansible will be a strong fit once the topology settles,
**but we do not need it right now.**

| Layer | Best Tool | Why |
| --- | --- | --- |
| Cloud infrastructure (Lightsail VM, static IP, firewall ports, DNS) | **AWS CDK** (`wireguard-relay/`) | Declarative cloud resource lifecycle; keep in CDK. |
| Home NAS apps & ZFS storage (Immich, shares, snapshots) | **TrueNAS SCALE UI / Apps** (`immich/`) | Appliance-managed Docker apps and ZFS pools; avoid fighting TrueNAS middleware with ad-hoc host edits. |
| OS & service config across Cloud Relay and Raspberry Pi | **Ansible** (future `ansible/`) | Ideal for repeatable WireGuard peer/key templating, `wg0.conf` updates, Caddyfile updates, Pi home-gateway routing/iptables, Avahi, Syncthing, and unattended upgrades. |

**Recommendation for now:** Keep documenting manual setup steps and example
configs while hardware upgrades, domain names, and TrueNAS datasets are being
finalized. Once the hosts are stable and you find yourself editing WireGuard
peers, Caddy, or Pi networking configs by hand more than twice, add an
`ansible/` directory with an inventory (`relay`, `pi`, and optional read-only/API
hooks for `nas`).

## Repository Layout

```text
seth-homelab/
├── README.md            # Top-level overview and links
├── README.arch.md       # Architecture diagrams, IP plan, and design notes
├── wireguard-relay/     # AWS CDK app for the Lightsail WireGuard relay
├── immich/              # TrueNAS Immich app setup & hardware documentation
├── pihole/              # Pi-hole LAN + optional WireGuard setup guide & configs
├── pi/                  # (Planned) Pi gateway, Syncthing, Avahi configs
├── nas/                 # (Planned) TrueNAS datasets, backup jobs, traffic analyzer
└── ansible/             # (Deferred) Cross-host provisioning & WireGuard peer automation
```
