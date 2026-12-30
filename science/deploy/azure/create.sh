#!/usr/bin/env bash
# Makes an Azure VM that runs Lone Star Science with HTTPS. Run it in Azure Cloud Shell (Bash).
#   bash create.sh <site-name> [region]
# The site opens at https://<site-name>.<region>.cloudapp.azure.com
set -euo pipefail
NAME="${1:-}"; REGION="${2:-southcentralus}"
GROUP="${GROUP:-Sciencescope}"
export REPO="${REPO:-https://github.com/lmtjfoundation/video.git}" BRANCH="${BRANCH:-main}"
[[ "$NAME" =~ ^[a-z][a-z0-9-]{1,40}[a-z0-9]$ ]] || { echo "Give a site name: 3 or more small letters, numbers or dashes. Example: bash create.sh room12-science"; exit 1; }
RAW="$(sed -E 's#https://github.com/(.*)\.git#https://raw.githubusercontent.com/\1#' <<<"$REPO")/$BRANCH/science/deploy/azure"
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [[ -f "$HERE/setup.sh" ]]; then cp "$HERE/setup.sh" "$WORK/setup.sh"; else curl -fsSL "$RAW/setup.sh" -o "$WORK/setup.sh"; fi

# 2 processors and 4 GB of memory. Azure does not offer every size to every account, so the ARM version is the second choice.
if [[ -z "${SIZE:-}" ]]; then
  HAVE=" $(az vm list-skus -l "$REGION" --resource-type virtualMachines --size Standard_B2 --query '[].name' -o tsv | tr '\n' ' ') "
  for s in Standard_B2als_v2 Standard_B2pls_v2 Standard_B2s; do [[ "$HAVE" == *" $s "* ]] && SIZE=$s && break; done
  [[ -n "${SIZE:-}" ]] || { echo "Your Azure account is not offered a small server in $REGION. Try another region, such as westus2."; exit 1; }
fi
IMAGE=Ubuntu2404; [[ "$SIZE" =~ ^Standard_[A-Z]+[0-9]+p ]] && IMAGE=Canonical:ubuntu-24_04-lts:server-arm64:latest

echo "Subscription: $(az account show --query name -o tsv)"
echo "This makes a $SIZE VM in $REGION. Azure bills for it until you delete the group $GROUP."
read -r -p "Type yes to go on: " ok; [[ "$ok" == yes ]] || exit 1

az group create -n "$GROUP" -l "$REGION" -o none
# No SSH port is opened. Updates go through Azure's own Run Command, which needs your Azure sign-in.
az vm create -g "$GROUP" -n "$NAME" --image "$IMAGE" --size "$SIZE" --admin-username azureuser --generate-ssh-keys \
  --public-ip-sku Standard --public-ip-address-dns-name "$NAME" --nsg-rule NONE --storage-sku StandardSSD_LRS -o none
az vm open-port -g "$GROUP" -n "$NAME" --port 80,443 --priority 900 -o none

SITE="$(az vm show -d -g "$GROUP" -n "$NAME" --query fqdns -o tsv)"
{ echo '#!/bin/bash'; printf 'export SITE=%q REPO=%q BRANCH=%q\n' "$SITE" "$REPO" "$BRANCH"; tail -n +2 "$WORK/setup.sh"; } >"$WORK/run.sh"
echo "Installing. This takes a few minutes."
az vm run-command invoke -g "$GROUP" -n "$NAME" --command-id RunShellScript --scripts "@$WORK/run.sh" --query 'value[0].message' -o tsv
echo "Open https://$SITE"
