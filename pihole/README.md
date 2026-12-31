# Raspberry Pi (Pi-hole & Syncthing)

Setup guide for the Raspberry Pi. See [../README.arch.md](../README.arch.md#devices-and-services) for services, ports, and WG IP, and [../README.security.md](../README.security.md) for firewall/SSH hardening.

## Pi-hole (LAN-Only)

1. Reserve a static LAN IP (`<PI_LAN_IP>`) in router DHCP.
2. Install Pi-hole (`curl -sSL https://install.pi-hole.net | bash`): select the LAN interface/IP, pick an upstream DNS, and keep **Allow only local requests** (never **Permit all origins**).
3. Point router LAN DHCP DNS to `<PI_LAN_IP>` and renew leases (keep router DHCP on, Pi-hole DHCP off).
4. Admin UI: `http://raspberrypi.local/admin`. *(Devices using DoH/hard-coded DNS bypass router DNS.)*

## Syncthing over WireGuard

1. Download the `pi` (`10.8.0.2`) `.conf` from `wg-easy` per [../wireguard-relay/README.md](../wireguard-relay/README.md#adding-a-wireguard-peer) to `/etc/wireguard/wg0.conf` (`chmod 600`), verify `Address = 10.8.0.2/32` (`/32`, not `/24`, so Pi-hole's `LOCAL` mode ignores `10.8.0.0/24`), `AllowedIPs = 10.8.0.0/24`, `PersistentKeepalive = 25`, and no `DNS =` line, then enable `wg-quick@wg0`.
2. Enforce `net.ipv4.ip_forward = 0` and `wg0` firewall/SSH rules per [../README.security.md](../README.security.md).
3. On remote Syncthing peers, set the Pi's address explicitly to `tcp://10.8.0.2:22000` or `quic://10.8.0.2:22000` (`21027/udp` local discovery does not cross routed WG tunnels).
