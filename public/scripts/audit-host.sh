#!/usr/bin/env bash
# Look for common mistakes that let an intruder gain power on a Linux VM.
# Usage: sudo audit-host.sh
# Exit:  0 nothing found   1 at least one warning   64 not run as root
# Changes nothing. A clean result is a good start, not proof that the machine is safe.
set -uo pipefail # no -e: one failed check must not hide the others

[[ $EUID -eq 0 ]] || { echo "Run as root, or some checks cannot see enough" >&2; exit 64; }
warnings=0
ok() { printf 'OK    %s\n' "$1"; }
report() { # $1 warning text, $2 all-clear text, standard input: one finding per line
  local line found=0
  while IFS= read -r line; do
    [[ -n $line ]] || continue
    printf 'WARN  %s: %s\n' "$1" "$line"
    found=1 warnings=$((warnings + 1))
  done
  (( found )) || ok "$2"
}

report 'extra account with UID 0' 'only root has UID 0' \
  < <(awk -F: '$3 == 0 && $1 != "root" { print $1 }' /etc/passwd)

report 'empty password' 'no accounts with an empty password' \
  < <(awk -F: '$2 == "" { print $1 }' /etc/shadow)

paths=()
for p in /etc /opt /srv /usr/local /root; do [[ -d $p ]] && paths+=("$p"); done
report 'writable by everyone' 'no world-writable files in system folders' \
  < <(find "${paths[@]}" -xdev \( -type f -o -type d ! -perm -1000 \) -perm -0002 -print 2>/dev/null)

# SUID programs that no package owns were put there by hand.
unowned_suid() {
  local f
  while IFS= read -r -d '' f; do
    if command -v dpkg >/dev/null; then
      dpkg -S "$f" >/dev/null 2>&1 || dpkg -S "${f#/usr}" >/dev/null 2>&1 || echo "$f"
    elif command -v rpm >/dev/null; then
      rpm -qf "$f" >/dev/null 2>&1 || echo "$f"
    else
      echo "$f (no package tool to compare with)"
    fi
  done < <(find / -xdev -type f -perm -4000 -print0 2>/dev/null)
}
report 'SUID program not from a package' 'every SUID program belongs to a package' < <(unowned_suid)

if [[ -d /etc/sudoers.d || -f /etc/sudoers ]]; then
  report 'sudo without a password' 'no password-free sudo rules' \
    < <(grep -rhE '^[^#]*NOPASSWD' /etc/sudoers /etc/sudoers.d 2>/dev/null)
fi

if command -v sshd >/dev/null && settings=$(sshd -T 2>/dev/null); then
  report 'SSH setting' 'SSH refuses passwords and direct root passwords' \
    < <(grep -E '^(permitrootlogin yes|passwordauthentication yes|permitemptypasswords yes)$' <<< "$settings")
else
  echo 'SKIP  SSH settings (no sshd, or its settings could not be read)'
fi

if [[ -f /run/reboot-required ]]; then
  report 'restart pending' '' <<< 'installed updates are not active yet'
else
  ok 'no restart is pending'
fi

echo "$warnings warning(s)"
(( warnings == 0 ))
