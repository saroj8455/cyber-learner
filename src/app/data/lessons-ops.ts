// Hands-on lines: Linux, scripting, virtual machines, cloud, incident response.
// Same shape as lessons.ts, plus optional step fields:
//   code: shell text to show    out: example output    file: caption when `code` is a config file, not shell
//   script: name of a file in public/scripts    nocopy: true hides the Copy button on harmful examples
// Inside these template strings write \${ for a shell ${ and \\ for a backslash.

import { Track } from './model';

export const linux: Track = {
  id: 'linux', name: 'Linux Essentials', color: '#3f7d20',
  lessons: [
    {
      id: 'linux-permissions', level: 'Beginner', title: 'Who may touch this file?', blurb: 'Nine letters decide who can read, change or run every file on a server.',
      nodes: { owner: [120, 100, 'person', 'Owner: shop'], group: [120, 300, 'person', 'Group: ops'], file: [420, 200, 'doc', 'shop.env'], other: [700, 200, 'eye', 'Everyone else'] },
      links: [['owner', 'file'], ['group', 'file'], ['other', 'file']],
      steps: [
        { title: 'Read the nine letters', body: 'After the first character come three groups of three: owner, group, everyone else. Each can hold r (read), w (write) and x (run). Here the owner may write, the group may read, and others get nothing.', code: 'ls -l /srv/shop/shop.env', out: '-rw-r----- 1 shop ops 212 Mar  4 09:12 /srv/shop/shop.env', hot: ['file'], note: { owner: 'rw-', group: 'r--', other: '---' } },
        { title: 'The tempting shortcut', body: 'An app cannot read its file, someone is in a hurry, and chmod 777 makes the error vanish. It also lets every account and every hijacked service read the database password, or replace the file.', nocopy: true, code: 'chmod 777 shop.env    # do not do this', send: [['other', 'file', 'rewrite it', 'bad']], bad: ['file', 'other'] },
        { title: 'Fix the owner instead', body: 'Most permission errors are really ownership errors. Give the file to the right user and group, then grant the least that works. In 640, each digit adds up read = 4, write = 2, run = 1.', code: 'sudo chown shop:ops /srv/shop/shop.env\nsudo chmod 640 /srv/shop/shop.env', ok: ['owner', 'group', 'file'], send: [['owner', 'file', 'read, write', 'safe'], ['group', 'file', 'read', 'safe']] },
        { title: 'Sweep the server', body: 'On a server you inherited, look for files anyone can change. An empty result is what you want. Each hit needs a reason or a fix.', code: 'sudo find /etc /srv /opt /usr/local -xdev -type f -perm -0002 -ls', hot: ['other'], note: { file: 'writable by all?' } },
      ],
      quiz: ['What does chmod 640 allow?', 'Owner reads and writes, group reads, others nothing', 'Everyone reads, only the owner writes', 'Owner runs it, group writes, others read', '6 is 4 + 2 (read and write), 4 is read, and 0 is nothing.'],
    },
    {
      id: 'linux-sudo', level: 'Beginner', title: 'Root, sudo and you', blurb: 'One account can do anything. Use it rarely, briefly and on the record.',
      nodes: { dev: [110, 200, 'person', 'deploy'], sudo: [380, 200, 'shield', 'sudo'], root: [670, 110, 'key', 'root'], log: [670, 310, 'doc', 'Log'] },
      links: [['dev', 'sudo'], ['sudo', 'root'], ['sudo', 'log']],
      steps: [
        { title: 'The account without limits', body: 'Root ignores file permissions. A typo made as root, or a program hijacked while running as root, can reach the whole machine. So daily work belongs in a normal account.', code: 'id', out: 'uid=1001(deploy) gid=1001(deploy) groups=1001(deploy),27(sudo)', hot: ['root'] },
        { title: 'Borrow power for one command', body: 'sudo runs a single command as root and records who ran it. With shared root logins, the log can only say “root did it”.', code: 'sudo systemctl restart shop.service\nsudo journalctl -t sudo -n 5', send: [['dev', 'sudo', 'restart shop', 'plain'], ['sudo', 'root', 'allowed', 'safe'], ['sudo', 'log', 'deploy, 09:14', 'safe']], ok: ['sudo'] },
        { title: 'Grant one job, not everything', body: 'A deployment account needs to restart one service. This rule gives it exactly that. Always edit through visudo, which refuses a broken file that could lock you out.', file: '/etc/sudoers.d/deploy   (edit with: sudo visudo -f)', code: 'deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart shop.service', ok: ['dev', 'sudo'], note: { sudo: 'one command only' } },
        { title: 'Small rules with large holes', body: 'Allowing an editor, a pager or a scripting language through sudo is the same as giving away root, because each can start a shell. Review what every account can really do.', code: 'sudo -l -U deploy', out: 'User deploy may run the following commands on web-1:\n    (root) NOPASSWD: /usr/bin/systemctl restart shop.service', send: [['dev', 'sudo', 'sudo vim', 'bad'], ['sudo', 'root', 'full shell', 'bad']], bad: ['root'] },
      ],
      quiz: ['Why is “deploy may run vim with sudo” dangerous?', 'vim can start a shell, which would run as root', 'vim is too slow for production', 'sudo does not work with editors', 'Any program that can launch other programs passes its root power along.'],
    },
    {
      id: 'linux-ports', level: 'Beginner', title: 'What is this server listening to?', blurb: 'Every open port is a door. List them, then close those nobody needs.',
      nodes: { net: [110, 200, 'cloud', 'Internet'], web: [420, 90, 'server', 'nginx :443'], db: [420, 210, 'doc', 'Redis :6379'], old: [420, 330, 'bug', 'Old FTP :21'], app: [690, 200, 'box', 'Shop app'] },
      links: [['net', 'web'], ['net', 'db'], ['net', 'old'], ['web', 'app'], ['app', 'db']],
      steps: [
        { title: 'List the doors', body: 'ss shows which programs wait for connections. Run it on any server you take over. The list nearly always holds a surprise.', code: 'sudo ss -tlnp', out: 'State   Local Address:Port   Process\nLISTEN  0.0.0.0:443          nginx\nLISTEN  0.0.0.0:6379         redis-server\nLISTEN  0.0.0.0:21           vsftpd\nLISTEN  127.0.0.1:8080       node', hot: ['web', 'db', 'old'] },
        { title: 'Read the address', body: '127.0.0.1 means only this machine can connect. 0.0.0.0 or [::] means every network it is attached to. A Redis without a password on 0.0.0.0 is an open invitation.', send: [['net', 'db', 'read all keys', 'bad']], bad: ['db'], note: { db: '0.0.0.0' } },
        { title: 'Shut and narrow', body: 'Turn off what nobody uses. Bind internal services to localhost or a private address. Check first who still depends on them: in production, a surprise closure is an outage.', code: "sudo systemctl disable --now vsftpd\n# in /etc/redis/redis.conf set:  bind 127.0.0.1 ::1\nsudo systemctl restart redis-server\nsudo ss -tlnp", off: ['old'], ok: ['db'], send: [['app', 'db', 'local only', 'safe']] },
        { title: 'Check from outside', body: 'The server’s own view is half the truth; a cloud firewall may hide or expose more. Test from another machine, and only scan systems you are allowed to test.', code: 'nmap -Pn -p 21,443,6379 web-1.example.com', out: 'PORT     STATE    SERVICE\n21/tcp   closed   ftp\n443/tcp  open     https\n6379/tcp closed   redis', ok: ['web', 'db'], off: ['old'] },
      ],
      quiz: ['A database shows 0.0.0.0:5432 in ss. What does that mean?', 'It accepts connections on every network interface', 'It is switched off', 'Only this machine can reach it', '0.0.0.0 means all IPv4 addresses. A firewall may still block it, but do not rely on that alone.'],
    },
    {
      id: 'linux-logs', level: 'Beginner', title: 'Reading the diary', blurb: 'When something goes wrong, the logs usually knew first.',
      nodes: { ssh: [110, 100, 'key', 'SSH'], web: [110, 300, 'server', 'Web server'], jour: [400, 200, 'doc', 'Journal'], you: [690, 110, 'person', 'You'], far: [690, 310, 'lock', 'Log server'] },
      links: [['ssh', 'jour'], ['web', 'jour'], ['jour', 'you'], ['jour', 'far']],
      steps: [
        { title: 'One place to look', body: 'On most modern distributions, systemd collects messages in a journal. Filter by service and time instead of scrolling. The SSH service is called ssh on Debian and Ubuntu, sshd on Red Hat systems.', code: 'sudo journalctl -u ssh --since "1 hour ago"\nsudo journalctl -p err -b        # errors since the last boot\nsudo journalctl -u nginx -f      # follow live', send: [['ssh', 'jour', 'login failed', 'plain'], ['web', 'jour', 'error 500', 'plain']] },
        { title: 'Ask a sharper question', body: 'Logs answer questions, so start with one. Who logged in today, and how? Here one key login looks normal. The password login from an unknown address deserves a call.', code: 'sudo journalctl -u ssh --since today | grep "Accepted"', out: 'Accepted publickey for maya from 10.0.5.10 port 50122 ssh2\nAccepted password for backup from 203.0.113.77 port 41810 ssh2', send: [['jour', 'you', 'who is that?', 'bad']], hot: ['you'] },
        { title: 'Intruders edit diaries', body: 'Someone with root can erase local logs. Sending a copy to another machine, as it happens, keeps a version they cannot reach.', send: [['jour', 'far', 'live copy', 'safe']], ok: ['far'], bad: ['jour'] },
        { title: 'Make them useful', body: 'Keep clocks in sync so events line up across servers. Decide how long to keep logs. Never log passwords, tokens or card numbers, or the log becomes the next thing to steal.', code: 'timedatectl\njournalctl --disk-usage', ok: ['jour', 'far'], note: { jour: 'no secrets here' } },
      ],
      quiz: ['Why send logs to a separate server?', 'An intruder with root could erase the local copy', 'Local logs are always encrypted', 'It makes the web server faster', 'The remote copy survives even when the original machine cannot be trusted.'],
    },
  ],
};

