# seth-homelab

Infrastructure, service configs, and architecture documentation for Seth's
hybrid cloud + home lab.

## Architecture

See [README.arch.md](./README.arch.md) for the Mermaid topology diagrams,
WireGuard IP plan, node responsibilities, and open TBDs.

At a high level:

- **Cloud Relay (`wireguard-relay/`):** AWS Lightsail instance acting as the
  WireGuard hub, Caddy HTTPS reverse proxy, and public landing/status page
  (`seth-minecraft-server.com`).
- **Home NAS & Immich (`immich/`):** TrueNAS SCALE on the home server, running
  Immich natively as a TrueNAS app alongside primary media storage, Syncthing
  targets, and planned backups.
- **Raspberry Pi (`pihole/`):** Pi-hole DNS (LAN + optional VPN), Syncthing
  master, Avahi mDNS, and planned home LAN WireGuard gateway.

> **Possible future upgrade path:** If home compute or ISP upload bandwidth
> ever becomes a bottleneck, Immich ML (via Remote Machine Learning) or full
> Immich compute can later be offloaded to a cloud VPS while keeping primary
> storage at home.

## Components

| Directory | Description |
| --- | --- |
| [`wireguard-relay/`](./wireguard-relay/README.md) | AWS CDK stack, incremental host scripts (Caddy, auto-updates, status probe), and SDS status page |
| [`immich/`](./immich/README.md) | Documentation for running Immich as a TrueNAS app on the home NAS and exposing it via the relay |
| [`pihole/`](./pihole/README.md) | LAN-only Pi-hole guide plus optional WireGuard VPN DNS setup & config templates |
