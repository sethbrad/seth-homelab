# seth-homelab Security Strategy

Defense-in-depth model for the `10.8.0.0/24` WireGuard mesh and SSH. See [README.arch.md](./README.arch.md#devices-and-services) for the device, IP, and service catalog, and [README.ssh.md](./README.ssh.md) for SSH key management.

## Threat Model & Core Controls

The internet-facing Lightsail relay (`10.8.0.1`) decrypts and re-encrypts hub-and-spoke WireGuard traffic, so a compromised relay could spoof any `10.8.0.x` source IP. Security relies on four controls instead of per-client IP allowlists:

1. **No WG → LAN forwarding:** Keep `ip_forward = 0` on non-Docker home peers; on Docker hosts (OMV NAS), drop `wgnet_homelab` → LAN forwarding in `DOCKER-USER`. Never add a home LAN CIDR to `wg-easy` **Server Allowed IPs** or enable WG → LAN `MASQUERADE`.
2. **Key-only SSH (`PasswordAuthentication no`):** Every WG peer is treated uniformly at the network layer; SSH is gated by per-client keys.
3. **Minimal WG ports:** Allow only the host's WG services from [README.arch.md](./README.arch.md#devices-and-services) and block everything else:
   - **Relay (`wg0`):** block SSH (`22`); restrict `wg-easy` UI (`51821`) strictly to `wg0` and `lo` (`HOMELAB-INPUT` + Lightsail firewall); use `pnpm ssm` / `pnpm wg:ui` / `lightsail-connect`.
   - **Raspberry Pi (`wg0`):** block Pi-hole (`53`, `80`/`443`), Syncthing GUI (`8384`), and forwarding.
   - **Home NAS (`wgnet_homelab`):** block SMB (`139`/`445`), NFS/RPC (`111`/`2049`), and WG → LAN forwarding (`DOCKER-USER`).
   - **Home PC (`wg_homelab`):** block RPC/SMB (`135`/`139`/`445`), RDP (`3389`), and WinRM (`5985`/`5986`).
4. **App-layer auth:** `wg-easy` admin password + TOTP 2FA, Hermes tokens, Immich accounts, and Syncthing device IDs remain required over WG.

| Source | Peered hosts (`10.8.0.2`, `.4`, `.5`) | Un-peered LAN devices |
| --- | --- | --- |
| **Home LAN** (`.local`) | LAN services + key-only SSH | Normal LAN access |
| **Remote WG peer (with SSH key)** | Allowed WG services + key-only SSH | Unreachable |
| **Remote WG peer (no SSH key)** | Allowed WG services only | Unreachable |
| **Compromised Lightsail relay** | Allowed WG ports only; blocked at SSH/app auth | Unreachable |

## SSH Hardening

Apply only **after** verifying key login in a second terminal (local console and Windows desktop logins are unaffected).

- **Raspberry Pi / Debian:** `/etc/ssh/sshd_config.d/99-homelab-hardening.conf` (`sudo sshd -t && sudo systemctl reload ssh`):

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

- **OpenMediaVault 8 (NAS):** OMV generates `/etc/ssh/sshd_config` with `Include /etc/ssh/sshd_config.d/*.conf` at the bottom, so configure SSH in the **OMV Web UI**:
  - **Users → `sethb`:** add `_ssh` group and client **Public keys** (`/var/lib/openmediavault/ssh/authorized_keys/sethb`).
  - **Services → SSH:** enable **Public key authentication**; disable **Permit root login**, **Password authentication**, **TCP forwarding**, and **Compression**; add to **Extra options**:

    ```text
    AllowAgentForwarding no
    MaxAuthTries 3
    ```

- **Windows PC (OpenSSH):** Set `PubkeyAuthentication yes`, `PasswordAuthentication no`, `AllowAgentForwarding no`, and `MaxAuthTries 3` in `%ProgramData%\ssh\sshd_config`. Admin users authenticate via `C:\ProgramData\ssh\administrators_authorized_keys` — lock ACLs and restart:

  ```powershell
  icacls.exe "C:\ProgramData\ssh\administrators_authorized_keys" /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
  Restart-Service sshd
  ```

## Operational Notes

- **`wg-easy` key custody & UI:** `wg-easy` stores server and generated client private keys in `/var/lib/wg-easy/wg-easy.db` (`chmod 700`) for QR/`.conf` export. This stays within the compromised-relay threat model above (SSH private keys never touch the relay; rotate all WG peers if the relay is compromised). Enable TOTP 2FA on the `wg-easy` UI (`http://10.8.0.1:51821`) and keep default `AllowedIPs = 10.8.0.0/24` with blank default DNS.
- **Relay auto-deploy trust boundary:** Keep GitHub 2FA and branch protection enabled on `master` (`homelab-deploy.timer` pulls every 5m).
- **Wake-on-LAN without LAN forwarding:** Run `ssh pi-wg` and trigger `wakeonlan <PC_MAC>` (or `ssh pc-wake`).
