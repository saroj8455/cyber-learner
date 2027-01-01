# Project memory

Current state and decisions. Update at the end of each work session; keep it short.

_Last updated: 2027-01-02_

## State

Version 3.0 is on `main`. It added 5 terminal missions, 3 simulated incidents, 12 lessons (51 in total, 15 lines), a Defend section on headers, cookies and traffic with a header checker, learning paths with badges and certificates, smart review, progress backup files, accounts, and classes for teachers.

## Decisions

- **Original work, not a copy.** The request was inspired by well-kept-secrets.vercel.app, an authored course by Dilum Sanjaya. This project covers the same subject with its own name, design, diagrams and text.
- **Angular 17, Material and Bootstrap were the owner's choice.** They replaced a version without a framework. They were told that Angular 17 no longer gets security fixes and chose it anyway, so do not upgrade without asking.
- **Bootstrap grid and utilities only**, so it does not clash with Material.
- **Motion, Lucide and Overpass** were chosen for their open licences (MIT, ISC, OFL). Notices are served at `/licenses.txt` and `/font-license.txt`.
- **Navy station signs with one yellow accent** are the visual identity. Line colours carry the rest.
- **Hash URLs kept** (`#/lesson/...`), so old bookmarks work and nginx needs no rewrite rules.
- **Transit-map design.** Topics are coloured lines, lessons are stations.
- **Own SHA-256 in `lib.ts`.** `crypto.subtle` is unavailable over plain http on a LAN address. It is for teaching only and tested against Node.
- **Progress lives in the browser first** (`localStorage`: `cl:progress`; also `cl:owner`, `cl:mode`, `cl:theme`, `cl:level`). Signed-in readers also get a copy on the server, merged and never overwritten. Older `cl:done` and `cl:best` are still read once.
- **PostgreSQL behind a small Fastify API.** Chosen because users, classes and progress are related data. The API has few dependencies, and scrypt comes with Node.
- **Roles are student and teacher only.** A teacher sees only students who joined with a code, so anyone may register as one. There is no admin.
- **The site listens on 127.0.0.1 by default**, because the demo password is public.
- **The loader covers the page during every API call and has no Cancel button**, at the owner's request. Time limits make sure nobody gets stuck. Errors always appear in a dialog.
- **Docker uses a fixed network range** (`SUBNET`): this computer has run out of automatic ones.
- **Scripts are separate files**, not only snippets, so they can be tested on real Linux. They report or back up; none changes system settings.
- **Diagrams turn upright at 560px and below**, because labels were unreadable when shrunk.

## Known limits

- `npm audit` reports problems in Angular 17 that only newer major versions fix. Most concern features not used here (server rendering, HTTP client, translations). The app avoids HttpClient for this reason. Upgrade Angular before putting the site on the public internet.
- Angular 17 officially supports Node 18 and 20. Docker builds with Node 20. Newer Node versions have worked locally but are unsupported.
- English only.
- Without an account, clearing browser data clears progress.
- No "forgot password" and no email checks, because the site sends no mail.
- Progress is reported by the browser, so it is not proof for graded exams.

## Ideas, not started

- Upgrade Angular one major version at a time with `ng update`.
- More missions and incidents, a timed challenge mode, password reset by email.
- Translations.

## Session log

- 2027-01-01: Built version 1, tests, Docker setup and docs.
- 2027-01-01: Added the Linux, scripting, VM, container and response lines, levels, code blocks and tested scripts.
- 2027-01-01: Rebuilt the app in Angular 17 with Material and Bootstrap. Content, links and saved progress unchanged.
- 2027-01-01: Redesigned every page. Added the animated hero map, travelling trains, selectable diagram parts, and visual labs.
- 2027-01-01: Put the project in git and published it at https://github.com/saroj8455/cyber-learner (public, branch `main`).
- 2027-01-01: Added practice missions, incident simulator, paths, review, accounts and classes with PostgreSQL, and demo account chips on the sign-in page.
- 2027-01-01: Added the global loader, automatic retry and error dialogs, and an account menu with Sign out in the top bar.
- 2027-01-02: Added the Defend section (`#/defend`), and merged everything into `main`.
