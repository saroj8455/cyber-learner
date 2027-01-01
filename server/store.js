// Everything that touches the database. All values go in as parameters, never as SQL text.
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { promisify } from 'node:util';
import pg from 'pg';

const derive = promisify(scrypt);
const COST = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };
const SESSION_DAYS = 14;

export const pool = new pg.Pool({ max: 10 }); // address and password come from the PG* variables
pool.on('error', (e) => console.error('database connection lost:', e.message));
const q = (text, values) => pool.query(text, values);

export async function migrate() {
  const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
  for (let i = 1; ; i++) {
    try { return await q(schema); } catch (e) {
      if (i === 20) throw e;
      await new Promise((r) => setTimeout(r, 1000)); // the database may still be starting
    }
  }
}

// ---------- passwords: a slow hash and a salt per user ----------
export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64')}$${(await derive(password, salt, 32, COST)).toString('base64')}`;
}
const nobody = await hashPassword(randomBytes(16).toString('hex'));
export async function checkPassword(password, stored = nobody) { // an unknown email takes just as long as a wrong password
  const [, salt, hash] = stored.split('$');
  const right = Buffer.from(hash, 'base64');
  return timingSafeEqual(right, await derive(password, Buffer.from(salt, 'base64'), right.length, COST)) && stored !== nobody;
}

// ---------- users and sessions ----------
export async function createUser({ name, email, password, role }) {
  const { rows } = await q(
    'INSERT INTO users (name, email, role, password_hash) VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO NOTHING RETURNING id, name, email, role',
    [name, email.toLowerCase(), role, await hashPassword(password)]);
  return rows[0];
}
export const findByEmail = async (email) => (await q('SELECT * FROM users WHERE email = $1', [email.toLowerCase()])).rows[0];
export const findById = async (id) => (await q('SELECT * FROM users WHERE id = $1', [id])).rows[0];
export const deleteUser = (id) => q('DELETE FROM users WHERE id = $1', [id]);

const digest = (token) => createHash('sha256').update(token).digest('hex');
export async function openSession(userId) {
  const token = randomBytes(32).toString('base64url');
  await q('DELETE FROM sessions WHERE expires_at < now()');
  await q('INSERT INTO sessions VALUES ($1, $2, now() + make_interval(days => $3))', [digest(token), userId, SESSION_DAYS]);
  return { token, maxAge: SESSION_DAYS * 86400 };
}
export const userForToken = async (token) => (await q(
  'SELECT u.id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()', [digest(token)])).rows[0];
export const closeSession = (token) => q('DELETE FROM sessions WHERE token_hash = $1', [digest(token)]);
export async function changePassword(userId, password) { // also signs out every device
  await q('UPDATE users SET password_hash = $2 WHERE id = $1', [userId, await hashPassword(password)]);
  await q('DELETE FROM sessions WHERE user_id = $1', [userId]);
}

// ---------- progress ----------
export async function getProgress(userId) {
  const [a, r] = await Promise.all([
    q('SELECT item, at, score FROM activity WHERE user_id = $1', [userId]),
    q('SELECT lesson, box, due, at FROM reviews WHERE user_id = $1', [userId]),
  ]);
  return {
    v: 1,
    done: Object.fromEntries(a.rows.map(({ item, at, score }) => [item, score === null ? { at } : { at, score }])),
    reviews: Object.fromEntries(r.rows.map(({ lesson, box, due, at }) => [lesson, { box, due, at }])),
  };
}

/** Merge, never overwrite: two devices can save in any order. Same rules as merge() in src/app/core/progress.ts. */
export async function mergeProgress(userId, { done, reviews }) {
  const items = Object.entries(done), cards = Object.entries(reviews);
  await q(`INSERT INTO activity (user_id, item, at, score)
    SELECT $1, item, LEAST(at, now()), score FROM unnest($2::text[], $3::timestamptz[], $4::smallint[]) AS t(item, at, score)
    ON CONFLICT (user_id, item) DO UPDATE SET at = LEAST(activity.at, excluded.at), score = GREATEST(activity.score, excluded.score)`,
  [userId, items.map(([k]) => k), items.map(([, v]) => v.at), items.map(([, v]) => v.score ?? null)]);
  await q(`INSERT INTO reviews (user_id, lesson, box, due, at)
    SELECT $1, lesson, box, due, LEAST(at, now()) FROM unnest($2::text[], $3::smallint[], $4::timestamptz[], $5::timestamptz[]) AS t(lesson, box, due, at)
    ON CONFLICT (user_id, lesson) DO UPDATE SET box = excluded.box, due = excluded.due, at = excluded.at WHERE excluded.at > reviews.at`,
  [userId, cards.map(([k]) => k), cards.map(([, v]) => v.box), cards.map(([, v]) => v.due), cards.map(([, v]) => v.at)]);
  return getProgress(userId);
}

// ---------- classes ----------
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no look-alikes such as O and 0
export const newCode = () => Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join('');

export const createClass = async (teacherId, name, code = newCode()) =>
  (await q('INSERT INTO classes (teacher_id, name, code) VALUES ($1, $2, $3) RETURNING id, name, code', [teacherId, name, code])).rows[0];
export const deleteClass = async (teacherId, id) => (await q('DELETE FROM classes WHERE id = $2 AND teacher_id = $1', [teacherId, id])).rowCount;
export async function joinClass(userId, code) {
  const { rows } = await q('SELECT id FROM classes WHERE code = $1', [code.toUpperCase()]);
  if (rows[0]) await q('INSERT INTO class_members (class_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [rows[0].id, userId]);
  return !!rows[0];
}
export const leaveClass = async (userId, id) => (await q('DELETE FROM class_members WHERE class_id = $2 AND user_id = $1', [userId, id])).rowCount;
export const removeMember = async (teacherId, id, userId) => (await q(
  'DELETE FROM class_members m USING classes c WHERE c.id = m.class_id AND c.teacher_id = $1 AND m.class_id = $2 AND m.user_id = $3', [teacherId, id, userId])).rowCount;
export const joinedClasses = async (userId) => (await q(
  'SELECT c.id, c.name, t.name AS teacher FROM class_members m JOIN classes c ON c.id = m.class_id JOIN users t ON t.id = c.teacher_id WHERE m.user_id = $1 ORDER BY c.name', [userId])).rows;

/** A teacher sees only their own classes: names, finished items, and which questions are being missed. No email addresses. */
export async function taughtClasses(teacherId) {
  const { rows: classes } = await q('SELECT id, name, code FROM classes WHERE teacher_id = $1 ORDER BY created_at', [teacherId]);
  const { rows: members } = await q(`
    SELECT m.class_id, u.id, u.name,
      (SELECT coalesce(json_object_agg(a.item, a.score), '{}') FROM activity a WHERE a.user_id = u.id) AS done,
      (SELECT coalesce(json_agg(r.lesson), '[]') FROM reviews r WHERE r.user_id = u.id AND r.box <= 1 AND r.due IS NOT NULL) AS hard,
      (SELECT max(a.at) FROM activity a WHERE a.user_id = u.id) AS last
    FROM class_members m JOIN classes c ON c.id = m.class_id JOIN users u ON u.id = m.user_id
    WHERE c.teacher_id = $1 ORDER BY u.name`, [teacherId]);
  return classes.map((c) => ({ ...c, members: members.filter((m) => m.class_id === c.id).map(({ class_id, ...m }) => m) }));
}
