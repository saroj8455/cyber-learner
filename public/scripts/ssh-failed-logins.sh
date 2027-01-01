#!/usr/bin/env bash
# Count failed SSH password logins per address and flag any that also succeeded.
# Usage: ssh-failed-logins.sh [threshold] [logfile]     (default: 20, last 24 h of the journal)
# Exit:  0 quiet   1 noisy address found   2 a noisy address also logged in   64 bad usage
# Changes nothing. Run as root, or as a user who may read the journal.
set -euo pipefail

threshold=${1:-20}
file=${2:-}
[[ $threshold =~ ^[1-9][0-9]*$ ]] || { echo "Threshold must be a whole number above 0" >&2; exit 64; }

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

if [[ -n $file ]]; then
  cat -- "$file" > "$tmp/log"
else
  journalctl -u ssh -u sshd --since '24 hours ago' --no-pager -o cat > "$tmp/log"
fi

# The user name is chosen by the attacker, so take the address from the END of the line.
sed -nE 's/.*Failed password for .* from ([0-9a-fA-F:.]+) port [0-9]+ ssh2$/\1/p' "$tmp/log" |
  sort | uniq -c | sort -rn > "$tmp/failed"
sed -nE 's/.*Accepted [a-z/-]+ for [^ ]+ from ([0-9a-fA-F:.]+) port [0-9]+ ssh2.*/\1/p' "$tmp/log" |
  sort -u > "$tmp/accepted"

status=0
while read -r count ip; do
  (( count >= threshold )) || break
  note=
  (( status == 2 )) || status=1
  if grep -qxF -- "$ip" "$tmp/accepted"; then note='  ** ALSO LOGGED IN **'; status=2; fi
  printf '%5d failed  %s%s\n' "$count" "$ip" "$note"
done < "$tmp/failed"

exit "$status"