export const scripting: Track = {
  id: 'scripting', name: 'Scripts on the Job', color: '#0369a1',
  lessons: [
    {
      id: 'script-safe', level: 'Intermediate', title: 'A script that fails safely', blurb: 'Scenario: a nightly clean-up job deletes far more than it should.',
      nodes: { cron: [110, 200, 'chip', 'Nightly job'], sh: [380, 200, 'term', 'clean.sh'], tmp: [670, 100, 'box', 'Old uploads'], all: [670, 310, 'server', 'Everything else'] },
      links: [['cron', 'sh'], ['sh', 'tmp'], ['sh', 'all']],
      steps: [
        { title: '02:00, and a missing variable', body: 'The script expects UPLOAD_DIR from a settings file. Tonight the file failed to load. Bash treats an unset variable as empty text, so the path becomes /* and the job starts eating the server.', nocopy: true, file: 'clean.sh (dangerous: never run this)', code: 'source /etc/shop/settings\nrm -rf $UPLOAD_DIR/*', send: [['cron', 'sh', 'run', 'plain'], ['sh', 'all', 'rm -rf /*', 'bad']], bad: ['sh', 'all'] },
        { title: 'Stop at the first problem', body: 'Strict mode makes Bash stop on most failed commands (-e), on unset variables (-u), and on failures inside a pipeline (pipefail). It is a seat belt, not an autopilot: -e is ignored inside an if test, for example.', code: '#!/usr/bin/env bash\nset -euo pipefail', send: [['cron', 'sh', 'run', 'plain']], ok: ['sh', 'all'], note: { sh: 'stops here' } },
        { title: 'Quote, check, then act', body: 'Quotes keep a name with spaces in one piece. The :? form stops with a message when a value is missing or empty. Delete only what matches a narrow rule, and use -print for a dry run first.', code: 'dir=\${UPLOAD_DIR:?UPLOAD_DIR is not set}\n[[ $dir == /srv/shop/uploads ]] || { echo "Unexpected path: $dir" >&2; exit 1; }\nfind "$dir" -xdev -type f -mtime +30 -print    # when happy, change to -delete', send: [['sh', 'tmp', '30+ days old', 'safe']], ok: ['tmp', 'all'] },
        { title: 'Clean up and get reviewed', body: 'mktemp makes a private temporary file nobody can guess. trap removes it even when the script fails. ShellCheck finds the missing quotes your eyes skip, so run it on every change.', code: 'tmp=$(mktemp)\ntrap \'rm -f "$tmp"\' EXIT\n\n# on your computer or in the build pipeline\nshellcheck clean.sh', ok: ['sh'], note: { sh: 'reviewed' } },
      ],
      quiz: ['What does set -u protect you from?', 'Using a variable that was never set', 'Running as the wrong user', 'Files with spaces in their names', 'An unset variable becomes an error instead of silent empty text. Spaces are handled by quoting.'],
    },
    {
      id: 'script-ssh', level: 'Intermediate', title: '3 a.m.: SSH under fire', blurb: 'Scenario: thousands of failed logins. Is it noise, or did one get in?',
      nodes: { bots: [110, 200, 'bug', 'Login bots'], ssh: [360, 200, 'server', 'web-1 SSH'], log: [600, 90, 'doc', 'Log'], you: [600, 310, 'person', 'On-call you'] },
      links: [['bots', 'ssh'], ['ssh', 'log'], ['log', 'you']],
      steps: [
        { title: 'The alert', body: 'Any SSH port on the internet is guessed at all day. Volume alone is not an emergency. First find out who is knocking, and how often.', code: 'sudo journalctl -u ssh --since "24 hours ago" -o cat |\n  sed -nE \'s/^Failed password for .* from ([0-9a-fA-F:.]+) port [0-9]+ ssh2$/\\1/p\' |\n  sort | uniq -c | sort -rn | head', out: '   4127 203.0.113.77\n    986 198.51.100.23\n      3 10.0.5.10', send: [['bots', 'ssh', 'root / 123456', 'bad'], ['ssh', 'log', 'failed x4127', 'plain']] },
        { title: 'The question that matters', body: 'Did any noisy address also succeed? This script compares both lists. Exit code 2 means yes, so a monitoring tool can wake a human for that case only.', code: 'sudo ./ssh-failed-logins.sh 20\necho "exit code: $?"', out: '4127 failed  203.0.113.77  ** ALSO LOGGED IN **\n 986 failed  198.51.100.23\nexit code: 2', script: 'ssh-failed-logins.sh', send: [['log', 'you', 'one got in!', 'bad']], bad: ['ssh'] },
        { title: 'Beware of text from strangers', body: 'Attackers choose the username, and it lands in your log. A careless pattern could read an address from “x from 10.0.0.1” and make you block your own office. That is why the pattern is anchored to the end of the line.', send: [['bots', 'ssh', 'fake user name', 'bad'], ['ssh', 'log', 'fake user name', 'bad']], hot: ['log'], note: { log: 'untrusted text' } },
        { title: 'End the guessing game', body: 'Accept keys only, and no direct root login. Keep your current session open and test a second login before closing it. Allow SSH only from a VPN or bastion if you can. For the address that got in, start incident response.', file: '/etc/ssh/sshd_config.d/10-hardening.conf   (then: sudo sshd -t && sudo systemctl reload ssh)', code: 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin no', ok: ['ssh'], send: [['bots', 'ssh', 'password?', 'bad']], note: { ssh: 'keys only' } },
      ],
      quiz: ['Which finding needs a human right now?', 'An address with many failures and then a success', 'Four thousand failures from one address', 'A failure from a colleague’s address', 'Failures are background noise. A success after them suggests a guessed or stolen password.'],
    },
    {
      id: 'script-disk', level: 'Intermediate', title: 'Disk full in production', blurb: 'Scenario: checkout is down, and the database says “no space left on device”.',
      nodes: { shop: [110, 200, 'server', 'Shop'], db: [370, 200, 'doc', 'Database'], disk: [630, 110, 'box', 'Disk'], log: [630, 310, 'bug', 'Runaway log'] },
      links: [['shop', 'db'], ['db', 'disk'], ['log', 'disk']],
      steps: [
        { title: 'Confirm it', body: 'Availability is security too. Check space, and also inodes: millions of tiny files can exhaust those while space remains.', code: 'df -h /var\ndf -i /var', out: 'Filesystem  Size  Used Avail Use% Mounted on\n/dev/sdb1    50G   50G     0 100% /var', send: [['shop', 'db', 'save order', 'plain'], ['db', 'disk', 'no space', 'bad']], bad: ['disk'] },
        { title: 'Find the eater', body: 'Walk down one level at a time. If the totals do not add up, a program may still hold a deleted file open. The space returns only when it closes that file.', code: 'sudo du -xh --max-depth=1 /var | sort -h | tail -5\nsudo lsof +L1        # deleted files that are still open', hot: ['log'], note: { log: '41 GB' } },
        { title: 'Free space without regret', body: 'Never delete files you do not recognise in a database folder. Emptying a known log is usually safe and keeps the file open for its writer. If it may be evidence, copy it elsewhere first.', code: 'sudo truncate -s 0 /var/log/shop/debug.log\nsudo journalctl --vacuum-size=500M', ok: ['disk', 'db'], send: [['db', 'disk', 'order saved', 'safe']] },
        { title: 'Hear about it at 85%', body: 'Rotate logs with logrotate, and check every few minutes with a timer. The script reports any full file system and fails, so your scheduler or monitor can alert. Then ask why the log exploded: sometimes the answer is an attack.', code: './disk-guard.sh 85', out: 'space 91% used on /var', script: 'disk-guard.sh', ok: ['disk'], note: { disk: 'alert at 85%' } },
      ],
      quiz: ['You deleted a huge log but df still shows 100%. Likely reason?', 'A running program still holds the file open', 'df is only updated daily', 'Deleted files go to a recycle bin', 'Linux frees the blocks when the last program closes the file. lsof +L1 shows who has it.'],
    },
    {
      id: 'script-backup', level: 'Advanced', title: 'The backup nobody restored', blurb: 'Scenario: 400 green ticks in a row, and not one usable file.',
      nodes: { data: [110, 200, 'server', 'App data'], job: [330, 200, 'term', 'Backup job'], store: [560, 110, 'lock', 'Backup store'], test: [560, 310, 'box', 'Test restore'], off: [720, 210, 'cloud', 'Offsite copy'] },
      links: [['data', 'job'], ['job', 'store'], ['store', 'test'], ['store', 'off']],
      steps: [
        { title: 'Green, and empty', body: 'The job piped a database dump into gzip. The dump failed, gzip happily compressed nothing, and the script reported success. Without pipefail, only the last command in a pipeline counts.', code: 'pg_dump shop | gzip > shop.sql.gz    # dump fails, exit code is still 0', send: [['data', 'job', 'dump failed', 'bad'], ['job', 'store', '20 bytes', 'bad']], bad: ['store'] },
        { title: 'Prove it each time', body: 'A backup is real once it has been restored. This script archives a folder, unpacks it somewhere private, compares every file, and only then gives the archive its final name.', code: 'sudo ./backup-verify.sh /srv/shop/uploads /backup 14', out: 'OK /backup/uploads-20270104T020000Z.tar.gz', script: 'backup-verify.sh', send: [['job', 'store', 'archive', 'safe'], ['store', 'test', 'unpack', 'safe']], ok: ['test', 'store'] },
        { title: 'Production details', body: 'A lock stops two runs from colliding. Old archives go only after a new one passes. For databases, back up a dump or a snapshot; live files change mid-copy and will fail the comparison.', code: 'exec 9> "$dest/.lock"\nflock -n 9 || { echo "Already running" >&2; exit 1; }', hot: ['job'], note: { job: 'one at a time' } },
        { title: 'Out of the intruder’s reach', body: 'If the server can delete its backups, so can whoever controls the server. Let the store pull copies, or use storage with write-once retention. Rehearse a full restore and time it, so you can promise a number.', send: [['store', 'off', 'write once', 'safe']], ok: ['off'], note: { off: 'cannot be erased' } },
      ],
      quiz: ['What proves that a backup works?', 'Restoring it and comparing the result', 'An exit code of 0', 'A file with today’s date', 'The other two signs were present for all 400 empty backups.'],
    },
  ],
};

export const vm: Track = {
  id: 'vm', name: 'Virtual Machines', color: '#b91c1c',
  lessons: [
    {
      id: 'vm-patching', level: 'Intermediate', title: 'The forgotten VM', blurb: 'Scenario: a test server from two years ago is still online, and still unpatched.',
      nodes: { scan: [110, 110, 'bug', 'Mass scanner'], old: [370, 110, 'box', 'test-old'], prod: [670, 110, 'server', 'Production'], you: [370, 320, 'person', 'Ops team'] },
      links: [['scan', 'old'], ['old', 'prod'], ['you', 'old'], ['you', 'prod']],
      steps: [
        { title: 'Nobody’s server', body: 'Someone built it for a demo and then left. It has no owner, no updates, and a network path to production. Attackers scan the internet for known flaws, often within days or hours of their publication.', send: [['scan', 'old', 'known flaw', 'bad'], ['old', 'prod', 'step inside', 'bad']], bad: ['old'] },
        { title: 'You cannot patch what you cannot see', body: 'Keep an inventory with an owner and an end date for every VM. Then ask each machine what it is running and what is waiting.', code: 'cat /etc/os-release\nuname -r\nsudo apt update && apt list --upgradable\n[ -f /run/reboot-required ] && echo "reboot needed"', send: [['you', 'old', 'who are you?', 'plain']], hot: ['old'], note: { old: 'owner: none' } },
        { title: 'Which hole first?', body: 'A severity score is only the start. Ask: is it being exploited now (CISA keeps a public list), can strangers reach it, and what does the machine protect? A medium flaw on an exposed login can outrank a critical one on an isolated box.', hot: ['old', 'prod'], note: { old: 'exposed: first', prod: 'inside: next' } },
        { title: 'Patch without an outage', body: 'Snapshot, patch one machine, check it, then continue in batches. Restart, because a running kernel or library stays old until then. Delete the snapshot soon after: it holds a full copy of the data. And switch off test-old.', code: 'sudo apt update && sudo apt upgrade\nsudo systemctl reboot\n# after it returns\nuname -r && systemctl --failed', off: ['old'], ok: ['prod'], send: [['you', 'prod', 'one at a time', 'safe']] },
      ],
      quiz: ['You installed a new kernel. When are you protected?', 'After rebooting into it', 'As soon as the install ends', 'After the next backup', 'The old kernel keeps running until restart, unless you use a live-patching service.'],
    },
    {
      id: 'vm-privesc', level: 'Advanced', title: 'From web user to root', blurb: 'Scenario: an intruder controls a low-power account. What could lift them higher?',
      nodes: { in: [110, 200, 'bug', 'Intruder'], web: [310, 200, 'server', 'www-data'], cron: [540, 90, 'chip', 'Root cron job'], suid: [540, 310, 'term', 'SUID program'], root: [710, 200, 'key', 'root'] },
      links: [['in', 'web'], ['web', 'cron'], ['web', 'suid'], ['cron', 'root'], ['suid', 'root']],
      steps: [
        { title: 'The first step is small', body: 'A flaw in the web app runs commands as www-data. That account can do little, so the next goal is privilege escalation: finding something that root runs and www-data can influence.', send: [['in', 'web', 'web app bug', 'bad']], bad: ['web'] },
        { title: 'A script anyone can edit', body: 'Root runs this job every five minutes, but any user may change the file. Whoever edits it decides what root does next. The folder matters as well: write access there allows swapping the file.', code: 'cat /etc/cron.d/report\nls -l /opt/report/run.sh', out: '*/5 * * * * root /opt/report/run.sh\n-rwxrwxrwx 1 root root 184 Jan 11 08:30 /opt/report/run.sh', send: [['web', 'cron', 'edit script', 'bad'], ['cron', 'root', 'runs as root', 'bad']], bad: ['cron', 'root'] },
        { title: 'Programs that wear root’s coat', body: 'A SUID program runs with its owner’s power, whoever starts it. passwd needs that; a custom tool or a copied shell does not. Compare the list with a fresh install and question anything extra.', code: 'sudo find / -xdev -type f -perm -4000 -ls 2>/dev/null', hot: ['suid'], note: { suid: 'belongs here?' } },
        { title: 'Audit, then close', body: 'The script looks for these mistakes and changes nothing. Fix what it finds, keep the kernel patched, and sandbox services: NoNewPrivileges stops a service from gaining power through SUID programs.', code: 'sudo ./audit-host.sh\nsudo chown root:root /opt/report/run.sh && sudo chmod 755 /opt/report/run.sh\nsudo systemctl edit shop.service    # [Service]  NoNewPrivileges=yes', out: 'WARN  writable by everyone: /opt/report/run.sh\nOK    only root has UID 0\nOK    no accounts with an empty password', script: 'audit-host.sh', ok: ['cron', 'suid', 'root'] },
      ],
      quiz: ['Root’s cron job runs a script that everyone can edit. What is the risk?', 'Any local account can run commands as root', 'The job may run twice', 'Cron will refuse to start', 'Editing the script is enough. Root will run the new contents at the next tick.'],
    },
    {
      id: 'vm-metadata', level: 'Advanced', title: 'The address every cloud VM trusts', blurb: 'Scenario: an image-preview feature hands out the server’s cloud keys.',
      nodes: { in: [110, 200, 'bug', 'Attacker'], app: [350, 200, 'server', 'Preview app'], meta: [600, 90, 'key', 'Metadata'], store: [600, 310, 'lock', 'File storage'] },
      links: [['in', 'app'], ['app', 'meta'], ['app', 'store'], ['in', 'store']],
      steps: [
        { title: 'A helpful local address', body: 'Cloud VMs can ask 169.254.169.254 about themselves. The answer can include temporary keys for the role attached to the machine, so apps need no stored password. Only the VM itself can reach that address.', send: [['app', 'meta', 'my role?', 'plain'], ['meta', 'app', 'short key', 'key']] },
        { title: 'The server asks on their behalf', body: 'The app fetches any link a user gives it. The attacker gives it the metadata address, and the app returns the keys as a “preview”. This is server-side request forgery, or SSRF.', send: [['in', 'app', 'preview this', 'bad'], ['app', 'meta', 'GET keys', 'bad'], ['in', 'store', 'use the keys', 'bad']], bad: ['app', 'store'] },
        { title: 'Ask for a token first', body: 'On AWS, version 2 of the service requires a PUT request that returns a token, which simple SSRF cannot send. Enforce it after checking that your software supports it. Other clouds demand a special header for the same reason.', code: 'aws ec2 modify-instance-metadata-options \\\n  --instance-id i-0123456789abcdef0 \\\n  --http-tokens required --http-endpoint enabled', send: [['app', 'meta', 'no token', 'bad']], ok: ['meta'], note: { meta: 'token required' } },
        { title: 'Expect one layer to fail', body: 'Let the app fetch only approved hosts, and check the address again after DNS and after every redirect. Give the role access to one bucket, not all. Alert when a VM’s keys are used from outside your cloud.', ok: ['app', 'meta', 'store'], send: [['in', 'app', 'preview this', 'bad']], note: { app: 'allowed hosts', store: 'one bucket' } },
      ],
      quiz: ['What does SSRF let an attacker do?', 'Make the server send requests from its own position', 'Read the user’s browser history', 'Guess SSH passwords faster', 'The server can reach places the attacker cannot, such as internal services and the metadata address.'],
    },
    {
      id: 'vm-escape', level: 'Advanced', title: 'Cracks between the machines', blurb: 'Virtual machines share real hardware. Sometimes the wall between them fails.',
      nodes: { a: [140, 110, 'box', 'Guest A'], b: [660, 110, 'box', 'Guest B'], hyp: [400, 110, 'shield', 'Hypervisor'], cpu: [400, 320, 'chip', 'Shared CPU'] },
      links: [['a', 'hyp'], ['hyp', 'b'], ['hyp', 'cpu'], ['a', 'cpu'], ['b', 'cpu']],
      steps: [
        { title: 'Separate, by software', body: 'The hypervisor gives each guest pretend hardware and keeps them apart. That makes it the most valuable program on the host: whoever controls it controls every guest.', send: [['a', 'hyp', 'write disk', 'plain']], ok: ['a', 'b'], hot: ['hyp'] },
        { title: 'Escape through a pretend device', body: 'In 2015 the VENOM flaw (CVE-2015-3456) was found in QEMU’s virtual floppy drive, a device hardly anyone used. A guest could overflow its buffer and possibly run code on the host.', send: [['a', 'hyp', 'bad floppy', 'bad'], ['hyp', 'b', 'reach others', 'bad']], bad: ['hyp', 'b'] },
        { title: 'Leaks through the processor', body: 'Flaws such as Spectre, Meltdown and L1TF let code infer data across boundaries by timing side effects of the CPU guessing ahead. Linux reports what it knows about your machine.', code: 'grep . /sys/devices/system/cpu/vulnerabilities/*', out: '.../l1tf:Mitigation: PTE Inversion; VMX: conditional cache flushes\n.../meltdown:Mitigation: PTI\n.../spectre_v2:Mitigation: Retpolines; IBPB: conditional', send: [['b', 'cpu', 'secret', 'key'], ['cpu', 'a', 'timing hint', 'bad']], bad: ['cpu'] },
        { title: 'Run a tidy host', body: 'Patch hosts first, moving guests away while each restarts. Remove virtual devices nobody needs. Put host management on its own network with two-factor login. Keep very sensitive guests on dedicated hosts. Protect snapshots and images, which contain whole disks and sometimes memory.', ok: ['hyp', 'cpu', 'a', 'b'], note: { hyp: 'patched, minimal' } },
      ],
      quiz: ['Why remove a virtual device nobody uses?', 'Its code on the host may contain an escape flaw', 'It uses up licence slots', 'Guests cannot start with it', 'Each emulated device is host code that a hostile guest can talk to. Less code means fewer ways out.'],
    },
  ],
};

export const cloud: Track = {
  id: 'cloud', name: 'Containers & Pipelines', color: '#4f46e5',
  lessons: [
    {
      id: 'containers', level: 'Intermediate', title: 'A container is not a small VM', blurb: 'They start in a moment because they share something important: the kernel.',
      nodes: { a: [140, 110, 'box', 'Container A'], b: [660, 110, 'box', 'Container B'], kern: [400, 200, 'chip', 'Host kernel'], sock: [400, 335, 'key', 'Docker socket'] },
      links: [['a', 'kern'], ['b', 'kern'], ['a', 'sock'], ['sock', 'kern']],
      steps: [
        { title: 'One kernel for all', body: 'A VM brings its own kernel. A container is an ordinary group of processes with a restricted view. A kernel flaw can therefore affect every container on the host.', send: [['a', 'kern', 'system call', 'plain'], ['b', 'kern', 'system call', 'plain']], hot: ['kern'] },
        { title: 'Root inside is too much', body: 'Many images run as root. Unless user namespaces are on, that is the same user ID as root on the host, held back only by other limits. Set a normal user in the image.', file: 'Dockerfile', code: 'FROM node:22-slim\nWORKDIR /app\nCOPY --chown=node:node . .\nUSER node\nCMD ["node", "server.js"]', bad: ['a'], note: { a: 'uid 0?' } },
        { title: 'Take away what it does not need', body: 'Start with nothing and add back only what breaks: a read-only disk, no special capabilities, no gaining privileges, and a limit on memory and processes.', code: 'docker run -d --name shop \\\n  --read-only --tmpfs /tmp \\\n  --cap-drop ALL --security-opt no-new-privileges \\\n  --memory 512m --pids-limit 200 \\\n  -p 127.0.0.1:3000:3000 shop:1.4.2', ok: ['a', 'kern'], note: { a: 'least privilege' } },
        { title: 'The master key on the wall', body: 'Anything that can use the Docker socket can start a container with the host’s whole disk inside it. Mounting the socket, or adding a user to the docker group, amounts to giving root. The same goes for --privileged.', code: '# which running containers have the socket?\ndocker ps -q | xargs -r docker inspect \\\n  --format \'{{.Name}} {{range .Mounts}}{{.Source}} {{end}}\' | grep docker.sock', send: [['a', 'sock', 'start a root', 'bad'], ['sock', 'kern', 'host access', 'bad']], bad: ['sock', 'kern'] },
      ],
      quiz: ['What do containers on one host share that VMs do not?', 'The operating system kernel', 'Their files', 'Their passwords', 'That is why containers are light, and why kernel patches and tight limits matter so much.'],
    },
    {
      id: 'leaked-key', level: 'Intermediate', title: 'The key in the Git history', blurb: 'Scenario: a cloud key was pushed to a public repository four minutes ago.',
      nodes: { dev: [110, 200, 'person', 'Developer'], repo: [350, 200, 'doc', 'Git repository'], bot: [600, 90, 'bug', 'Key hunter'], cloud: [600, 310, 'cloud', 'Cloud account'] },
      links: [['dev', 'repo'], ['repo', 'bot'], ['bot', 'cloud'], ['dev', 'cloud']],
      steps: [
        { title: 'Found within minutes', body: 'Automated hunters watch public commits for anything shaped like a key. A common result is a large bill for somebody else’s coin mining.', send: [['dev', 'repo', 'push + key', 'bad'], ['repo', 'bot', 'the key', 'bad'], ['bot', 'cloud', '200 new VMs', 'bad']], bad: ['cloud'] },
        { title: 'Deleting the line is not enough', body: 'Git keeps every version, and others may already have a copy. Search the history to learn when it arrived. Rewriting history is tidy, but it does not make the key secret again.', code: 'git log --all --oneline -S "AKIA"    # commits that added or removed this text', out: '9f3c2ab remove key\n41d07be add upload feature', hot: ['repo'], note: { repo: 'still in there' } },
        { title: 'Revoke first, tidy later', body: 'Create a replacement, switch the app over, and disable the old key. If it is being abused, disable it at once and accept the outage. Then read the cloud’s audit log for everything that key did, including new users it created.', code: 'aws iam update-access-key --user-name shop-upload \\\n  --access-key-id AKIAIOSFODNN7EXAMPLE --status Inactive', send: [['dev', 'cloud', 'disable key', 'safe'], ['bot', 'cloud', 'old key', 'bad']], ok: ['cloud'] },
        { title: 'Have no key to leak', body: 'Scan before each commit and again on the server. Keep secrets in a secret manager. Better still, let pipelines and VMs obtain short-lived credentials through roles, so that no permanent key exists.', ok: ['dev', 'repo', 'cloud'], send: [['dev', 'cloud', '1-hour token', 'key']], note: { repo: 'scan each push' } },
      ],
      quiz: ['A live key was pushed to a public repository. First action?', 'Revoke or disable the key', 'Delete the line and push again', 'Make the repository private', 'Assume it has been copied. Only revoking makes the copies worthless.'],
    },
    {
      id: 'supply-chain', level: 'Advanced', title: 'Who else wrote your app?', blurb: 'Most of your code came from strangers, and was assembled by a robot with keys.',
      nodes: { lib: [110, 100, 'box', 'Packages'], dev: [110, 300, 'person', 'Your team'], ci: [380, 200, 'chip', 'Build pipeline'], reg: [550, 330, 'lock', 'Image registry'], prod: [700, 200, 'server', 'Production'] },
      links: [['lib', 'ci'], ['dev', 'ci'], ['ci', 'reg'], ['reg', 'prod'], ['ci', 'prod']],
      steps: [
        { title: 'A short list, a long tail', body: 'You choose thirty packages; they bring nine hundred more. One hijacked maintainer, or a misspelled name, puts foreign code inside your build.', send: [['lib', 'ci', 'bad update', 'bad'], ['ci', 'prod', 'shipped', 'bad']], bad: ['ci', 'prod'] },
        { title: 'Pin what you tested', body: 'A lock file records exact versions and hashes. npm ci installs exactly those, or fails. Skipping install scripts removes a favourite hiding place, though a few packages do need them.', code: 'npm ci --ignore-scripts\nnpm audit --omit=dev --audit-level=high', send: [['lib', 'ci', 'hash matches', 'safe']], ok: ['ci'] },
        { title: 'The pipeline is production', body: 'It holds deployment rights and runs whatever is in a code change. Give each job minimal, short-lived access. Keep secrets away from changes sent by outsiders. Pin third-party build steps to a full commit hash.', file: '.github/workflows/build.yml (part)', code: 'permissions:\n  contents: read\njobs:\n  build:\n    runs-on: ubuntu-latest\n    timeout-minutes: 15', hot: ['ci'], note: { ci: 'holds the keys' } },
        { title: 'Know and prove what you ship', body: 'Record the contents of each build in an SBOM, so “are we affected?” takes minutes. Sign the image, and let production refuse anything unsigned. Update steadily: pinned forever means vulnerable forever.', send: [['ci', 'reg', 'signed', 'safe'], ['reg', 'prod', 'verified', 'safe']], ok: ['reg', 'prod'], note: { reg: 'image + SBOM' } },
      ],
      quiz: ['What is an SBOM for?', 'Listing every component inside a build', 'Encrypting the source code', 'Speeding up the pipeline', 'When the next Log4Shell appears, the list tells you which systems contain it.'],
    },
    {
      id: 'segmentation', level: 'Intermediate', title: 'Flat network, fast disaster', blurb: 'Scenario: one hijacked web server can talk to everything. Change that.',
      nodes: { net: [100, 200, 'cloud', 'Internet'], web: [310, 200, 'server', 'Web'], db: [680, 110, 'doc', 'Database'], hr: [680, 310, 'person', 'HR system'], bast: [310, 335, 'shield', 'Bastion'] },
      links: [['net', 'web'], ['web', 'db'], ['web', 'hr'], ['bast', 'web']],
      steps: [
        { title: 'Everyone in one room', body: 'In a flat network, any machine can reach any other. An intruder on the web server simply walks sideways to the HR system. This is called lateral movement.', send: [['net', 'web', 'break in', 'bad'], ['web', 'hr', 'walk over', 'bad']], bad: ['web', 'hr'] },
        { title: 'Draw the needed paths', body: 'Ask each system who it must talk to. The web server needs the database on one port and nothing in HR. Group machines by that need, and block the rest by default.', send: [['web', 'db', 'port 5432', 'safe']], off: ['hr'], ok: ['db'] },
        { title: 'Close the host as well', body: 'Here web-1 accepts HTTPS from anyone and SSH only from the bastion. Add the SSH rule before enabling the firewall, or you will lock yourself out. Ports published by Docker can bypass ufw, so test from outside.', code: 'sudo ufw default deny incoming\nsudo ufw allow from 10.0.5.10 to any port 22 proto tcp\nsudo ufw allow 443/tcp\nsudo ufw enable\nsudo ufw status numbered', send: [['bast', 'web', 'SSH', 'safe'], ['net', 'web', 'HTTPS', 'safe']], ok: ['web', 'bast'] },
        { title: 'Watch the way out', body: 'Malware needs to phone home and carry data away. A database has no reason to open connections to the internet. Limit outgoing traffic, and treat each blocked attempt as a clue.', send: [['web', 'net', 'phone home', 'bad']], ok: ['db'], hot: ['web'], note: { web: 'outbound denied' } },
      ],
      quiz: ['What does network segmentation mainly limit?', 'How far an intruder can move after getting in', 'How many users can log in', 'How long passwords need to be', 'It rarely stops the first break-in. It keeps one lost machine from becoming fifty.'],
    },
  ],
};

export const response: Track = {
  id: 'response', name: 'Detect & Respond', color: '#7c4a2d',
  lessons: [
    {
      id: 'detection', level: 'Intermediate', title: 'Turning logs into alarms', blurb: 'A log nobody reads is only storage. Decide what should wake you.',
      nodes: { host: [110, 200, 'server', 'web-1'], aud: [340, 200, 'eye', 'auditd'], rule: [560, 110, 'chip', 'Alert rules'], team: [700, 290, 'person', 'On-call'] },
      links: [['host', 'aud'], ['aud', 'rule'], ['rule', 'team']],
      steps: [
        { title: 'Watch what rarely changes', body: 'The account list on a web server changes a few times a year. That makes every change worth recording, along with who made it. The Linux audit system can do that.', file: '/etc/audit/rules.d/identity.rules   (then: sudo augenrules --load)', code: '-a always,exit -F path=/etc/passwd -F perm=wa -F key=identity\n-a always,exit -F path=/etc/shadow -F perm=wa -F key=identity', send: [['host', 'aud', 'user added', 'plain']], hot: ['aud'] },
        { title: 'Ask who did it', body: 'The audit record keeps the original login ID (auid) even after someone switches to root with sudo. So “root changed it” becomes “maya changed it, as root”.', code: 'sudo ausearch -k identity -i --start today', send: [['aud', 'rule', 'auid=maya', 'safe']], ok: ['aud'] },
        { title: 'The price of crying wolf', body: 'Two hundred alerts a day teach people to ignore alerts. Page a human only when action is needed now. Send the rest to a daily report, and fix or delete rules that are usually wrong.', send: [['rule', 'team', 'alert 1', 'bad'], ['rule', 'team', 'alert 200', 'bad']], bad: ['team'] },
        { title: 'Test the alarm', body: 'Create a harmless test account on a test machine and time how long until someone is told. Write down what the alert means and the first three things to do. An untested alarm is a guess.', code: 'sudo useradd --no-create-home alarm-test\n# was the team told? how quickly?\nsudo userdel alarm-test', send: [['host', 'aud', 'test account', 'plain'], ['aud', 'rule', 'match', 'safe'], ['rule', 'team', 'page', 'safe']], ok: ['rule', 'team'] },
      ],
      quiz: ['What makes a good paging alert?', 'It is rare, and someone must act on it now', 'It fires on every failed login', 'It records as much as possible', 'Record widely, but interrupt people only for things that need them.'],
    },
    {
      id: 'triage', level: 'Advanced', title: 'Is this server compromised?', blurb: 'Scenario: CPU at 100% on web-2, from a process with an odd name.',
      nodes: { you: [110, 200, 'person', 'You'], host: [370, 200, 'server', 'web-2'], proc: [610, 90, 'bug', 'kworkerd'], out: [680, 300, 'cloud', 'Unknown host'] },
      links: [['you', 'host'], ['host', 'proc'], ['proc', 'out']],
      steps: [
        { title: 'Look, do not touch', body: 'Resist the reboot. Memory, running processes and open connections vanish with it. Note the time, tell your team, and save what you see on another machine, starting with what disappears fastest.', code: 'date -u; who; uptime\nps -eo pid,ppid,user,lstart,cmd --sort=-pcpu | head\nsudo ss -tunap', out: '  PID  PPID USER      STARTED                   CMD\n 4812     1 www-data  Sat Jan  2 03:12:44 2027  ./kworkerd', hot: ['host'], note: { proc: '100% CPU' } },
        { title: 'Question the process', body: 'Real kernel workers are shown in square brackets and have no program file. This one runs as www-data, from a temporary folder, and its file was deleted after it started. Three bad signs in one line.', code: 'sudo ls -l /proc/4812/exe /proc/4812/cwd', out: '/proc/4812/exe -> /tmp/.x/kworkerd (deleted)\n/proc/4812/cwd -> /tmp/.x', send: [['proc', 'out', 'mined coins', 'bad']], bad: ['proc', 'host'] },
        { title: 'Keep the evidence', body: 'While the process lives, /proc still offers its deleted program. Copy it, fingerprint it, and never run it. Tools on a compromised host may lie, so take a disk snapshot from the cloud console as well.', code: 'sudo cp /proc/4812/exe /mnt/evidence/kworkerd.bin\nsha256sum /mnt/evidence/kworkerd.bin', send: [['host', 'you', 'copy + hash', 'safe']], ok: ['you'] },
        { title: 'Isolate, do not power off', body: 'Move the VM into a quarantine network group that only your investigation machine can reach, and take it out of the load balancer. It stops causing harm while the evidence stays warm.', send: [['proc', 'out', 'blocked', 'safe']], off: ['out'], ok: ['host'], note: { host: 'quarantined' } },
      ],
      quiz: ['Why not reboot a suspicious server straight away?', 'Memory and running processes would be lost as evidence', 'Reboots make malware stronger', 'Logs cannot be read after a reboot', 'Isolation stops the harm and keeps the evidence. If damage is spreading and you cannot isolate, switching off may still be right.'],
    },
    {
      id: 'persistence', level: 'Advanced', title: 'How intruders stay', blurb: 'Removing the malware is easy. Finding what brings it back is the job.',
      nodes: { in: [110, 200, 'bug', 'Intruder'], key: [380, 80, 'key', 'SSH key'], timer: [380, 205, 'chip', 'Timer or cron'], svc: [380, 330, 'server', 'Fake service'], host: [680, 200, 'box', 'web-2'] },
      links: [['in', 'key'], ['in', 'timer'], ['in', 'svc'], ['key', 'host'], ['timer', 'host'], ['svc', 'host']],
      steps: [
        { title: 'It came back at 03:15', body: 'You killed the miner and it returned. Intruders leave ways to survive a restart or a clean-up. Defenders call this persistence, and there is usually more than one.', send: [['in', 'timer', 'planted', 'bad'], ['timer', 'host', 'reinstall', 'bad']], bad: ['host', 'timer'] },
        { title: 'Check the usual places', body: 'Scheduled jobs, services, login keys and shell start-up files. Look for recent changes, and for names that almost match something real.', code: 'systemctl list-timers --all\nsystemctl list-unit-files --state=enabled\nsudo ls -la /etc/cron.* /var/spool/cron\nsudo find /etc/systemd /root /home -xdev -type f -mtime -14 -ls\nsudo find /root /home -xdev -name authorized_keys -exec cat {} +', hot: ['key', 'timer', 'svc'] },
        { title: 'Compare with a known good state', body: 'Record the hash of every important file while the machine is healthy, and keep that list on another machine. Later, one command shows what was added, changed or removed.', code: 'sudo ./file-integrity.sh baseline web-2.sums /etc /usr/local/bin    # when healthy\nsudo ./file-integrity.sh check    web-2.sums /etc /usr/local/bin    # when in doubt', out: 'CHANGED /etc/crontab\nADDED   /etc/systemd/system/dbus-helper.service', script: 'file-integrity.sh', send: [['svc', 'host', 'spotted', 'safe']], bad: ['svc'], ok: ['host'] },
        { title: 'Rebuild rather than scrub', body: 'If an intruder had root, you cannot prove that you found everything. Build a fresh VM from a trusted image, patch the hole they used, restore only data, and change every secret the old machine could read.', off: ['key', 'timer', 'svc'], ok: ['host'], note: { host: 'new machine' } },
      ],
      quiz: ['An intruder had root on a VM. What is the safest recovery?', 'Rebuild from a trusted image and change its secrets', 'Delete the malware and carry on', 'Change the root password', 'Root can hide changes anywhere, even in the tools you would use to look for them.'],
    },
    {
      id: 'incident', level: 'Advanced', title: 'One incident, start to finish', blurb: 'Scenario: a customer finds your database for sale. You are in charge.',
      nodes: { in: [110, 110, 'bug', 'Intruder'], lead: [110, 310, 'person', 'Incident lead'], web: [390, 110, 'server', 'web-2'], db: [680, 110, 'doc', 'Customer data'], team: [390, 310, 'shield', 'Response team'] },
      links: [['in', 'web'], ['web', 'db'], ['lead', 'team'], ['team', 'web'], ['team', 'db']],
      steps: [
        { title: '09:05 Take charge', body: 'Name one lead, one person to write the timeline, and one to handle messages. Open a channel the intruder cannot read. Call legal early, because reporting deadlines can be short: GDPR usually gives you 72 hours from becoming aware to notify the authority.', send: [['lead', 'team', 'roles', 'plain']], hot: ['lead', 'team'], note: { lead: 'decides' } },
        { title: '09:40 Contain', body: 'Quarantine web-2 and replace the database password. Do it all together if you can: a half-finished move warns the intruder while they still have a way in.', send: [['team', 'web', 'isolate', 'safe'], ['team', 'db', 'new password', 'safe']], ok: ['db'], off: ['web'] },
        { title: '13:00 Find the whole path', body: 'The logs show an unpatched upload library, then a root cron script anyone could edit, then a database account that could read every table. Close each link, not only the first.', code: '# build one timeline from several sources, in UTC\nsudo journalctl --utc -o short-iso --since "2027-01-02" --until "2027-01-03" > web-2.log\nsort -m web-2.log proxy.log db.log > timeline.log    # all in UTC ISO time, each already sorted', send: [['in', 'web', 'old library', 'bad'], ['web', 'db', 'all tables', 'bad']], bad: ['web', 'db'] },
        { title: 'Day 3 Recover and learn', body: 'Bring back rebuilt servers and watch them closely. Tell customers plainly what was taken and what to do. Then hold a review without blame, asking how the system allowed it, and give each fix an owner and a date.', send: [['team', 'web', 'rebuilt', 'safe']], ok: ['web', 'db', 'team', 'lead'], note: { team: 'fixes with dates' } },
      ],
      quiz: ['What is the aim of a blameless review?', 'To find how the system allowed it, and fix that', 'To decide who should be dismissed', 'To show that nobody made mistakes', 'People hide facts when they fear punishment, and you need the facts to prevent the next one.'],
    },
  ],
};
