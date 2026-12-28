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
| Raspberry Pi (`raspberrypi.local`) | `10.8.0.2/32` | Syncthing master over WG + LAN-only Pi-hole DNS (`ip_forward = 0`) |
| Home NAS (TrueNAS) | `10.8.0.4/32` | Immich app + ML + primary ZFS storage and backups |
| Home PC Workstation (`sethpc.local`) | `10.8.0.5/32` | Hermes gateway (VPN-only) |
| Remote Clients | `10.8.0.3/32`, `10.8.0.10+` (`/32` each) | Laptops/phones accessing private services and key-only SSH |

## Pending

- **Home NAS — TrueNAS SCALE ([`immich/`](./immich/README.md)):** ZFS pools, Immich app (AVX2 CPU required), Syncthing target, WG peer (`10.8.0.4/32`), `photos.<domain>` Caddy/DNS route, and 3-2-1 backups.
- **Home PC Workstation ([`hermes/`](./hermes/README.md)):** Hermes gateway, key-only Windows `sshd`, and explicit WG firewall rules.
- **Raspberry Pi ([`pihole/`](./pihole/README.md)):** Optional `wg0` firewall and Wake-on-LAN helper for the PC.

## Future Options

- **Immich offload:** Point Immich Remote ML at a faster host, or move Immich compute to a cloud VPS with NAS originals over WireGuard.
- **Ansible:** Consider once cross-host WireGuard/SSH/firewall management outgrows standalone docs and scripts.
