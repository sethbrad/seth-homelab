# Pi-hole on the Home Raspberry Pi

For LAN-only ad blocking and local DNS names, **Pi-hole does not need
WireGuard**. Install Pi-hole on the Pi and configure your router to hand out
Pi-hole as the DNS server. The WireGuard sections below are optional; use
them only if you also want remote VPN clients to access Pi-hole.

## LAN-only setup (no WireGuard required)

1. Give the Pi a stable home-network IP. Prefer a DHCP reservation in the
   router, using the Pi's Ethernet or Wi-Fi MAC address. The example name
   `<PI_LAN_IP>` below means this address, not a WireGuard address.
2. Install Pi-hole by following the [official installation guide](https://docs.pi-hole.net/main/basic-install/):

   ```bash
   curl -sSL https://install.pi-hole.net | bash
   ```

   Select the Pi's home-network interface and reserved IP, choose an upstream
   DNS provider, and keep the default **Allow only local requests** behavior.
   Do not select **Permit all origins**, which can expose an open DNS resolver.
3. In the router's DHCP/LAN settings, set the DNS server distributed to
   clients to `<PI_LAN_IP>`. Renew client DHCP leases or reconnect devices so
   they receive the new DNS setting. Leave the router's DHCP server enabled.
   The warning here is only not to enable Pi-hole's optional **DHCP server**
   at the same time: two DHCP servers assigning addresses can conflict.
   Having the router provide Pi-hole as DNS is expected and is not a conflict.
4. To give another machine a normal DNS name, add its stable LAN IP and name
   under Pi-hole **Local DNS → DNS Records** (for example,
   `nas.home.arpa` → `192.168.1.20`). Reserve that machine's IP in the router
   or configure it statically outside the DHCP pool.

Avahi's `.local` names use multicast DNS (mDNS); they are a separate naming
system from ordinary DNS. A Pi-hole Local DNS record provides a regular DNS
name that devices using Pi-hole can resolve, but it does not create or
replace an Avahi `.local` record. Prefer a private name such as
`nas.home.arpa` for the Pi-hole record.

The Pi-hole web interface is available on the home network at
`http://<PI_LAN_IP>/admin`. Do not expose DNS port 53 or the web interface to
the public internet. Some devices and apps use their own encrypted DNS or
hard-coded resolvers and may bypass the DNS server provided by the router.

## Optional: make Pi-hole available over WireGuard

Only follow this section if remote devices should also use Pi-hole. The Pi
initiates a tunnel to the existing Lightsail relay, so no home-router port
forwarding is required. The LAN-only setup above works without any of this
WireGuard configuration.

The examples use the existing WireGuard subnet and assign:

| Device | WireGuard address |
| --- | --- |
| Lightsail relay | `10.8.0.1` |
| Home Pi | `10.8.0.2` |
| Remote client | `10.8.0.3` |

Use different addresses if needed, but keep them unique, in the same VPN
subnet, and consistent across every `Address` and `AllowedIPs` setting. Check
that `10.8.0.0/24` does not conflict with the home or remote LAN subnet.

CIDR suffixes mean address range: `/32` is one IPv4 address, while `/24`
covers the `10.8.0.x` VPN subnet. In `[Interface]`, `Address` assigns that
device its VPN address (`10.8.0.3/32` for a remote client; the Pi example
uses `10.8.0.2/24`). A client's relay peer can use
`AllowedIPs = 10.8.0.0/24` to route VPN-subnet traffic through the relay. On
the relay, keep each peer's `AllowedIPs` to that peer's unique `/32`; don't
give every peer the whole `/24`.

### 1. Prepare the Pi for WireGuard

Install Raspberry Pi OS or another supported Debian-based OS. Keep the Pi on
and connected to the home network. In the home router, create a DHCP
reservation for the Pi's Ethernet/Wi-Fi MAC address so its home-network IP
does not change. This LAN address is separate from its WireGuard address.

Update the Pi and install WireGuard:

```bash
sudo apt update
sudo apt full-upgrade -y
sudo apt install -y wireguard
sudo install -d -m 700 /etc/wireguard
```

Generate a unique key pair on the Pi. Keep `pi.key` private; only copy the
public key to the relay:

```bash
sudo sh -c 'umask 077; wg genkey > /etc/wireguard/pi.key'
sudo sh -c 'wg pubkey < /etc/wireguard/pi.key > /etc/wireguard/pi.pub'
sudo cat /etc/wireguard/pi.pub
```

Add the Pi's public key to the relay using the peer entries in
[`configs/relay-peers.conf.example`](./configs/relay-peers.conf.example).
Connect to the relay using the Lightsail console's **Connect using SSH**
button, then edit `/etc/wireguard/wg0.conf`. Preserve the existing `[Interface]`
section and its private key/firewall hooks. Add the peer entry and restart:

```bash
sudo systemctl restart wg-quick@wg0
```

Create `/etc/wireguard/wg0.conf` on the Pi using
[`configs/pi-wg0.conf.example`](./configs/pi-wg0.conf.example). Replace both
key placeholders and the endpoint with real values:

- The Pi private key is in `/etc/wireguard/pi.key`.
- Get the relay public key on Lightsail with
  `sudo cat /etc/wireguard/server_public.key`.
- The endpoint is the static IP from CDK's `WireGuardEndpoint` output,
  followed by `:51820`.

Secure the config and start the tunnel:

```bash
sudo chmod 600 /etc/wireguard/wg0.conf
sudo systemctl enable --now wg-quick@wg0
sudo wg show
ping -c 3 10.8.0.1
```

The relay's peer entry for the Pi must use `AllowedIPs = 10.8.0.2/32`. The
Pi's relay peer uses `AllowedIPs = 10.8.0.0/24` so traffic to remote VPN
clients is routed back through the tunnel.

The Pi-hole installation is described in the LAN-only section above. With
WireGuard enabled, the web interface is also reachable by remote VPN clients
at `http://10.8.0.2/admin`.

### 2. Configure each remote client

Generate a separate key pair on each client/device and add that device's
public key to the relay as another peer, assigning a unique VPN address
(for example, `10.8.0.3/32`). Never reuse a private key across devices.
On a Linux client with WireGuard installed, a key pair can be generated with:

```bash
umask 077
wg genkey > client.key
wg pubkey < client.key > client.pub
```

Keep `client.key` on that device and provide only `client.pub` to the relay
administrator.

Use [`configs/remote-client-wg0.conf.example`](./configs/remote-client-wg0.conf.example)
as a template. Set `DNS = 10.8.0.2`. The example's
`AllowedIPs = 10.8.0.0/24` routes only VPN-subnet traffic through Lightsail;
ordinary internet traffic continues to use the client's normal connection.
Set `PersistentKeepalive = 25` on a client if it is behind NAT and should
remain reachable while idle; it is optional for clients that only initiate
their own traffic.

On the relay, add a peer entry for each remote client with that client's
public key and unique `/32`, such as `AllowedIPs = 10.8.0.3/32`. Keep the
remote client's interface address as its own `/32`; its relay peer's
`AllowedIPs = 10.8.0.0/24` routes traffic to any VPN peer through the relay.
On the Pi, the relay peer's `/24` likewise allows replies to those clients.

### 3. Verify DNS and connectivity

On the remote client, bring up its WireGuard tunnel and check the handshake.
Then query Pi-hole directly:

```bash
wg show
nslookup example.com 10.8.0.2
```

Check Pi-hole's query log/dashboard for the request. The remote client's
WireGuard app should also show `10.8.0.2` as its DNS server. DNS queries go
inside the encrypted WireGuard tunnel; the relay does not need a public DNS
port open.

If the tunnel connects but DNS fails, verify that:

1. The remote client's `AllowedIPs` contains `10.8.0.0/24` and its `DNS` is
   `10.8.0.2`.
2. The relay has separate peers for the Pi and remote client, with unique
   `/32` addresses.
3. The Pi's relay peer allows `10.8.0.0/24`.
4. Pi-hole is running and set to **Allow only local requests**, and the Pi's
   WireGuard interface address is `10.8.0.2/24`.
5. The Lightsail firewall allows UDP 51820 (WireGuard). Do not expose UDP/TCP
   53 to the public internet.
