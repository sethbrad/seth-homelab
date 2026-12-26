# seth-homelab Security Strategy & SSH Key Management

Defense-in-depth model for the `10.8.0.0/24` WireGuard mesh and SSH access.

## Threat Model & Core Controls

The Lightsail relay (`10.8.0.1`) is internet-facing (`80`/`443`/`51820`) and
routes `Client → Relay → Home Node` (hub-and-spoke). Because WireGuard decrypts
and re-encrypts at the relay, a compromised relay can spoof any `10.8.0.x`
source IP toward home peers. Security therefore relies on **four controls**
rather than per-client IP allowlists:

1. **No LAN gateway (`ip_forward = 0` on all home peers):** Only hosts peered
   into `10.8.0.0/24` are reachable over WireGuard. Never add a home LAN CIDR
   (e.g., `192.168.1.0/24`) to relay `AllowedIPs` or enable `wg0` → LAN
   `MASQUERADE` (which would disguise VPN traffic as the Pi's LAN IP and bypass
   host firewalls).
2. **Key-only SSH everywhere (`PasswordAuthentication no`):** Every remote WG
   peer is treated uniformly at the network layer; SSH is gated cryptographically
   by private keys kept only on devices you SSH *from*.
3. **Minimal `wg0` ports:** Each peered host allows only its intended VPN
   service(s) plus SSH (`22`) on `wg0` and blocks everything else.
4. **App-layer auth:** Hermes gateway tokens, Immich accounts, and Syncthing
   device IDs remain mandatory even over WireGuard.

## Access Matrix

| Source | Peered hosts (`10.8.0.2`, `.4`, `.5`) | Un-peered LAN devices (router, IoT) |
| --- | --- | --- |
| **Home LAN** (`.local`) | LAN services (incl. Pi-hole) + key-only SSH | Normal LAN access |
| **Remote WG peer (with SSH key)** | Allowed `wg0` services + key-only SSH | Unreachable (`ip_forward = 0`) |
| **Remote WG peer (no SSH key)** | Allowed `wg0` services only (SSH rejected) | Unreachable |
| **Compromised Lightsail relay** | Allowed `wg0` ports reachable; blocked at SSH/app auth | Unreachable |

## Per-Host `wg0` Exposure Policy

| Host (`wg0` IP) | Allowed inbound on `wg0` (`10.8.0.0/24`) | Explicitly closed on `wg0` |
| --- | --- | --- |
| **Lightsail Relay** (`10.8.0.1`) | `wg0` forwarding across `10.8.0.0/24` | SSH over `wg0` (uses `pnpm ssm` / `lightsail-connect`) |
| **Raspberry Pi** (`10.8.0.2`) | Syncthing (`22000` TCP/UDP; optional GUI `8384` TCP), SSH (`22`) | Pi-hole DNS (`53`) & UI (`80`/`443`), IP forwarding |
| **Home NAS / TrueNAS** (`10.8.0.4`) | Immich (`30041`, or `2283`), SSH (`22`), optional TrueNAS UI (`443`) | SMB (`445`), NFS (`2049`), IP forwarding |
| **Home PC Workstation** (`10.8.0.5`) | Hermes gateway (`<HERMES_PORT>`), SSH (`22`) | RPC/SMB (`135`/`139`/`445`), RDP (`3389`), WinRM (`5985`/`5986`) |

## SSH Hardening

Apply only **after** confirming key login in a second terminal (local console
and Windows desktop logins are unaffected).

- **Raspberry Pi / Debian:** Create `/etc/ssh/sshd_config.d/99-homelab-hardening.conf`,
  then run `sudo sshd -t && sudo systemctl reload ssh`:

  ```text
  PubkeyAuthentication yes
  PasswordAuthentication no
  KbdInteractiveAuthentication no
  PermitEmptyPasswords no
  PermitRootLogin no
  AllowAgentForwarding no
  X11Forwarding no
  MaxAuthTries 3
  ```

- **TrueNAS SCALE:** Configure via Web UI (so updates don't overwrite files):
  **Credentials → Users → `<user>` → SSH Public Keys**, and **System → Services →
  SSH** (uncheck **Allow Password Authentication** and **Log in as Root with
  Password**).
- **Windows PC (OpenSSH Server):** Set `PubkeyAuthentication yes`,
  `PasswordAuthentication no`, `AllowAgentForwarding no`, and `MaxAuthTries 3`
  in `%ProgramData%\ssh\sshd_config`. If your user is in the local
  `Administrators` group, Windows OpenSSH ignores `~/.ssh/authorized_keys` and
  reads `C:\ProgramData\ssh\administrators_authorized_keys` instead — lock its
  ACLs and restart `sshd`:

  ```powershell
  icacls.exe "C:\ProgramData\ssh\administrators_authorized_keys" /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
  Restart-Service sshd
  ```

## Managing SSH Keys Cleanly

- **One passphrase-protected Ed25519 keypair per client device** you SSH *from*
  (never copy private keys between devices or onto servers; keep separate from
  GitHub/cloud keys):

  ```bash
  ssh-keygen -t ed25519 -a 64 -C "seth-laptop-2026" -f ~/.ssh/id_ed25519_homelab_laptop
  ```

- **Avoid passphrase friction with an agent:** Use a password-manager SSH agent
  (1Password / Bitwarden — encrypted vault + Windows Hello/Touch ID), the OS
  native `ssh-agent` (`Set-Service ssh-agent -StartupType Automatic` on Windows;
  `UseKeychain yes` on macOS), or a YubiKey FIDO2 key (`ed25519-sk`).
- **Keep `ForwardAgent no` and `IdentitiesOnly yes`** in `~/.ssh/config` with
  clean `.local` (LAN) and `-wg` (WireGuard) aliases:

  ```text
  Host *
      IdentitiesOnly yes
      ForwardAgent no

  Host pi nas pc
      HostName %h.local
      User <USER>
      IdentityFile ~/.ssh/id_ed25519_homelab_laptop

  Host pi-wg
      HostName 10.8.0.2
      User <USER>
      IdentityFile ~/.ssh/id_ed25519_homelab_laptop

  Host nas-wg
      HostName 10.8.0.4
      User <USER>
      IdentityFile ~/.ssh/id_ed25519_homelab_laptop

  Host pc-wg
      HostName 10.8.0.5
      User <USER>
      IdentityFile ~/.ssh/id_ed25519_homelab_laptop
  ```

- **Revocation:** Tag `.pub` keys with `owner-device-year` (e.g.,
  `seth-laptop-2026`) so revoking a lost device is deleting one line per host
  (or one Ansible run with `authorized_key` `exclusive: true` if you grow past
  ~6 hosts).

## Relay & Wake-on-LAN Notes

- **Auto-deploy trust boundary:** Lightsail pulls `master` from GitHub every 5
  minutes (`homelab-deploy.timer`). Keep GitHub 2FA and branch protection on
  `master`.
- **Wake-on-LAN without LAN forwarding:** If the PC sleeps, run `ssh pi-wg` and
  trigger `wakeonlan <PC_MAC>` locally on the Pi.
