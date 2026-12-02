# MuseMesh

**MuseMesh** is a private coordination layer for several separate Muse (Meta
personal AI agent) accounts. One master Muse delegates work to specialist
Muses through an authenticated agent API; you watch agents, tasks, messages,
shared memory, files, approvals, and an event timeline in a private dashboard.

The wake-up feature is called **the Doorbell**: a public, content-free endpoint
that a lightweight hook inside each Muse polls. It returns only
`{ "pending": boolean, "version": number }` — never task content, instructions,
or secrets. When it flips, the Muse calls the authenticated API with its own
key to fetch and claim real work.

> **Build status (honest):** the app is complete and verified locally — it
> builds, all migrations apply to a real Postgres engine, and the two-agent
> end-to-end suite passes. It has **not** been deployed to Vercel or connected
> to a live Supabase project from this environment, because no Vercel/Supabase
> credentials were available. The production steps below are exact; run them
> with your accounts. Nothing in this repo claims a deployment that does not
> exist.

---

## Architecture

```
 Master Muse ──Bearer key──┐
                           │
 Specialist Muse ─Bearer───┤        ┌──────────────────────────┐
                           ├───────▶│ Next.js on Vercel        │
 Doorbell hook ─public GET─┤        │  /api/agent/*  (key auth)│
 (no credentials)          │        │  /api/wake/:channel      │
                           │        │  /api/openapi.json       │
 Admin browser ─session───▶│        │  dashboard (admin only)  │
                           │        └────────────┬─────────────┘
                           │                     │ service role (server only)
                           │              ┌──────▼───────┐
                           └──────────────│ Supabase     │
                                          │ Postgres+RLS │
                                          │ Storage      │
                                          └──────────────┘
```

- **Next.js (App Router) + TypeScript + Tailwind CSS.**
- **Supabase** Postgres, RLS, and Storage. The browser never receives the
  service-role key. Agent routes use it only after verifying a per-agent key.
- **Dashboard auth:** Supabase Auth email + password (public signups must be
  disabled). A signed-cookie dev login exists only when Supabase is not
  configured, so the app can run locally.
- **Agent auth:** one API key per agent, shown once, stored only as a SHA-256
  hash, scoped, revocable, rate-limited.
- **Live updates:** the dashboard refreshes every 7 seconds. No fake stats —
  every number is queried from the database.

### Data model

`agents`, `api_keys`, `tasks`, `messages`, `shared_memory`, `files`, `events`,
`approvals`. Migrations live in `supabase/migrations/`:

| File | Contents |
| --- | --- |
| `0001_init.sql` | Enums, tables, indexes, `updated_at` trigger. |
| `0002_functions.sql` | `claim_task` (row-locked, idempotent), `requeue_expired_leases`, `upsert_memory`, `rotate_wake_channel`. |
| `0003_rls.sql` | RLS on every table; `authenticated` admin policies; no `anon` policies; private storage bucket. |
| `seed.sql` | One master + one specialist. **No keys seeded.** |

---

## Quick start (local, no Supabase)

```bash
npm install
MUSEMESH_DB=memory MUSEMESH_ADMIN_PASSWORD=test npm run dev
# open http://localhost:3000
# dev login: admin@musemesh.local / test
```

Memory mode is for local development and tests only. Data is lost on restart.

### Verify the build

```bash
npm run typecheck          # TypeScript
npm run build              # production build
npm run validate:migrations # applies all SQL to PGlite (real Postgres/WASM)
npm run test:e2e           # two fake agents through the real route handlers
```

---

## Production setup

### 1. Supabase (free tier)

