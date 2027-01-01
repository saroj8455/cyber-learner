// Hands-on missions for the practice terminal. Each has its own make-believe server (core/shell.ts) and a diagram
// that changes as goals are met. tests/practice.test.ts plays every mission using the commands given here.
import { World, diskUse, makeWorld } from '../core/shell';
import { Level, SceneNode, Step } from './model';

export interface Goal { text: string; why: string; hint: string; command: string; met: (w: World) => boolean }
export interface Mission {
  id: string; title: string; level: Level; minutes: number; icon: string; lesson: string;
  story: string;
  nodes: Record<string, SceneNode>; links: [string, string][];
  world: () => World;
  goals: Goal[];
  /** What the diagram shows, given which goals are met. */
  view: (met: boolean[]) => Step;
  debrief: string;
}

const MB = 1024 ** 2, GB = 1024 ** 3;
const nginx = { about: 'Web server', running: true, enabled: true, user: 'www-data', pid: 812, cmd: '/usr/sbin/nginx', listen: '0.0.0.0:443' };
const sshd = { about: 'OpenSSH server', running: true, enabled: true, user: 'root', pid: 640, cmd: '/usr/sbin/sshd', listen: '0.0.0.0:22' };
const scene = (s: Partial<Step>): Step => ({ title: '', body: '', ...s });

const loginLog = () => {
  const out: string[] = [], at = (i: number) => `Jan 12 03:${String(Math.floor(i / 6)).padStart(2, '0')}:${String((i % 6) * 9 + 3).padStart(2, '0')}`;
  const users = ['root', 'admin', 'invalid user test', 'backup', 'invalid user oracle'];
  for (let i = 0; i < 72; i++) out.push(`${at(i)} web-1 sshd[${2100 + i}]: Failed password for ${users[i % 5]} from ${i % 4 === 3 ? '198.51.100.23' : '203.0.113.77'} port ${40000 + i * 7} ssh2`);
  out.splice(30, 0, `${at(30)} web-1 sshd[2171]: Failed password for maya from 10.0.5.10 port 50110 ssh2`, `${at(30)} web-1 sshd[2171]: Accepted password for maya from 10.0.5.10 port 50110 ssh2`);
  out.push(`${at(73)} web-1 sshd[2190]: Accepted password for backup from 203.0.113.77 port 41810 ssh2`, `${at(74)} web-1 sshd[2190]: session opened for user backup`);
  return out.join('\n') + '\n';
};

const CRON = '/etc/cron.d/dbus-helper', MINER = '/tmp/.x/kworkerd';

