// Demo people for trying the site. Runs only with SEED_DEMO=true. See docs/demo-accounts.md.
// The password is public, so never switch this on for a site other people can reach.
import { createClass, createUser, joinClass, mergeProgress } from './store.js';

export const DEMO_PASSWORD = 'DemoPass123!';
const DAY = 86400000;

const starter = ['three-promises', 'threat-model', 'layers', 'shared-key', 'key-pair', 'hashes', 'open-wifi', 'second-factor', 'phishing'];
const linux = ['linux-permissions', 'linux-sudo', 'linux-ports', 'linux-logs'];
const ops = ['script-safe', 'script-ssh', 'script-disk', 'script-backup', 'vm-patching', 'vm-privesc'];
const respond = ['detection', 'triage', 'persistence', 'incident', 'ransomware', 'leaked-key'];
const missions = ['open-file', 'ssh-break-in', 'open-port', 'full-disk', 'it-came-back'];

export const people = [
  { name: 'Tara Teacher', email: 'teacher@demo.test', role: 'teacher' },
  { name: 'Theo Teacher', email: 'teacher2@demo.test', role: 'teacher' },
  { name: 'Nia Newcomer', email: 'new@demo.test', role: 'student' },
  { name: 'Ben Beginner', email: 'beginner@demo.test', role: 'student', lessons: starter.slice(0, 5), quiz: 40, missed: { 'key-pair': 0, 'threat-model': 1 } },
  { name: 'Lina Linux', email: 'linux@demo.test', role: 'student', lessons: [...starter, ...linux, ...ops], missions, quiz: 70, missed: { 'key-pair': 0, 'script-safe': 2 } },
  { name: 'Ravi Responder', email: 'responder@demo.test', role: 'student', lessons: [...starter, ...linux, ...respond], missions: missions.slice(0, 4), incidents: { 'locked-clinic': 88, 'noisy-server': 74 }, quiz: 90, missed: { hashes: 1, triage: 0 } },
];

export async function seedDemo() {
  const made = {};
  for (const p of people) {
    const user = await createUser({ ...p, password: DEMO_PASSWORD });
    if (!user) continue; // already there from an earlier start
    made[p.email] = user;
    const now = Date.now(), ago = (days) => new Date(now - days * DAY).toISOString(), done = {};
    [...(p.lessons ?? []).map((l) => `lesson:${l}`), ...(p.missions ?? []).map((m) => `mission:${m}`)].forEach((item, i, all) => { done[item] = { at: ago((all.length - i) / 2) }; });
    for (const [id, score] of Object.entries(p.incidents ?? {})) done[`incident:${id}`] = { at: ago(1), score };
    if (p.quiz) done['quiz:best'] = { at: ago(2), score: p.quiz };
    const reviews = Object.fromEntries(Object.entries(p.missed ?? {}).map(([id, box]) => [id, { box, due: ago(0.1), at: ago(4) }]));
    await mergeProgress(user.id, { done, reviews });
  }
  if (made['teacher@demo.test']) await createClass(made['teacher@demo.test'].id, 'Security evening class', 'DEMQ2345');
  if (made['teacher2@demo.test']) await createClass(made['teacher2@demo.test'].id, 'Linux night shift', 'NYGHT234');
  for (const email of ['beginner@demo.test', 'linux@demo.test', 'responder@demo.test']) if (made[email]) await joinClass(made[email].id, 'DEMQ2345');
}
