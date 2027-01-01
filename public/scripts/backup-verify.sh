#!/usr/bin/env bash
# Archive a folder, prove the archive restores correctly, then remove old archives.
# Usage: backup-verify.sh SOURCE_DIR BACKUP_DIR [KEEP]     (default: keep 14)
# Exit:  0 verified backup written   other: failed, older backups untouched
# For a database, back up a dump or snapshot: live files change while being copied.
set -euo pipefail
umask 077

die() { echo "backup-verify: $*" >&2; exit 1; }

[[ $# -ge 2 ]] || die "usage: backup-verify.sh SOURCE_DIR BACKUP_DIR [KEEP]"
[[ -d $1 ]] || die "no such folder: $1"
[[ -d $2 ]] || die "no such folder: $2 (is the backup disk mounted?)"
keep=${3:-14}
[[ $keep =~ ^[1-9][0-9]*$ ]] || die "KEEP must be a whole number above 0"

src=$(realpath -- "$1")
dest=$(realpath -- "$2")
[[ $src != / ]] || die "refusing to archive /"
[[ $dest/ != "$src"/* ]] || die "the backup folder must not be inside the source"

exec 9> "$dest/.lock"
flock -n 9 || die "another backup is running"

base=$(basename -- "$src")
name="$base-$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
partial="$dest/.$name.partial"
work=$(mktemp -d)
trap 'rm -rf "$work" "$partial"' EXIT
[[ ! -e $dest/$name ]] || die "$name already exists"

tar -C "$(dirname -- "$src")" -czf "$partial" -- "$base"
tar -C "$work" -xzf "$partial"
diff -r --no-dereference -- "$src" "$work/$base" || die "restored copy differs, backup rejected"

mv -- "$partial" "$dest/$name"
(cd "$dest" && sha256sum -- "$name" > "$name.sha256")
echo "OK $dest/$name"

# Only now is it safe to drop old ones. The names sort by date.
archives=("$dest/$base"-[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]T[0-9][0-9][0-9][0-9][0-9][0-9]Z.tar.gz)
for (( i = 0; i < ${#archives[@]} - keep; i++ )); do
  rm -f -- "${archives[i]}" "${archives[i]}.sha256"
done
