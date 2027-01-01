# Agent guide

Start here, then read [memory.md](memory.md) for current state and next steps.

**What it is:** Cyber Learner, a static single-page app that teaches security through animated diagrams. Angular 17 (standalone components, signals), Angular Material for controls, Bootstrap 5 for grid and utility classes only, Motion for animation, Lucide for icons. Read [docs/design.md](docs/design.md) before changing the look. Built and served by Docker with nginx. No backend.

## Commands

| Task | Command |
| --- | --- |
| Run or apply changes | `docker compose up -d --build`, then http://localhost:8080 |
| Develop with live reload | `npm install`, then `npm start`, http://localhost:4200 |
| Unit tests | `npm test` |
| Browser tests (site must be running) | `npm run test:browser` |
| Linux script tests (needs Docker) | `npm run test:scripts` |
| Browser tests with screenshots | `node tests/browser.mjs <existing folder>` |

## Where things are

| File | Holds |
| --- | --- |
| `src/app/data/lessons.ts` | Concept lessons, and the order of all lines |
| `src/app/data/lessons-ops.ts` | Hands-on lines: Linux, scripting, VMs, containers, response |
| `public/scripts/` | Bash scripts that lessons link to |
| `src/app/data/incidents.ts`, `model.ts` | Incidents; types for all content |
| `src/app/core/scene.ts` | Turns a lesson step into an SVG diagram; icons |
| `src/app/core/icons.ts`, `motion.service.ts` | Every icon in use; gate for all animation |
| `src/app/core/` (rest) | Progress, theme, storage; `lib.ts` has pure tested helpers |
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
- Use standalone components, signals and `@if`/`@for`. Angular 17 does not allow `as` in `@else if`.
- Keep it working offline: no outside fonts, icons or scripts. The Content-Security-Policy blocks inline scripts and outside hosts.
- Write original lessons, diagrams and wording. Do not copy text, art or code from other courses, including the site that inspired this one.
- Check facts in lessons and incidents before adding them.
- `scene.component.ts` is the only place that bypasses Angular's HTML sanitizer. It is safe because the input is our own files and `drawScene` escapes text. Never pass user input there.
- Support keyboard use, phones, dark mode and reduced motion.
- Teach defence. Show how an attack works only as far as needed to prevent or detect it.
- Commands shown must be correct and safe to copy. Mark harmful examples with `nocopy: true`. Scripts need tests in `tests/scripts.sh` and must pass ShellCheck.
- After a change run the test commands, then update `memory.md`.
