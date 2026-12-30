# seth-homelab Security Strategy & SSH Key Management

Defense-in-depth model for the `10.8.0.0/24` WireGuard mesh and SSH access.

## Threat Model & Core Controls

The Lightsail relay (`10.8.0.1`) is internet-facing (`80`/`443`/`51820`) and
routes `Client → Relay → Home Node` (hub-and-spoke). Because WireGuard decrypts
and re-encrypts at the relay, a compromised relay can spoof any `10.8.0.x`
source IP toward home peers. Security therefore relies on **four controls**
rather than per-client IP allowlists:

1. **No LAN forwarding (`ip_forward = 0` on non-Docker home peers; block WG →
   LAN forwarding on Docker hosts):** Only hosts peered into `10.8.0.0/24` are
   reachable over WireGuard. Never add a home LAN CIDR (e.g., `192.168.1.0/24`)
   to relay `AllowedIPs` or enable WG → LAN `MASQUERADE` (which would
   disguise VPN traffic as a home host's LAN IP and bypass host firewalls). On
   Docker hosts like the OMV NAS (`wgnet_homelab`) where Docker requires
   `ip_forward = 1` for container networking, rely on `DOCKER-USER` / host
   firewall rules to drop any `wgnet_homelab` → LAN forwarding.
2. **Key-only SSH everywhere (`PasswordAuthentication no`):** Every remote WG
   peer is treated uniformly at the network layer; SSH is gated cryptographically
   by private keys kept only on devices you SSH *from*.
3. **Minimal WireGuard ports:** Each peered host allows only its intended VPN
   service(s) plus SSH (`22`) on its WireGuard interface (`wg0` / `wgnet_homelab`
   / `wg_homelab`) and blocks everything else.
4. **App-layer auth:** Hermes gateway tokens, Immich accounts, and Syncthing
   device IDs remain mandatory even over WireGuard.

## Access Matrix

| Source | Peered hosts (`10.8.0.2`, `.4`, `.5`) | Un-peered LAN devices (router, IoT) |
| --- | --- | --- |
| **Home LAN** (`.local`) | LAN services (incl. Pi-hole) + key-only SSH | Normal LAN access |
| **Remote WG peer (with SSH key)** | Allowed WG services + key-only SSH | Unreachable (`ip_forward = 0` / `DOCKER-USER` drop) |
| **Remote WG peer (no SSH key)** | Allowed WG services only (SSH rejected) | Unreachable |
| **Compromised Lightsail relay** | Allowed WG ports reachable; blocked at SSH/app auth | Unreachable |

## Per-Host WireGuard Exposure Policy

| Host (WG IP / Interface) | Allowed inbound on WG (`10.8.0.0/24`) | Explicitly closed on WG |
| --- | --- | --- |
| **Lightsail Relay** (`10.8.0.1`, `wg0`) | `wg0` forwarding across `10.8.0.0/24`, `wg-easy` Web UI (`51821` TCP; password + TOTP 2FA) | SSH (`22`) over `wg0` (uses `pnpm ssm` / `lightsail-connect`), `51821` on public interface |
| **Raspberry Pi** (`10.8.0.2`, `wg0`) | Syncthing (`22000` TCP/UDP; optional GUI `8384` TCP), SSH (`22`) | Pi-hole DNS (`53`) & UI (`80`/`443`), IP forwarding |
| **Home NAS / OMV** (`10.8.0.4`, `wgnet_homelab`) | Immich (`2283`), SSH (`22`), optional OMV UI (`80`/`443`) | SMB (`139`/`445`), NFS/RPC (`111`/`2049`), `wgnet_homelab` → LAN forwarding |
| **Home PC Workstation** (`10.8.0.5`, `wg_homelab`) | Hermes gateway (`<HERMES_PORT>`), SSH (`22`) | RPC/SMB (`135`/`139`/`445`), RDP (`3389`), WinRM (`5985`/`5986`) |

## SSH Hardening

Apply only **after** confirming key login in a second terminal (local console
and Windows desktop logins are unaffected).

- **Raspberry Pi / Debian:** `/etc/ssh/sshd_config.d/99-homelab-hardening.conf`,
  validated with `sudo sshd -t && sudo systemctl reload ssh`:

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

- **OpenMediaVault 8 (Debian 13 NAS):** OMV auto-generates
  `/etc/ssh/sshd_config` via SaltStack and places
  `Include /etc/ssh/sshd_config.d/*.conf` at the **bottom** (so OMV's earlier
  directives take precedence over drop-in files). Configure SSH via the **OMV
  Web UI** so updates and UI applies preserve settings:
  - **Users → Users → `sethb` → Edit:** ensure `_ssh` group membership and add
    client public keys under **Public keys** (written to
    `/var/lib/openmediavault/ssh/authorized_keys/sethb`).
  - **Services → SSH:** enable **Public key authentication**; disable **Permit
    root login**, **Password authentication**, **TCP forwarding**, and
    **Compression**; add the remaining directives to **Extra options** (OMV 8
    already sets `KbdInteractiveAuthentication no`, `PermitEmptyPasswords no`,
    `X11Forwarding no`, and `AllowGroups root _ssh`):

    ```text
    AllowAgentForwarding no
    MaxAuthTries 3
    ```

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

## Managing SSH Keys

See [README.ssh.md](./README.ssh.md) for per-device Ed25519 keypairs, SSH agent
setup, synced `ssh_config`, and key revocation/break-glass procedures.

## `wg-easy` Relay Security Notes

- **Admin UI boundary:** `wg-easy` v15 runs on the Lightsail relay in Docker `network_mode: host` on port `51821`. Public ingress to `51821` is blocked at both the AWS Lightsail firewall and the host `HOMELAB-INPUT` iptables chain (`homelab-firewall.service`), allowing access strictly over `wg0` (`http://10.8.0.1:51821`) and loopback (`pnpm wg:ui` via AWS SSM). Enable a strong admin password and TOTP 2FA in `wg-easy` so a compromised peer without SSH keys cannot mint new VPN profiles.
- **Client key custody:** `wg-easy` generates and stores server and client private keys in `/var/lib/wg-easy/wg-easy.db` (`chmod 700`) so it can serve QR codes and `.conf` downloads. Because the threat model above already assumes a compromised relay can spoof any `10.8.0.x` peer, defense-in-depth still rests on no LAN forwarding, key-only SSH (SSH private keys never touch the relay), minimal WG host firewalls, and app-layer auth. If the relay is ever compromised, rotate all WireGuard peers rather than reusing keys.
- **Split-tunnel & no LAN CIDRs:** Keep `wg-easy`'s global default `AllowedIPs` set to `10.8.0.0/24` (blank default DNS), and never add home LAN subnets (`192.168.x.0/24`) to any peer's **Server Allowed IPs**.

## Relay & Wake-on-LAN Notes

- **Auto-deploy trust boundary:** Lightsail pulls `master` from GitHub every 5
  minutes (`homelab-deploy.timer`). Keep GitHub 2FA and branch protection on
  `master`.
- **Wake-on-LAN without LAN forwarding:** If the PC sleeps, run `ssh pi-wg` and
  trigger `wakeonlan <PC_MAC>` locally on the Pi.
