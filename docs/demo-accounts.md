# Demo accounts

Every demo account has the same password: **`DemoPass123!`**

Open http://localhost:8080/#/account and pick a name under **Try a demo account**. That fills in the email and password; then choose **Sign in**. The names appear only while `SEED_DEMO` is on.

| Email | Role | Good for trying |
| --- | --- | --- |
| `teacher@demo.test` | Teacher | A class with three students, and the questions they miss |
| `teacher2@demo.test` | Teacher | An empty class. This teacher cannot see the first one's students |
| `new@demo.test` | Student | A fresh start. Join a class with a code |
| `beginner@demo.test` | Student | A few lessons done, two questions waiting in Smart review |
| `linux@demo.test` | Student | All terminal missions solved, and the Linux administrator certificate |
| `responder@demo.test` | Student | Two incidents played, with scores |

| Class | Teacher | Code |
| --- | --- | --- |
| Security evening class | `teacher@demo.test` | `DEMQ2345` |
| Linux night shift | `teacher2@demo.test` | `NYGHT234` |

These are invented people. Addresses ending in `.test` can never receive real mail.

## A short tour

1. Sign in as `linux@demo.test`. Open **Paths** and look at the certificate.
2. Open **Practice**, then **Smart review**, and answer a question.
3. Sign out, and sign in as `teacher@demo.test` to see the class.
4. Sign out. Sign in as `new@demo.test`, and join the class with `DEMQ2345` on the account page.

## Start again with fresh demo data

This deletes **every** account and all progress in the database, not only the demo ones:

```
docker compose down -v
docker compose up -d
```

## Before other people can reach the site

This password is public, so switch the demo accounts off. Create a `.env` file next to `docker-compose.yml`. Git ignores it.

```
SEED_DEMO=false
DB_PASSWORD=put-a-long-random-value-here
```

Then run the two commands above. `SEED_DEMO=false` stops new demo accounts from being made but does not remove existing ones, and the database keeps its first password until its volume is deleted. Read [docker.md](docker.md) as well.
