#!/bin/bash
# Runs on the VM as root. Safe to run again: it updates the app and keeps all student data.
# SITE   the site's names, separated by spaces. Left out, the names already set are kept.
set -euo pipefail
REPO="${REPO:-https://github.com/lmtjfoundation/video.git}"
NODE=22.24.0
case "$(uname -m)" in
  aarch64) ARCH=arm64 NODE_SHA=2c80687029b236cb3db838be270e061391b6cee0bf32ac9aa303a3f15c405152 ;;
  *) ARCH=x64 NODE_SHA=d97f6cf3dcda8aac8401ffc168b0e6b6debb387a10816752e40e4bc88de33fa2 ;;
esac
mkdir -p /etc/science
[[ -n "${SITE:-}" ]] && echo "$SITE" >/etc/science/site
[[ -n "${BRANCH:-}" ]] && echo "$BRANCH" >/etc/science/branch
SITE="$(cat /etc/science/site)"; BRANCH="$(cat /etc/science/branch)"
for s in $SITE; do [[ "$s" =~ ^[A-Za-z0-9.-]+$ ]] || { echo "Not a site name: $s"; exit 1; }; done

export DEBIAN_FRONTEND=noninteractive
apt-get -o DPkg::Lock::Timeout=300 update -qq
apt-get -o DPkg::Lock::Timeout=300 install -y -qq caddy git curl xz-utils unattended-upgrades >/dev/null

if [[ "$(/opt/node/bin/node -v 2>/dev/null)" != "v$NODE" ]]; then
  curl -fsSL "https://nodejs.org/dist/v$NODE/node-v$NODE-linux-$ARCH.tar.xz" -o /tmp/node.tar.xz
  echo "$NODE_SHA  /tmp/node.tar.xz" | sha256sum -c --quiet
  rm -rf /opt/node; mkdir /opt/node; tar -xJf /tmp/node.tar.xz -C /opt/node --strip-components=1; rm /tmp/node.tar.xz
fi

# Only the science folder is downloaded: the rest of the repository is large.
if [[ ! -d /opt/science/.git ]]; then git clone -q --depth 1 --filter=blob:none --sparse -b "$BRANCH" "$REPO" /opt/science; git -C /opt/science sparse-checkout set science
else git -C /opt/science fetch -q --depth 1 origin "$BRANCH"; git -C /opt/science checkout -q --detach FETCH_HEAD; fi

id science >/dev/null 2>&1 || useradd --system --home-dir /var/lib/science --shell /usr/sbin/nologin science
unit() { cat >"/etc/systemd/system/$1"; }
SAFE='User=science
StateDirectory=science
StateDirectoryMode=0700
UMask=0077
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
Environment=DATA_DIR=/var/lib/science
WorkingDirectory=/opt/science/science'
unit science.service <<U
[Unit]
Description=Lone Star Science
After=network.target
[Service]
$SAFE
Environment=HOST=127.0.0.1 PORT=3000 TRUST_PROXY=1
ExecStart=/opt/node/bin/node --disable-warning=ExperimentalWarning server/index.js
Restart=always
[Install]
WantedBy=multi-user.target
U
unit science-backup.service <<U
[Unit]
Description=Copy the Lone Star Science database
[Service]
Type=oneshot
$SAFE
ExecStart=/opt/node/bin/node --disable-warning=ExperimentalWarning server/backup.js
U
unit science-backup.timer <<U
[Unit]
Description=Nightly copy of the Lone Star Science database
[Timer]
OnCalendar=*-*-* 08:15:00 UTC
Persistent=true
[Install]
WantedBy=timers.target
U
cat >/etc/caddy/Caddyfile <<C
${SITE// /, } {
	encode gzip
	header Strict-Transport-Security "max-age=31536000"
	reverse_proxy 127.0.0.1:3000
}
C
systemctl daemon-reload
systemctl enable -q --now science-backup.timer
systemctl enable -q science caddy
systemctl restart science
systemctl reload-or-restart caddy

for _ in $(seq 60); do curl -fsS "https://${SITE%% *}/api/me" >/dev/null 2>&1 && up=1 && break; sleep 2; done
if [[ -n "${up:-}" ]]; then echo "The site is up: https://${SITE%% *}"; else echo "The site did not answer over HTTPS yet."; systemctl --no-pager -n 8 status science caddy || true; fi
echo "Teacher setup code: $(cat /var/lib/science/setup-code.txt)"
