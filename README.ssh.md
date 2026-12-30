# seth-homelab SSH Key Management

SSH key, agent, and config-sync setup for the fleet. See [README.arch.md](./README.arch.md#devices-and-services) for hosts/IPs and [README.security.md](./README.security.md#ssh-hardening) for `sshd` hardening.

## Core Rules

1. **One Ed25519 keypair per client (never sync private keys):** Tag keys `owner-device-year` (e.g., `seth-pc-2026`) for single-line revocation; keep separate from GitHub/cloud keys.
2. **Workstations → servers only:** Headless servers (`pi`, `nas`) hold **no** outgoing private keys. Add client `.pub` keys to server `authorized_keys` (and remote clients only to `pc`'s `administrators_authorized_keys`).
3. **Vault-gated agent:** Store client private keys in **KeePassXC** (auto-loads into Windows `ssh-agent` on unlock) or Bitwarden/1Password/YubiKey. Keep an offline break-glass backup outside Syncthing.
4. **No SSH CA at this scale:** Plain `authorized_keys` is simpler for ≤5 hosts (revisit with Ansible past ~6–10 hosts).

## Key Generation & Windows Agent

```bash
ssh-keygen -t ed25519 -a 64 -C "seth-pc-2026" -f ~/.ssh/id_ed25519_pc
```

```powershell
Set-Service -Name ssh-agent -StartupType Automatic
Start-Service ssh-agent
git config --global core.sshCommand C:/Windows/System32/OpenSSH/ssh.exe
```

## Synced `ssh_config` Split Pattern

Never sync `~/.ssh/` directly. Sync `~/Sync/mesh_ssh/` via Syncthing with only `ssh_config` and `.pub` keys, and `Include` it from each client's local `~/.ssh/config`:

```text
# Local ~/.ssh/config (never synced)
Include ~/Sync/mesh_ssh/ssh_config

Host pi pi-* nas nas-* pc pc-*
    IdentityFile ~/Sync/mesh_ssh/id_ed25519_pc.pub

Host *
    IdentitiesOnly yes
    ForwardAgent no
```

*(Pointing `IdentityFile` at `.pub` selects the key from `ssh-agent` without an unencrypted private key on disk; `IdentitiesOnly yes` avoids `MaxAuthTries` lockouts; `ForwardAgent no` blocks agent abuse.)*

```text
# Synced ~/Sync/mesh_ssh/ssh_config
Host pi
    HostName raspberrypi.local
    User sethb
Host nas
    HostName nas.local
    User sethb
Host pc
    HostName sethpc.local
    User sethb
Host pi-wg
    HostName 10.8.0.2
    User sethb
Host nas-wg
    HostName 10.8.0.4
    User sethb
Host pc-wg
    HostName 10.8.0.5
    User sethb
```

For non-SSH tools over WG, map `relay-wg`, `pi-wg`, `nas-wg`, and `pc-wg` to their IPs from [README.arch.md](./README.arch.md#devices-and-services) in `/etc/hosts` (or `C:\Windows\System32\drivers\etc\hosts`).

## Optional Shortcuts (`LocalForward` & `pc-wake`)

```text
# On-demand admin UI tunnels: `ssh -N pi-ui`
Host pi-ui
    HostName 10.8.0.2
    User sethb
    LocalForward 8384 127.0.0.1:8384   # Syncthing GUI -> http://localhost:8384
    LocalForward 8080 127.0.0.1:80     # Pi-hole admin -> http://localhost:8080/admin

# One-command Wake-on-LAN via the Pi: `ssh pc-wake`
Host pc-wake
    HostName 10.8.0.2
    User sethb
    RemoteCommand wakeonlan <PC_MAC>
    RequestTTY no
```

To limit forwarding on the Pi to those ports, add `AllowTcpForwarding local` and `PermitOpen 127.0.0.1:8384 127.0.0.1:80` to `/etc/ssh/sshd_config.d/99-homelab-hardening.conf`.

## Revocation & Break-Glass

- **Revoke a lost client:** Remove its `owner-device-year` line from `authorized_keys` on `pi`, `nas`, and `pc`.
- **Break-glass:** Local console/desktop logins on home hosts and `pnpm ssm` / Lightsail CloudShell on the relay stay independent of Syncthing and SSH keys.
