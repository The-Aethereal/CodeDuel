#!/usr/bin/env bash
# For a cloud server without a domain of its own. Its free name, such as 203-0-113-7.sslip.io, contains
# its public address, and most clouds hand out a new address after every stop and start. This compares
# the two and, when they differ, moves the site to the new name. Hosts with a real domain are left alone.
#   ./follow-address.sh             check once
#   ./follow-address.sh --install   check shortly after every boot and then once a minute
set -euo pipefail
cd "$(dirname "$0")"

if [[ "${1:-}" == --install ]]; then
  sudo tee /etc/systemd/system/codeduel-address.service > /dev/null <<UNIT
[Unit]
Description=Move CodeDuel to the current public address
After=docker.service network-online.target
Wants=network-online.target
[Service]
Type=oneshot
User=$USER
ExecStart=$PWD/follow-address.sh
UNIT
  sudo tee /etc/systemd/system/codeduel-address.timer > /dev/null <<UNIT
[Timer]
OnBootSec=5s
OnUnitActiveSec=60s
AccuracySec=5s
[Install]
WantedBy=timers.target
UNIT
  sudo systemctl daemon-reload
  sudo systemctl enable -q --now codeduel-address.timer
  echo "Installed. History: journalctl -u codeduel-address"
  exit
fi

current=$(sed -n 's/^SITE_ADDRESS=//p' .env)
[[ $current == *.sslip.io ]] || exit 0
meta=http://169.254.169.254/latest
token=$(curl -sf -m 3 -X PUT "$meta/api/token" -H 'X-aws-ec2-metadata-token-ttl-seconds: 60')
ip=$(curl -sf -m 3 -H "X-aws-ec2-metadata-token: $token" "$meta/meta-data/public-ipv4")
[[ $ip =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] || { echo "No public address yet" >&2; exit 1; }
wanted=${ip//./-}.sslip.io
[[ $current == "$wanted" ]] && exit 0

echo "Moving from $current to $wanted"
sed -i -e "s|^SITE_ADDRESS=.*|SITE_ADDRESS=$wanted|" -e "s|^SITE_URL=.*|SITE_URL=https://$wanted|" .env
docker compose --env-file .env up -d --wait
