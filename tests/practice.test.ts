import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { icons } from '../src/app/core/icons';
import { answer, dueNow, empty, finish, merge, parse } from '../src/app/core/progress';
import { ApiError, explain, kindOf, Trouble } from '../src/app/core/problems';
import { drawScene } from '../src/app/core/scene';
import { complete, exec, file, makeWorld } from '../src/app/core/shell';
import { checkHeaders } from '../src/app/core/header-check';
import { defences } from '../src/app/data/defences';
import { lessons } from '../src/app/data/lessons';
import { missions } from '../src/app/data/missions';
import { badges, finishedOn, paths } from '../src/app/data/paths';
import { START, scenarios, score, clock } from '../src/app/data/scenarios';

const drawable = (d: any, step: any, name: string) => {
  const has = (id: string) => assert.ok(d.nodes[id], `${name}: unknown node ${id}`);
  const linked = new Set(d.links.map((p: string[]) => [...p].sort().join()));
  for (const [x, y, icon] of Object.values<any>(d.nodes)) { assert.ok(icons[icon], `${name}: icon ${icon}`); assert.ok(x >= 60 && x <= 740 && y >= 80 && y <= 340, `${name}: node outside canvas`); }
  for (const k of ['hot', 'bad', 'ok', 'off']) (step[k] || []).forEach(has);
  Object.keys(step.note || {}).forEach(has);
  for (const [a, b, text] of step.send || []) { assert.ok(linked.has([a, b].sort().join()), `${name}: no link ${a}-${b}`); assert.ok(text.length <= 14, `${name}: ${text}`); }
  assert.doesNotMatch(drawScene(d, { title: '', body: '', ...step }, false, true), /undefined|NaN/);
};

test('every mission can be finished with the commands it teaches', () => {
  for (const m of missions) {
    assert.ok(lessons.some((l) => l.id === m.lesson) && icons[m.icon], m.id);
    const w = m.world(), met = m.goals.map((g) => g.met(w));
    assert.ok(met.every((x) => !x), `${m.id}: a goal is met before starting`);
    drawable(m, m.view(met), m.id);
    m.goals.forEach((g, i) => {
      const pid = w.procs.at(-1)?.pid, r = exec(w, g.command.replace('PID', String(pid)));
      assert.equal(r.err, '', `${m.id} goal ${i + 1}: ${r.err}`);
      assert.ok(g.met(w), `${m.id} goal ${i + 1} not met by: ${g.command}\n${r.out}`);
      met[i] = true;
      drawable(m, m.view([...met]), `${m.id} after ${i + 1}`);
    });
  }
});

test('a miner comes back until its cause is removed', () => {
  const w = missions.find((m) => m.id === 'it-came-back')!.world(), running = () => w.procs.length;
  exec(w, 'sudo kill 4812'); assert.equal(running(), 1);
  exec(w, 'sudo rm /etc/cron.d/dbus-helper'); exec(w, `sudo kill ${w.procs[0].pid}`); assert.equal(running(), 0);
});

test('shell: pipes, quotes, redirection and globs', () => {
  const w = makeWorld({ '/home/deploy/a.txt': { owner: 'deploy', text: 'b 2\na 10\nb 2\n' }, '/home/deploy/c d.txt': { owner: 'deploy', text: 'x\n' } });
  const out = (l: string) => { const r = exec(w, l); return r.err ? 'ERR ' + r.err : r.out; };
  assert.equal(out('sort a.txt | uniq -c'), '      1 a 10\n      2 b 2\n');
  assert.equal(out("awk '{print $2}' a.txt | sort -n | tail -1"), '10\n');
  assert.equal(out('cat "c d.txt"'), 'x\n'); assert.equal(out('ls *.txt'), 'a.txt  c d.txt\n');
  assert.equal(out('echo hi > n && cat n && echo more >> n ; wc -l n'), 'hi\n2\n');
  assert.equal(out('grep -c b a.txt'), '2\n'); assert.equal(out('grep zzz a.txt || echo none'), 'none\n');
  assert.equal(out('cat nope 2>/dev/null || echo gone'), 'gone\n');
  assert.equal(out("grep -E 'a|x' a.txt"), 'a 10\n'); assert.equal(out('cut -d " " -f 2 a.txt | head -n 1'), '2\n');
  for (const odd of ['|', 'ls |', 'echo "x', '>', 'ls && && ls', 'constructor', '$(ls)', 'find . -perm', 'chmod zz a.txt', 'grep "(" a.txt', 'grep -E "(" a.txt', 'sudo', 'kill abc', '   ', 'ls > /nodir/x']) assert.doesNotThrow(() => exec(w, odd), odd);
  assert.deepEqual(complete(w, 'cat a').line, 'cat a.txt '); assert.equal(complete(w, 'hist').line, 'history ');
});

