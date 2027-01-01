import { Progress } from '../core/progress';
import { Level } from './model';

/** A route through the course. Items are "<kind>:<id>", the same keys as saved progress. */
export interface LearningPath { id: string; title: string; icon: string; color: string; level: Level; blurb: string; items: string[] }
const l = (...ids: string[]) => ids.map((i) => `lesson:${i}`);

export const paths: LearningPath[] = [
  {
    id: 'starter', title: 'Safe online', icon: 'shield', color: '#1f57cc', level: 'Beginner', blurb: 'For everyone. Protect your accounts, your phone and your money, and understand why it works.',
    items: [...l('three-promises', 'key-pair', 'open-wifi', 'second-factor', 'passkeys', 'phishing', 'mobile-permissions', 'mobile-number', 'mobile-lost', 'email-invoice'), 'incident:kind-invoice'],
  },
  {
    id: 'linux-admin', title: 'Linux administrator', icon: 'term', color: '#3f7d20', level: 'Intermediate', blurb: 'Keep servers tidy, patched and quiet. Plenty of time at the terminal.',
    items: [...l('linux-permissions'), 'mission:open-file', ...l('linux-sudo', 'linux-ports'), 'mission:open-port', ...l('linux-logs', 'script-safe', 'script-ssh'), 'mission:ssh-break-in', ...l('script-disk'), 'mission:full-disk', ...l('script-backup', 'vm-patching', 'vm-privesc')],
  },
  {
    id: 'responder', title: 'Incident responder', icon: 'siren', color: '#b5402a', level: 'Advanced', blurb: 'Notice it, contain it, explain it. Ends with two nights on call.',
    items: [...l('detection', 'triage', 'persistence'), 'mission:ssh-break-in', 'mission:it-came-back', ...l('windows-events', 'ransomware', 'leaked-key', 'incident'), 'incident:locked-clinic', 'incident:noisy-server'],
  },
  {
    id: 'cloud-builder', title: 'Cloud builder', icon: 'container', color: '#4f46e5', level: 'Advanced', blurb: 'Ship software on containers and Kubernetes without leaving the doors open.',
    items: l('injection', 'vm-metadata', 'containers', 'leaked-key', 'supply-chain', 'segmentation', 'kube-who', 'kube-pods', 'kube-network'),
  },
];

export const pathProgress = (path: LearningPath, p: Progress) => path.items.filter((i) => p.done[i]).length;
/** The day the last item was finished, or null while something is left. */
export function finishedOn(path: LearningPath, p: Progress): string | null {
  const dates = path.items.map((i) => p.done[i]?.at);
  return dates.every(Boolean) ? dates.sort().at(-1)! : null;
}

export interface Badge { id: string; title: string; how: string; icon: string; has: (p: Progress) => boolean }
const count = (p: Progress, kind: string) => Object.keys(p.done).filter((k) => k.startsWith(kind + ':')).length;
export const badges: Badge[] = [
  { id: 'first', title: 'First stop', how: 'Finish a lesson', icon: 'train', has: (p) => count(p, 'lesson') >= 1 },
  { id: 'ten', title: 'Commuter', how: 'Finish 10 lessons', icon: 'map', has: (p) => count(p, 'lesson') >= 10 },
  { id: 'thirty', title: 'Frequent traveller', how: 'Finish 30 lessons', icon: 'globe', has: (p) => count(p, 'lesson') >= 30 },
  { id: 'hands', title: 'Hands on', how: 'Finish a terminal mission', icon: 'term', has: (p) => count(p, 'mission') >= 1 },
  { id: 'shell', title: 'At home in the shell', how: 'Finish all 5 missions', icon: 'laptop', has: (p) => count(p, 'mission') >= 5 },
  { id: 'calm', title: 'Calm under fire', how: 'Score 80 or more in an incident', icon: 'siren', has: (p) => Object.entries(p.done).some(([k, d]) => k.startsWith('incident:') && (d.score ?? 0) >= 80) },
  { id: 'sharp', title: 'Sharp memory', how: 'Score 9 out of 10 in the quiz', icon: 'brain', has: (p) => (p.done['quiz:best']?.score ?? 0) >= 90 },
  { id: 'learned', title: 'It stuck', how: 'Take a missed question through all review boxes', icon: 'repeat', has: (p) => Object.values(p.reviews).some((r) => r.due === null) },
  { id: 'path', title: 'End of the line', how: 'Finish a learning path', icon: 'medal', has: (p) => paths.some((x) => finishedOn(x, p)) },
];
