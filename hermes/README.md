# Hermes Gateway on Home PC Workstation

Setup guide for the Windows PC workstation (native or Docker Desktop). See [../README.arch.md](../README.arch.md#devices-and-services) for services, ports, and WG IP, and [../README.security.md](../README.security.md) for firewall/SSH hardening.

## Setup Flow

1. **WireGuard (`wg_homelab`):** Download the `pc` (`10.8.0.5`) `.conf` from `wg-easy` per [../wireguard-relay/README.md](../wireguard-relay/README.md#adding-a-wireguard-peer) (verify `AllowedIPs = 10.8.0.0/24`, `PersistentKeepalive = 25`, no `DNS =` line) and import into [WireGuard for Windows](https://www.wireguard.com/install/) (`Public` profile).
2. **Hermes:** Keep gateway token/secret auth enabled and bind to `10.8.0.5:<HERMES_PORT>` (or `0.0.0.0:<HERMES_PORT>` with the firewall rules below).
3. **Windows Defender Firewall (elevated PowerShell):**

   ```powershell
   $HermesPort = 8080 # replace with actual Hermes gateway port
   Set-NetConnectionProfile -InterfaceAlias "wg_homelab" -NetworkCategory Public

   New-NetFirewallRule -DisplayName "Homelab WG - Allow Hermes Gateway" -Direction Inbound -Action Allow -Protocol TCP -LocalPort $HermesPort -InterfaceAlias "wg_homelab" -RemoteAddress "10.8.0.0/24"
   New-NetFirewallRule -DisplayName "Homelab WG - Allow SSH (Key-Only)" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 22 -InterfaceAlias "wg_homelab" -RemoteAddress "10.8.0.0/24"
   New-NetFirewallRule -DisplayName "Homelab WG - Block Windows Admin Ports" -Direction Inbound -Action Block -Protocol TCP -LocalPort 135,139,445,3389,5985,5986 -RemoteAddress "10.8.0.0/24"
   ```

4. **OpenSSH Server (key-only):** Enable in elevated PowerShell, then harden `sshd_config` and `administrators_authorized_keys` per [../README.security.md](../README.security.md#ssh-hardening):

   ```powershell
   Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
   Set-Service -Name sshd -StartupType Automatic
   Start-Service sshd
   ```

5. **Verify from a remote WG peer:** confirm `10.8.0.5:<HERMES_PORT>` and key-only `ssh <user>@10.8.0.5` succeed while SMB (`445`), RDP (`3389`), and `<domain>` fail.