test('shell: permissions', () => {
  const w = makeWorld({ '/srv/x': { mode: 0o600, text: 'secret\n' }, '/srv/d/y': { text: 'y\n' } });
  assert.match(exec(w, 'cat /srv/x').err, /Permission denied/); assert.equal(exec(w, 'sudo cat /srv/x').out, 'secret\n');
  assert.match(exec(w, 'sudo echo hi > /srv/x').err, /Permission denied/, 'the redirect runs without sudo');
  assert.match(exec(w, 'rm /srv/x').err, /Permission denied/); assert.match(exec(w, 'chmod 777 /srv/x').err, /not permitted/);
  exec(w, 'sudo chmod 4755 /srv/x'); assert.match(exec(w, 'ls -l /srv/x').out, /^-rwsr-xr-x/);
  exec(w, 'sudo chmod go-rx,u=rw /srv/x'); assert.equal(w.files['/srv/x'].mode & 0o777, 0o600);
  exec(w, 'sudo rm -r /srv/d'); assert.ok(!w.files['/srv/d/y']); assert.match(exec(w, 'sudo rm -rf /').err, /refusing/);
  assert.equal(file({ dir: true }).mode, 0o755);
});

test('every incident route ends, and good choices score well', () => {
  for (const s of scenarios) {
    s.lessons.forEach((id) => assert.ok(lessons.some((l) => l.id === id), `${s.id}: lesson ${id}`));
    const reached = new Set<string>(), totals: number[] = [];
    const walk = (id: string, m: number[], best: boolean, depth: number) => {
      const st = s.stages[id]; assert.ok(st, `${s.id}: no stage ${id}`); assert.ok(depth < 12, `${s.id}: loop`); reached.add(id);
      drawable(s, st.scene, `${s.id}/${id}`);
      assert.equal(st.choices.filter((c) => c.best).length, 1, `${s.id}/${id}: needs one best choice`);
      for (const c of st.choices) {
        const now = m.map((v, i) => Math.min(100, Math.max(0, v + c.effect[i])));
        if (c.next) walk(c.next, now, best && !!c.best, depth + 1); else { totals.push(score(now)); if (best && c.best) assert.ok(score(now) >= 90, `${s.id}: best route scores ${score(now)}`); }
      }
    };
    walk(s.first, START, true, 0);
    assert.equal(reached.size, Object.keys(s.stages).length, `${s.id}: unreachable stage`);
    assert.ok(Math.min(...totals) < 30, `${s.id}: worst route scores ${Math.min(...totals)}`);
  }
  assert.equal(clock('23:50', 20), 'Day 2, 00:10');
});

test('paths and demo accounts use real items', () => {
  const real = new Set([...lessons.map((l) => `lesson:${l.id}`), ...missions.map((m) => `mission:${m.id}`), ...scenarios.map((s) => `incident:${s.id}`)]);
  for (const p of paths) { assert.equal(new Set(p.items).size, p.items.length, p.id); p.items.forEach((i) => assert.ok(real.has(i), `${p.id}: ${i}`)); }
  badges.forEach((b) => { assert.ok(icons[b.icon], b.id); assert.equal(b.has(empty()), false, b.id); });
  const seed = readFileSync('server/seed.js', 'utf8'), names = new Set([...real].map((r) => r.split(':')[1]));
  const block = seed.slice(seed.indexOf('const starter'), seed.indexOf('export const people'));
  for (const [, id] of block.matchAll(/'([a-z-]+)'/g)) assert.ok(names.has(id), `seed: ${id}`);
  let p = empty(); for (const i of paths[0].items) { assert.equal(finishedOn(paths[0], p), null); p = finish(p, i); } assert.ok(finishedOn(paths[0], p));
});

test('every problem has words, an icon and a safe action', () => {
  const kinds: Trouble[] = ['offline', 'timeout', 'unreachable', 'server', 'input', 'credentials', 'expired', 'forbidden', 'missing', 'conflict', 'busy', 'file', 'page', 'unexpected'];
  for (const k of kinds) for (const repeatable of [true, false]) {
    const p = explain(new ApiError(k, '', 503), repeatable);
    assert.ok(p.title && p.text && icons[p.icon], k); assert.doesNotMatch(p.title + p.text + (p.tip ?? ''), /undefined|null|fetch|HTTP/, k);
  }
  for (const k of ['timeout', 'unreachable', 'server'] as const) { assert.equal(explain(new ApiError(k), true).action, 'Try again'); assert.equal(explain(new ApiError(k), false).action, undefined); assert.match(explain(new ApiError(k), false).tip!, /may still have gone through/); }
  assert.equal(explain(new ApiError('conflict', 'That email is taken.'), false).text, 'That email is taken.');
  assert.deepEqual([400, 401, 403, 404, 409, 429, 500, 502, 503, 504, 418].map((s) => kindOf(s, 'x')), ['input', 'expired', 'forbidden', 'missing', 'conflict', 'busy', 'server', 'unreachable', 'unreachable', 'unreachable', 'server']);
  assert.equal(kindOf(401, 'login'), 'credentials');
});