export const missions: Mission[] = [
  {
    id: 'open-file', title: 'The file everyone can read', level: 'Beginner', minutes: 5, icon: 'doc', lesson: 'linux-permissions',
    story: 'A colleague fixed an error last night with chmod 777. This morning the shop’s settings file, which holds the database password, is open to every account on web-1.',
    nodes: { you: [110, 110, 'person', 'You (deploy)'], file: [400, 110, 'doc', 'shop.env'], job: [400, 310, 'term', 'cleanup.sh'], other: [680, 200, 'eye', 'Any account'] },
    links: [['you', 'file'], ['other', 'file'], ['other', 'job'], ['you', 'job']],
    world: () => makeWorld({
      '/srv/shop': { dir: true, owner: 'deploy', group: 'ops' },
      '/srv/shop/shop.env': { mode: 0o777, owner: 'deploy', group: 'ops', text: 'DB_HOST=10.0.5.20\nDB_USER=shop\nDB_PASSWORD=not-a-real-password\n', at: 'Jan 11 23:48' },
      '/srv/shop/server.js': { owner: 'deploy', group: 'ops', text: '// the shop\n' },
      '/srv/shop/jobs/cleanup.sh': { mode: 0o777, text: '#!/bin/bash\nfind /srv/shop/uploads -type f -mtime +30 -delete\n' },
      '/srv/shop/uploads/cat.jpg': { owner: 'www-data', size: 84211 },
    }),
    goals: [
      { text: 'Look at who may use the files in /srv/shop', why: 'The first column shows the permissions: three letters each for the owner, the group and everyone else.', hint: 'List the folder in long form.', command: 'ls -l /srv/shop', met: (w) => /-rwxrwxrwx .*shop\.env/.test(w.seen) },
      { text: 'Let the owner read and write shop.env, the group read it, and nobody else touch it', why: 'Read is 4 and write is 2. Owner 4+2, group 4, others 0.', hint: 'chmod with three digits. You own this file, so sudo is not needed.', command: 'chmod 640 /srv/shop/shop.env', met: (w) => w.files['/srv/shop/shop.env']?.mode === 0o640 },
      { text: 'Search all of /srv for other files anyone can change', why: 'One shortcut is rarely the only one. -perm -0002 matches files that everyone may write to.', hint: 'Use find with -type f and -perm.', command: 'find /srv -type f -perm -0002', met: (w) => /^\/srv\/shop\/jobs\/cleanup\.sh$/m.test(w.seen) },
      { text: 'Close that one too', why: 'Root runs this script from a timer. Anyone who can edit it can act as root. 755 keeps it runnable, and only root may change it.', hint: 'Root owns it, so you need sudo this time.', command: 'sudo chmod 755 /srv/shop/jobs/cleanup.sh', met: (w) => !!w.files['/srv/shop/jobs/cleanup.sh'] && !(w.files['/srv/shop/jobs/cleanup.sh'].mode & 0o022) },
    ],
    view: ([, closed, , fixed]) => scene({
      bad: [...(closed ? [] : ['file']), ...(fixed ? [] : ['job'])], ok: [...(closed ? ['file'] : []), ...(fixed ? ['job'] : [])],
      send: [...(closed ? [] : [['other', 'file', 'read password', 'bad'] as const]), ...(fixed ? [] : [['other', 'job', 'edit script', 'bad'] as const])].map((s) => [...s]),
      note: { file: closed ? '640' : '777', job: fixed ? '755' : '777' },
    }),
    debrief: 'You closed the file and then looked for its relatives. On a real server you would also change the database password, because you cannot know who read it overnight.',
  },
  {
    id: 'ssh-break-in', title: 'Who got in last night?', level: 'Intermediate', minutes: 10, icon: 'key', lesson: 'script-ssh',
    story: 'Monitoring shows dozens of failed SSH logins on web-1 around 3 a.m. Failures are normal noise. Your job is to find out whether one of them turned into a success.',
    nodes: { a: [110, 100, 'bug', '203.0.113.77'], b: [110, 310, 'bug', '198.51.100.23'], ssh: [400, 200, 'server', 'web-1 SSH'], acc: [680, 100, 'person', 'backup'], log: [680, 310, 'doc', 'auth.log'] },
    links: [['a', 'ssh'], ['b', 'ssh'], ['ssh', 'acc'], ['ssh', 'log']],
    world: () => makeWorld({ '/var/log/auth.log': { mode: 0o640, owner: 'syslog', group: 'adm', text: loginLog(), at: 'Jan 12 03:12' } }, { services: { ssh: { ...sshd }, nginx: { ...nginx } } }),
    goals: [
      { text: 'Find the failed logins in /var/log/auth.log', why: 'Logs answer questions, so ask one: which lines mention a failed password?', hint: 'grep for the word Failed.', command: 'grep "Failed password" /var/log/auth.log | tail -n 5', met: (w) => /Failed password for/.test(w.seen) },
      { text: 'Count the failures for each address', why: 'Pull out the address, sort so equal ones sit together, then count them. The address is always fourth from the end, even when an attacker types a strange user name.', hint: 'awk can count from the end of the line: $(NF-3). Then sort | uniq -c.', command: "grep \"Failed password\" /var/log/auth.log | awk '{print $(NF-3)}' | sort | uniq -c | sort -rn", met: (w) => /^ *54 203\.0\.113\.77$/m.test(w.seen) },
      { text: 'Work out which address also succeeded, and report it with: answer ADDRESS', why: 'Maya’s address failed once and then got in: a typo. The other success followed dozens of failures.', hint: 'grep for Accepted, and compare with your counts.', command: 'grep Accepted /var/log/auth.log && answer 203.0.113.77', met: (w) => /Accepted password for backup/.test(w.seen) && w.answers.includes('203.0.113.77') },
      { text: 'Lock the password of the account they used', why: 'This stops new password logins at once. passwd -l does not block SSH keys or end an open session, so more work follows.', hint: 'passwd has a -l option. It needs sudo.', command: 'sudo passwd -l backup', met: (w) => w.locked.includes('backup') },
    ],
    view: ([, counted, found, locked]) => scene({
      bad: ['a', ...(locked ? [] : found ? ['acc', 'ssh'] : [])], ok: locked ? ['acc', 'ssh'] : [], hot: counted ? ['a'] : ['log'],
      send: [['a', 'ssh', found ? 'got in' : 'guessing', 'bad'], ['b', 'ssh', 'guessing', 'bad'], ...(found && !locked ? [['ssh', 'acc', 'as backup', 'bad'] as const] : []), ['ssh', 'log', 'recorded', 'plain']].map((s) => [...s]) as Step['send'],
      note: { ...(counted && { a: '54 failures', b: '18 failures' }), ...(locked && { acc: 'locked' }) },
    }),
    debrief: 'Dozens of failures meant little; one success meant everything. In real life you would now treat web-1 as compromised: isolate it, save evidence, and switch SSH to keys only.',
  },
  {
    id: 'open-port', title: 'A door nobody remembers', level: 'Beginner', minutes: 5, icon: 'globe', lesson: 'linux-ports',
    story: 'You have inherited web-1. It should offer a website and SSH, and nothing else. See what it really offers to the network.',
    nodes: { net: [100, 200, 'cloud', 'Internet'], web: [400, 90, 'server', 'nginx :443'], ftp: [400, 205, 'bug', 'FTP :21'], app: [400, 325, 'box', 'Shop app :3000'], files: [690, 205, 'doc', 'Customer files'] },
    links: [['net', 'web'], ['net', 'ftp'], ['ftp', 'files'], ['web', 'files'], ['app', 'files']],
    world: () => makeWorld({ '/srv/ftp/orders-2019.csv': { text: 'order,name,address\n', owner: 'ftp' } }, {
      services: {
        ssh: { ...sshd }, nginx: { ...nginx },
        shop: { about: 'Shop application', running: true, enabled: true, user: 'shop', pid: 903, cmd: '/usr/bin/node /srv/shop/server.js', listen: '127.0.0.1:3000' },
        vsftpd: { about: 'FTP server', running: true, enabled: true, user: 'root', pid: 655, cmd: '/usr/sbin/vsftpd', listen: '0.0.0.0:21' },
      },
    }),
    goals: [
      { text: 'List the open ports and the programs behind them', why: 'Without sudo, the process column stays empty. 127.0.0.1 is reachable only from this machine; 0.0.0.0 from every network.', hint: 'ss with the letters t, l, n and p, as root.', command: 'sudo ss -tlnp', met: (w) => /0\.0\.0\.0:21 .*vsftpd/.test(w.seen) },
      { text: 'Check what that FTP service is before touching it', why: 'In production, a surprise shutdown is an outage. Look first, and ask whoever might still use it.', hint: 'systemctl has a status command.', command: 'systemctl status vsftpd', met: (w) => /vsftpd\.service - FTP server/.test(w.seen) },
      { text: 'Stop it now, and keep it from starting at the next boot', why: 'stop alone lasts until the next restart. disable alone leaves it running today. --now does both.', hint: 'systemctl disable has a --now option.', command: 'sudo systemctl disable --now vsftpd', met: (w) => !w.services['vsftpd'].running && !w.services['vsftpd'].enabled },
      { text: 'Prove that the port is closed', why: 'Check the result, not your intention.', hint: 'Run your first command again.', command: 'sudo ss -tlnp', met: (w) => !w.services['vsftpd'].running && /ss /.test(w.history.at(-1) ?? '') },
    ],
    view: ([listed, , stopped]) => scene({
      bad: stopped ? [] : ['ftp'], off: stopped ? ['ftp'] : [], ok: stopped ? ['web', 'files'] : ['web'],
      send: [['net', 'web', 'HTTPS', 'safe'], ...(stopped ? [] : [['net', 'ftp', 'plain login', 'bad'], ['ftp', 'files', 'old orders', 'bad']])] as Step['send'],
      note: { app: 'this machine only', ...(listed && !stopped && { ftp: 'open to all' }) },
    }),
    debrief: 'The safest service is one that is not running. Next you would ask what else the old FTP server left behind, such as that file of customer orders.',
  },
  {
    id: 'full-disk', title: 'No space left on device', level: 'Intermediate', minutes: 8, icon: 'box', lesson: 'script-disk',
    story: 'Checkout is down. The database on web-1 refuses to start, and customers are waiting. Free the space without deleting anything you will regret.',
    nodes: { shop: [110, 200, 'person', 'Customers'], db: [370, 200, 'doc', 'Database'], disk: [640, 110, 'box', '/var disk'], log: [640, 320, 'term', 'debug.log'] },
    links: [['shop', 'db'], ['db', 'disk'], ['log', 'disk']],
    world: () => makeWorld({
      '/var/lib/postgresql/data': { dir: true, mode: 0o700, owner: 'postgres' }, '/var/lib/postgresql/data/orders': { mode: 0o600, owner: 'postgres', size: 8.4 * GB },
      '/var/log/shop/debug.log': { owner: 'shop', size: 41 * GB, text: 'DEBUG cart=1182 step=render\nDEBUG cart=1182 step=render\nDEBUG cart=1182 step=render\n', at: 'Jan 12 08:59' },
      '/var/log/nginx/access.log': { owner: 'www-data', size: 640 * MB, text: '10.0.5.10 GET / 200\n' },
    }, {
      services: { nginx: { ...nginx }, postgresql: { about: 'PostgreSQL database', running: false, enabled: true, user: 'postgres', pid: 1290, cmd: '/usr/lib/postgresql/17/bin/postgres', listen: '127.0.0.1:5432' } },
      journal: { postgresql: 'Jan 12 08:57:10 web-1 postgres[1288]: PANIC: could not write to file: No space left on device\nJan 12 08:57:10 web-1 systemd[1]: postgresql.service: Failed\n' },
    }),
    goals: [
      { text: 'Confirm which disk is full', why: 'The symptom is a database, the cause is somewhere else. Check before you dig.', hint: 'df shows free space. -h makes it readable.', command: 'df -h', met: (w) => /100% \/var/.test(w.seen) },
      { text: 'Find the file that fills it', why: 'du adds up folders, and sort -h puts the biggest last. The -a option includes single files.', hint: 'du -ah on /var, then sort -h and tail. Some folders need sudo.', command: 'sudo du -ah /var | sort -h | tail -n 6', met: (w) => /41G?\s.*debug\.log|debug\.log/.test(w.seen) },
      { text: 'Empty that log without deleting the file', why: 'The shop still has this log open. If you delete it, the space is not freed until the shop restarts. Emptying it works at once.', hint: 'truncate -s 0. The file belongs to another user.', command: 'sudo truncate -s 0 /var/log/shop/debug.log', met: (w) => diskUse(w) < 0.9 && !!w.files['/var/log/shop/debug.log'] && !!w.files['/var/lib/postgresql/data/orders'] },
      { text: 'Start the database again', why: 'The service is called postgresql.', hint: 'systemctl start, with sudo.', command: 'sudo systemctl start postgresql', met: (w) => w.services['postgresql'].running },
    ],
    view: ([, found, freed, up]) => scene({
      bad: [...(freed ? [] : ['disk']), ...(found && !freed ? ['log'] : [])], off: up ? [] : ['db'], ok: [...(freed ? ['disk'] : []), ...(up ? ['db'] : [])],
      send: [['shop', 'db', up ? 'order saved' : 'checkout?', up ? 'safe' : 'plain'], ...(freed ? [] : [['log', 'disk', found ? '41 GB' : 'writing', 'bad']])] as Step['send'],
      note: { disk: freed ? 'space again' : '100% full', ...(up && { db: 'running' }) },
    }),
    debrief: 'Checkout is back. To keep it that way: turn off debug logging, rotate the logs, and get an alert at 85% instead of a call at 100%.',
  },
  {
    id: 'it-came-back', title: 'It came back', level: 'Advanced', minutes: 12, icon: 'bug', lesson: 'persistence',
    story: 'web-1 is slow, and the processor is at 98%. Someone already killed the strange process twice. It returns each time. Find out what brings it back.',
    nodes: { cron: [110, 110, 'chip', 'Scheduled job'], bin: [110, 320, 'doc', 'Hidden program'], proc: [400, 200, 'bug', 'kworkerd'], cpu: [680, 200, 'server', 'web-1'] },
    links: [['cron', 'bin'], ['cron', 'proc'], ['bin', 'proc'], ['proc', 'cpu']],
    world: () => makeWorld({
      [CRON]: { text: '* * * * * www-data /tmp/.x/kworkerd >/dev/null\n', at: 'Jan 11 03:14' },
      '/etc/cron.d/logrotate': { text: '0 0 * * * root /usr/sbin/logrotate /etc/logrotate.conf\n' }, '/etc/cron.d/certbot': { text: '0 */12 * * * root certbot -q renew\n' },
      '/tmp/.x': { dir: true, owner: 'www-data', at: 'Jan 11 03:13' }, [MINER]: { mode: 0o755, owner: 'www-data', size: 2.3 * MB, at: 'Jan 11 03:13' },
    }, {
      services: { ssh: { ...sshd }, nginx: { ...nginx } },
      procs: [{ pid: 4812, user: 'www-data', cpu: 97.6, cmd: './kworkerd' }],
      tick: (w) => { // cron starts it again for as long as both the job and the program exist
        if (!w.procs.some((p) => p.cmd === './kworkerd') && w.files[CRON]?.text.includes(MINER) && w.files[MINER]) w.procs.push({ pid: 4812 + w.history.length, user: 'www-data', cpu: 97.6, cmd: './kworkerd' });
      },
    }),
    goals: [
      { text: 'Find the process that uses the processor', why: 'Real kernel workers appear in [square brackets] and belong to root. This one belongs to the web server’s account.', hint: 'ps aux lists them all.', command: 'ps aux', met: (w) => /www-data .*97\.6 \.\/kworkerd/.test(w.seen) },
      { text: 'Find out what starts it', why: 'Something restarts it within a minute, which smells of a scheduled job. Names that sound official are a favourite disguise.', hint: 'Look inside the files in /etc/cron.d. grep -r can search them all for a name.', command: 'grep -r kworkerd /etc/cron.d', met: (w) => /\* www-data \/tmp\/\.x\/kworkerd/.test(w.seen) },
      { text: 'Remove the scheduled job', why: 'Cause first, symptom second. In a real case, copy the file somewhere safe before you delete it: it is evidence.', hint: 'The file belongs to root.', command: 'sudo rm /etc/cron.d/dbus-helper', met: (w) => !w.files[CRON]?.text.includes(MINER) },
      { text: 'Remove the hidden program', why: 'Folders that start with a dot are left out of a normal ls.', hint: 'The job told you the path. Remove its folder with rm -r.', command: 'sudo rm -r /tmp/.x', met: (w) => !w.files[MINER] },
      { text: 'Now stop the process, and check that it stays gone', why: 'Its number changes after each restart, so look it up again.', hint: 'ps aux, then sudo kill with the number.', command: 'sudo kill PID', met: (w) => !w.procs.some((p) => p.cmd === './kworkerd') },
    ],
    view: ([seen, traced, job, bin, gone]) => scene({
      bad: [...(traced && !job ? ['cron'] : []), ...(traced && !bin ? ['bin'] : []), ...(gone ? [] : ['proc'])], off: [...(job ? ['cron'] : []), ...(bin ? ['bin'] : []), ...(gone ? ['proc'] : [])], ok: gone ? ['cpu'] : [],
      send: [...(job ? [] : [['cron', 'proc', traced ? 'every minute' : '?', 'bad']]), ...(gone ? [] : [['proc', 'cpu', '98% busy', 'bad']])] as Step['send'],
      note: { ...(seen && !gone && { proc: 'runs as www-data' }), ...(gone && { cpu: 'quiet again' }) },
    }),
    debrief: 'You removed the cause before the symptom, so it stayed gone. But an intruder ran code here. The safe ending is a fresh server, with the hole in the web app closed.',
  },
];
