# seth-homelab Architecture

Target architecture for `seth-homelab`: a lightweight cloud relay anchors the
WireGuard mesh and public HTTPS ingress, a Raspberry Pi serves as the home
DNS/Syncthing/gateway hub, and the home server runs TrueNAS SCALE hosting both
Immich and primary home storage.

## System Topology

```mermaid
flowchart LR
    Public["Public / Immich App"]
    Remote["Remote VPN Clients<br/>10.8.0.3+"]

    subgraph Cloud
        Relay["Cloud Relay (10.8.0.1)<br/>WireGuard Hub · Caddy · Status Page"]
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

    User->>Relay: HTTPS request (photos.seth-minecraft-server.com)
    Relay->>NAS: Proxy over WireGuard (10.8.0.4:<immich-port>)
    NAS->>NAS: Immich app (local Postgres / Valkey / ML / ZFS media)
    NAS-->>Relay: HTTP response
    Relay-->>User: HTTPS response
```

## WireGuard Mesh Addressing Plan (`10.8.0.0/24`)

| Node | WireGuard IP | Role |
| --- | --- | --- |
| Cloud Relay (Lightsail) | `10.8.0.1/24` | WireGuard hub, static IP, Caddy HTTPS ingress & status page |
| Raspberry Pi | `10.8.0.2/24` | Pi-hole DNS, Syncthing master, planned home LAN gateway |
| Remote Clients | `10.8.0.3+` (`/32` each) | Laptops/phones using VPN DNS and private services |
| Home NAS (TrueNAS) | `10.8.0.4/32` | Immich app + ML + primary ZFS storage and backups |

## Node Breakdown

### 1. Cloud Relay (`wireguard-relay/`)

- **Implemented:**
  - **AWS CDK (`lib/`):** Debian 12 Lightsail `nano_3_0` instance, static IP
    (`RelayStaticIp`), TCP 80/443 + UDP 443 + UDP 51820 firewall rules, Route 53
    DNS records (`seth-minecraft-server.com` `A` and `www` `CNAME`),
    browser-only SSH (`lightsail-connect`), and frozen Day-0 WireGuard
    bootstrap (`lib/wireguard-user-data.sh`, kept immutable so `cdk deploy`
    never replaces a live instance).
  - **Incremental scripts (`scripts/` & `splash/`):** Idempotent post-boot
    scripts uploaded and run over WireGuard SSH: `01-install-caddy.sh` (native
    Debian Caddy), `02-auto-updates.sh` (Debian `unattended-upgrades`), and
    `03-status-page.sh` + `splash/` (60s systemd timer + SDS status landing
    page at `seth-minecraft-server.com`).
- **Remaining:**
  - Deploy updated CDK ports & Route 53 records (`pnpm exec cdk deploy`), upload
    and run the incremental scripts, copy `splash/` to `/var/www/splash/`, and
    install `Caddyfile`.
  - Add `photos.seth-minecraft-server.com` to CDK/Caddy once TrueNAS Immich is
    live.

### 2. Home NAS — TrueNAS SCALE (`immich/`)

- **Current / Planned:**
  - **TrueNAS SCALE** with local ZFS pools and the official **Immich** app
    (requires an AVX2-capable CPU; see [immich/README.md](./immich/README.md)).
  - **Avahi** for LAN mDNS, **Syncthing** storage targets, and a direct
    WireGuard peer (`10.8.0.4`) so the relay proxies to Immich in a single hop.
- **Remaining:**
  - Automated 3-2-1 backups (ZFS snapshots, Immich DB dumps, external/offsite
    sync) and optional bandwidth/traffic monitoring.

### 3. Raspberry Pi (`pihole/`)

- **Current / Planned:**
  - **Avahi** (`.local` mDNS), **`wg-quick`** tunnel (`10.8.0.2`), **Pi-hole**
    (LAN + optional VPN DNS), and **Syncthing master**.
- **Remaining:**
  - Home LAN WireGuard gateway (IP forwarding + NAT/static route advertising the
    home LAN subnet to remote VPN peers).

## Possible Future Upgrade Paths

- **Remote Machine Learning / Cloud Immich:** Offload Immich ML to a faster
  host for bulk imports, or move Immich compute to a cloud VPS with originals
  mounted from the Home NAS over WireGuard.
- **Configuration Management (Ansible):** Keep CDK for cloud resources, TrueNAS
  UI for NAS apps/ZFS, and incremental shell scripts while the host list is
  small; introduce Ansible later if cross-host WireGuard/Caddy/Pi edits become
  repetitive.

## Repository Layout

```text
seth-homelab/
├── README.md            # Top-level overview and links
├── README.arch.md       # Architecture diagrams, IP plan, and node breakdown
├── wireguard-relay/     # Lightsail CDK stack, incremental scripts, Caddyfile, SDS status page
├── immich/              # TrueNAS Immich app setup & hardware notes
└── pihole/              # Pi-hole LAN + optional WireGuard setup guide & config templates
```
