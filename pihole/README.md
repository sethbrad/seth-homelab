# Raspberry Pi (Pi-hole & Syncthing)

Pi-hole runs **LAN-only** for home ad blocking and local DNS; WireGuard on the
Pi (`10.8.0.2/32`) is used strictly for **Syncthing** and **key-only SSH**.

## Pi-hole (LAN-Only)

1. Reserve a static LAN IP (`<PI_LAN_IP>`) for the Pi in your router's DHCP settings.
2. Install Pi-hole ([official docs](https://docs.pi-hole.net/main/basic-install/)):

   ```bash
   curl -sSL https://install.pi-hole.net | bash
   ```

   Pick the Pi's LAN interface/IP, choose an upstream DNS, and keep **Allow only local requests** (never **Permit all origins**).
3. In your router's LAN DHCP settings, set the DNS server to `<PI_LAN_IP>` and renew client leases. Leave the router's DHCP enabled and keep Pi-hole's DHCP server off.
4. LAN machines resolve via `.local` mDNS aliases (e.g., `raspberrypi.local`, `nas.local`, `sethpc.local`).

Admin UI: `http://raspberrypi.local/admin` (or `http://<PI_LAN_IP>/admin`). Keep port `53` and `/admin` closed on both WAN and `wg0`. (Devices using DoH/hard-coded DNS may bypass router-assigned DNS.)

## Syncthing over WireGuard (`10.8.0.2/32`)

1. Peer the Pi with the Lightsail relay using the generic steps in [../wireguard-relay/README.md](../wireguard-relay/README.md#adding-a-new-wireguard-peer) with `Address = 10.8.0.2/32` (use `/32`, not `/24`, so Pi-hole's `LOCAL` mode ignores `10.8.0.0/24`).
2. Keep `net.ipv4.ip_forward = 0` and optionally restrict inbound `wg0` firewall rules to Syncthing (`22000` TCP/UDP) and key-only SSH (`22`) per [../README.security.md](../README.security.md).
3. On remote Syncthing peers, set the Pi's device address explicitly to `tcp://10.8.0.2:22000` or `quic://10.8.0.2:22000` (Syncthing's `21027/udp` local discovery does not cross routed WireGuard tunnels).
