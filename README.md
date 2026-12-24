# seth-homelab

Infrastructure, configs, and architecture docs for Seth's hybrid cloud + home lab.
See [README.arch.md](./README.arch.md) for topology diagrams, WireGuard IP plan, and node status.

## Components

| Directory | Role |
| --- | --- |
| [`wireguard-relay/`](./wireguard-relay/README.md) | AWS Lightsail WireGuard hub, Caddy HTTPS reverse proxy, SDS status page (`seth-minecraft-server.com`), CDK stack & host scripts |
| [`immich/`](./immich/README.md) | Immich as a TrueNAS SCALE app on the home NAS, proxied through the relay |
| [`pihole/`](./pihole/README.md) | Raspberry Pi Pi-hole DNS (LAN + optional VPN), Syncthing master, and WireGuard config templates |
