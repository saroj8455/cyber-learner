// Draws one lesson step as an SVG string. Movement is SMIL, so svg.pauseAnimations() pauses it.
import { Diagram, SceneNode, Send, Step } from '../data/model';
import { iconMarkup } from './icons';
import { esc } from './lib';

const pill = (text: string) => text.length * 7.6 + 22;
const pair = (s: Send) => [s[0], s[1]].sort().join();
const SPEED = 1.5, GAP = 1.7; // seconds of travel, seconds between starts

const states = ['bad', 'ok', 'off', 'hot'] as const;
const badges: Record<string, string> = { bad: 'alert', ok: 'check', off: 'ban' };
const words = { bad: 'hostile or compromised', ok: 'protected', off: 'not available', hot: 'in focus' };
export const stateOf = (step: Step, id: string) => states.find((k) => step[k]?.includes(id));

/** One sentence about a part of the diagram, shown when the reader selects it. */
export function describe(lesson: Diagram, step: Step, id: string): string {
  const state = stateOf(step, id);
  const near = lesson.links.filter((l) => l.includes(id)).map(([a, b]) => lesson.nodes[a === id ? b : a][3]);
  return `${lesson.nodes[id][3]}${state ? ` is ${words[state]} in this step. It` : ''} connects to ${near.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`;
}

// still: no movement (reduced motion). tall: turn the drawing upright for phones.
export function drawScene(lesson: Diagram, step: Step, still: boolean, tall: boolean): string {
  const place = ([x, y, ...rest]: SceneNode): SceneNode => (tall ? [y, Math.round(84 + (x - 90) * 0.85), ...rest] : [x, y, ...rest]);
  const at = (id: string) => place(lesson.nodes[id]);
  const width = tall ? 400 : 800, height = tall ? 710 : 400;
  const sends = step.send || [];
  const links = lesson.links.map(([a, b]) => `<path class="link" data-ends="${a} ${b}" d="M${at(a)[0]} ${at(a)[1]}L${at(b)[0]} ${at(b)[1]}"/>`).join('');

  const nodes = Object.entries(lesson.nodes).map(([id, node]) => {
    const [x, y, icon, label] = place(node);
    const state = stateOf(step, id) || '', badge = badges[state];
    const note = step.note?.[id], w = note ? pill(note) : 0;
    const dx = Math.max(w / 2 + 4 - x, 0) + Math.min(width - 4 - w / 2 - x, 0); // keep the note on the canvas
    return `<g class="node ${state}" data-id="${id}" tabindex="0" role="button" aria-pressed="false" aria-label="${esc(label + (note ? `: ${note}` : ''))}" transform="translate(${x} ${y})"><g class="pop">
      <circle class="body" r="36"/><g class="icon" transform="translate(-18 -18) scale(1.5)">${iconMarkup(icon)}</g>
      ${badge ? `<g class="badge" transform="translate(27 -25)"><circle r="12"/><g transform="translate(-7.2 -7.2) scale(.6)">${iconMarkup(badge)}</g></g>` : ''}
      <text class="name" y="58">${esc(label)}</text>
      ${note ? `<g class="note" transform="translate(0 -60)"><rect x="${dx - w / 2}" y="-14" width="${w}" height="26" rx="6"/><path d="M-6 12h12l-6 7z"/><text x="${dx}" y="4">${esc(note)}</text></g>` : ''}</g></g>`;
  }).join('');

  const packets = sends.map((s, i) => {
    const [x1, y1] = at(s[0]), [x2, y2] = at(s[1]);
    const point = (f: number) => [x1 + (x2 - x1) * f, y1 + (y2 - y1) * f];
    const w = pill(s[2]), open = `<g class="packet ${s[3]}" data-ends="${s[0]} ${s[1]}"`;
    const body = `<rect x="${-w / 2}" y="-14" width="${w}" height="28" rx="14"/><text y="5">${esc(s[2])}</text>`;
    const same = sends.filter((o) => pair(o) === pair(s));
    if (still) {
      const [x, y] = point(0.5), shift = (same.indexOf(s) - (same.length - 1) / 2) * 34;
      return `${open} transform="translate(${x} ${y + shift})">${body}</g>`;
    }
    const [ax, ay] = point(0.2), [bx, by] = point(tall ? 0.5 : 0.56), t = (i * GAP).toFixed(1);
    const leaves = same.indexOf(s) < same.length - 1; // make room for the reply on the same link
    return `${open} opacity="0">${body}
      <animateMotion path="M${ax} ${ay}L${bx} ${by}" begin="${t}s" dur="${SPEED}s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".3 0 .2 1"/>
      <animate attributeName="opacity" to="1" begin="${t}s" dur=".2s" fill="freeze"/>
      ${leaves ? `<animate attributeName="opacity" to="0" begin="${(i * GAP + SPEED).toFixed(1)}s" dur=".2s" fill="freeze"/>` : ''}</g>`;
  }).join('');

  const told = sends.map((s) => `${at(s[0])[3]} sends “${s[2]}” to ${at(s[1])[3]}.`).join(' ');
  return `<svg id="scene" viewBox="0 0 ${width} ${height}" role="group" aria-label="${esc(`Diagram. ${told}`)}">${links}${nodes}${packets}</svg>`;
}
