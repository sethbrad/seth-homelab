# Hermes Gateway on Home PC Workstation

Expose the Hermes gateway on the Windows PC workstation (native Windows or
Docker Desktop) **strictly over WireGuard** (`10.8.0.5/32`), with zero public
internet exposure or router port forwarding.

## Setup Flow

1. **WireGuard (`10.8.0.5/32`):** Create a `pc` client (`10.8.0.5`) in `wg-easy` on the Lightsail relay (see [../wireguard-relay/README.md](../wireguard-relay/README.md#adding-a-new-peer)), download its `.conf`, verify `AllowedIPs = 10.8.0.0/24`, `PersistentKeepalive = 25`, and no `DNS =` line, and import it into [WireGuard for Windows](https://www.wireguard.com/install/) as tunnel `wg_homelab` (`Public` network profile).
2. **Bind Hermes (`<HERMES_PORT>`):** Keep Hermes gateway authentication (token/secret) enabled and bind to `10.8.0.5:<HERMES_PORT>` (or `0.0.0.0:<HERMES_PORT>` with the firewall rules below).
3. **Windows Defender Firewall (elevated PowerShell):**

   ```powershell
   $HermesPort = 8080 # replace with actual Hermes gateway port

   Set-NetConnectionProfile -InterfaceAlias "wg_homelab" -NetworkCategory Public

   New-NetFirewallRule `
     -DisplayName "Homelab WG - Allow Hermes Gateway" `
     -Direction Inbound -Action Allow -Protocol TCP `
     -LocalPort $HermesPort -InterfaceAlias "wg_homelab" -RemoteAddress "10.8.0.0/24"

   New-NetFirewallRule `
     -DisplayName "Homelab WG - Allow SSH (Key-Only)" `
     -Direction Inbound -Action Allow -Protocol TCP `
     -LocalPort 22 -InterfaceAlias "wg_homelab" -RemoteAddress "10.8.0.0/24"

   New-NetFirewallRule `
     -DisplayName "Homelab WG - Block Windows Admin Ports" `
     -Direction Inbound -Action Block -Protocol TCP `
     -LocalPort 135,139,445,3389,5985,5986 -RemoteAddress "10.8.0.0/24"
   ```

4. **Windows OpenSSH Server (key-only):** Enable in elevated PowerShell, then enforce `PasswordAuthentication no` and `administrators_authorized_keys` per [../README.security.md](../README.security.md#ssh-hardening):

   ```powershell
   Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
   Set-Service -Name sshd -StartupType Automatic
   Start-Service sshd
   ```

5. **Verify from a remote WG peer:** confirm `10.8.0.5:<HERMES_PORT>` and key-only `ssh <user>@10.8.0.5` work, while SMB (`445`), RDP (`3389`), and `<domain>` reject access.
