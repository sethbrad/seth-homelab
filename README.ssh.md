# seth-homelab SSH Key Management

SSH key, agent, and config-sync setup for the homelab fleet (`pi`, `nas`, `pc`,
and remote clients; the Lightsail relay uses `pnpm ssm` instead of SSH over
`wg0`). See [README.security.md](./README.security.md#ssh-hardening) for
per-host `sshd` hardening.

## Core Rules

1. **One Ed25519 keypair per client device (never sync private keys):** Tag
   keys `owner-device-year` (e.g., `seth-pc-2026`) so revoking a lost device is
   one line in `authorized_keys`. Keep homelab keys separate from GitHub/cloud
   keys.
2. **Workstations → servers only:** Headless servers (`pi`, `nas`) hold **no**
   outgoing private keys so a compromised server cannot pivot. Place client
   `.pub` keys in server `authorized_keys`; on `pc`, allow only remote clients'
   `.pub` keys in `administrators_authorized_keys`.
3. **Vault-gated SSH agent:** Store client private keys in **KeePassXC**
   (auto-loads into Windows OpenSSH `ssh-agent` on unlock and clears on lock) or
   a Windows Hello–prompted agent (Bitwarden/1Password) / YubiKey. Keep an
   offline break-glass backup outside Syncthing.
4. **No SSH CA at this scale:** With ≤5 hosts, plain `authorized_keys` is
   simpler than CA custody + KRLs (revisit with Ansible `authorized_key`
   `exclusive: true` past ~6–10 hosts).

## Key Generation & Windows Agent Setup

```bash
ssh-keygen -t ed25519 -a 64 -C "seth-pc-2026" -f ~/.ssh/id_ed25519_pc
```

Enable the built-in Windows agent (elevated PowerShell) so KeePassXC or
`ssh-add` can load keys into it:

```powershell
Set-Service -Name ssh-agent -StartupType Automatic
Start-Service ssh-agent
git config --global core.sshCommand C:/Windows/System32/OpenSSH/ssh.exe
```

## Synced `ssh_config` Split Pattern

Never sync `~/.ssh/` directly (`sshd` enforces strict permissions and clients
need local directives). Instead, sync `~/Sync/mesh_ssh/` via Syncthing holding
only `ssh_config` and client `.pub` files, and `Include` it from each client's
local `~/.ssh/config`.

**Local `~/.ssh/config` (per client, never synced):**

```text
Include ~/Sync/mesh_ssh/ssh_config

Host pi pi-* nas nas-* pc pc-*
    IdentityFile ~/Sync/mesh_ssh/id_ed25519_pc.pub

Host *
    IdentitiesOnly yes
    ForwardAgent no
```

*(Pointing `IdentityFile` at the `.pub` file selects that exact key from
`ssh-agent` without keeping an unencrypted private key on disk. `IdentitiesOnly
yes` prevents burning through `MaxAuthTries`; `ForwardAgent no` prevents a
compromised server from abusing your agent.)*

**Synced `~/Sync/mesh_ssh/ssh_config` (shared across clients):**

```text
Host pi
    HostName raspberrypi.local
    User sethb

Host nas
    HostName nas.local
    User <NAS_USER>

Host pc
    HostName sethpc.local
    User sethb

Host pi-wg
    HostName 10.8.0.2
    User sethb

Host nas-wg
    HostName 10.8.0.4
    User <NAS_USER>

Host pc-wg
    HostName 10.8.0.5
    User sethb
```

For non-SSH tools (browsers, `curl`, `ping`) over WireGuard, add `10.8.0.1
relay-wg`, `10.8.0.2 pi-wg`, `10.8.0.4 nas-wg`, and `10.8.0.5 pc-wg` to
`/etc/hosts` (or `C:\Windows\System32\drivers\etc\hosts`).

## Optional Shortcuts (`LocalForward` & `pc-wake`)

Both ride over key-only SSH (`22`) with no extra firewall rules:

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

To restrict TCP forwarding on the Pi to those admin ports only, add
`AllowTcpForwarding local` and `PermitOpen 127.0.0.1:8384 127.0.0.1:80` to
`/etc/ssh/sshd_config.d/99-homelab-hardening.conf`.

## Revocation & Break-Glass

- **Revoke a lost client:** Remove its `owner-device-year` line from
  `authorized_keys` on each server (`pi`, `nas`, `pc`).
- **Break-glass:** Local console/desktop login on home hosts and `pnpm ssm` /
  Lightsail CloudShell on the relay remain independent of Syncthing and SSH
  keys.
