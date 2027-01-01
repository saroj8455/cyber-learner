# Docker

```
docker compose up -d --build    # build and start, also after any change
docker compose logs -f          # watch the logs
docker compose down             # stop and remove
```

Without Compose:

```
docker build -t cyber-learner .
docker run -d --name cyber-learner -p 8080:8080 cyber-learner
```

## Use another port

PowerShell: `$env:PORT=9000; docker compose up -d`

Bash: `PORT=9000 docker compose up -d`

## What is inside

The build has two stages. The first uses Node 20 to build the Angular app. The second is `nginx-unprivileged` on Alpine Linux, which runs without root and receives only the finished files and `nginx.conf`. Node and the npm packages are not in the final image.

The first build downloads packages and takes a few minutes. Later ones reuse them unless `package.json` or `package-lock.json` changes. A health check requests the home page every 30 seconds.

The container restarts with Docker until you run `docker compose down`. It listens on all network interfaces, so others on your network may be able to open it. To keep it to your own computer, change the port line in `docker-compose.yml` to `"127.0.0.1:${PORT:-8080}:8080"`.

## Problems

| Problem | Fix |
| --- | --- |
| Port is already allocated | Use another port, as above |
| Changes do not show | Run again with `--build`, then reload the page |
| Cannot connect to the Docker daemon | Start Docker Desktop |
| "All predefined address pools have been fully subnetted" | Docker has no room for more networks. This project avoids creating one, but others will fail. List them with `docker network ls` and remove those you no longer need |
