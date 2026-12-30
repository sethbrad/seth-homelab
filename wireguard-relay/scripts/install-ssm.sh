#!/bin/bash
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

if [ "$(id -u)" -ne 0 ] || [ "$#" -lt 2 ]; then
  echo "Usage: sudo bash $0 <ACTIVATION_ID> <ACTIVATION_CODE> [REGION]" >&2
  exit 1
fi

ACTIVATION_ID="$1"
ACTIVATION_CODE="$2"
REGION="${3:-us-east-1}"
ARCH="$(dpkg --print-architecture)"

case "$ARCH" in
  amd64|arm64) ;;
  *)
    echo "Unsupported architecture: ${ARCH}" >&2
    exit 1
    ;;
esac

if ! command -v curl >/dev/null 2>&1; then
  apt-get update
  apt-get install -y curl
fi

tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT

deb_path="${tmp_dir}/amazon-ssm-agent.deb"
curl -fsSL "https://s3.${REGION}.amazonaws.com/amazon-ssm-${REGION}/latest/debian_${ARCH}/amazon-ssm-agent.deb" \
  -o "$deb_path"
apt-get install -y "$deb_path"

systemctl stop amazon-ssm-agent || true
amazon-ssm-agent -register -id "$ACTIVATION_ID" -code "$ACTIVATION_CODE" -region "$REGION" -y
systemctl enable --now amazon-ssm-agent
echo "SSM Agent active: $(systemctl is-active amazon-ssm-agent)"
