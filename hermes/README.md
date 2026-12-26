# Hermes Gateway on Home PC Workstation

Expose the Hermes gateway on the Windows PC workstation (native Windows or
Docker Desktop) **strictly over WireGuard** (`10.8.0.5/32`), with zero public
internet exposure or router port forwarding.

## Setup Flow

1. **WireGuard (`10.8.0.5/32`):** Follow [../wireguard-relay/README.md](../wireguard-relay/README.md#adding-a-new-wireguard-peer) using [WireGuard for Windows](https://www.wireguard.com/install/). Name the tunnel `wg-homelab` so it matches the firewall commands below (WireGuard installs a system tunnel service for automatic reconnect on boot/wake).
2. **Bind Hermes (`<HERMES_PORT>`):** Keep Hermes gateway authentication (token/secret) enabled.
   - **Native Windows:** Bind to `10.8.0.5:<HERMES_PORT>` (if `wg-homelab` starts first), or `0.0.0.0:<HERMES_PORT>` protected by the firewall rules below.
   - **Docker Desktop:** Publish `-p 10.8.0.5:<HERMES_PORT>:<HERMES_PORT>` (when the tunnel is up) or `-p <HERMES_PORT>:<HERMES_PORT>` with the firewall rules below.
3. **Windows Defender Firewall (elevated PowerShell):**

   ```powershell
   $HermesPort = 8080 # replace with actual Hermes gateway port

   New-NetFirewallRule `
     -DisplayName "Homelab WG - Allow Hermes Gateway" `
     -Direction Inbound -Action Allow -Protocol TCP `
     -LocalPort $HermesPort -InterfaceAlias "wg-homelab" -RemoteAddress "10.8.0.0/24"

   New-NetFirewallRule `
     -DisplayName "Homelab WG - Allow SSH (Key-Only)" `
     -Direction Inbound -Action Allow -Protocol TCP `
     -LocalPort 22 -InterfaceAlias "wg-homelab" -RemoteAddress "10.8.0.0/24"

   New-NetFirewallRule `
     -DisplayName "Homelab WG - Block Windows Admin Ports" `
     -Direction Inbound -Action Block -Protocol TCP `
     -LocalPort 135,139,445,3389,5985,5986 -RemoteAddress "10.8.0.0/24"

   Set-NetConnectionProfile -InterfaceAlias "wg-homelab" -NetworkCategory Public
   ```

4. **Windows OpenSSH Server (key-only):** If not installed yet, enable it in elevated PowerShell, then enforce `PasswordAuthentication no` and `administrators_authorized_keys` per [../README.security.md](../README.security.md#ssh-hardening):

   ```powershell
   Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
   Set-Service -Name sshd -StartupType Automatic
   Start-Service sshd
   ```

5. **Verify:**
   - On the PC: `ping -n 3 10.8.0.1`
   - From a remote WireGuard device (`10.8.0.3`):

     ```bash
     ping -c 3 10.8.0.5
     curl -i http://10.8.0.5:<HERMES_PORT>/   # expect Hermes response / auth challenge
     ssh <user>@10.8.0.5                      # succeeds only with private key
     ```

   - Confirm SMB (`445`) / RDP (`3389`) fail over `wg0`, and `<HERMES_PORT>` is unreachable via `<domain>`.
