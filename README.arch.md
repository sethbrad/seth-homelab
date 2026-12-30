# seth-homelab Architecture

Single source of truth for the homelab topology, per-device services, and WireGuard IP plan (`10.8.0.0/24`). See [README.security.md](./README.security.md) for firewall/SSH hardening, [README.ssh.md](./README.ssh.md) for SSH keys, and [todo.md](./todo.md) for open tasks.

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
        NAS["Home NAS / OMV (10.8.0.4)<br/>Immich (Docker, ML off) · Btrfs · Backups (Pending)"]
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

## Devices and Services

- **Cloud Relay** — `10.8.0.1/24` (`wg0`), `<domain>`, AWS Lightsail Debian 12 `micro_3_0` ([`wireguard-relay/`](./wireguard-relay/README.md))
  - **WireGuard Hub (`wg-easy` v15):** `UDP 51820` (public ingress → `10.8.0.0/24` hub-and-spoke via Docker `network_mode: host`); Web UI `TCP 51821` (WG `http://10.8.0.1:51821` & SSM `pnpm wg:ui` only)
  - **Caddy & Status Page:** `TCP 80`, `TCP/UDP 443` (public; `photos.<domain>` reverse proxy *deferred*)
  - **SSM & Timers:** `pnpm ssm` / `pnpm wg:ui` (`wg0` SSH blocked; `22` `lightsail-connect` only), `homelab-deploy` (5m), `homelab-status` (60s)
- **Raspberry Pi** — `10.8.0.2/32` (`wg0`), `raspberrypi.local` ([`pihole/`](./pihole/README.md))
  - **Pi-hole:** `TCP/UDP 53`, admin UI `80` (LAN-only, `LOCAL` mode)
  - **Syncthing:** `TCP/UDP 22000` (LAN + WG master, `ip_forward = 0`; GUI `127.0.0.1:8384`)
  - **SSH:** `TCP 22` (LAN + WG, key-only; `wakeonlan` hop for Home PC)
- **Home NAS / OpenMediaVault 8** — `10.8.0.4/32` (`wgnet_homelab`), `nas.local` ([`immich/`](./immich/README.md))
  - **Immich (Docker):** `TCP 2283` (LAN + WG, VPN-only, ML disabled; Postgres `5432` & Valkey `6379` internal)
  - **Storage & OMV:** Btrfs + SMB/NFS (`139`/`445`, `111`/`2049`, LAN-only), OMV UI (`80`/`443`), key-only SSH (`22`)
  - **Pending:** Syncthing target (`22000`), 3-2-1 backups (DB dumps, snapshots, offsite sync)
- **Home PC Workstation** — `10.8.0.5/32` (`wg_homelab`), `sethpc.local` ([`hermes/`](./hermes/README.md))
  - **Pending:** Hermes gateway (`<HERMES_PORT>`, WG-only, token auth), key-only Windows SSH (`22`)
- **Remote Clients** — `10.8.0.3/32`, `10.8.0.10+` (`/32` each, provisioned via `wg-easy` QR / `.conf`)
  - **WireGuard & SSH:** Split-tunnel (`AllowedIPs = 10.8.0.0/24`), key-only SSH ([`README.ssh.md`](./README.ssh.md))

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

## Future Options

- **Immich ML & offload:** Point Remote ML at a faster host, or run Immich compute on a cloud VPS with NAS originals over WireGuard.
- **Ansible:** Revisit once cross-host WireGuard/SSH/firewall management outgrows standalone scripts.
