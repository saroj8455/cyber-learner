# Cyber Learner

Short, animated, step-by-step lessons on how digital security works and how it fails.
From beginner to advanced:

- **51 lessons** on 15 lines, each a moving diagram: Linux, the web, email, mobile, Windows, Kubernetes, incident response and more
- **5 terminal missions** on a simulated Linux server, with a diagram that changes as you fix it
- **Defend**: ten topics on headers, cookies, sessions and network traffic, each with the attack, the fix in Node.js and the steps for any language, plus a header checker
- **3 incidents** where every decision changes what happens next
- **Learning paths** with badges and a printable certificate, and **smart review** of questions you missed
- **Optional accounts**: the same progress on every device, and classes for teachers
- Four labs, a quiz, ten real incidents and five tested Linux scripts to download

Built with Angular 17, Angular Material, the Bootstrap 5 grid and utilities, Motion for animation and Lucide icons. Accounts use a small Node API and PostgreSQL.

## Run

```
docker compose up -d --build
```

Open http://localhost:8080. Stop it with `docker compose down`; accounts and progress are kept.

To look around, sign in with a [demo account](docs/demo-accounts.md).

For other ways to run it and common problems, see [docs/docker.md](docs/docker.md).

## Develop

Use Node 20, the newest version Angular 17 officially supports.

```
npm install
npm start              # http://localhost:4200, reloads as you edit; accounts use the Docker site
```

## Test

Run `npm install` once first. The browser test needs Node 22 or newer and the Docker site running.

```
npm test               # lessons, missions, incidents, progress rules
npm run test:api       # accounts, classes and privacy, against the running site
npm run test:browser   # drives the running site in headless Edge or Chrome
npm run test:scripts   # runs the Linux scripts in a throwaway Debian container
```

## Docs

- [Demo accounts](docs/demo-accounts.md)
- [Accounts and data](docs/accounts-and-data.md)
- [Security concepts](docs/concepts.md)
- [Linux scripts](docs/scripts.md)
- [Architecture](docs/architecture.md)
- [Adding or editing lessons](docs/content-guide.md)
- [Docker](docs/docker.md)
- [Design, animation and licences](docs/design.md)
