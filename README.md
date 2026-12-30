# seth-homelab

Hybrid cloud + home lab configs and docs. **Current relay domain (`<domain>`):** `seth-minecraft-server.com`.

- **[README.arch.md](./README.arch.md)** — Topology, [devices & services](./README.arch.md#devices-and-services), and WireGuard IP plan (single source of truth).
- **[README.security.md](./README.security.md)** — WireGuard firewall policy and SSH hardening.
- **[README.ssh.md](./README.ssh.md)** — SSH key management, agent setup, and synced `ssh_config`.
- **[todo.md](./todo.md)** — Open security hardening and rollout tasks.

## Setup Guides

[`wireguard-relay/`](./wireguard-relay/README.md) · [`immich/`](./immich/README.md) · [`pihole/`](./pihole/README.md) · [`hermes/`](./hermes/README.md)

## Common Commands

- `pnpm ssm` — AWS SSM shell on the Lightsail relay (one-time setup: `pnpm ssm:activate` + `scripts/install-ssm.sh`)
- `pnpm lint:md` / `pnpm lint:md:fix` — lint or auto-fix Markdown docs
