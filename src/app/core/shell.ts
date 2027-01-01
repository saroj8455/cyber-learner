// A small make-believe Linux server for the practice missions. It is only data in memory: nothing here can reach
// the reader's computer. It copies the parts of real behaviour the missions teach, including permissions and sudo.

export interface FileNode { dir?: boolean; mode: number; owner: string; group: string; text: string; size: number; at: string }
export interface Proc { pid: number; user: string; cpu: number; cmd: string }
export interface Service { about: string; running: boolean; enabled: boolean; user: string; pid: number; cmd: string; listen?: string }
export interface World {
  host: string;
  cwd: string;
  files: Record<string, FileNode>;
  procs: Proc[];
  services: Record<string, Service>;
  journal: Record<string, string>;
  /** Size of the disk mounted at /var, in bytes. */
  disk: number;
  locked: string[];
  answers: string[];
  history: string[];
  /** Everything printed so far, so a mission can tell what the learner has found. */
  seen: string;
  /** Runs after each command line: cron jobs and other things that happen by themselves. */
  tick?: (w: World) => void;
}
export interface Result { out: string; err: string; code: number; clear?: boolean }

export const USER = 'deploy';
const groups: Record<string, string[]> = { deploy: ['deploy', 'ops', 'adm'], root: ['root'] };
const NOW = 'Jan 12 09:00';
const KB = 1024, MB = KB * 1024, GB = MB * 1024;

// ---------- building a world ----------
type Spec = { dir?: boolean; mode?: number; owner?: string; group?: string; text?: string; size?: number; at?: string };
export function file(s: Spec = {}): FileNode {
  const text = s.text ?? '';
  return { dir: s.dir, mode: s.mode ?? (s.dir ? 0o755 : 0o644), owner: s.owner ?? 'root', group: s.group ?? s.owner ?? 'root', text, size: s.size ?? (s.dir ? 4096 : text.length), at: s.at ?? 'Jan 10 08:12' };
}
export function makeWorld(files: Record<string, Spec>, rest: Partial<World> = {}): World {
  const all: Record<string, FileNode> = { '/': file({ dir: true }) };
  const base: Record<string, Spec> = {
    '/tmp': { dir: true, mode: 0o1777 }, '/root': { dir: true, mode: 0o700 }, '/home/deploy': { dir: true, owner: 'deploy' },
    '/etc/hostname': { text: 'web-1\n' }, '/etc/passwd': { text: 'root:x:0:0:root:/root:/bin/bash\nwww-data:x:33:33:www-data:/var/www:/usr/sbin/nologin\ndeploy:x:1001:1001::/home/deploy:/bin/bash\nbackup:x:1002:1002::/home/backup:/bin/bash\n' },
    '/etc/shadow': { mode: 0o640, group: 'shadow', text: 'root:*:20000:0:99999:7:::\n' },
  };
  for (const [path, spec] of Object.entries({ ...base, ...files })) {
    for (let p = parent(path); p !== '/' && !all[p]; p = parent(p)) all[p] = file({ dir: true });
    all[path] = file(spec);
  }
  return { host: 'web-1', cwd: '/home/deploy', files: all, procs: [], services: {}, journal: {}, disk: 50 * GB, locked: [], answers: [], history: [], seen: '', ...rest };
}

// ---------- paths and permissions ----------
const parent = (p: string) => p.slice(0, p.lastIndexOf('/')) || '/';
const base = (p: string) => p.slice(p.lastIndexOf('/') + 1) || '/';
export function resolve(cwd: string, p: string): string {
  const out: string[] = [];
  for (const part of (p.startsWith('~') ? '/home/deploy' + p.slice(1) : p.startsWith('/') ? p : `${cwd}/${p}`).split('/')) {
    if (part === '..') out.pop(); else if (part && part !== '.') out.push(part);
  }
  return '/' + out.join('/');
}
const children = (w: World, dir: string) => Object.keys(w.files).filter((p) => p !== '/' && parent(p) === dir).sort();
const tree = (w: World, top: string) => Object.keys(w.files).filter((p) => p === top || p.startsWith(top === '/' ? '/' : top + '/')).sort();

