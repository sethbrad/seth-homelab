# seth-homelab

Infrastructure, service configs, and architecture documentation for Seth's
hybrid cloud + home lab.

## Architecture

See [README.arch.md](./README.arch.md) for the full Mermaid topology diagrams,
WireGuard IP plan, node responsibilities, open TBDs, and configuration
management notes (including where Ansible fits later).

At a high level:

- **Cloud Relay (`wireguard-relay/`):** AWS Lightsail instance acting as the
  WireGuard hub (and planned Caddy + custom domain ingress).
- **Home NAS & Immich (`immich/`, planned `nas/`):** TrueNAS SCALE on the home
  mini server (upgraded with a drop-in 6th-gen Intel Core CPU), running Immich
  natively as a TrueNAS app alongside primary media storage, Syncthing targets,
  and planned backups/traffic analysis.
- **Raspberry Pi (`pihole/`):** Pi-hole DNS (LAN + optional VPN), Syncthing
  master, Avahi mDNS, and planned home LAN WireGuard gateway.

> **Possible future upgrade path:** If home compute or ISP upload bandwidth
> ever becomes a bottleneck, Immich ML (via Remote Machine Learning) or full
> Immich compute can later be offloaded to a cloud VPS while keeping primary
> storage at home.

## Components

| Directory | Description |
| --- | --- |
| [`wireguard-relay/`](./wireguard-relay/README.md) | AWS CDK stack deploying the Lightsail WireGuard relay |
| [`immich/`](./immich/README.md) | Documentation for running Immich as a TrueNAS app on the home NAS and exposing it via the relay |
| [`pihole/`](./pihole/README.md) | LAN-only Pi-hole guide plus optional WireGuard VPN DNS setup & config templates |
