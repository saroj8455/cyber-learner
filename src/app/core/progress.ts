// The shape of saved progress and the rules for changing it. No Angular, no storage: tests call it directly.

export type Kind = 'lesson' | 'mission' | 'incident' | 'quiz';
export interface Done { at: string; score?: number }
/** A question the reader once got wrong. It moves up a box with every right answer. `due` is null once it is learned. */
export interface Review { box: number; due: string | null; at: string }
export interface Progress { v: 1; done: Record<string, Done>; reviews: Record<string, Review> }

/** Days to wait in each box before asking again. */
export const WAIT = [1, 3, 7, 16, 35];
const DAY = 86400000;

export const empty = (): Progress => ({ v: 1, done: {}, reviews: {} });

export function finish(p: Progress, item: string, score?: number, now = new Date()): Progress {
  const old = p.done[item], best = Math.max(score ?? -1, old?.score ?? -1);
  return { ...p, done: { ...p.done, [item]: { at: old?.at ?? now.toISOString(), ...(best >= 0 && { score: best }) } } };
}

/** Record an answer. A right answer matters only for a question that was missed before. */
export function answer(p: Progress, lesson: string, correct: boolean, now = new Date()): Progress {
  const old = p.reviews[lesson];
  if (correct && (!old || !old.due || new Date(old.due) > now)) return p; // not waiting, or answered too early to count
  const box = correct ? old.box + 1 : 0;
  const due = box < WAIT.length ? new Date(now.getTime() + WAIT[box] * DAY).toISOString() : null;
  return { ...p, reviews: { ...p.reviews, [lesson]: { box, due, at: now.toISOString() } } };
}

export const dueNow = (p: Progress, now = new Date()): string[] =>
  Object.entries(p.reviews).filter(([, r]) => r.due && new Date(r.due) <= now).sort((a, b) => a[1].due!.localeCompare(b[1].due!)).map(([id]) => id);

/** Combine two copies without losing anything: first date, best score, newest review. The server uses the same rules. */
export function merge(a: Progress, b: Progress): Progress {
  const out: Progress = { v: 1, done: { ...a.done }, reviews: { ...a.reviews } };
  for (const [k, d] of Object.entries(b.done)) {
    const o = out.done[k], score = Math.max(o?.score ?? -1, d.score ?? -1);
    out.done[k] = { at: o && o.at < d.at ? o.at : d.at, ...(score >= 0 && { score }) };
  }
  for (const [k, r] of Object.entries(b.reviews)) if (!out.reviews[k] || r.at > out.reviews[k].at) out.reviews[k] = r;
  return out;
}

/** Read a backup file. Throws unless every part has the expected shape, because the file may come from anywhere. */
export function parse(text: string): Progress {
  const isDate = (v: unknown): v is string => typeof v === 'string' && !isNaN(Date.parse(v));
  const iso = (v: string) => new Date(v).toISOString();
  const whole = (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;
  const raw = JSON.parse(text), out = empty();
  if (raw?.v !== 1 || typeof raw.done !== 'object' || typeof raw.reviews !== 'object' || !raw.done || !raw.reviews) throw new Error('not a backup');
  for (const [k, d] of Object.entries<Done>(raw.done)) {
    if (!/^(lesson|mission|incident|quiz):[a-z0-9-]{1,40}$/.test(k) || !isDate(d?.at) || (d.score !== undefined && !whole(d.score, 100))) throw new Error(k);
    out.done[k] = { at: iso(d.at), ...(d.score !== undefined && { score: d.score }) };
  }
  for (const [k, r] of Object.entries<Review>(raw.reviews)) {
    if (!/^[a-z0-9-]{1,40}$/.test(k) || !whole(r?.box, 9) || !isDate(r.at) || (r.due !== null && !isDate(r.due))) throw new Error(k);
    out.reviews[k] = { box: r.box, due: r.due && iso(r.due), at: iso(r.at) };
  }
  return out;
}