function allowed(w: World, path: string, bit: number, user: string): boolean {
  if (user === 'root') return true;
  for (let p = path; p !== '/';) { p = parent(p); if (!has(w.files[p], 1, user)) return false; }
  return has(w.files[path], bit, user);
}
function has(n: FileNode | undefined, bit: number, user: string): boolean {
  if (!n) return false;
  const shift = n.owner === user ? 6 : (groups[user] ?? [user]).includes(n.group) ? 3 : 0;
  return !!((n.mode >> shift) & bit);
}
const letters = (n: FileNode) => {
  const s = [6, 3, 0].flatMap((k) => [4, 2, 1].map((b, i) => ((n.mode >> k) & b ? 'rwx'[i] : '-')));
  if (n.mode & 0o4000) s[2] = s[2] === 'x' ? 's' : 'S';
  if (n.mode & 0o1000) s[8] = s[8] === 'x' ? 't' : 'T';
  return (n.dir ? 'd' : '-') + s.join('');
};
const human = (b: number) => {
  for (const [u, s] of [['G', GB], ['M', MB], ['K', KB]] as const) if (b >= s) { const n = b / s; return (n < 10 ? (Math.ceil(n * 10) / 10).toFixed(1).replace(/\.0$/, '') : Math.ceil(n)) + u; }
  return String(b);
};
const unhuman = (s: string) => parseFloat(s) * ({ K: KB, M: MB, G: GB }[/^[\d.]+([KMG])/.exec(s)?.[1] ?? ''] ?? 1) || 0;
const used = (w: World) => tree(w, '/var').reduce((n, p) => n + w.files[p].size, 0);

// ---------- reading a command line ----------
interface Token { v: string; op?: boolean; quoted?: boolean }
function lex(line: string): Token[] {
  const out: Token[] = [];
  let cur = null as Token | null;
  const push = () => { if (cur) out.push(cur); cur = null; };
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === "'" || c === '"') {
      const end = line.indexOf(c, i + 1);
      if (end < 0) throw new Error(`missing closing ${c}`);
      cur = { v: (cur?.v ?? '') + line.slice(i + 1, end), quoted: true }; i = end;
    } else if (c === '\\' && i + 1 < line.length) { cur = { v: (cur?.v ?? '') + line[++i], quoted: true };
    } else if (/\s/.test(c)) push();
    else if (c === '#' && !cur) break;
    else if (/^2>(&1|\s*\/dev\/null)/.test(line.slice(i)) && !cur) { const m = /^2>(&1|\s*\/dev\/null)/.exec(line.slice(i))![0]; out.push({ v: m === '2>&1' ? '2>&1' : '2>', op: true }); i += m.length - 1;
    } else if ('|;>&<'.includes(c)) {
      push();
      const two = line.slice(i, i + 2), op = ['&&', '||', '>>'].includes(two) ? two : c;
      if (op === '&' || op === '<') throw new Error(`"${op}" is not available here`);
      out.push({ v: op, op: true }); i += op.length - 1;
    } else {
      if (c === '$' && '({'.includes(line[i + 1] ?? ' ')) throw new Error('$( ) and ${ } are not available here');
      cur = { v: (cur?.v ?? '') + c, quoted: cur?.quoted };
    }
  }
  push();
  return out;
}
const wild = (p: string) => new RegExp('^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
function expand(w: World, t: Token): string[] {
  if (t.quoted || !/[*?]/.test(t.v)) return [t.v];
  const cut = t.v.lastIndexOf('/') + 1, dir = t.v.slice(0, cut), name = t.v.slice(cut);
  const hits = children(w, resolve(w.cwd, dir || '.')).map(base).filter((n) => wild(name).test(n) && (name[0] === '.' || n[0] !== '.'));
  return hits.length ? hits.map((n) => dir + n) : [t.v];
}

/** Run one line typed by the learner. Changes the world. */
export function exec(w: World, line: string): Result {
  const total: Result = { out: '', err: '', code: 0 };
  if (!line.trim()) return total;
  w.history.push(line.trim());
  try {
    const tokens = lex(line);
    let job: Token[] = [], join = ';';
    const flush = () => {
      if (!job.length) { if (join !== ';') throw new Error('a command is missing'); return; }
      if (join === ';' || (join === '&&') === (total.code === 0)) {
        const r = pipeline(w, job);
        total.out += r.out; total.err += r.err; total.code = r.code; total.clear ||= r.clear;
      }
      job = [];
    };
    for (const t of tokens) { if (t.op && ['&&', '||', ';'].includes(t.v)) { flush(); join = t.v; } else job.push(t); }
    flush();
  } catch (e) { total.err += `bash: ${(e as Error).message}\n`; total.code = 2; }
  w.seen += total.out;
  w.tick?.(w);
  return total;
}

function pipeline(w: World, tokens: Token[]): Result {
  const parts: Token[][] = [[]];
  for (const t of tokens) if (t.op && t.v === '|') parts.push([]); else parts.at(-1)!.push(t);
  let last: Result = { out: '', err: '', code: 0 }, err = '', input: string | null = null;
  for (const part of parts) {
    const args: string[] = [];
    let to = '', append = false, quiet = false, both = false;
    for (let i = 0; i < part.length; i++) {
      const t = part[i];
      if (!t.op) args.push(...expand(w, t));
      else if (t.v === '2>') quiet = true;
      else if (t.v === '2>&1') both = true;
      else { to = part[++i]?.v; append = t.v === '>>'; if (!to) throw new Error('a file name is missing after >'); }
    }
    if (!args.length) throw new Error('a command is missing');
    last = run(w, args, input, USER);
    if (both) { last.out += last.err; last.err = ''; }
    if (!quiet) err += last.err;
    if (to && to !== '/dev/null') { // the shell opens the file as the learner, even for sudo commands, as on a real system
      const path = resolve(w.cwd, to), node = w.files[path];
      if (node?.dir) { err += `bash: ${to}: Is a directory\n`; last.code = 1; }
      else if (!allowed(w, node ? path : parent(path), 2, USER)) { err += `bash: ${to}: Permission denied\n`; last.code = 1; }
      else { const text = (append && node ? node.text : '') + last.out; w.files[path] = { ...(node ?? file({ owner: USER })), text, size: text.length, at: NOW }; }
    }
    if (to) last.out = '';
    input = last.out;
  }
  return { ...last, err };
}

// ---------- commands ----------
interface Call { w: World; args: string[]; input: string | null; user: string }
type Command = (c: Call) => Result | string;
const ok = (out = ''): Result => ({ out, err: '', code: 0 });
const bad = (err: string, code = 1): Result => ({ out: '', err: err + '\n', code });
const lines = (s: string) => (s ? s.replace(/\n$/, '').split('\n') : []);
const text = (l: string[]) => (l.length ? l.join('\n') + '\n' : '');

/** Split -abc style options from the rest. Letters in `valued` take the next word, or the rest of their own. */
function options(args: string[], valued = '', known = '') {
  const on = new Map<string, string>(), rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--') { rest.push(...args.slice(i + 1)); break; }
    if (a.startsWith('--')) { const [k, v] = a.slice(2).split('='); on.set(k, v ?? ''); continue; }
    if (!/^-./.test(a)) { rest.push(a); continue; }
    for (let j = 1; j < a.length; j++) {
      if (valued.includes(a[j])) { on.set(a[j], a.slice(j + 1) || (args[++i] ?? '')); break; }
      if (known && !known.includes(a[j])) throw new Error(`option -${a[j]} is not available here`);
      on.set(a[j], '');
    }
  }
  return { on, rest };
}

