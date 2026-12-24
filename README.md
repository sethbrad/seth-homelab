# seth-homelab

Infrastructure, configs, and architecture docs for Seth's hybrid cloud + home lab.
See [README.arch.md](./README.arch.md) for topology diagrams, WireGuard IP plan, and node status.

**Current relay domain (`<domain>`):** `seth-minecraft-server.com` (referenced as `<domain>` across docs and config templates).

## Components

| Directory | Role |
| --- | --- |
| [`wireguard-relay/`](./wireguard-relay/README.md) | AWS Lightsail WireGuard hub, Caddy HTTPS reverse proxy, SDS status page (`<domain>`), CDK stack & host scripts |
| [`immich/`](./immich/README.md) | Immich as a TrueNAS SCALE app on the home NAS, proxied through the relay |
| [`pihole/`](./pihole/README.md) | Raspberry Pi Pi-hole DNS (LAN + optional VPN), Syncthing master, and WireGuard config templates |

## Common Commands

- `pnpm ssm` — open an AWS SSM shell on the Lightsail relay (one-time setup via `pnpm ssm:activate` + `scripts/04-install-ssm.sh`; maintenance runs via SSM or CloudShell from a local clone of this repo on the relay)
- `pnpm lint:md` / `pnpm lint:md:fix` — lint (or auto-fix) all Markdown docs in the repo
