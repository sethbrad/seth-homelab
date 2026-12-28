# seth-homelab SSH Key Management Strategy

Optimal SSH key, agent, and config-sync strategy for the homelab fleet
(headless servers: `pi`, `nas`, plus the Lightsail relay via SSM; dual-role
workstation: `pc`; remote client: laptop). See
[README.security.md](./README.security.md#ssh-hardening) for per-host `sshd`
hardening and the WireGuard `wg0` firewall policy.

## Core Strategy

1. **One local private key per workstation/client (never synced):** Generate a
   passphrase-protected Ed25519 keypair on each machine you SSH *from* (your
   laptop and `pc`). Private keys never leave the device that generated them and
   are never copied onto headless servers (`pi`, `nas`). Keep homelab keys
   separate from GitHub/cloud keys.
2. **Workstations → servers trust direction:**
   - Place **both** workstation `.pub` keys (laptop + `pc`) in `authorized_keys`
     on `pi` and `nas`.
   - Place only your **remote client(s)'** `.pub` key in `pc`'s
     `administrators_authorized_keys` (`pc` is both a client you work from and a
     server you SSH into over LAN/`wg0`).
   - Headless servers (`pi`, `nas`) hold **no** outgoing SSH private keys, so a
     compromised server cannot pivot to `pc` or other hosts. *(The Lightsail
     relay uses `pnpm ssm` / `lightsail-connect` instead of SSH over `wg0`.)*
   - Because `pc` both hosts services (Hermes/`sshd`) and holds an outgoing
     client key, prefer a **passphrase-protected or approval-gated agent**
     (Bitwarden/1Password with Windows Hello prompt, or a YubiKey `ed25519-sk`)
     on `pc` so a compromised background process cannot silently pivot to `pi`
     or `nas`.
3. **No SSH CA at this scale:** With only 2 workstations and 3 SSH targets,
   `authorized_keys` is at most 2 lines per host. Running a user CA adds CA-key
   custody plus either short-lived cert renewal or KRL (`RevokedKeys`)
   distribution with minimal payoff. Revisit only if the fleet grows past ~6–10
   hosts or becomes ephemeral (Ansible `authorized_key` with `exclusive: true`
   is the natural intermediate step).
4. **Sync only `ssh_config` (not private keys):** Share host aliases and IPs via
   a synced `ssh_config` included from each client's local `~/.ssh/config`.

## Generating & Tagging Keys

Generate a dedicated keypair on each client device, tagged `owner-device-year`
so it is immediately identifiable when revoking a lost machine:

```bash
ssh-keygen -t ed25519 -a 64 -C "seth-laptop-2026" -f ~/.ssh/id_ed25519_homelab_laptop
```

## SSH Agent Selection

Use an SSH agent on each client so strong passphrases add zero daily friction:

| Option | Best for | Notes |
| --- | --- | --- |
| **Windows OpenSSH Agent** *(built-in)* | Minimal / zero third-party apps | Persists keys across reboots via Windows DPAPI; works natively with PowerShell, VS Code, and Git for Windows |
| **Bitwarden / 1Password SSH Agent** | GUI, biometrics & WSL2 | Windows Hello approval prompts, Git commit signing, native WSL2 bridge, and hosted outside the homelab (no circular lockout) |
| **KeePassXC + OS Agent** | Offline / local-only GUI vault | Auto-loads keys into Windows OpenSSH Agent on unlock and clears them on lock |
| **YubiKey (`ed25519-sk`)** | Hardware-backed touch prompts | Resident FIDO2 key stays on hardware token |

### Windows Native `ssh-agent` Setup (Elevated PowerShell)

```powershell
Set-Service -Name ssh-agent -StartupType Automatic
Start-Service ssh-agent
ssh-add $HOME\.ssh\id_ed25519_homelab_laptop

# Point Git for Windows at Windows OpenSSH so it shares the same agent
git config --global core.sshCommand C:/Windows/System32/OpenSSH/ssh.exe
```

On macOS, add `UseKeychain yes` and `AddKeysToAgent yes` inside the local
`~/.ssh/config`.

## Syncing SSH Config Safely with Syncthing

Syncthing runs on the same homelab infrastructure these SSH keys protect, so
keep private keys out of Syncthing to avoid **broken permissions**, **loss of
per-device revocation**, and **circular lockouts** (needing SSH keys to fix the
Syncthing node holding them).

- **Never sync `~/.ssh/` directly:** `sshd` enforces strict permissions (`0600`
  / Windows ACLs), and Windows/macOS/Linux require different local directives
  (`IdentityFile`, `IdentityAgent`, `UseKeychain`).
- **Do sync a shared `ssh_config`:** Put host aliases, WireGuard IPs, and
  usernames in a normal Syncthing folder (e.g., `~/mesh-ssh/ssh_config`) and
  include it from each client's local `~/.ssh/config`.
- **Keep `authorized_keys` manual (or strictly one-way):** At this fleet size,
  installing the `.pub` keys directly is simplest. If you ever sync
  `authorized_keys` via Syncthing, never point Syncthing at `~/.ssh/` directly,
  and configure the folder **Send Only** on trusted admin client(s) and
  **Receive Only** on servers so a compromised server cannot inject keys across
  the mesh.
- **If syncing a KeePassXC `.kdbx` over Syncthing:** Cryptographically safe with
  a strong Argon2id master passphrase—ideally paired with a **keyfile** copied
  out-of-band (never in Syncthing)—plus an **offline break-glass backup**
  outside Syncthing so a Syncthing/relay outage can never lock you out.

### Config Split Pattern

**Local `~/.ssh/config` (per client, never synced):**

```text
Include ~/mesh-ssh/ssh_config

Host pi pi-* nas nas-* pc pc-*
    IdentityFile ~/.ssh/id_ed25519_homelab_laptop

Host *
    IdentitiesOnly yes
    ForwardAgent no
```

**Synced `~/mesh-ssh/ssh_config` (shared across clients):**

```text
Host pi nas pc
    HostName %h.local
    User <USER>

Host pi-wg
    HostName 10.8.0.2
    User <USER>

Host nas-wg
    HostName 10.8.0.4
    User <USER>

Host pc-wg
    HostName 10.8.0.5
    User <USER>
```

Keep `ForwardAgent no` and `IdentitiesOnly yes` globally so a compromised server
cannot abuse your client's agent and SSH never burns through `MaxAuthTries`
trying unrelated keys.

### Aliases vs. `/etc/hosts`

- **SSH aliases (`ssh_config`):** `ssh pi`, `ssh nas-wg`, `scp`, `rsync`, and
  VS Code Remote-SSH automatically resolve the host, user, and key—no flags or
  IPs needed.
- **`/etc/hosts` (for non-SSH tools):** SSH config aliases do not apply to
  browsers, `curl`, `ping`, or web UIs. Add `-wg` entries to `/etc/hosts`
  (Linux/macOS) or `C:\Windows\System32\drivers\etc\hosts` (Windows) so you get
  friendly names over WireGuard without exposing Pi-hole DNS on `wg0`:

  ```text
  10.8.0.1  relay-wg
  10.8.0.2  pi-wg
  10.8.0.4  nas-wg
  10.8.0.5  pc-wg
  ```

  *(On the home LAN, `.local` mDNS already resolves `pi.local`, `nas.local`, and
  `pc.local`.)*

### Convenience Shortcuts (`LocalForward` & `pc-wake`)

Both ride over your existing key-only SSH (`22`) connection—no extra WireGuard
peers, subnets, or firewall rules:

- **Admin UI tunnels (`LocalForward`):** Keep admin web UIs (Pi-hole, Syncthing
  GUI, TrueNAS) closed on `wg0` and tunnel them on demand (`ssh -N pi-ui`, then
  `Ctrl+C` when done):

  ```text
  Host pi-ui
      HostName 10.8.0.2
      User <USER>
      LocalForward 8384 127.0.0.1:8384   # Syncthing GUI -> http://localhost:8384
      LocalForward 8080 127.0.0.1:80     # Pi-hole admin -> http://localhost:8080/admin
  ```

  - Unlike `ForwardAgent`, `LocalForward` never exposes your client to the
    server, and binds only to `127.0.0.1` locally (keep `GatewayPorts no` and
    keep UI passwords enabled).
  - For defense-in-depth on Linux `sshd_config`, restrict forwarding to local
    admin ports only (blocks reverse tunnels and LAN pivoting):

    ```text
    AllowTcpForwarding local
    PermitOpen 127.0.0.1:8384 127.0.0.1:80
    ```

- **One-command Wake-on-LAN (`pc-wake`):** Trigger WoL via the Pi without
  opening an interactive shell (`ssh pc-wake`):

  ```text
  Host pc-wake
      HostName 10.8.0.2
      User <USER>
      RemoteCommand wakeonlan <PC_MAC>
      RequestTTY no
  ```

## Server Placement, Hardening & Revocation

- **Install public keys & disable passwords:** Follow
  [README.security.md#ssh-hardening](./README.security.md#ssh-hardening) for
  each host (Pi `/etc/ssh/sshd_config.d/99-homelab-hardening.conf`, TrueNAS
  SCALE Web UI, and Windows `C:\ProgramData\ssh\administrators_authorized_keys`
  with locked ACLs). Always verify key login in a second terminal before
  disabling `PasswordAuthentication`.
- **Revoking a lost or retired client:** Delete that client's `owner-device-year`
  line from `authorized_keys` on the 3 servers (`pi`, `nas`, `pc`). Because each
  client has its own keypair, no other device is affected.
- **Break-glass access:** Local console/desktop login on the home hosts and
  `pnpm ssm` / Lightsail CloudShell on the relay remain independent of both
  Syncthing and SSH keys.