/** Text from named files, or from the pipe when there are none. */
function read({ w, input, user }: Call, name: string, paths: string[]): { parts: { path: string; text: string }[]; err: string } {
  if (!paths.length) return { parts: [{ path: '', text: input ?? '' }], err: input === null ? `${name}: give it a file name, or pipe something into it\n` : '' };
  let err = '';
  const parts = paths.flatMap((p) => {
    const path = resolve(w.cwd, p), n = w.files[path];
    const why = !n ? 'No such file or directory' : n.dir ? 'Is a directory' : !allowed(w, path, 4, user) ? 'Permission denied' : '';
    if (why) { err += `${name}: ${p}: ${why}\n`; return []; }
    return [{ path: p, text: n.size > 5 * MB && n.text ? n.text + `[... ${human(n.size)} in total, only the start is shown]\n` : n.text }];
  });
  return { parts, err };
}
const filter = (c: Call, name: string, paths: string[], change: (l: string[]) => string[]): Result => {
  const r = read(c, name, paths);
  return { out: text(change(r.parts.flatMap((p) => lines(p.text)))), err: r.err, code: r.err ? 1 : 0 };
};
const procs = (w: World): Proc[] => [
  { pid: 1, user: 'root', cpu: 0, cmd: '/sbin/init' },
  ...Object.values(w.services).filter((s) => s.running).map((s) => ({ pid: s.pid, user: s.user, cpu: 0.3, cmd: s.cmd })),
  ...w.procs,
].sort((a, b) => a.pid - b.pid);

