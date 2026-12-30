# seth-homelab Architecture

Hybrid cloud + home lab topology: a Lightsail relay anchors the WireGuard mesh
and public HTTPS ingress, a Raspberry Pi runs LAN-only Pi-hole DNS and
Syncthing, an OpenMediaVault 8 server hosts Immich (Docker) and primary Btrfs
storage, and a Windows PC workstation runs the Hermes gateway over VPN.

See [README.security.md](./README.security.md) for the security model, per-host
WireGuard exposure policy, and SSH key management.

## System Topology

```mermaid
flowchart LR
    Public["Public (Status Page)"]
    Remote["Remote VPN Clients<br/>10.8.0.3, 10.8.0.10+"]

    subgraph Cloud
        Relay["Cloud Relay (10.8.0.1)<br/>wg-easy v15 · Caddy · Status Page"]
    end

    subgraph Home["Home LAN (.local)"]
        Pi["Raspberry Pi (10.8.0.2)<br/>Pi-hole (LAN-only) · Syncthing"]
        NAS["Home NAS / OMV (10.8.0.4)<br/>Immich (Docker, ML disabled) · Btrfs Storage · Backups (TBD)"]
        PC["Home PC Workstation (10.8.0.5)<br/>Hermes Gateway (VPN-only)"]
        LAN["LAN Devices"]
    end

    Public -->|HTTPS| Relay
    Remote <-->|WireGuard| Relay
    Relay <-->|WireGuard| Pi
    Relay <-->|WireGuard| NAS
    Relay <-->|WireGuard| PC
    Pi <-->|Syncthing| NAS
    LAN -->|DNS| Pi
```

## Key Traffic Flows

### VPN-Only Immich Access (Current)

```mermaid
sequenceDiagram
    participant Client as Remote VPN Client (10.8.0.3 / .10+)
    participant Relay as Cloud Relay (WG Hub, 10.8.0.1)
    participant NAS as Home NAS / OMV (10.8.0.4, wgnet_homelab)

    Client->>Relay: WireGuard packet (to 10.8.0.4:2283)
    Relay->>NAS: Route over wg0 -> wgnet_homelab
    NAS->>NAS: Immich app (local Postgres / Valkey / Btrfs media; ML disabled)
    NAS-->>Relay: Response over wgnet_homelab
    Relay-->>Client: WireGuard packet
```

*(Optional public HTTPS ingress via Caddy at `photos.<domain>` is deferred — see
[`immich/README.md`](./immich/README.md) and [`wireguard-relay/Caddyfile`](./wireguard-relay/Caddyfile).)*

### VPN-Only Tunnel (Hermes Gateway)

```mermaid
sequenceDiagram
    participant Client as Remote VPN Client (10.8.0.3 / .10+)
    participant Relay as Cloud Relay (WG Hub, 10.8.0.1)
    participant PC as Home PC Workstation (10.8.0.5)

    Client->>Relay: WireGuard packet (to 10.8.0.5:<hermes-port>)
    Relay->>PC: Route over wg0 -> wg_homelab
    PC->>PC: Host firewall + Hermes gateway auth
    PC-->>Relay: Response over wg_homelab
    Relay-->>Client: WireGuard packet
```

## WireGuard Mesh (`10.8.0.0/24`)

| Node | WireGuard IP (Interface) | Role |
| --- | --- | --- |
| Cloud Relay (Lightsail) | `10.8.0.1/24` (`wg0`) | `wg-easy` v15 hub (`<domain>:51820`), static IP, Caddy HTTPS ingress & status page |
| Raspberry Pi (`raspberrypi.local`) | `10.8.0.2/32` (`wg0`) | Syncthing master over WG + LAN-only Pi-hole DNS (`ip_forward = 0`) |
| Home NAS (OpenMediaVault 8, `nas.local`) | `10.8.0.4/32` (`wgnet_homelab`) | Immich (Docker, VPN-only, ML disabled) + primary Btrfs storage and backups |
| Home PC Workstation (`sethpc.local`) | `10.8.0.5/32` (`wg_homelab`) | Hermes gateway (VPN-only) |
| Remote Clients | `10.8.0.3/32`, `10.8.0.10+` (`/32` each) | Laptops/phones accessing private services and key-only SSH |

## Pending

- **Home NAS — OpenMediaVault 8 ([`immich/`](./immich/README.md)):** Syncthing target, `wgnet_homelab` / `DOCKER-USER` firewall rules, optional public `photos.<domain>` Caddy/DNS route (deferred), and 3-2-1 backups.
- **Home PC Workstation ([`hermes/`](./hermes/README.md)):** Hermes gateway, key-only Windows `sshd`, and explicit `wg_homelab` firewall rules.
- **Raspberry Pi ([`pihole/`](./pihole/README.md)):** `wg0` firewall and Wake-on-LAN helper for the PC.

## Future Options

- **Immich ML & offload:** Enable Immich Remote ML on a faster host (ML is currently disabled on the NAS), or move Immich compute to a cloud VPS with NAS originals over WireGuard.
- **Ansible:** Consider once cross-host WireGuard/SSH/firewall management outgrows standalone docs and scripts.
