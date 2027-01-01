#!/usr/bin/env bash
# Report file systems that are running out of space or inodes.
# Usage: disk-guard.sh [percent]     (default: 85)
# Exit:  0 all fine   1 something is at or above the limit   64 bad usage
# Changes nothing. Run it from a systemd timer or cron and alert when it fails.
set -euo pipefail

limit=${1:-85}
[[ $limit =~ ^([0-9]{1,2}|100)$ ]] || { echo "Limit must be 0 to 100" >&2; exit 64; }

check() { # $1 label, $2 df option
  df "$2" -x tmpfs -x devtmpfs -x squashfs | awk -v limit="$limit" -v label="$1" '
    NR > 1 {
      use = $5; sub(/%/, "", use)
      if (use ~ /^[0-9]+$/ && use + 0 >= limit + 0) {
        mount = $6; for (i = 7; i <= NF; i++) mount = mount " " $i
        printf "%s %d%% used on %s\n", label, use, mount; bad = 1
      }
    }
    END { exit bad }'
}

status=0
check space -P || status=1
check inodes -Pi || status=1
exit "$status"