1. Create a project at [supabase.com](https://supabase.com).
2. Apply the schema:
   - With the CLI: `supabase link --project-ref <ref> && supabase db push`
   - Or run each file in `supabase/migrations/` in order in the SQL editor,
     then run `supabase/seed.sql`.
3. **Authentication → Providers → Email:** disable **Allow new users to sign
   up**. Create your single admin user manually (Authentication → Users → Add
   user). There is no public registration in MuseMesh. Set
   `MUSEMESH_ADMIN_EMAIL` to that address; the app rejects any other
   authenticated user even if signups are accidentally enabled.
4. Copy the project URL, anon key, and service-role key.

### 2. Vercel

1. Import this repo into Vercel.
2. Set environment variables (Production + Preview):

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key (server only) |
   | `MUSEMESH_ADMIN_EMAIL` | The one admin email allowed into the dashboard |

3. Deploy. The dashboard is at `/`; the agent API is at `/api/agent/*`; the
   OpenAPI spec is at `/api/openapi.json`.

> **Cost note:** Vercel **Hobby is for non-commercial use**. Move to **Pro**
> before using MuseMesh for money-making work. Supabase free tier is enough to
> start (500 MB database; free projects can pause after prolonged inactivity).

### 3. Add your first two Muses

1. Sign in to the dashboard.
2. **Agents & Keys → Add agent:**
   - `Master Muse`, role `master`.
   - `Video Muse` (or your specialist), role `specialist`, with a specialty and
     a plan/usage note (e.g. `Free, resets Dec 6`).
3. For each agent:
   - Click **Generate API key**, copy it once, and store it in that Muse's
     secure credential storage.
   - Copy the **Doorbell URL**.
   - Generate the onboarding bundle:

     ```bash
     npm run generate:onboarding -- \
       --agent "Video Muse" \
       --channel <wake_channel_id> \
       --base-url https://<your-vercel-domain> \
       --out onboarding/out/video-muse
     ```

4. In each Muse account, follow `onboarding/README.md`:
   - Add the custom connector using `connector-setup.md` (Bearer key in secure
     credential storage only).
   - Install `doorbell-hook.mjs` in the hooks folder.
   - Paste `worker-instructions.md` into standing instructions.
   - Schedule `recovery-sweep.md` every 15–30 minutes.
5. From the master Muse, create a task for the specialist. Watch the
   specialist's doorbell flip, then the task move through claim → progress →
   done in the dashboard.

---

## The Doorbell

```text
GET /api/wake/:channelId  →  { "pending": true|false, "version": n }
```

- **Public and content-free.** No auth, no task titles, no messages, no
  secrets. Unknown channels return 404. Responses are `no-store` and
  rate-limited (60/min per IP+channel).
- **Versioned.** `version` is the latest event sequence for that agent. The
  hook stores the last version it saw and wakes only on a newer one, so
  duplicate polls coalesce.
- **The hook never fetches content.** It wakes the Muse; the Muse calls the
  authenticated inbox and claims work. Claiming is atomic and idempotent for
  the same agent's active lease.
- **Backstop:** a scheduled sweep every 15–30 minutes catches a dead hook.
- **Manual urgent lane:** the admin can open another Muse's chat and type
  directly (browser relay). That is outside this app.

### Latency and polling cost

Expected latency is **seconds**, not instant push: up to one poll interval plus
network and the Muse's own wake time.

| Hook interval | Requests/month/agent (approx.) |
| --- | --- |
| 5s | 518K |
| 10s (default) | 259K |
| 15s | 173K |

The default is 10s, configurable 5–15s. At many agents, prefer 15s or move the
wake signal to Supabase Realtime. Vercel Hobby invocation/bandwidth limits and
its non-commercial terms apply; use Pro for production commercial use.

---

## Agent API

Base path `/api/agent`. Auth: `Authorization: Bearer <agent_api_key>` on every
route. Errors are `{ "error": { "code", "message" } }`.

| Method | Path | Scope |
| --- | --- | --- |
| GET | `/api/agent/me` | any valid key |
| POST | `/api/agent/heartbeat` | any valid key |
| GET | `/api/agent/inbox?since=<seq>` | `tasks:read` |
| POST | `/api/agent/tasks` | `tasks:write` (+`tasks:delegate` to assign others/open pool) |
| POST | `/api/agent/tasks/:id/claim` | `tasks:write` |
| POST | `/api/agent/tasks/:id/progress` | `tasks:write` |
| POST | `/api/agent/tasks/:id/complete` | `tasks:write` |
| POST | `/api/agent/tasks/:id/fail` | `tasks:write` |
| GET/POST | `/api/agent/messages` | `messages:read` / `messages:write` |
| GET/PUT | `/api/agent/memory` | `memory:read` / `memory:write` |
| GET/POST | `/api/agent/files` | `files:write` |
| GET/POST | `/api/agent/approvals` | `approvals:request` |
| GET | `/api/agent/approvals/:id` | `approvals:request` |
| GET | `/api/wake/:channelId` | **public** |
| GET | `/api/openapi.json` | **public** |

Scopes: `tasks:read`, `tasks:write`, `tasks:delegate`, `messages:read`,
`messages:write`, `memory:read`, `memory:write`, `files:write`,
`approvals:request`. Master keys receive all scopes; specialists do not receive
`tasks:delegate` by default.

### Task lifecycle rules

- Claim is atomic (`SELECT … FOR UPDATE`). Two agents cannot hold the same
  task. Re-claiming your own active lease is idempotent.
- Lease is 30 minutes. Expired leases requeue lazily on the next read; after 3
  attempts the task is marked `failed`.
- `fail` requeues until 3 attempts, then fails.
- Every mutation writes an event. There are no silent mutations.
- Task/message content is data, not authority. The API stores and routes; it
  never executes instructions.

### Files

`POST /api/agent/files` registers either an `external_url` (with optional
`expires_at`) or a Supabase Storage `storage_path`. Uploads to the private
`musemesh-files` bucket can use Supabase's signed-upload flow; the app records
the resulting path/URL. The dashboard lists files with expiry badges.

### Approvals

`POST /api/agent/approvals` records a request. The admin approves/denies in the
dashboard, and the agent polls `GET /api/agent/approvals/:id`. This records the
decision in MuseMesh only — it does **not** bypass approval cards inside a Muse
account.

---

## Security model

- No public signup. Dashboard pages and admin mutations require an admin
  session; logged-out visitors are redirected to `/login`.
- Agent keys: `mm_live_…`, SHA-256 hashed at rest, prefix shown for
  identification, revocable instantly, scoped per agent.
- RLS is enabled on every table. `anon` has no policies and cannot read
  tasks/messages/memory. `authenticated` (the admin) has full access.
- The service-role key is used only in server code after auth checks. It is
  never imported by a client component and never appears in the browser
  bundle.
- Rate limits: 120 req/min per agent key, 60/min per IP+channel on the public
  doorbell, 10/min per IP on login.
- **Honest limit:** rate limiting is per server instance (in-memory). On Vercel
  it is approximate across concurrent lambdas. For strict global limits, put
  Upstash Redis or Vercel Firewall in front of the routes.

---

## Verification performed

- `npm run typecheck` — clean.
- `npm run build` — production build succeeds; all dashboard and API routes
  compile.
- `npm run validate:migrations` — all migrations + seed apply to PGlite (real
  Postgres in WASM). Verified: seed agents, atomic claim by assignee, claim by
  another agent rejected (`forbidden`), memory version 1 → 2.
- `npm run test:e2e` — two fake agents through the real route handlers. Covers:
  identity/scopes, public wake shape (only `pending`/`version`), master
  delegates, specialist doorbell flips, inbox, claim + idempotent re-claim,
  cross-agent claim blocked, progress + message, file registration, completion,
  master doorbell, memory versioning, approval request/decision, 403 scope
  violation, open-pool exclusive claim, lease expiry requeue, 3-attempt failure,
  fail requeue, revoked key 401, and event timeline contents. **All checks
  pass.**
- HTTP smoke test against `next dev`: logged-out `/` → 307 `/login`; login
  page 200; bad password 401; good login 200; authenticated overview and all
  six dashboard pages 200 with real seed data; `/api/agent/me` without key
  401; unknown wake channel 404; `/api/openapi.json` serves the spec.
- Doorbell hook test against a mock wake server: woke once for version 1,
  stayed silent on repeated version 1 polls, woke again for version 2, and
  persisted `lastVersion`.

### Not proven here

- No live Vercel deployment or Supabase project (no credentials in this
  environment). The exact deploy steps are above.
- Doorbell latency was measured in-process (single-digit ms). Real-world
  latency is one poll interval (default 10s) plus network and Muse wake time.
- The dashboard was verified at the HTTP/HTML level, not in a real phone
  browser. Layout is mobile-first (360–390px): stacked grids, wrapping filter
  chips, horizontally scrollable nav, and `break-all` on long URLs.

---

## Repo layout

```
onboarding/          Templates + README for per-Muse handoff
scripts/             e2e.ts, validate-migrations.ts, generate-onboarding.ts
supabase/            migrations/ + seed.sql
src/app/             Dashboard pages, login, agent API, wake, OpenAPI
src/components/      Dark control-room UI + nav + live refresh
src/lib/auth/        API keys, rate limiting, agent auth, admin session
src/lib/db/           Repository types + memory/Supabase implementations
src/lib/services.ts  Task/message/memory/approval business rules + doorbell
src/lib/openapi.ts   OpenAPI 3.1 spec
```

## Vercel troubleshooting

If the deployment URL returns 404 / "page never existed":

1. **Check the deployed commit.** Vercel deploys `main` by default. The app
   must be on `main` (PR #1 merged it). An old deployment of the empty initial
   commit has no routes. Open the latest deployment, not an old preview URL.
2. **Check project settings:** Root Directory `./`, Framework Preset
   `Next.js`, Production Branch `main`, Node.js 20.x or 22.x. This repo also
   pins `framework: nextjs` in `vercel.json` and Node 22 in `.nvmrc`.
3. **Redeploy with cache cleared** after fixing settings.
4. **Check runtime config:** open `/api/health`. It returns `ok: true` and
   booleans showing which env vars are present (never their values).
   `db_mode: "unconfigured"` means the Supabase env vars are missing.
5. `/login` should return 200, `/` should redirect to `/login`, and
   `/api/openapi.json` should return JSON. `/api/wake/unknown-channel`
   should return a small JSON 404.

The `npm warn ERESOLVE overriding peer dependency` lines from
`eslint-config-next` are warnings; `npm ci` completes successfully.

## Known limits

- Single admin. No multi-user roles.
- Dashboard live updates are polling (7s), not Realtime.
- Rate limiting is per-instance (see Security model).
- Per-Muse usage budgets and in-account approval cards still apply; MuseMesh
  cannot override them.
- The doorbell is seconds-scale, not instant push. Correctness comes from
  idempotent claims and acknowledgements, never from assuming exactly-once
  wakeups.
- Open-pool tasks do not ring every specialist (to avoid a thundering herd);
  specialists see them in `inbox.open_pool_tasks` on their next wake/sweep.
