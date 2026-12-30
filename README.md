# seth-homelab

Infrastructure, configs, and architecture docs for Seth's hybrid cloud + home lab.
See [README.arch.md](./README.arch.md) for topology diagrams and the WireGuard
IP plan, [README.security.md](./README.security.md) for the WireGuard/SSH
security model, and [README.ssh.md](./README.ssh.md) for SSH key management,
agent setup, and Syncthing config sync.

**Current relay domain (`<domain>`):** `seth-minecraft-server.com` (referenced as `<domain>` across docs and configs).

## Components

| Directory | Role |
| --- | --- |
| [`wireguard-relay/`](./wireguard-relay/README.md) | AWS Lightsail WireGuard hub (`wg-easy` v15 via Docker Compose), Caddy HTTPS reverse proxy, SDS status page (`<domain>`), CDK stack, pull-based CD & host scripts |
| [`immich/`](./immich/README.md) | Immich via Docker Compose on the home NAS (OpenMediaVault 8; VPN-only over WireGuard, ML disabled, optional public proxy deferred) |
| [`pihole/`](./pihole/README.md) | Raspberry Pi LAN-only Pi-hole DNS and Syncthing master |
| [`hermes/`](./hermes/README.md) | Home PC workstation Hermes gateway over WireGuard (VPN-only, host firewall & key-only SSH) |

## Common Commands

- `pnpm ssm` — open an AWS SSM shell on the Lightsail relay (one-time setup via `pnpm ssm:activate` + `scripts/install-ssm.sh`; routine relay updates auto-deploy from `master` via `homelab-deploy.timer`)
- `pnpm wg:ui` — port-forward the relay's `wg-easy` Web UI to `http://localhost:51821` over SSM (break-glass / initial setup; also reachable over WireGuard at `http://10.8.0.1:51821`)
- `pnpm lint:md` / `pnpm lint:md:fix` — lint (or auto-fix) all Markdown docs in the repo
