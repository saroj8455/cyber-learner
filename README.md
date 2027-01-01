# Cyber Learner

Short, animated, step-by-step lessons on how digital security works and how it fails.
39 lessons on 11 topic lines, from beginner to advanced, with real Linux commands, five tested scripts to download, four labs, a quiz and a list of real incidents.

Built with Angular 17, Angular Material, the Bootstrap 5 grid and utilities, Motion for animation and Lucide icons.

## Run

```
docker compose up -d --build
```

Open http://localhost:8080. Stop it with `docker compose down`.

For other ways to run it and common problems, see [docs/docker.md](docs/docker.md).

## Develop

Use Node 20, the newest version Angular 17 officially supports.

```
npm install
npm start              # http://localhost:4200, reloads as you edit
```

## Test

Run `npm install` once first. The browser test needs Node 22 or newer and the Docker site running.

```
npm test               # lesson data and lab maths
npm run test:browser   # drives the running site in headless Edge or Chrome
npm run test:scripts   # runs the Linux scripts in a throwaway Debian container
```

## Docs

- [Security concepts](docs/concepts.md)
- [Linux scripts](docs/scripts.md)
- [Architecture](docs/architecture.md)
- [Adding or editing lessons](docs/content-guide.md)
- [Docker](docs/docker.md)
- [Design, animation and licences](docs/design.md)
