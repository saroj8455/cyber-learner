# Architecture

An Angular 17 app in the browser, served by nginx. Accounts add a small API and a database, described in [accounts-and-data.md](accounts-and-data.md).

```
src/
  main.ts               starts the app: router, animations
  styles.scss           Material themes, colours, map and diagram styles
  app/
    app.component.ts    top bar, page outlet, focus after navigation
    app.routes.ts       addresses and titles
    data/               lessons, missions, scenarios, paths, incidents and their types
    core/               scene.ts (step -> SVG), icons.ts, motion, progress, theme, storage, lib.ts
    shared/             scene, hero network, track line, page header, question, code block, icon, reveal
    pages/              one component per address
server/                 API, schema.sql, demo data
public/                 copied unchanged: scripts/, favicon.svg, theme.js
```

## Who does what in the interface

| Library | Used for |
| --- | --- |
| Angular Material | Buttons, inputs, sliders, tabs, level filter, toolbar, messages |
| Bootstrap 5 | Grid (`row`, `col-lg-8`) and utilities (`d-flex`, `gap-3`, `mb-4`) |
| Motion | Springs, line drawing, scroll reveals |
| Lucide | All icons, also inside diagrams |
| `styles.scss` | Colours, station signs, transit map, diagrams |

Only Bootstrap's grid and utilities stylesheets are loaded (see `angular.json`). Its reset and components would clash with Material.

## Routes

| URL | Page |
| --- | --- |
| `#/` | Line map and search |
| `#/lesson/<id>/<step>` | A lesson step. The step after the last one is the check question |
| `#/practice` | Hub for missions, incidents, review, quiz and labs |
| `#/defend`, `#/defend/<topic>` | Header checker and topics; one topic with attack and fix |
| `#/mission/<id>` | Terminal mission |
| `#/simulator/<id>` | Simulated incident |
| `#/review`, `#/quiz`, `#/labs` | Other practice |
| `#/paths`, `#/certificate/<path>` | Learning paths and certificates |
| `#/incidents` | Real events from history |
| `#/account`, `#/class` | Sign-in and backup; a teacher's classes |

Each page's code loads when first opened. Hash addresses need no server rules. The router passes `id` and `step` straight into the lesson component's inputs.

## State

Components use signals. `ProgressService` shares progress between pages and keeps it in `localStorage` as `cl:progress`. `AccountService` copies it to the server for signed-in readers. A lesson is finished when its check question is answered correctly.

`theme.js` is a plain script that sets light or dark before the first paint. `ThemeService` switches it, for Material, Bootstrap and our own colours together.

## The practice terminal

`core/shell.ts` is a make-believe Linux server: files with owners and permissions, processes, services, logs and about 35 commands with pipes, quotes and redirection. It is plain data in memory. Nothing runs on the reader's computer, and nothing is sent anywhere.

A mission supplies a starting world, goals that look at the world (or at what the learner has seen), and a `view()` that turns the finished goals into a diagram step.

## Diagrams

`drawScene(lesson, step, still, tall)` returns an SVG string, which `SceneComponent` shows.

- Movement uses SVG's built-in animation (SMIL), so Pause is one call: `svg.pauseAnimations()`.
- Replay draws the SVG again. Motion builds the picture up on a new lesson or a replay, not on every step.
- Every part can be selected by mouse, touch or keyboard. `trace()` dims what is not connected and `describe()` says it in words.
- With `still` (the reader prefers reduced motion), messages appear at rest halfway along their link.
- With `tall` (screens up to 560px), x and y swap so labels stay readable.
- The component marks the SVG as trusted. That is safe only because it comes from our own lesson files and all text is escaped.
