import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import Fastify from 'fastify';
import { DEMO_PASSWORD, people, seedDemo } from './seed.js';
import * as db from './store.js';

const COOKIE = 'cl_session';
const secure = process.env.COOKIE_SECURE === 'true'; // turn on as soon as the site is served over https

const app = Fastify({ logger: { level: 'warn' }, trustProxy: 1, bodyLimit: 200_000,
  ajv: { customOptions: { removeAdditional: false, coerceTypes: false } } }); // refuse unexpected input; do not quietly repair it
app.removeContentTypeParser('text/plain'); // JSON only: a form on another site cannot send that
await app.register(cookie);
await app.register(rateLimit, { max: 300, timeWindow: '1 minute' });

// The session cookie is SameSite=Strict. This also refuses other ports on the same host.
app.addHook('onRequest', async (req, reply) => {
  const from = req.headers['sec-fetch-site'];
  if (req.method !== 'GET' && from && from !== 'same-origin') return reply.code(403).send({ error: 'Request came from another site.' });
});
app.addHook('onSend', async (_req, reply) => { reply.header('cache-control', 'no-store'); });
app.setErrorHandler((err, req, reply) => {
  const status = err.validation ? 400 : err.statusCode ?? 500;
  if (status >= 500) req.log.error(err);
  reply.code(status).send({ error: status >= 500 ? 'Something went wrong on the server.' : status === 429 ? 'Too many tries. Wait a minute, then try again.' : err.validation ? 'Please check what you typed.' : err.message });
});

const fail = (code, message) => Object.assign(new Error(message), { statusCode: code });
const signedIn = async (req) => {
  const token = req.cookies[COOKIE];
  req.user = token && (await db.userForToken(token));
  if (!req.user) throw fail(401, 'Please sign in.');
};
const teacher = async (req) => { await signedIn(req); if (req.user.role !== 'teacher') throw fail(403, 'Only teachers can do this.'); };
const start = async (reply, user) => {
  const { token, maxAge } = await db.openSession(user.id);
  reply.setCookie(COOKIE, token, { path: '/api', httpOnly: true, sameSite: 'strict', secure, maxAge });
};
const overview = async ({ id, name, email, role }) => ({ user: { id, name, email, role }, progress: await db.getProgress(id), classes: await db.joinedClasses(id) });

