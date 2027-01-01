// Checks the running API from outside, as a stranger would. Usage: npm run test:api   (BASE overrides the address)
// It makes its own throwaway accounts and deletes them again. Demo accounts are only read.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const base = (process.env.BASE || 'http://localhost:8080') + '/api/', stamp = Date.now(), password = 'a long test password';
function person() {
  let cookie = '';
  return async (method, path, body, headers = {}) => {
    const r = await fetch(base + path, { method, headers: { ...(body !== undefined && { 'content-type': 'application/json' }), ...(cookie && { cookie }), ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: r.status, data: await r.json().catch(() => null), set };
  };
}
const made = [];
async function join(name, role = 'student') {
  const call = person(), r = await call('POST', 'register', { name, role, password, email: `${name}-${stamp}@example.test` });
  assert.equal(r.status, 200, JSON.stringify(r.data)); made.push(call);
  return Object.assign(call, { id: r.data.user.id, email: r.data.user.email, set: r.set });
}
after(async () => { for (const call of made) await call('POST', 'delete-account', { password }); });
const day = (n) => new Date(Date.UTC(2026, 0, n)).toISOString();
const progress = (done = {}, reviews = {}) => ({ v: 1, done, reviews });

test('guests', async () => {
  const guest = person();
  assert.deepEqual((await guest('GET', 'me')).data, { user: null });
  for (const [m, p, b] of [['PUT', 'progress', progress()], ['GET', 'classes'], ['POST', 'classes', { name: 'x' }], ['POST', 'classes/join', { code: 'AAAAAAAA' }], ['DELETE', 'classes/1'], ['POST', 'password', { password: 'x', next: password }]])
    assert.equal((await guest(m, p, b)).status, 401, `${m} ${p}`);
});

test('accounts: cookie, sign in, password change', async () => {
  const a = await join('ana');
  assert.match(a.set, /HttpOnly/i); assert.match(a.set, /SameSite=Strict/i);
  const again = person();
  assert.equal((await again('POST', 'register', { name: 'x', role: 'student', password, email: a.email.toUpperCase() })).status, 409);
  assert.equal((await again('POST', 'login', { email: a.email, password: 'wrong password' })).status, 401);
  const ok = await again('POST', 'login', { email: a.email.toUpperCase(), password });
  assert.equal(ok.status, 200); assert.doesNotMatch(JSON.stringify(ok.data), /hash|scrypt/);
  assert.equal((await a('POST', 'password', { password: 'nope', next: 'another long one' })).status, 403);
  assert.equal((await a('POST', 'password', { password, next: 'another long one' })).status, 200);
  assert.equal((await again('GET', 'me')).data.user, null, 'other devices are signed out');
  assert.ok((await a('GET', 'me')).data.user, 'this device stays signed in');
  await a('POST', 'password', { password: 'another long one', next: password });
  await a('POST', 'logout'); assert.equal((await a('GET', 'me')).data.user, null);
  await a('POST', 'login', { email: a.email, password });
});

test('bad input is refused', async () => {
  const a = await join('bea'), g = person(), good = { name: 'x', role: 'student', password, email: `z${stamp}@example.test` };
  for (const bad of [{ ...good, password: 'short' }, { ...good, role: 'admin' }, { ...good, email: 'nope' }, { ...good, name: '  ' }, { ...good, extra: 1 }, {}])
    assert.equal((await g('POST', 'register', bad)).status, 400, JSON.stringify(bad));
  for (const bad of [progress({ 'other:x': { at: day(1) } }), progress({ 'lesson:a': { at: 'soon' } }), progress({ 'lesson:a': { at: day(1), score: 101 } }), progress({}, { a: { box: 99, due: null, at: day(1) } }), { v: 2, done: {}, reviews: {} }])
    assert.equal((await a('PUT', 'progress', bad)).status, 400, JSON.stringify(bad));
  assert.equal((await a('PUT', 'progress', '{oops')).status, 400);
  assert.ok([413, 415].includes((await a('PUT', 'progress', 'x'.repeat(300000), { 'content-type': 'text/plain' })).status));
  assert.equal((await a('PUT', 'progress', progress(), { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await a('PUT', 'progress', progress(), { 'sec-fetch-site': 'same-origin' })).status, 200);
});

test('progress merges: first date, best score, newest review, no future dates', async () => {
  const a = await join('cem');
  await a('PUT', 'progress', progress({ 'quiz:best': { at: day(5), score: 80 }, 'lesson:https': { at: day(5) } }, { https: { box: 2, due: day(9), at: day(5) } }));
  const { data } = await a('PUT', 'progress', progress({ 'quiz:best': { at: day(2), score: 30 }, 'mission:open-file': { at: '2999-01-01T00:00:00.000Z' } }, { https: { box: 0, due: day(4), at: day(3) }, hashes: { box: 5, due: null, at: day(3) } }));
  assert.deepEqual(data.done['quiz:best'], { at: day(2), score: 80 }); assert.deepEqual(data.done['lesson:https'], { at: day(5) });
  assert.equal(data.reviews.https.box, 2); assert.equal(data.reviews.hashes.due, null);
  assert.ok(new Date(data.done['mission:open-file'].at) < new Date(Date.now() + 120000));
  assert.deepEqual((await a('GET', 'me')).data.progress, data);
});

test('classes: teachers see only their own, and no email addresses', async () => {
  const [t1, t2, s] = [await join('tea', 'teacher'), await join('tom', 'teacher'), await join('sam')];
  assert.equal((await s('GET', 'classes')).status, 403); assert.equal((await s('POST', 'classes', { name: 'x' })).status, 403);
  const [c] = (await t1('POST', 'classes', { name: "O'Hara; DROP TABLE users" })).data;
  assert.equal((await s('POST', 'classes/join', { code: 'ZZZZZZZZ' })).status, 404);
  assert.equal((await s('POST', 'classes/join', { code: c.code.toLowerCase() })).data[0].teacher, 'tea');
  await s('PUT', 'progress', progress({ 'lesson:https': { at: day(1) } }, { https: { box: 0, due: day(2), at: day(1) } }));
  const seen = (await t1('GET', 'classes')).data;
  assert.deepEqual(seen[0].members[0].hard, ['https']); assert.ok('lesson:https' in seen[0].members[0].done); assert.doesNotMatch(JSON.stringify(seen), /@example/);
  assert.deepEqual((await t2('GET', 'classes')).data, []);
  assert.equal((await t2('DELETE', `classes/${c.id}`)).status, 404); assert.equal((await t2('DELETE', `classes/${c.id}/members/${s.id}`)).status, 404);
  assert.equal((await t1('DELETE', `classes/${c.id}/members/${s.id}`)).data[0].members.length, 0);
  assert.equal((await t1('DELETE', 'classes/abc')).status, 400);
});

test('guessing one password is slowed down', async () => {
  const g = person(), codes = [];
  for (let i = 0; i < 10; i++) codes.push((await g('POST', 'login', { email: `guess${stamp}@example.test`, password: 'x' + i })).status);
  assert.equal(codes[0], 401); assert.equal(codes.at(-1), 429, codes.join());
});

test('the demo list matches accounts that work, and holds nothing else', async () => {
  const { data } = await person()('GET', 'demo');
  for (const d of data) { assert.match(d.email, /@demo\.test$/); assert.deepEqual(Object.keys(d).sort(), ['email', 'name', 'password', 'role']); }
  if (data.length) assert.equal((await person()('POST', 'login', { email: data[0].email, password: data[0].password })).status, 200);
});

test('demo accounts share one password', async (t) => {
  for (const name of ['teacher', 'teacher2', 'new', 'beginner', 'linux', 'responder']) {
    const p = person(), r = await p('POST', 'login', { email: `${name}@demo.test`, password: 'DemoPass123!' });
    if (r.status === 401 && name === 'teacher') return t.skip('demo accounts are switched off');
    assert.equal(r.status, 200, name); await p('POST', 'logout');
  }
});
