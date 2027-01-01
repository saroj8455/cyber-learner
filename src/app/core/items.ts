import { lessons } from '../data/lessons';
import { missions } from '../data/missions';
import { scenarios } from '../data/scenarios';
import { lineIcon } from './icons';

/** Everything that can be finished, by its progress key, with what a list needs to show it. */
export interface Item { key: string; title: string; icon: string; link: string[]; what: string }
export const items: Record<string, Item> = Object.fromEntries([
  ...lessons.map((l) => ({ key: `lesson:${l.id}`, title: l.title, icon: lineIcon(l.track.id), link: ['/lesson', l.id], what: 'Lesson' })),
  ...missions.map((m) => ({ key: `mission:${m.id}`, title: m.title, icon: 'prompt', link: ['/mission', m.id], what: 'Terminal mission' })),
  ...scenarios.map((s) => ({ key: `incident:${s.id}`, title: s.title, icon: 'siren', link: ['/simulator', s.id], what: 'Incident' })),
].map((i) => [i.key, i]));
