#!/usr/bin/env bash
# Runs the downloadable scripts for real, inside a throwaway Debian container:
#   npm run test:scripts
set -uo pipefail
[[ -f /.dockerenv ]] || { echo "Run this only inside a container: it edits system files" >&2; exit 1; }
s=/repo/public/scripts fails=0
cd "$(mktemp -d)" || exit 1

expect() { # name, wanted exit code, wanted text, command...
  local name=$1 code=$2 text=$3 out got; shift 3
  out=$("$@" 2>&1); got=$?
  if [[ $got -eq $code && $out == *"$text"* ]]; then echo "ok   $name"
  else echo "FAIL $name: exit $got, wanted $code and '$text'"; echo "$out"; fails=$((fails + 1)); fi
}

# --- ssh-failed-logins
for _ in {1..25}; do echo 'Failed password for root from 203.0.113.77 port 4000 ssh2'; done > log
for _ in {1..22}; do echo 'Jan  2 03:00:00 web sshd[9]: Failed password for invalid user x from 10.0.0.1 port 1 ssh2 from 198.51.100.23 port 4000 ssh2'; done >> log
expect 'ssh: noisy' 1 '25 failed  203.0.113.77' bash $s/ssh-failed-logins.sh 20 log
expect 'ssh: forged user name ignored' 1 '22 failed  198.51.100.23' bash $s/ssh-failed-logins.sh 20 log
echo 'Accepted password for backup from 203.0.113.77 port 41810 ssh2' >> log
expect 'ssh: success after failures' 2 'ALSO LOGGED IN' bash $s/ssh-failed-logins.sh 20 log
expect 'ssh: quiet' 0 '' bash $s/ssh-failed-logins.sh 500 log
: > empty; expect 'ssh: empty log' 0 '' bash $s/ssh-failed-logins.sh 20 empty
expect 'ssh: bad threshold' 64 'whole number' bash $s/ssh-failed-logins.sh abc

# --- disk-guard
expect 'disk: limit 0 reports' 1 'used on /' bash $s/disk-guard.sh 0
mkdir fake; printf '#!/bin/sh\necho head\necho "/dev/sdb1 50 46 4 91%% /var/my data"\n' > fake/df; chmod +x fake/df
expect 'disk: full' 1 'space 91% used on /var/my data' env PATH="$PWD/fake:$PATH" bash $s/disk-guard.sh 85
expect 'disk: fine' 0 '' env PATH="$PWD/fake:$PATH" bash $s/disk-guard.sh 95

# --- backup-verify
mkdir -p 'my files/sub' store; echo hello > 'my files/sub/a b.txt'; ln -s missing 'my files/link'
expect 'backup: works with spaces and links' 0 'OK ' bash $s/backup-verify.sh 'my files' store 2
touch "store/my files-20200101T000000Z.tar.gz" "store/my files-20210101T000000Z.tar.gz" "store/my files-old-20200101T000000Z.tar.gz"
sleep 1; expect 'backup: second run' 0 'OK ' bash $s/backup-verify.sh 'my files' store 2
expect 'backup: keeps 2, leaves other names' 0 '3' bash -c 'ls store/*.tar.gz | wc -l'
expect 'backup: checksums hold' 0 'OK' bash -c 'cd store && sha256sum -c *.sha256'
expect 'backup: missing disk' 1 'mounted' bash $s/backup-verify.sh 'my files' nowhere
expect 'backup: folder inside source' 1 'inside' bash -c "mkdir 'my files/b'; bash $s/backup-verify.sh 'my files' 'my files/b'"
expect 'backup: lock' 1 'another backup' flock store/.lock bash $s/backup-verify.sh 'my files' store
mkdir bin; printf '#!/bin/sh\nexit 1\n' > bin/diff; chmod +x bin/diff; before=$(ls -A store)
sleep 1 # archive names have one-second precision
expect 'backup: bad restore rejected' 1 'rejected' env PATH="$PWD/bin:$PATH" bash $s/backup-verify.sh 'my files' store 1
expect 'backup: failure leaves store alone' 0 "$before" ls -A store

# --- file-integrity
mkdir tree; echo 1 > tree/a; echo 2 > 'tree/b c'; echo 3 > tree/d
expect 'integrity: baseline' 0 'Recorded 3' bash $s/file-integrity.sh baseline sums tree
expect 'integrity: unchanged' 0 '' bash $s/file-integrity.sh check sums tree
expect 'integrity: no overwrite' 64 'already exists' bash $s/file-integrity.sh baseline sums tree
echo x >> 'tree/b c'; rm tree/a; echo 4 > tree/e
expect 'integrity: changed' 1 'CHANGED tree/b c' bash $s/file-integrity.sh check sums tree
expect 'integrity: removed' 1 'REMOVED tree/a' bash $s/file-integrity.sh check sums tree
expect 'integrity: added' 1 'ADDED   tree/e' bash $s/file-integrity.sh check sums tree

# --- audit-host
expect 'audit: clean machine' 0 '0 warning(s)' bash $s/audit-host.sh
mkdir -p /opt/report /etc/sudoers.d; touch /opt/report/run.sh; chmod 777 /opt/report/run.sh
cp /bin/true /usr/local/bin/tool; chmod 4755 /usr/local/bin/tool
echo 'evil::0:0::/root:/bin/sh' >> /etc/passwd; echo 'evil::19000:0:99999:7:::' >> /etc/shadow
echo 'deploy ALL=(root) NOPASSWD: ALL' > /etc/sudoers.d/deploy
for want in 'everyone: /opt/report/run.sh' 'package: /usr/local/bin/tool' 'UID 0: evil' 'empty password: evil' 'without a password: deploy' '5 warning(s)'; do
  expect "audit: finds $want" 1 "$want" bash $s/audit-host.sh
done

echo "$fails failure(s)"; (( fails == 0 ))