const commands: Record<string, [help: string, run: Command]> = {
  help: ['list the commands', () => text(['Commands you can use here:', ...Object.entries(commands).map(([k, [h]]) => `  ${k.padEnd(11)}${h}`), '', 'Join them with |, >, >>, &&, || and ;'])],
  ls: ['list files: ls -la /srv', ({ w, args, user }) => {
    const { on, rest } = options(args, '', 'lahd1trS'), out: string[] = [];
    let err = '';
    const loose: string[] = []; // plain file names, shown on one line
    const row = (p: string, name: string) => {
      const n = w.files[p];
      return on.has('l') ? `${letters(n)} ${n.dir ? 2 : 1} ${n.owner.padEnd(8)} ${n.group.padEnd(8)} ${(on.has('h') ? human(n.size) : String(n.size)).padStart(on.has('h') ? 5 : 11)} ${n.at} ${name}` : name;
    };
    const targets = (rest.length ? rest : ['.']).map((t) => ({ t, p: resolve(w.cwd, t) }));
    for (const { t, p } of targets) {
      const n = w.files[p];
      if (!n) { err += `ls: cannot access '${t}': No such file or directory\n`; continue; }
      if (!n.dir || on.has('d')) { (on.has('l') || on.has('1') ? out : loose).push(row(p, t)); continue; }
      if (!allowed(w, p, 4, user)) { err += `ls: cannot open directory '${t}': Permission denied\n`; continue; }
      if (targets.length > 1) out.push(`${t}:`);
      let kids = children(w, p).filter((k) => on.has('a') || base(k)[0] !== '.');
      if (on.has('S')) kids = kids.sort((a, b) => w.files[b].size - w.files[a].size);
      const rows = kids.map((k) => row(k, base(k)));
      if (on.has('l') || on.has('1')) out.push(...rows); else if (rows.length) out.push(rows.join('  '));
    }
    if (loose.length) out.unshift(loose.join('  '));
    return { out: text(out), err, code: err ? 2 : 0 };
  }],
  cd: ['go to a folder', ({ w, args, user }) => {
    const p = resolve(w.cwd, args[0] ?? '~'), n = w.files[p];
    if (!n) return bad(`bash: cd: ${args[0]}: No such file or directory`);
    if (!n.dir) return bad(`bash: cd: ${args[0]}: Not a directory`);
    if (!allowed(w, p, 1, user)) return bad(`bash: cd: ${args[0]}: Permission denied`);
    w.cwd = p;
    return ok();
  }],
  pwd: ['show where you are', ({ w }) => w.cwd + '\n'],
  cat: ['show a file', (c) => { const r = read(c, 'cat', c.args); return { out: r.parts.map((p) => p.text).join(''), err: r.err, code: r.err ? 1 : 0 }; }],
  head: ['first lines: head -n 5 file', (c) => { const { on, rest } = options(c.args.map((a) => a.replace(/^-(\d+)$/, '-n$1')), 'n', 'n'); return filter(c, 'head', rest, (l) => l.slice(0, +(on.get('n') ?? 10))); }],
  tail: ['last lines: tail -n 5 file', (c) => { const { on, rest } = options(c.args.map((a) => a.replace(/^-(\d+)$/, '-n$1')), 'n', 'n'); const n = +(on.get('n') ?? 10); return filter(c, 'tail', rest, (l) => (n ? l.slice(-n) : [])); }],
  grep: ['find lines: grep -i word file', (c) => {
    const { on, rest } = options(c.args, '', 'ivcnrREoFhl');
    if (!rest.length) return bad('usage: grep [-i] [-v] [-c] [-n] [-o] [-r] [-E] PATTERN [FILE...]', 2);
    let p = rest[0];
    if (on.has('F')) p = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    else if (!on.has('E')) p = p.replace(/\\?[+?|(){}]/g, (m) => (m.length === 2 ? m[1] : '\\' + m)); // plain grep treats these the other way round
    let re: RegExp;
    try { re = new RegExp(p, on.has('i') ? 'gi' : 'g'); } catch { return bad('grep: that pattern is not valid', 2); }
    const deep = on.has('r') || on.has('R');
    const paths = deep ? (rest.slice(1).length ? rest.slice(1) : ['.']).flatMap((t) => tree(c.w, resolve(c.w.cwd, t)).filter((f) => !c.w.files[f].dir)) : rest.slice(1);
    const r = read(c, 'grep', paths), many = (paths.length > 1 || deep) && !on.has('h'), out: string[] = [];
    for (const part of r.parts) {
      const tag = many ? part.path + ':' : '';
      const hit = lines(part.text).map((l, i) => ({ l, i })).filter(({ l }) => (l.search(re) >= 0) !== on.has('v'));
      if (on.has('l')) { if (hit.length) out.push(part.path); }
      else if (on.has('c')) out.push(tag + hit.length);
      else for (const { l, i } of hit) for (const s of on.has('o') ? l.match(re) ?? [] : [l]) out.push(tag + (on.has('n') ? `${i + 1}:` : '') + s);
    }
    return { out: text(out), err: r.err, code: r.err ? 2 : out.some((l) => l !== '0') ? 0 : 1 };
  }],
  find: ['search for files: find /srv -type f', ({ w, args, user }) => {
    const starts: string[] = [];
    while (args.length && !args[0].startsWith('-')) starts.push(args.shift()!);
    const tests: ((p: string, n: FileNode) => boolean)[] = [];
    let list = false;
    for (let i = 0; i < args.length; i++) {
      const a = args[i], v = () => { if (args[i + 1] === undefined) throw new Error(`find: ${a} needs a value`); return args[++i]; };
      if (a === '-type') { const t = v(); tests.push((_, n) => !!n.dir === (t === 'd')); }
      else if (a === '-name' || a === '-iname') { const re = new RegExp(wild(v()).source, a === '-iname' ? 'i' : ''); tests.push((p) => re.test(base(p))); }
      else if (a === '-user') { const u = v(); tests.push((_, n) => n.owner === u); }
      else if (a === '-perm') {
        const m = v(), bits = parseInt(m.replace(/^[-/]/, ''), 8);
        if (isNaN(bits)) return bad('find: give -perm a number, such as -0002');
        tests.push((_, n) => (m[0] === '-' ? (n.mode & bits) === bits : m[0] === '/' ? !!(n.mode & bits) : (n.mode & 0o7777) === bits));
      } else if (a === '-size') { const s = v(), b = unhuman(s.replace(/^[+-]/, '').toUpperCase()); tests.push((_, n) => (s[0] === '+' ? n.size > b : s[0] === '-' ? n.size < b : Math.abs(n.size - b) < 1)); }
      else if (a === '-ls') list = true;
      else if (a !== '-print' && a !== '-xdev') return bad(`find: ${a} is not available here`);
    }
    let err = '';
    const out = (starts.length ? starts : ['.']).flatMap((s) => {
      const top = resolve(w.cwd, s);
      if (!w.files[top]) { err += `find: '${s}': No such file or directory\n`; return []; }
      const shut = tree(w, top).filter((p) => w.files[p].dir && !allowed(w, p, 4, user));
      shut.filter((p) => !shut.some((q) => p.startsWith(q + '/'))).forEach((p) => { err += `find: '${p}': Permission denied\n`; });
      return tree(w, top).filter((p) => !shut.some((q) => p.startsWith(q + '/')) && tests.every((t) => t(p, w.files[p])))
        .map((p) => (list ? `${letters(w.files[p])} ${w.files[p].owner} ${w.files[p].group} ${w.files[p].size} ` : '') + (s.startsWith('/') ? p : s.replace(/\/$/, '') + p.slice(top.length)));
    });
    return { out: text(out), err, code: err ? 1 : 0 };
  }],
  chmod: ['change permissions: chmod 640 file', ({ w, args, user }) => {
    const deep = args[0] === '-R' && !!args.shift(), [mode, ...paths] = args;
    if (!paths.length) return bad('usage: chmod MODE FILE   (MODE is like 640 or o-rwx)');
    return each(w, 'chmod', paths, (path) => {
      if (user !== 'root' && w.files[path].owner !== user) return 'Operation not permitted';
      for (const p of deep ? tree(w, path) : [path]) {
        const n = w.files[p], next = newMode(n.mode, mode);
        if (next === null) throw new Error(`chmod: '${mode}' is not a mode I know. Try 640 or o-rwx`);
        w.files[p] = { ...n, mode: next };
      }
      return '';
    });
  }],
  chown: ['change owner: sudo chown user:group file', ({ w, args, user }) => {
    const deep = args[0] === '-R' && !!args.shift(), [who, ...paths] = args;
    if (!paths.length) return bad('usage: chown USER[:GROUP] FILE');
    const [owner, group] = who.split(':');
    return each(w, 'chown', paths, (path) => {
      if (user !== 'root') return 'Operation not permitted';
      for (const p of deep ? tree(w, path) : [path]) w.files[p] = { ...w.files[p], owner: owner || w.files[p].owner, group: group || w.files[p].group };
      return '';
    });
  }],
  rm: ['delete files: rm file', ({ w, args, user }) => {
    const { on, rest } = options(args, '', 'rRfv');
    if (!rest.length) return bad('rm: missing file name');
    return each(w, 'rm', rest, (path) => {
      if (path === '/') return 'refusing to remove the whole system';
      if (w.files[path].dir && !on.has('r') && !on.has('R')) return 'Is a directory';
      if (!allowed(w, parent(path), 2, user)) return 'Permission denied';
      tree(w, path).forEach((p) => delete w.files[p]);
      if (w.cwd === path || w.cwd.startsWith(path + '/')) w.cwd = '/home/deploy';
      return '';
    }, on.has('f'));
  }],
  truncate: ['empty a file: truncate -s 0 file', ({ w, args, user }) => {
    const { on, rest } = options(args, 's', 's');
    if (on.get('s') !== '0' || !rest.length) return bad('usage here: truncate -s 0 FILE');
    return each(w, 'truncate', rest, (path) => {
      if (w.files[path].dir) return 'Is a directory';
      if (!allowed(w, path, 2, user)) return 'Permission denied';
      w.files[path] = { ...w.files[path], text: '', size: 0, at: NOW };
      return '';
    });
  }],
  sort: ['sort lines: sort -rn', (c) => {
    const { on, rest } = options(c.args, '', 'rnhu');
    return filter(c, 'sort', rest, (l) => {
      const by = on.has('h') ? (a: string, b: string) => unhuman(a.trim()) - unhuman(b.trim()) : on.has('n') ? (a: string, b: string) => (parseFloat(a) || 0) - (parseFloat(b) || 0) : () => 0;
      const s = [...l].sort((a, b) => by(a, b) || (a < b ? -1 : a > b ? 1 : 0));
      if (on.has('r')) s.reverse();
      return on.has('u') ? [...new Set(s)] : s;
    });
  }],
  uniq: ['merge repeated lines: sort | uniq -c', (c) => {
    const { on, rest } = options(c.args, '', 'cd');
    return filter(c, 'uniq', rest, (l) => {
      const runs: [string, number][] = [];
      for (const s of l) if (runs.at(-1)?.[0] === s) runs.at(-1)![1]++; else runs.push([s, 1]);
      return runs.filter((r) => !on.has('d') || r[1] > 1).map(([s, n]) => (on.has('c') ? `${String(n).padStart(7)} ${s}` : s));
    });
  }],
  wc: ['count lines: wc -l', (c) => { const { rest } = options(c.args, '', 'l'); return filter(c, 'wc', rest, (l) => [String(l.length)]); }],
  cut: ["pick columns: cut -d ' ' -f 1", (c) => {
    const { on, rest } = options(c.args, 'df'), want = (on.get('f') ?? '').split(',').map(Number);
    if (!want[0]) return bad("usage: cut -d ' ' -f 1,3");
    return filter(c, 'cut', rest, (l) => l.map((s) => { const f = s.split(on.get('d') || '\t'); return f.length < 2 ? s : want.map((n) => f[n - 1] ?? '').join(on.get('d') || '\t'); }));
  }],
  awk: ["print columns: awk '{print $1}'", (c) => {
    const m = /^\s*(?:\/(.+)\/\s*)?\{\s*print\s*([^}]*)\}\s*$/.exec(c.args[0] ?? '');
    if (!m) return bad("awk: only programs like '{print $1, $3}' or '/word/ {print $2}' work here", 2);
    const pick = m[2].split(',').map((f) => f.trim()).filter(Boolean), re = m[1] ? new RegExp(m[1]) : null;
    if (pick.some((f) => !/^(\$\d+|\$NF|\$\(NF-\d+\)|"[^"]*")$/.test(f))) return bad('awk: print can use $1, $2, $NF and "text" here', 2);
    return filter(c, 'awk', c.args.slice(1), (l) => l.filter((s) => !re || re.test(s)).map((s) => {
      const f = s.trim().split(/\s+/);
      return pick.length ? pick.map((k) => (k[0] === '"' ? k.slice(1, -1) : k === '$0' ? s : k === '$NF' ? f.at(-1) ?? '' : k.startsWith('$(') ? f[f.length - 1 - +k.slice(5, -1)] ?? '' : f[+k.slice(1) - 1] ?? '')).join(' ') : s;
    }));
  }],
  echo: ['print text', ({ args }) => args.join(' ') + '\n'],
  ps: ['list processes: ps aux', ({ w }) => text(['USER         PID %CPU COMMAND', ...procs(w).map((p) => `${p.user.padEnd(8)} ${String(p.pid).padStart(7)} ${p.cpu.toFixed(1).padStart(4)} ${p.cmd}`)])],
  kill: ['stop a process: sudo kill PID', ({ w, args, user }) => {
    const pids = args.filter((a) => !a.startsWith('-'));
    if (!pids.length || pids.some((p) => !/^\d+$/.test(p))) return bad('usage: kill PID   (find the number with ps aux)');
    for (const id of pids) {
      const p = procs(w).find((x) => x.pid === +id);
      if (!p) return bad(`bash: kill: (${id}) - No such process`);
      if (user !== 'root' && p.user !== user) return bad(`bash: kill: (${id}) - Operation not permitted`);
      if (p.pid === 1) return bad('kill: process 1 keeps the whole system running, so leave it alone');
      w.procs = w.procs.filter((x) => x.pid !== p.pid);
      const s = Object.values(w.services).find((x) => x.pid === p.pid);
      if (s) s.running = false;
    }
    return ok();
  }],
  ss: ['list open ports: sudo ss -tlnp', ({ w, args, user }) => {
    const { on } = options(args, '', 'tulnpa');
    return text([`State   Local Address:Port${on.has('p') ? '      Process' : ''}`, ...Object.entries(w.services).filter(([, s]) => s.running && s.listen)
      .map(([, s]) => `LISTEN  ${s.listen!.padEnd(18)}${on.has('p') && user === 'root' ? ` users:(("${base(s.cmd.split(' ')[0])}",pid=${s.pid}))` : ''}`.trimEnd())]);
  }],
  systemctl: ['manage services: systemctl status nginx', ({ w, args, user }) => {
    const { on, rest } = options(args), [verb, ...names] = rest;
    if (!verb || verb === 'list-units') return text(['UNIT                 ACTIVE   DESCRIPTION', ...Object.entries(w.services).map(([k, s]) => `${(k + '.service').padEnd(20)} ${(s.running ? 'active' : 'inactive').padEnd(8)} ${s.about}`)]);
    if (!names.length) return bad(`systemctl ${verb}: which service? Run "systemctl" to list them`);
    let out = '', code = 0;
    for (const raw of names) {
      const name = raw.replace(/\.service$/, ''), s = w.services[name];
      if (!s) return bad(`Unit ${name}.service could not be found.`, 4);
      if (verb === 'status') { out += `${s.running ? '●' : '○'} ${name}.service - ${s.about}\n   Loaded: loaded (${s.enabled ? 'enabled' : 'disabled'})\n   Active: ${s.running ? `active (running), main PID ${s.pid}` : 'inactive (dead)'}\n`; code = s.running ? 0 : 3; continue; }
      if (verb === 'is-active') { out += s.running ? 'active\n' : 'inactive\n'; code = s.running ? 0 : 3; continue; }
      if (!['start', 'stop', 'restart', 'enable', 'disable'].includes(verb)) return bad(`systemctl: "${verb}" is not available here`);
      if (user !== 'root') return bad(`Failed to ${verb} ${name}.service: Access denied. Try it with sudo.`);
      if (verb === 'start' || verb === 'restart' || (verb === 'enable' && on.has('now'))) {
        if (used(w) >= w.disk) return bad(`Job for ${name}.service failed. See "journalctl -u ${name}".`);
        s.running = true;
      }
      if (verb === 'stop' || (verb === 'disable' && on.has('now'))) s.running = false;
      if (verb === 'enable') s.enabled = true;
      if (verb === 'disable') s.enabled = false;
    }
    return { out, err: '', code };
  }],
  journalctl: ['read service logs: journalctl -u nginx', ({ w, args }) => {
    const { on } = options(args, 'un'), unit = (on.get('u') ?? on.get('unit') ?? '').replace(/\.service$/, '');
    const all = lines(unit ? w.journal[unit] ?? '' : Object.values(w.journal).join(''));
    return all.length ? text(on.has('n') ? all.slice(-(+on.get('n')! || 10)) : all) : '-- No entries --\n';
  }],
  df: ['free disk space: df -h', ({ w }) => {
    const row = (d: string, size: number, use: number, m: string) => `${d.padEnd(11)} ${human(size).padStart(5)} ${human(use).padStart(5)} ${human(Math.max(size - use, 0)).padStart(5)} ${String(Math.min(100, Math.ceil((100 * use) / size))).padStart(3)}% ${m}`;
    return text(['Filesystem   Size  Used Avail Use% Mounted on', row('/dev/sda1', 20 * GB, 6.2 * GB, '/'), row('/dev/sdb1', w.disk, used(w), '/var')]);
  }],
  du: ['size of folders: sudo du -h /var', ({ w, args, user }) => {
    const { on, rest } = options(args, 'd', 'shaxcd'), depth = on.has('s') ? 0 : +(on.get('max-depth') ?? on.get('d') ?? 99);
    let err = '';
    const out = (rest.length ? rest : ['.']).flatMap((t) => {
      const top = resolve(w.cwd, t);
      if (!w.files[top]) { err += `du: cannot access '${t}': No such file or directory\n`; return []; }
      const level = (p: string) => p.slice(top === '/' ? 0 : top.length).split('/').filter(Boolean).length;
      return tree(w, top).filter((p) => level(p) <= depth && (w.files[p].dir || on.has('a') || p === top)).reverse().flatMap((p) => {
        if (w.files[p].dir && !allowed(w, p, 4, user)) { err += `du: cannot read directory '${p}': Permission denied\n`; return []; }
        const size = tree(w, p).reduce((n, q) => n + w.files[q].size, 0);
        return [`${on.has('h') ? human(size) : Math.ceil(size / KB)}\t${p}`];
      });
    });
    return { out: text(out), err, code: err ? 1 : 0 };
  }],
  crontab: ['your scheduled jobs: crontab -l', ({ user }) => bad(`no crontab for ${user}`)],
  passwd: ['lock a password: sudo passwd -l user', ({ w, args, user }) => {
    if (args[0] !== '-l' || !args[1]) return bad('usage here: passwd -l USER');
    if (user !== 'root') return bad('passwd: Permission denied.');
    if (!w.files['/etc/passwd'].text.includes(`\n${args[1]}:`)) return bad(`passwd: user '${args[1]}' does not exist`);
    w.locked.push(args[1]);
    return ok('passwd: password changed.\n');
  }],
  sudo: ['run one command as root', ({ w, args, input }) => (args.length ? run(w, args, input, 'root') : bad('usage: sudo COMMAND'))],
  whoami: ['who you are', ({ user }) => user + '\n'],
  id: ['your user and groups', ({ user }) => (user === 'root' ? 'uid=0(root) gid=0(root) groups=0(root)\n' : 'uid=1001(deploy) gid=1001(deploy) groups=1001(deploy),4(adm),27(sudo),1100(ops)\n')],
  hostname: ['name of this machine', ({ w }) => w.host + '\n'],
  history: ['what you typed', ({ w }) => text(w.history.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`))],
  answer: ['report what you found: answer 10.0.0.1', ({ w, args }) => { if (!args[0]) return bad('usage: answer WHAT-YOU-FOUND'); w.answers.push(args.join(' ').toLowerCase()); return ok('Noted.\n'); }],
  clear: ['empty the screen', () => ({ out: '', err: '', code: 0, clear: true })],
};
export const commandNames = Object.keys(commands);

function run(w: World, [name, ...args]: string[], input: string | null, user: string): Result {
  const c = Object.hasOwn(commands, name) ? commands[name] : undefined;
  if (!c) return bad(`${name}: command not found here. Type "help" to see what is.`, 127);
  const r = c[1]({ w, args, input, user });
  return typeof r === 'string' ? ok(r) : r;
}
function each(w: World, name: string, paths: string[], act: (path: string) => string, quiet = false): Result {
  let err = '';
  for (const p of paths) {
    const path = resolve(w.cwd, p), why = w.files[path] ? act(path) : quiet ? '' : 'No such file or directory';
    if (why) err += `${name}: '${p}': ${why}\n`;
  }
  return { out: '', err, code: err ? 1 : 0 };
}
function newMode(old: number, m: string): number | null {
  if (/^[0-7]{3,4}$/.test(m)) return parseInt(m, 8);
  let mode = old;
  for (const part of m.split(',')) {
    const x = /^([ugoa]*)([-+=])([rwx]*)$/.exec(part);
    if (!x) return null;
    const bits = [...x[3]].reduce((n, c) => n | { r: 4, w: 2, x: 1 }[c]!, 0);
    for (const who of !x[1] || x[1].includes('a') ? 'ugo' : x[1]) {
      const s = { u: 6, g: 3, o: 0 }[who]!;
      mode = x[2] === '+' ? mode | (bits << s) : x[2] === '-' ? mode & ~(bits << s) : (mode & ~(7 << s)) | (bits << s);
    }
  }
  return mode;
}

/** Tab key: finish a command or file name. Returns the new line and, when unclear, the choices. */
export function complete(w: World, line: string): { line: string; choices: string[] } {
  const word = /[^\s|;&>]*$/.exec(line)![0], before = line.slice(0, line.length - word.length);
  const first = /(^|[|;&])\s*(sudo\s+)?$/.test(before);
  const cut = word.lastIndexOf('/') + 1, dir = word.slice(0, cut), name = word.slice(cut);
  const pool = first && !cut ? commandNames : children(w, resolve(w.cwd, dir || '.')).filter((p) => name[0] === '.' || base(p)[0] !== '.').map((p) => base(p) + (w.files[p].dir ? '/' : ''));
  const hits = pool.filter((n) => n.startsWith(name));
  if (!hits.length) return { line, choices: [] };
  let common = hits[0];
  while (!hits.every((h) => h.startsWith(common))) common = common.slice(0, -1);
  return { line: before + dir + common + (hits.length === 1 && !common.endsWith('/') ? ' ' : ''), choices: hits.length > 1 && common === name ? hits : [] };
}
export const diskUse = (w: World) => used(w) / w.disk;
