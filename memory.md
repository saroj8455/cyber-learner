# Project memory

Current state and decisions. Update at the end of each work session; keep it short.

_Last updated: 2027-01-01_

## State

Version 2.1 (Angular 17.3, Material 17.3, Bootstrap 5.3, Motion, Lucide, Overpass font) runs in Docker: 39 lessons on 11 lines with level filter, commands and example output, 5 downloadable scripts, 4 labs, quiz, incidents, search, saved progress, light/dark, phone layout.

## Decisions

- **Original work, not a copy.** The request was inspired by well-kept-secrets.vercel.app, an authored course by Dilum Sanjaya. This project covers the same subject with its own name, design, diagrams and text.
- **Angular 17, Material and Bootstrap were the owner's choice.** They replaced a version without a framework. They were told that Angular 17 no longer gets security fixes and chose it anyway, so do not upgrade without asking.
- **Bootstrap grid and utilities only**, so it does not clash with Material.
- **Motion, Lucide and Overpass** were chosen for their open licences (MIT, ISC, OFL). Notices are served at `/licenses.txt` and `/font-license.txt`.
- **Navy station signs with one yellow accent** are the visual identity. Line colours carry the rest.
- **Hash URLs kept** (`#/lesson/...`), so old bookmarks work and nginx needs no rewrite rules.
- **Transit-map design.** Topics are coloured lines, lessons are stations.
- **Own SHA-256 in `lib.ts`.** `crypto.subtle` is unavailable over plain http on a LAN address. It is for teaching only and tested against Node.
- **Progress lives in the browser** (`localStorage`: `cl:done`, `cl:best`, `cl:theme`, `cl:level`). There is no server or account.
- **Scripts are separate files**, not only snippets, so they can be tested on real Linux. They report or back up; none changes system settings.
- **Diagrams turn upright at 560px and below**, because labels were unreadable when shrunk.

## Known limits

- `npm audit` reports problems in Angular 17 that only newer major versions fix. Most concern features not used here (server rendering, HTTP client, translations). Look again before adding logins, a backend or user content.
- Angular 17 officially supports Node 18 and 20. Docker builds with Node 20. Newer Node versions have worked locally but are unsupported.
- English only.
- Clearing browser data clears progress.

## Ideas, not started

- Upgrade Angular one major version at a time with `ng update`.
- More lessons: Kubernetes, Windows servers, email security, mobile networks.
- Translations.
- Export and import progress.

## Session log

- 2027-01-01: Built version 1, tests, Docker setup and docs.
- 2027-01-01: Added the Linux, scripting, VM, container and response lines, levels, code blocks and tested scripts.
- 2027-01-01: Rebuilt the app in Angular 17 with Material and Bootstrap. Content, links and saved progress unchanged.
- 2027-01-01: Redesigned every page. Added the animated hero map, travelling trains, selectable diagram parts, and visual labs.
- 2027-01-01: Put the project in git and published it at https://github.com/saroj8455/cyber-learner (public, branch `main`).
