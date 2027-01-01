# Docker

```
docker compose up -d --build    # build and start, also after any change
docker compose logs -f          # watch the logs
docker compose down             # stop; accounts and progress are kept
docker compose down -v          # stop and DELETE all accounts and progress
```

Coming from version 2? Run `docker compose down` once before starting, so Docker can replace the old network.

Only the lessons, without accounts:

```
docker build -t cyber-learner .
docker run -d --name cyber-learner -p 8080:8080 cyber-learner
```

## Use another port

PowerShell: `$env:PORT=9000; docker compose up -d`

Bash: `PORT=9000 docker compose up -d`

## Settings

Set these in the shell or in a `.env` file next to `docker-compose.yml`. Git ignores that file.

| Name | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8080` | Port on your computer |
| `BIND` | `127.0.0.1` | Who can connect. `0.0.0.0` opens the site to your network |
| `DB_PASSWORD` | a development value | Database password. Fixed when the database is first created |
| `SEED_DEMO` | `true` | Create the [demo accounts](demo-accounts.md) |
| `COOKIE_SECURE` | `false` | Set to `true` when the site is served over https |
| `SUBNET` | `10.213.77.0/28` | Address range for the containers. Change it if it clashes with yours |

**Before others can connect:** set `SEED_DEMO=false` and your own `DB_PASSWORD`, start with an empty database, put the site behind https, and set `COOKIE_SECURE=true`.

The project stays on Angular 17, which no longer gets security fixes. That makes the other layers more important: keep the Content-Security-Policy in `nginx.conf` strict, and follow the Angular 17 rules in `AGENT.md`.

## Back up the database

```
docker compose exec -T db pg_dump -U cyberlearner cyberlearner > backup.sql
```

In older PowerShell versions, `>` can change the text encoding. Use `cmd /c "..."` or Git Bash there.

## What is inside

Three services: `web` (the app, and a doorway to the API), `api` (Node 24) and `db` (PostgreSQL 17, which has no open port). Data lives in the volume `cyber-learner_db-data`.

For `web`: The build has two stages. The first uses Node 20 to build the Angular app. The second is `nginx-unprivileged` on Alpine Linux, which runs without root and receives only the finished files and `nginx.conf`. Node and the npm packages are not in the final image.

The first build downloads packages and takes a few minutes. Later ones reuse them unless `package.json` or `package-lock.json` changes. A health check requests the home page every 30 seconds.

The containers restart with Docker until you run `docker compose down`. Only your own computer can open the site unless you change `BIND`.

## Problems

| Problem | Fix |
| --- | --- |
| Port is already allocated | Use another port, as above |
| "is not connected to the network" | Run `docker compose down`, then start again |
| "Pool overlaps with other one" | Set `SUBNET` to another range, such as `10.214.88.0/28` |
| Accounts are not available | `docker compose ps`, then `docker compose logs api` |
| Changes do not show | Run again with `--build`, then reload the page |
| Cannot connect to the Docker daemon | Start Docker Desktop |
| "All predefined address pools have been fully subnetted" | Docker has no automatic ranges left. This project names its own (`SUBNET`), but others may fail. List them with `docker network ls` and remove those you no longer need |
