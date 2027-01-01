#!/usr/bin/env bash
# Record file hashes while a machine is healthy, and list differences later.
# Usage: file-integrity.sh baseline LIST PATH...
#        file-integrity.sh check    LIST PATH...     (use the same paths)
# Exit:  0 no differences   1 differences found   64 bad usage
# Keep LIST on another machine: an intruder with root could edit it here.
set -euo pipefail
umask 077

usage() { sed -n '3,4p' "$0" | cut -c3- >&2; exit 64; }
[[ $# -ge 3 ]] || usage
mode=$1 list=$2
shift 2

hashes() { find "$@" -xdev -type f -print0 | sort -z | xargs -0 -r sha256sum --; }

case $mode in
  baseline)
    [[ ! -e $list ]] || { echo "$list already exists; move it away first" >&2; exit 64; }
    now=$(hashes "$@")
    printf '%s\n' "$now" > "$list"
    echo "Recorded $(wc -l < "$list") files in $list"
    ;;
  check)
    [[ -r $list ]] || { echo "Cannot read $list" >&2; exit 64; }
    now=$(mktemp)
    trap 'rm -f "$now"' EXIT
    hashes "$@" > "$now"
    # Each line is 64 characters of hash, two spaces, then the path.
    awk '
      { path = substr($0, 67) }
      FILENAME == ARGV[1] { old[path] = $1; next }
      !(path in old)      { print "ADDED   " path; bad = 1; next }
      old[path] != $1     { print "CHANGED " path; bad = 1 }
      { delete old[path] }
      END { for (path in old) { print "REMOVED " path; bad = 1 } exit bad }' "$list" "$now"
    ;;
  *) usage ;;
esac
