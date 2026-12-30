#!/usr/bin/env bash
# Updates the site to the newest version, or changes its web address. Run it in Azure Cloud Shell (Bash).
#   bash update.sh <site-name>                      update the app
#   bash update.sh <site-name> science.example.org  also use your own domain (point its DNS at the VM first)
set -euo pipefail
NAME="${1:?Give the site name you used with create.sh}"; DOMAIN="${2:-}"; GROUP="${GROUP:-Sciencescope}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
SITE=""
if [[ -n "$DOMAIN" ]]; then
  AZ="$(az vm show -d -g "$GROUP" -n "$NAME" --query fqdns -o tsv)"; IP="$(az vm show -d -g "$GROUP" -n "$NAME" --query publicIps -o tsv)"
  getent ahostsv4 "$DOMAIN" | grep -q "^$IP " || { echo "$DOMAIN does not point at this VM yet. At your domain company, add an A record for $DOMAIN with the value $IP, wait for it to spread, and run this again."; exit 1; }
  SITE="$DOMAIN $AZ"
fi
{ echo '#!/bin/bash'; printf 'export SITE=%q BRANCH=%q\n' "$SITE" "${BRANCH:-}"; tail -n +2 "$HERE/setup.sh"; } >"$WORK/run.sh"
az vm run-command invoke -g "$GROUP" -n "$NAME" --command-id RunShellScript --scripts "@$WORK/run.sh" --query 'value[0].message' -o tsv
