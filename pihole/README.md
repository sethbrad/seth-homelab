# Pi-hole on Raspberry Pi

For LAN-only ad blocking and local DNS, **WireGuard is not required**. Only use the WireGuard section if remote VPN clients should also query Pi-hole.

## LAN-only Setup

1. Reserve a static LAN IP (`<PI_LAN_IP>`) for the Pi in your router's DHCP settings.
2. Install Pi-hole ([official docs](https://docs.pi-hole.net/main/basic-install/)):

   ```bash
   curl -sSL https://install.pi-hole.net | bash
   ```

   Pick the Pi's LAN interface/IP, choose an upstream DNS, and keep **Allow only local requests** (never **Permit all origins**).
3. In your router's LAN DHCP settings, set the DNS server to `<PI_LAN_IP>` and renew client leases. Leave the router's DHCP enabled and keep Pi-hole's DHCP server off.
4. Add local hostnames under **Local DNS → DNS Records** (e.g., `nas.home.arpa` → `192.168.1.20` using a reserved IP; prefer `.home.arpa` over Avahi's `.local` mDNS).

Admin UI: `http://<PI_LAN_IP>/admin`. Never expose port 53 or `/admin` to the public internet. (Devices using DoH/hard-coded DNS may bypass router-assigned DNS.)

## Optional: Pi-hole over WireGuard

The Pi initiates an outbound tunnel to the Lightsail relay (no home port forwarding). Subnet plan (`10.8.0.0/24` — confirm no LAN overlap):

| Node | Interface `Address` | Relay peer `AllowedIPs` | Node's relay peer `AllowedIPs` |
| --- | --- | --- | --- |
| Lightsail relay | `10.8.0.1/24` | — | — |
| Home Pi | `10.8.0.2/24` | `10.8.0.2/32` | `10.8.0.0/24` |
| Remote client | `10.8.0.3/32` | `10.8.0.3/32` | `10.8.0.0/24` |

### 1. Pi WireGuard Setup

```bash
sudo apt update && sudo apt full-upgrade -y && sudo apt install -y wireguard
sudo install -d -m 700 /etc/wireguard
sudo sh -c 'umask 077; wg genkey > /etc/wireguard/pi.key'
sudo sh -c 'wg pubkey < /etc/wireguard/pi.key > /etc/wireguard/pi.pub'
sudo cat /etc/wireguard/pi.pub
```

- **On the relay** (via SSM or CloudShell): append the Pi peer from [`configs/relay-peers.conf.example`](./configs/relay-peers.conf.example) to `/etc/wireguard/wg0.conf` (keeping `[Interface]` intact), then run `sudo systemctl restart wg-quick@wg0`. Grab the relay pubkey with `sudo cat /etc/wireguard/server_public.key`.
- **On the Pi:** create `/etc/wireguard/wg0.conf` from [`configs/pi-wg0.conf.example`](./configs/pi-wg0.conf.example) using `/etc/wireguard/pi.key`, the relay pubkey, and `Endpoint = <domain>:51820` (Route 53 `A` record → `RelayStaticIp`), then start it:

  ```bash
  sudo chmod 600 /etc/wireguard/wg0.conf
  sudo systemctl enable --now wg-quick@wg0
  sudo wg show && ping -c 3 10.8.0.1
  ```

Remote VPN clients can also reach Pi-hole's admin UI at `http://10.8.0.2/admin`.

### 2. Remote Clients

Generate a unique key pair per device (`umask 077; wg genkey > client.key; wg pubkey < client.key > client.pub` — never share private keys).

- Configure the client from [`configs/remote-client-wg0.conf.example`](./configs/remote-client-wg0.conf.example) with `Endpoint = <domain>:51820`, `DNS = 10.8.0.2`, and `AllowedIPs = 10.8.0.0/24` (split-tunnel VPN traffic only; add `PersistentKeepalive = 25` if behind NAT and needing inbound reachability).
- Add each client's pubkey and unique `/32` peer block to `/etc/wireguard/wg0.conf` on the relay and restart `wg-quick@wg0`.

### 3. Verify

From a remote client with the tunnel up:

```bash
wg show
nslookup example.com 10.8.0.2
```

Confirm the query appears in Pi-hole's log. If the tunnel connects but DNS fails, check:

1. Client has `DNS = 10.8.0.2` and `AllowedIPs = 10.8.0.0/24`.
2. Relay has separate `/32` peers for the Pi and each client; Pi's relay peer allows `10.8.0.0/24`.
3. Pi's `wg0` address is `10.8.0.2/24` and Pi-hole is set to **Allow only local requests**.
4. Lightsail allows UDP `51820` (and keeps TCP/UDP `53` closed).
