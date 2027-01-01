# Accounts and data

```
browser  ->  web (nginx)  ->  api (Node, Fastify)  ->  db (PostgreSQL 17)
             lessons, pages    /api/...                 not reachable from outside
```

**Why PostgreSQL:** users, classes, members and progress refer to each other. Postgres keeps those links correct, for example by removing a person's progress with their account, and it merges progress safely when two devices save at once.

An account is optional. Without one, or when the API is down, everything except accounts and classes still works, and progress stays in the browser.

## Tables

| Table | Holds |
| --- | --- |
| `users` | Name, email, role (student or teacher), password hash |
| `sessions` | Who is signed in. Only a hash of the cookie is stored |
| `classes`, `class_members` | A teacher's classes, join codes and students |
| `activity` | What was finished and when, with the best score. Keys look like `lesson:https` or `mission:open-file` |
| `reviews` | Missed questions, their box and the next date |

The schema is in `server/schema.sql` and runs at every start, so each statement must be safe to repeat.

## How progress is saved

1. Every change goes into the browser's storage at once (`cl:progress`).
2. If someone is signed in, the whole record is sent to the API shortly afterwards.
3. The API **merges** it: earliest finish date, best score, newest review. Nothing is overwritten, so the order does not matter.
4. Signing out saves first, then clears this browser for the next person.

`merge()` in `src/app/core/progress.ts` and `mergeProgress()` in `server/store.js` must follow the same rules. Backup files use the same format.

## Smart review

A missed question waits 1 day, then 3, 7, 16 and 35 days after each right answer. After the last box it counts as learned. A wrong answer sends it back to the start.

## When the server does not answer

`ApiService` repeats safe calls up to three times and then explains the problem. See [design.md](design.md#waiting-and-problems). If a session has ended, the reader is asked to sign in again, and their progress waits in the browser.

## Security choices

- Passwords are hashed with scrypt, which is slow on purpose, with a salt for each user. They need at least 10 characters.
- The session cookie is `HttpOnly` and `SameSite=Strict`, and changes sent from other sites are refused.
- Sign-in attempts are limited per address and email. An unknown email takes as long to refuse as a wrong password.
- All database values are passed as parameters. All input is checked against a schema, and anything unexpected is refused.
- Teachers see names, finished items, scores and missed questions of their own students. They do not see email addresses.
- Students choose to join a class, and can leave it. Everybody can delete their own account.

Known gaps: there is no "forgot password" and no check that an email address is real, because the site sends no mail. Progress is reported by the browser, so a determined learner could invent it. Do not use it for graded exams.

## API

| Call | Who | Does |
| --- | --- | --- |
| `GET /api/me` | Anyone | The signed-in user, progress and classes, or `user: null` |
| `POST /api/register`, `login`, `logout` | Anyone | Accounts |
| `POST /api/password`, `delete-account` | Signed in | Both ask for the current password |
| `PUT /api/progress` | Signed in | Merge and return progress |
| `POST /api/classes/join`, `DELETE /api/classes/:id/membership` | Signed in | Join or leave a class |
| `GET`, `POST /api/classes`, `DELETE /api/classes/:id`, `DELETE /api/classes/:id/members/:user` | Teacher | Manage own classes |
| `GET /api/demo` | Anyone | Demo accounts for the sign-in page. Empty when `SEED_DEMO` is off |
| `GET /api/health` | Anyone | Is the API up, and can it reach the database? |

`npm run test:api` checks all of this against the running site.
