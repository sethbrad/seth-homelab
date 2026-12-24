# seth-homelab Architecture

Hybrid cloud + home lab topology: a Lightsail relay anchors the WireGuard mesh
and public HTTPS ingress, a Raspberry Pi handles DNS/Syncthing/gateway duties,
and a TrueNAS SCALE server hosts Immich and primary ZFS storage.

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

    User->>Relay: HTTPS request (photos.<domain>)
    Relay->>NAS: Proxy over WireGuard (10.8.0.4:<immich-port>)
    NAS->>NAS: Immich app (local Postgres / Valkey / ML / ZFS media)
    NAS-->>Relay: HTTP response
    Relay-->>User: HTTPS response
```

## WireGuard Mesh (`10.8.0.0/24`)

| Node | WireGuard IP | Role |
| --- | --- | --- |
| Cloud Relay (Lightsail) | `10.8.0.1/24` | WireGuard hub (`<domain>:51820`), static IP, Caddy HTTPS ingress & status page |
| Raspberry Pi | `10.8.0.2/24` | Pi-hole DNS, Syncthing master, planned home LAN gateway |
| Remote Clients | `10.8.0.3+` (`/32` each) | Laptops/phones using VPN DNS and private services |
| Home NAS (TrueNAS) | `10.8.0.4/32` | Immich app + ML + primary ZFS storage and backups |

## Node Status

### 1. Cloud Relay ([`wireguard-relay/`](./wireguard-relay/README.md))

- **Done:** CDK stack (`nano_3_0` Debian 12, static IP, ports 80/443/51820 + `lightsail-connect` SSH, Route 53 `A`/`CNAME` for `<domain>`, SSM hybrid role, frozen Day-0 WireGuard bootstrap), portable host scripts (`bootstrap.sh`, `deploy.sh`, `status-probe.sh`, `install-ssm.sh` + `splash/`), and zero-credential GitHub Actions CI.
- **CD & Access:** Pull-based 5-minute `systemd` timer (`homelab-deploy.timer` on `/opt/seth-homelab`) auto-applies `master` updates; ad-hoc interactive shells via **SSM (`pnpm ssm`)** or **CloudShell**.
- **Next:** Run `bootstrap.sh` on the relay to switch over to `/opt/seth-homelab` + auto-deploy; add `photos.<domain>` once Immich is live.

### 2. Home NAS — TrueNAS SCALE ([`immich/`](./immich/README.md))

- **Planned:** TrueNAS SCALE + ZFS pools + official Immich app (AVX2 CPU required), Avahi, Syncthing target, direct WireGuard peer (`10.8.0.4`).
- **Next:** 3-2-1 backups (ZFS snapshots, Immich DB dumps, offsite sync).

### 3. Raspberry Pi ([`pihole/`](./pihole/README.md))

- **Planned:** Avahi (`.local`), `wg-quick` (`10.8.0.2`), Pi-hole (LAN + optional VPN DNS), Syncthing master.
- **Next:** Home LAN WireGuard gateway (IP forwarding + NAT/subnet route).

## Future Options

- **Immich offload:** Point Immich Remote ML at a faster host, or move Immich compute to a cloud VPS with NAS originals over WireGuard.
- **Ansible:** Consider if cross-host WireGuard/Caddy/Pi management outgrows standalone scripts.
