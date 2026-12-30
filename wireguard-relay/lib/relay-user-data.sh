#!/bin/bash
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

apt-get update
apt-get install -y git

if [ ! -d /opt/seth-homelab/.git ]; then
  git clone --branch master https://github.com/sethbrad/seth-homelab.git /opt/seth-homelab
fi

bash /opt/seth-homelab/wireguard-relay/scripts/bootstrap.sh
