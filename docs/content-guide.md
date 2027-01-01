# Adding or editing lessons

Concept lessons live in `src/app/data/lessons.ts`, hands-on ones in `src/app/data/lessons-ops.ts` and `lessons-more.ts`. Add an object to a line's `lessons` list and it appears on the map, in search and in the quiz. A line can hold up to four lessons.

```js
{
  id: 'my-lesson',               // unique, used in the URL
  level: 'Beginner',             // or Intermediate, Advanced
  title: 'Short title',
  blurb: 'One sentence shown on the map.',
  nodes: { ana: [120, 200, 'person', 'Ana'], site: [680, 200, 'server', 'Website'] },
  links: [['ana', 'site']],
  steps: [
    { title: 'Step title', body: 'Two or three sentences.',
      send: [['ana', 'site', 'hello', 'plain']],
      ok: ['site'], note: { ana: 'short note' } },
  ],
  quiz: ['Question?', 'Correct answer', 'Wrong answer', 'Wrong answer', 'Why the correct one is right.'],
}
```

## Fields

- **nodes**: `id: [x, y, icon, label]`. The canvas is 800 x 400. Keep x within 60–740 and y within 80–340, with at least 130 between nodes. Icon names are in `src/app/core/icons.ts`.
- **send**: `[from, to, text, kind]`, played in order. The two nodes must be linked. Text is at most 14 characters.
- **kind**: `plain` (readable), `safe` (protected), `bad` (hostile or stolen), `key` (key material).
- **hot**, **ok**, **bad**, **off**: lists of nodes to mark as in focus, safe, compromised or unavailable.
- **note**: a small label above a node.
- **code**, **out**: commands and example output, shown under the diagram. Do not type a `$` prompt, so that Copy works. In a template string, write `\${` for a shell `${` and `\\` for a backslash.
- **file**: caption to use when `code` is a config file and not shell commands.
- **script**: a file in `public/scripts/` offered as a download. Add tests for it in `tests/scripts.sh`.
- **nocopy**: hides the Copy button on a harmful example.
- **quiz**: always put the correct answer second, straight after the question. Answers are shuffled on screen.

## Missions

In `src/app/data/missions.ts`. Each goal has the task (`text`), the reason (`why`, shown in Guided mode), a `hint`, a `command` that solves it, and `met(world)`, which checks the result.

Check the state of the server, not the exact command, so that other correct solutions count. Use `world.seen` when the goal is to find something. `npm test` plays every mission with its own commands.

## Incidents

In `src/app/data/scenarios.ts`. Each stage has two or three choices, and exactly one is marked `best`. `effect` changes damage, evidence and trust, in that order. Wrong choices should be tempting and have believable results. `npm test` walks every route: the best must score 90 or more.

## Defend topics

In `src/app/data/defences.ts`. Each topic has two sides, `attack` and `fix`, with a summary, a diagram step, the traffic (`wire`) and Node.js code. `plain` holds the same logic without a language, `proxy` an optional nginx setting.

Show an attack only as far as a defender needs to recognise it: no working exploits. Vulnerable code has no Copy button. `npm test` checks that all Node.js code can be parsed, but not that it works, so try it.

The checker in `src/app/core/header-check.ts` runs in the browser only. Pasted headers must never be sent or stored.

## Paths

In `src/app/data/paths.ts`. Items use the keys of saved progress, such as `lesson:https`. Adding an item to a path takes the certificate away from people who had finished it, so prefer a new path.

## Ids

Never rename an id. Saved progress refers to it.

## Writing style

One idea per step. Plain words first, then the technical term. Say what the reader can do about it. Write everything yourself and check facts against a reliable source.

Your editor flags most mistakes, because the shape is described in `src/app/data/model.ts`. Run `npm test` afterwards. It catches unknown nodes, missing links, long labels and badly shaped quizzes.