test('defend: topics are complete and their code is valid JavaScript', () => {
  const Code = Object.getPrototypeOf(async () => undefined).constructor;
  for (const d of defences) {
    drawable(d, d.attack.scene, d.id); drawable(d, d.fix.scene, d.id); assert.ok(icons[d.icon], d.id);
    d.lessons.forEach((l) => assert.ok(lessons.some((x) => x.id === l), `${d.id}: ${l}`));
    assert.ok(d.attack.wire.some((w) => w.mark === 'bad') && d.fix.wire.some((w) => w.mark === 'good') && d.rules.length >= 3 && d.plain, d.id);
    for (const code of [d.attack.node, d.fix.node]) assert.doesNotThrow(() => new Code(code.replace(/^import .*$/gm, '')), `${d.id}: ${code}`);
  }
});

test('header checker', () => {
  const run = (t: string) => checkHeaders(t), names = (t: string, level: string) => run(t).findings.filter((f) => f.level === level).map((f) => f.header);
  assert.equal(run('').kind, 'nothing'); assert.equal(run('hello there').kind, 'nothing');
  const req = 'GET / HTTP/1.1\nHost: a\nHost: b\nX-Role: admin\nContent-Length: 3\nTransfer-Encoding: chunked\nX-Forwarded-For: 1.2.3.4';
  assert.equal(run(req).kind, 'request'); assert.deepEqual(names(req, 'bad').sort(), ['content-length + transfer-encoding', 'host', 'x-role']); assert.deepEqual(names(req, 'warn'), ['x-forwarded-for']);
  assert.deepEqual(names('GET / HTTP/1.1\nHost: a\nX-Request-Id: 7\nAccept: */*', 'bad'), []);
  assert.deepEqual(names('GET / HTTP/1.1\nHost : a', 'bad'), ['Host']); assert.deepEqual(names('GET / HTTP/1.1\nHost: a\nX-Next: a%0d%0aSet-Cookie: b', 'bad'), ['x-next']);
  const res = 'HTTP/1.1 200 OK\r\nSet-Cookie: sessionid=1; Path=/\r\nSet-Cookie: theme=dark; HttpOnly; Secure; SameSite=Lax\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Credentials: true\r\nServer: nginx/1.18.0';
  assert.equal(run(res).kind, 'response'); assert.deepEqual(names(res, 'bad'), ['set-cookie: sessionid', 'access-control-allow-origin']); assert.ok(names(res, 'warn').includes('server')); assert.deepEqual(names(res, 'good'), ['set-cookie: theme']);
  const safe = "HTTP/2 200\nContent-Security-Policy: default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'\nX-Content-Type-Options: nosniff\nStrict-Transport-Security: max-age=1\nServer: nginx";
  assert.deepEqual(run(safe).findings.map((f) => f.level), ['good']);
  assert.ok(names(safe.replace("default-src 'self'", "default-src 'self' 'unsafe-inline'"), 'warn').includes('content-security-policy'));
  for (const d of ['GET / HTTP/1.1\nHost: a\nX-Role: x\nX-Original-URL: /\nAuthorization: Basic x\nOrigin: null', res, req]) for (const f of run(d).findings) if (f.topic) assert.ok(defences.some((x) => x.id === f.topic), f.topic);
});

test('progress: reviews, merging and backup files', () => {
  const day = (n: number) => new Date(Date.UTC(2027, 0, 1) + n * 86400000);
  let p = answer(empty(), 'https', true, day(0)); assert.deepEqual(p.reviews, {});
  p = answer(p, 'https', false, day(0)); assert.deepEqual(dueNow(p, day(0.5)), []); assert.deepEqual(dueNow(p, day(1)), ['https']);
  assert.equal(answer(p, 'https', true, day(0.5)), p, 'too early does not count');
  let t = 1; for (let box = 1; box <= 5; box++) { p = answer(p, 'https', true, day(t)); assert.equal(p.reviews['https'].box, box); t += 40; }
  assert.equal(p.reviews['https'].due, null);
  const a = finish(empty(), 'quiz:best', 40, day(0)), b = finish(finish(empty(), 'quiz:best', 90, day(3)), 'lesson:https', undefined, day(2));
  assert.deepEqual(merge(a, b), { v: 1, done: { 'quiz:best': { at: day(0).toISOString(), score: 90 }, 'lesson:https': { at: day(2).toISOString() } }, reviews: {} });
  assert.deepEqual(parse(JSON.stringify(merge(a, p))), merge(a, p));
  for (const t of ['', '[]', 'null', '{"v":2}', '{"v":1,"done":{"x":{}},"reviews":{}}', '{"v":1,"done":{"lesson:a":{"at":"no"}},"reviews":{}}', '{"v":1,"done":{},"reviews":{"a":{"box":99,"due":null,"at":"2027-01-01"}}}']) assert.throws(() => parse(t), t);
});
