# seth-homelab Architecture

Hybrid cloud + home lab topology: a Lightsail relay anchors the WireGuard mesh
and public HTTPS ingress, a Raspberry Pi runs LAN-only Pi-hole DNS and
Syncthing, a TrueNAS SCALE server hosts Immich and primary ZFS storage, and a
Windows PC workstation runs the Hermes gateway over VPN.

See [README.security.md](./README.security.md) for the security model, per-host
`wg0` exposure policy, and SSH key management.

## System Topology

```mermaid
flowchart LR
    Public["Public / Immich App"]
    Remote["Remote VPN Clients<br/>10.8.0.3, 10.8.0.10+"]

    subgraph Cloud
        Relay["Cloud Relay (10.8.0.1)<br/>WireGuard Hub · Caddy · Status Page"]
    end

    subgraph Home["Home LAN (.local)"]
        Pi["Raspberry Pi (10.8.0.2)<br/>Pi-hole (LAN-only) · Syncthing"]
        NAS["Home NAS / TrueNAS (10.8.0.4)<br/>Immich App · ZFS Storage · Backups (TBD)"]
        PC["Home PC Workstation (10.8.0.5)<br/>Hermes Gateway (VPN-only)"]
        LAN["LAN Devices"]
    end

    Public -->|HTTPS| Relay
    Remote <-->|WireGuard| Relay
    Relay <-->|WireGuard| Pi
    Relay <-->|WireGuard / HTTPS Proxy| NAS
    Relay <-->|WireGuard| PC
    Pi <-->|Syncthing| NAS
    LAN -->|DNS| Pi
```

## Key Traffic Flows

### Public HTTPS Proxy (Immich)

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

### VPN-Only Tunnel (Hermes Gateway)

```mermaid
sequenceDiagram
    participant Client as Remote VPN Client (10.8.0.3 / .10+)
    participant Relay as Cloud Relay (WG Hub, 10.8.0.1)
    participant PC as Home PC Workstation (10.8.0.5)

    Client->>Relay: WireGuard packet (to 10.8.0.5:<hermes-port>)
    Relay->>PC: Route over wg0
    PC->>PC: Host firewall + Hermes gateway auth
    PC-->>Relay: Response over wg0
    Relay-->>Client: WireGuard packet
```

## WireGuard Mesh (`10.8.0.0/24`)

| Node | WireGuard IP | Role |
| --- | --- | --- |
| Cloud Relay (Lightsail) | `10.8.0.1/24` | WireGuard hub (`<domain>:51820`), static IP, Caddy HTTPS ingress & status page |
| Raspberry Pi | `10.8.0.2/32` | Syncthing master over WG + LAN-only Pi-hole DNS (`ip_forward = 0`) |
| Home NAS (TrueNAS) | `10.8.0.4/32` | Immich app + ML + primary ZFS storage and backups |
| Home PC Workstation | `10.8.0.5/32` | Hermes gateway (VPN-only) |
| Remote Clients | `10.8.0.3/32`, `10.8.0.10+` (`/32` each) | Laptops/phones accessing private services and key-only SSH |

## Node Status

- **Cloud Relay ([`wireguard-relay/`](./wireguard-relay/README.md)):** Done — CDK stack (`nano_3_0` Debian 12, static IP, Route 53, SSM role, frozen Day-0 WG bootstrap), pull-based 5-min CD (`homelab-deploy.timer`), status page, and generic WG peer templates. Next: run `bootstrap.sh` on the relay; add `photos.<domain>` once Immich is live.
- **Home NAS — TrueNAS SCALE ([`immich/`](./immich/README.md)):** Planned — ZFS pools, official Immich app (AVX2 CPU required), Syncthing target, direct WG peer (`10.8.0.4/32`). Next: 3-2-1 backups (ZFS snapshots, DB dumps, offsite sync).
- **Raspberry Pi ([`pihole/`](./pihole/README.md)):** Planned — LAN-only Pi-hole DNS, Syncthing master over WG (`10.8.0.2/32`, `ip_forward = 0`), key-only SSH. Next: apply `wg0` firewall rules and optional Wake-on-LAN helper for the PC.
- **Home PC Workstation ([`hermes/`](./hermes/README.md)):** Planned — Direct WG peer (`10.8.0.5/32`) exposing Hermes gateway + key-only SSH on `wg-homelab` with Windows Firewall blocking SMB/RDP/WinRM.

## Future Options

- **Immich offload:** Point Immich Remote ML at a faster host, or move Immich compute to a cloud VPS with NAS originals over WireGuard.
- **Ansible:** Consider once cross-host WireGuard/SSH/firewall management outgrows standalone docs and scripts.
