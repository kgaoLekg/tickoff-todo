# Tickoff — a simple to-do list app with accounts

**Live app:** https://tickoff-todo.vercel.app
**Test account:** `judge@tickoff.test` / `Tickoff-Judge-2026` (has three lists with a mix of done and open items)

## What was built

A small, secure multi-user to-do app.

- **Accounts** – sign up with email + password, log in, log out. Sessions last 30 days and survive refreshes. Signed-out visitors are redirected to `/login` and every API call returns `401`.
- **Clear errors** – empty fields, invalid email, short password, wrong email or password, and duplicate accounts each get a specific message.
- **Lists** – create, rename (inline) and delete (with a confirmation dialog). The overview shows each list's open-item count.
- **Items** – add, edit (Edit button or double-click; Enter saves, Escape cancels), tick done / not done, delete. Done items are struck through, shaded and sink to the bottom. Each list shows how many items are open.
- **Stretch goals done** – filter All / Open / Done, "Clear completed" (with confirmation), and dark mode (follows the system setting, with a toggle that is remembered).
- **Responsive** – laid out for phones (≈360 px) through desktop.

## Stack and hosting

| Part | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, React 19, TypeScript) – pages and JSON API in one app |
| Database | PostgreSQL via `pg` — Neon (serverless Postgres) in production |
| Auth | Built in: bcrypt-hashed passwords (cost 12), random 256-bit session tokens in an `httpOnly`, `Secure`, `SameSite=Lax` cookie; only a SHA-256 hash of the token is stored |
| Hosting | Vercel (HTTPS by default) |

### How data isolation works

Every query in [`src/lib/data.ts`](src/lib/data.ts) takes the signed-in user's id from the server-side session and includes `user_id = $1` in its `WHERE` clause (items are scoped through their list). A request for an id that belongs to someone else matches no rows and gets `404`, so changing a URL or an API request can't read or change another user's data. The tests in [`tests/api.test.mjs`](tests/api.test.mjs) try exactly that.

### Other security measures

- Passwords are never stored in plain text; login does a dummy bcrypt check for unknown emails so timing doesn't reveal which accounts exist.
- Session cookies are `httpOnly` (not readable by JavaScript) and `Secure` in production.
- State-changing API requests with a foreign `Origin` header are rejected (CSRF defence on top of `SameSite=Lax`).
- Security headers: HSTS, `X-Frame-Options: DENY`, `nosniff`, strict referrer policy.
- No secrets in the repo: the only one, `DATABASE_URL`, comes from the environment (`.env*` is git-ignored).
- All SQL uses parameterised queries.

## Run it locally

Requirements: Node.js 20+ and a PostgreSQL database (local install, Docker, or a free Neon database).

```bash
git clone <this repo>
cd todo-app
npm install

# 1. Point the app at a database
cp .env.example .env.local
#   then edit .env.local, e.g.
#   DATABASE_URL=postgres://postgres:postgres@localhost:5432/todo
#
#   Quick Postgres with Docker:
#   docker run -d --name todo-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=todo -p 5432:5432 postgres:16

# 2. Start the app (tables are created automatically on first request)
npm run dev          # http://localhost:3000

# 3. Optional: create a demo account with sample lists
npm run db:seed      # demo@example.com / demo-password-123

# 4. Optional: run the end-to-end API tests against the running app
npm test             # uses BASE_URL, default http://localhost:3000
```

For a production build: `npm run build && npm start`.

### Deploying your own copy

1. Create a Postgres database (e.g. Neon) and copy its **pooled** connection string.
2. Import the repo into Vercel and set the `DATABASE_URL` environment variable.
3. Deploy. Tables are created on the first request; run `BASE_URL=https://your-app.vercel.app npm run db:seed` for demo data.

## Project layout

```
src/
  proxy.ts                 first-line redirect to /login when there's no session cookie
  lib/db.ts                Postgres pool + schema (CREATE TABLE IF NOT EXISTS)
  lib/auth.ts              password hashing, sessions, current user
  lib/api.ts               API wrapper: auth check, CSRF check, validation, errors
  lib/data.ts              all list/item queries, each scoped to the owner
  app/(auth)/              /login and /signup
  app/(app)/               signed-in pages: / (lists) and /lists/[id]
  app/api/                 JSON API: auth, lists, items
  components/              client UI (forms, list views, dialog, theme toggle)
tests/api.test.mjs         end-to-end API tests (auth, CRUD, isolation, CSRF)
scripts/seed.mjs           demo-data seeder that goes through the public API
```

## Known issues and limitations

- No password reset or email verification (both stretch goals, not attempted).
- No rate limiting on login attempts; bcrypt's cost slows brute force, but a production app should add per-IP and per-account limits.
- Items are ordered by creation time (open first, done last); there is no manual drag-and-drop reordering.
- Lists aren't updated live across open tabs or devices; a refresh shows changes made elsewhere.
- Tests are run manually (`npm test`) rather than on CI.
- The repo has no `package-lock.json`, so `npm install` resolves the newest versions within the ranges in `package.json` (Next.js is pinned to 16.5.1).