// ---------- input rules ----------
const text = (min, max) => ({ type: 'string', minLength: min, maxLength: max, pattern: '\\S' });
const email = { type: 'string', maxLength: 200, pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$' };
const password = { type: 'string', minLength: 10, maxLength: 200 };
const object = (properties, optional = []) => ({ type: 'object', additionalProperties: false, properties, required: Object.keys(properties).filter((k) => !optional.includes(k)) });
const body = (properties, optional) => ({ schema: { body: object(properties, optional) } });
const ids = (...names) => ({ schema: { params: object(Object.fromEntries(names.map((n) => [n, { type: 'string', pattern: '^\\d{1,15}$' }]))) } });
const time = { type: 'string', format: 'date-time' };
const record = (pattern, value) => ({ type: 'object', maxProperties: 400, additionalProperties: false, patternProperties: { [pattern]: value } });
const progress = body({
  v: { const: 1 },
  done: record('^(lesson|mission|incident|quiz):[a-z0-9-]{1,40}$', object({ at: time, score: { type: 'integer', minimum: 0, maximum: 100 } }, ['score'])),
  reviews: record('^[a-z0-9-]{1,40}$', object({ box: { type: 'integer', minimum: 0, maximum: 9 }, due: { anyOf: [time, { type: 'null' }] }, at: time })),
});
const limit = (max, keyGenerator) => ({ config: { rateLimit: { max, timeWindow: '1 minute', ...(keyGenerator && { hook: 'preHandler', keyGenerator }) } } });
const perEmail = limit(8, (req) => `${req.ip} ${String(req.body?.email).toLowerCase()}`); // a class behind one address can still sign in

// ---------- routes ----------
app.get('/api/health', async () => { await db.pool.query('SELECT 1'); return { ok: true }; });

// For the quick sign-in chips. Empty unless demo accounts are switched on, so a real site never shows them.
const demo = process.env.SEED_DEMO === 'true' ? people.map(({ name, email, role }) => ({ name, email, role, password: DEMO_PASSWORD })) : [];
app.get('/api/demo', async () => demo);

app.get('/api/me', async (req) => {
  const token = req.cookies[COOKIE], user = token && (await db.userForToken(token));
  return user ? overview(user) : { user: null };
});

app.post('/api/register', { ...body({ name: text(1, 60), email, password, role: { enum: ['student', 'teacher'] } }), ...limit(20) }, async (req, reply) => {
  const user = await db.createUser({ ...req.body, name: req.body.name.trim() });
  if (!user) throw fail(409, 'That email already has an account. Try signing in.');
  await start(reply, user);
  return overview(user);
});

app.post('/api/login', { ...body({ email, password: text(1, 200) }), ...perEmail }, async (req, reply) => {
  const user = await db.findByEmail(req.body.email);
  if (!(await db.checkPassword(req.body.password, user?.password_hash))) throw fail(401, 'Email or password is not right.');
  await start(reply, user);
  return overview(user);
});

app.post('/api/logout', async (req, reply) => {
  if (req.cookies[COOKIE]) await db.closeSession(req.cookies[COOKIE]);
  reply.clearCookie(COOKIE, { path: '/api' });
  return { ok: true };
});

const confirm = async (req) => {
  if (!(await db.checkPassword(req.body.password, (await db.findById(req.user.id))?.password_hash))) throw fail(403, 'That is not your current password.');
};
app.post('/api/password', { ...body({ password: text(1, 200), next: password }), ...limit(8), preHandler: signedIn }, async (req, reply) => {
  await confirm(req);
  await db.changePassword(req.user.id, req.body.next);
  await start(reply, req.user);
  return { ok: true };
});
app.post('/api/delete-account', { ...body({ password: text(1, 200) }), ...limit(8), preHandler: signedIn }, async (req, reply) => {
  await confirm(req);
  await db.deleteUser(req.user.id);
  reply.clearCookie(COOKIE, { path: '/api' });
  return { ok: true };
});

app.put('/api/progress', { ...progress, preHandler: signedIn }, (req) => db.mergeProgress(req.user.id, req.body));

app.post('/api/classes/join', { ...body({ code: text(8, 8) }), ...limit(10), preHandler: signedIn }, async (req) => {
  if (!(await db.joinClass(req.user.id, req.body.code))) throw fail(404, 'No class has that code.');
  return db.joinedClasses(req.user.id);
});
app.delete('/api/classes/:id/membership', { ...ids('id'), preHandler: signedIn }, async (req) => {
  await db.leaveClass(req.user.id, req.params.id);
  return db.joinedClasses(req.user.id);
});

app.get('/api/classes', { preHandler: teacher }, (req) => db.taughtClasses(req.user.id));
app.post('/api/classes', { ...body({ name: text(1, 60) }), preHandler: teacher }, async (req) => {
  await db.createClass(req.user.id, req.body.name.trim());
  return db.taughtClasses(req.user.id);
});
app.delete('/api/classes/:id', { ...ids('id'), preHandler: teacher }, async (req) => {
  if (!(await db.deleteClass(req.user.id, req.params.id))) throw fail(404, 'No such class.');
  return db.taughtClasses(req.user.id);
});
app.delete('/api/classes/:id/members/:user', { ...ids('id', 'user'), preHandler: teacher }, async (req) => {
  if (!(await db.removeMember(req.user.id, req.params.id, req.params.user))) throw fail(404, 'No such student.');
  return db.taughtClasses(req.user.id);
});

// ---------- start ----------
await db.migrate();
if (demo.length) await seedDemo();
await app.listen({ host: '0.0.0.0', port: 3000 });
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, async () => { await app.close(); await db.pool.end(); process.exit(0); });
