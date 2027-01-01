# Agent guide

Start here, then read [memory.md](memory.md) for current state and next steps.

**What it is:** Cyber Learner, an app that teaches security through animated diagrams, practice missions and simulated incidents. Angular 17 (standalone components, signals), Angular Material for controls, Bootstrap 5 for grid and utility classes only, Motion for animation, Lucide for icons. Read [docs/design.md](docs/design.md) before changing the look. Docker runs three services: nginx with the built app, a Node API (Fastify) in `server/`, and PostgreSQL 17. Accounts are optional: everything else must work without the API.

## Commands

| Task | Command |
| --- | --- |
| Run or apply changes | `docker compose up -d --build`, then http://localhost:8080 |
| Develop with live reload | `npm install`, then `npm start`, http://localhost:4200 |
| Unit tests | `npm test` |
| API tests (site must be running) | `npm run test:api` |
| Demo sign-in | See [docs/demo-accounts.md](docs/demo-accounts.md) |
| Browser tests (site must be running) | `npm run test:browser` |
| Linux script tests (needs Docker) | `npm run test:scripts` |
| Half of the browser tests | `npm run test:browser:lessons` or `test:browser:pages` |
| Browser tests with screenshots | `node tests/browser.mjs <existing folder>` |

## Where things are

| File | Holds |
| --- | --- |
| `src/app/data/lessons.ts` | Concept lessons, and the order of all lines |
| `src/app/data/lessons-ops.ts` | Hands-on lines: Linux, scripting, VMs, containers, response |
| `src/app/data/lessons-more.ts` | Kubernetes, Windows, email, mobile |
| `src/app/data/missions.ts`, `src/app/core/shell.ts` | Terminal missions; the simulated Linux shell they run on |
| `src/app/data/scenarios.ts` | Branching incidents for the simulator |
| `src/app/data/defences.ts`, `src/app/core/header-check.ts` | Defend section: attack and fix for each topic; the header checker |
| `src/app/data/paths.ts`, `src/app/core/items.ts` | Learning paths and badges; lookup of everything that can be finished |
| `src/app/core/progress.ts`, `progress.service.ts`, `account.service.ts` | Progress rules; storage; sign-in and sync |
| `src/app/core/api.service.ts`, `loading.service.ts`, `problems.ts`, `problem.service.ts` | Calls with retry; the page-covering loader; error texts; error dialogs |
| `server/` | API, database schema and demo data. See [docs/accounts-and-data.md](docs/accounts-and-data.md) |
| `public/scripts/` | Bash scripts that lessons link to |
| `src/app/data/incidents.ts`, `model.ts` | Incidents; types for all content |
| `src/app/core/scene.ts` | Turns a lesson step into an SVG diagram; icons |
| `src/app/core/icons.ts`, `motion.service.ts` | Every icon in use; gate for all animation |
| `src/app/core/` (rest) | Theme, storage; `lib.ts` has pure tested helpers |
| `src/app/pages/` | One component per page, loaded on demand |
| `src/app/shared/` | Diagram, hero map, track line, page header, question, code block, icon, scroll reveal |
| `src/app/app.routes.ts`, `app.component.ts` | Routes; top bar |
| `src/styles.scss` | Material themes, colours, map and diagram styles |
| `public/` | Files copied as they are: scripts, icon, `theme.js` |
| `nginx.conf`, `Dockerfile`, `docker-compose.yml` | Build and serving |

## Rules

- Files are copied into the image, so **rebuild after every change** or you will test old code.
- **Bootstrap is layout only.** Use its grid and utility classes. Do not add its buttons, cards, forms, reset or JavaScript: they clash with Material.
- **Material for controls.** Theme it in `styles.scss`, and give every Material component used a line in both the light and dark lists there.
- **Motion only through `MotionService.run()`**, which respects reduced motion and stays outside Angular's zone. Anything that moves for more than five seconds needs a pause button.
- **Icons only from `core/icons.ts`.** Artwork must be original or openly licensed.
- **Angular stays on version 17.** Never run `ng update` or `npm audit fix --force`; both would move it. `npm test` fails if it changes. Because 17 gets no security fixes, avoid what its known problems affect: server rendering, HttpClient, Angular's i18n, and untrusted text in templates, `innerHTML`, or SVG and MathML attributes. Keep the Content-Security-Policy strict.
- Use standalone components, signals and `@if`/`@for`. Angular 17 does not allow `as` in `@else if`.
- Keep it working offline: no outside fonts, icons or scripts. The Content-Security-Policy blocks inline scripts and outside hosts.
- Write original lessons, diagrams and wording. Do not copy text, art or code from other courses, including the site that inspired this one.
- Check facts in lessons and incidents before adding them.
- `scene.component.ts` is the only place that bypasses Angular's HTML sanitizer. It is safe because the input is our own files and `drawScene` escapes text. Never pass user input there.
- **Progress rules exist twice** and must match: `merge()` in `progress.ts` and `mergeProgress()` in `server/store.js`.
- **Never rename an id** of a lesson, mission, incident or path: saved progress refers to it.
- Database values are always parameters. Every route needs an input schema and, unless public, `signedIn` or `teacher`. Call the API only through `ApiService.call()`, never with Angular's HttpClient, which has known problems in version 17.
- **Every call needs a `label`** for the loader, in the reader's words. Set `repeatable` only when sending it twice does no harm. Failures are explained in `problems.ts` and shown by `ProblemService`; do not add other error messages to pages.
- Tests must leave demo accounts unchanged and must not use the owner's browser profile.
- Support keyboard use, phones, dark mode and reduced motion.
- Teach defence. Show how an attack works only as far as needed to prevent or detect it.
- Commands shown must be correct and safe to copy. Mark harmful examples with `nocopy: true`. Scripts need tests in `tests/scripts.sh` and must pass ShellCheck.
- After a change run the test commands, then update `memory.md`.
