#!/bin/bash
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Please run as root (e.g. sudo bash $0 [--force])" >&2
  exit 1
fi

REPO_DIR="${HOMELAB_REPO_DIR:-/opt/seth-homelab}"
BRANCH="${HOMELAB_BRANCH:-master}"
RELAY_DIR="${REPO_DIR}/wireguard-relay"
FORCE=0
if [ "${1:-}" = "--force" ]; then FORCE=1; fi

if [ ! -d "${REPO_DIR}/.git" ]; then
  echo "Repo not found at ${REPO_DIR}. Run bootstrap.sh first." >&2
  exit 1
fi

exec 9>"/run/homelab-deploy.lock"
flock -n 9 || exit 0

git_repo() {
  git -c "safe.directory=${REPO_DIR}" -C "$REPO_DIR" "$@"
}

old_sha="$(git_repo rev-parse HEAD)"
git_repo fetch --quiet origin "$BRANCH"
new_sha="$(git_repo rev-parse "origin/${BRANCH}")"

if [ "$FORCE" -eq 0 ] && [ "$old_sha" = "$new_sha" ]; then
  exit 0
fi

if [ "$old_sha" != "$new_sha" ]; then
  echo "Updating ${REPO_DIR}: ${old_sha:0:7} -> ${new_sha:0:7}"
  git_repo reset --hard --quiet "origin/${BRANCH}"
fi

# Sync static status page (preserves /var/www/splash/status.json)
install -d -m 755 /var/www/splash
cp -r "${RELAY_DIR}/splash/." /var/www/splash/
chmod -R a+rX /var/www/splash

# Validate Caddyfile before replacing live config; reload only if changed
tmp_caddy="$(mktemp)"
trap 'rm -f "$tmp_caddy"' EXIT
cp "${RELAY_DIR}/Caddyfile" "$tmp_caddy"
caddy fmt --overwrite "$tmp_caddy"
if ! caddy validate --config "$tmp_caddy" --adapter caddyfile >/dev/null; then
  echo "ERROR: Caddyfile validation failed; keeping existing /etc/caddy/Caddyfile." >&2
  exit 1
fi

if [ ! -f /etc/caddy/Caddyfile ] || ! cmp -s "$tmp_caddy" /etc/caddy/Caddyfile; then
  install -m 644 "$tmp_caddy" /etc/caddy/Caddyfile
  if systemctl is-active --quiet caddy; then
    systemctl reload caddy
  else
    systemctl enable --now caddy
  fi
  echo "Applied /etc/caddy/Caddyfile and reloaded caddy."
fi

echo "Relay deployed at ${new_sha:0:7}."
