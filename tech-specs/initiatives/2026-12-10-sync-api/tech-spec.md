# Own sync API with BullMQ (default backend)

The [Trigger.dev sync fallback initiative](../2026-12-13-trigger-sync-fallback/tech-spec.md) restores Trigger.dev as an
explicitly selected contingency backend. BullMQ remains the default. The fallback does not migrate existing queued
jobs or automatically retry a request through a second backend.

## Intent

At the time this initiative was written, the Lyfta and Zepp syncs ran as Trigger.dev v4 tasks (see
[background-sync](../2026-11-23-background-sync/tech-spec.md)). It works, but it hides the
interesting part of the system behind a managed platform. Roxcoach is also a portfolio project:
the owner wants it to show full stack work, including building and running the background
infrastructure themself instead of plugging in a ready-made service.

This initiative made BullMQ the default backend, replacing Trigger.dev in the normal sync path with a Node.js service
of our own, in a pnpm monorepo: an HTTP
API that accepts sync requests and BullMQ workers backed by Redis that run them. The athlete sees no
difference. A reviewer reading the repository sees two deployable apps (the Next.js web and the
sync API) sharing one domain package, with a clear contract between them.

## Goals

- The repository is a pnpm monorepo: `apps/web` (the current Next.js app), `apps/api` (the sync API
  and its workers) and `packages/bff` (everything under `src/_bff` today).
- Pressing Sync behaves exactly as today: same toasts, same lease, same `running` / `succeeded` /
  `failed` states in the database, same polling in the client.
- The web enqueues a sync with an authenticated HTTP call to the API. The web never talks to Redis.
- The API enqueues the job on a BullMQ queue. A worker runs it with the same retry and failure
  semantics as today: 3 attempts with exponential backoff for transient errors, no retry for
  permanent errors, and the failure always written to the connection row.
- The API and the worker are two processes of the same app, so they can scale apart.
- Local development runs everything with `pnpm dev` plus a Redis from `docker compose`.
- Production runs the API, the worker and Redis on Railway from one Dockerfile. The web stays on
  Vercel.
- Trigger.dev is not used by default. Its optional SDK, config, environment variable and CLI scripts are defined by
  the contingency initiative.

## Non-goals and anti-goals

- No scheduled or automatic syncs. A sync only starts when the athlete presses Sync.
- The tRPC BFF does not move to the API. The API only handles syncs.
- No new provider and no other background job.
- No job status endpoint for the client. The connection row in the database stays the single source
  of truth for the sync state.
- No Turborepo or Nx. Plain pnpm workspaces and `--filter` scripts.
- Anti-goal: a monorepo move that changes behavior. The move is mechanical and lands with every test
  passing before any BullMQ code exists.
- Anti-goal: `apps/api` importing Next.js or React, directly or through `packages/bff`. The API
  build must fail if its import graph reaches `next/*` or `react`.
- Anti-goal: tokens, API keys, passwords or an error `cause` in a job payload, a job's
  `failedReason`, the API logs or the stored error. The payload stays `{ userId, startedAt }`.
- Anti-goal: an open queue. The enqueue endpoint and the queue dashboard are never reachable without
  credentials.
- Anti-goal: a run touching another athlete's rows. The service-role client bypasses RLS, so the
  explicit `user_id` filter in every repository stays the only guard, as today.

## Constraints

- The sync tasks reach 73 files under `src/_bff`, across the lyfta, zepp, training, athlete and
  races modules plus `core` and `lib`. The worker effectively needs the whole domain.
- 171 files outside `src/_bff` import `@/_bff/...`, including `tools/*.ts` (`backfill-histograms`,
  the gemini smoke scripts) and their tests.
- Next.js coupling inside `src/_bff` is limited to: `core/db/index.ts` (`createDBServerClient` uses
  `cookies` from `next/headers`), `lib/server-logger.ts` (`after` from `next/server`) and
  `sb-logout.service.ts`. Two other auth services (`get-session`, `get-cached-claims`) import
  `cache` from `react`. 91 files under `src/_bff` import `server-only`, services and `errors.ts`
  included, so every worker path depends on `server-only` resolving to a no-op.
- `src/env/server.ts` uses `@t3-oss/env-nextjs`. The worker today needs `NEXT_SUPABASE_URL`,
  `NEXT_SUPABASE_PUBLISHABLE_KEY`, `NEXT_SUPABASE_SERVICE_ROLE_KEY` and `NEXT_LYFTA_ENCRYPTION_KEY`
  (which also decrypts Zepp tokens).
- The start services (`start-lyfta-sync.service.ts`, `start-zepp-sync.service.ts`) take the lease,
  then call an injected `triggerTask(taskId, payload, idempotencyKey)` that returns `{ id }`. They
  store that ID with `setLyftaSyncRunId` / `setZeppSyncRunId` in `sync_run_id` and log it as
  `runId`. A failed enqueue already writes `failed` with `LYFTA_SYNC_ENQUEUE` / `ZEPP_SYNC_ENQUEUE`.
- `runSyncTask` and `recordFailedSyncTask` (`src/_bff/trigger/run-sync-task.ts`) depend on
  Trigger.dev only through `AbortTaskRunError`.
- `syncIdempotencyKey` returns `<provider>:<userId>:<startedAt>`. BullMQ refuses custom job IDs that
  contain `:`.
- A `running` lease older than `SYNC_LEASE_STALE_MS` (20 min) reads as failed, so a lost job never
  blocks the Sync button forever. `SYNC_TASK_MAX_DURATION_S` is 900 s.
- Retries today: 3 attempts, exponential from 1 s, factor 2, capped at 10 s, with jitter
  (`trigger.config.ts`).
- The Lyfta and Zepp HTTP clients already pass an `AbortSignal` (per-request timeout) to `fetch`.
- Tooling runs from the root today: `vp lint`, `vp fmt`, `vp test` (vite-plus, one `vite.config.ts`),
  `tsc --noEmit`, `knip`, husky pre-commit (`pnpm fmt`, `pnpm check`, `pnpm knip`). Tests use the
  `@/` and `@db/` aliases and mock `server-only`.
- `pnpm db:types` writes `src/_bff/core/db/database.types.ts`. `db/` (migrations, seed, PGlite
  tests) and `tools/` live at the root.

## Approaches considered

### How the API reaches the domain code

| Approach                                                 | Trade-off                                                                                                                                                                                                       |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Move all of `src/_bff` to `packages/bff`**          | The domain lives in one package and both apps are thin on top. Cleanest structure for a reader. Costs a large mechanical move (168 importing files, specs, CLAUDE.md) and splitting the few Next.js-bound files |
| B. Extract only what the sync needs                      | Looks smaller, but the sync pulls training, athlete and races, which the web also uses. The domain ends up split across two places                                                                              |
| C. `apps/api` imports `apps/web/src/_bff` and bundles it | Least movement (what Trigger.dev does today), but a service reaching into another app's internals is the first thing a reviewer would flag                                                                      |

Chosen: **A**, by the owner.

### How the web enqueues a sync

| Approach                     | Trade-off                                                                                       |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| **A. HTTP call to the API**  | A real contract between two services; the web does not know Redis exists. One extra network hop |
| B. Web adds the job to Redis | One hop fewer, but the "API" shrinks to a worker and Redis must be reachable from Vercel        |

Chosen: **A**, by the owner.

### Scope of the API

The owner chose a like-for-like replacement of Trigger.dev, without scheduled syncs.

## Design

### Phase 1: monorepo, no behavior change

```
apps/
  web/            Next.js app (today's src/app, components, hooks, lib, modules, providers, styles, types, proxy.ts, instrumentation.ts, public/)
  api/            sync API and workers (phase 2)
packages/
  bff/            today's src/_bff and src/env/server.ts
db/               migrations, seed, PGlite tests (stays at the root)
tools/            scripts and oxlint plugins (stay at the root)
```

- `packages/bff` is `@roxcoach/bff`, consumed as TypeScript source (no build step) through tsconfig `paths` and bundler aliases (no
  `exports` field, so knip checks unused exports in the package). Every import of domain code, inside the package and from the
  apps, uses `@roxcoach/bff/...` (for example `@roxcoach/bff/modules/zepp/services/...`). The web
  keeps `@/` for its own `src`. `next.config.ts` lists the package in `transpilePackages`.
- The Next.js-bound files split so the API never reaches them:
    - `core/db/index.ts` becomes `core/db/admin.ts` (`createDBAdminClient`,
      `createDBPublicAdminClient`, no Next.js) and `core/db/server.ts` (`createDBServerClient`,
      `next/headers`).
    - `lib/server-logger.ts` keeps `persistLog` and the console logger with no Next.js import. The
      request logger that defers through `after` moves to its own file in the package.
    - The auth services stay in the package and keep importing `next` / `react`. Only the web
      reaches them.
    - `next` and `react` are peer dependencies of `packages/bff`.
- `server-only` stays a dependency of the package. The web resolves it normally. The API bundle maps
  it to a no-op (see phase 2).
- `src/env/server.ts` moves to `packages/bff/src/env/server.ts` on `@t3-oss/env-core` with
  `runtimeEnv: process.env`. Variable names do not change. `src/env/client.ts` stays in the web.
- Tooling: one root `vite.config.ts` keeps lint, format and tests for the whole repo, with test
  `include` covering `apps/*/src`, `packages/*/src`, `db/tests` and `tools/__tests__`, and aliases for
  `@/` (web), `@api/` (api), `@roxcoach/bff` and `@db/`. Each alias points at exactly one folder, so
  one root config, `tsc` and lint all resolve the same way (our call: a second alias beats a split
  test config). Root scripts (`pnpm test`, `pnpm check`, `pnpm knip`,
  `pnpm fmt`) keep working from the root, so the pre-commit hook is unchanged. `pnpm dev` and
  `pnpm build` filter to the web in phase 1. `tsconfig.json` per workspace extends a root base.
  `knip.json` switches to workspace mode.
- `pnpm db:types` writes `packages/bff/src/core/db/database.types.ts`.
- `tools/*.ts` and their tests switch to `@roxcoach/bff/...` imports.
- Trigger.dev keeps working locally through phase 1 (`trigger.config.ts` points at the moved
  `tasks/` folders), so the tree is never broken between the phases.
- Phase 1 ends with `pnpm test`, `pnpm check`, `pnpm knip` and `pnpm build` green and the app behaving
  as before. It is not deployed on its own (see Rollout).

### Phase 2: the sync API

#### `apps/api` layout

```
apps/api/src/
  server.ts        Fastify entry (start:api)
  worker.ts        BullMQ workers entry (start:worker)
  env.ts           API env (env-core)
  queues/          queue names, the Redis connection, job options
  routes/          enqueue, health, Bull Board
  jobs/            one binding per provider: wires the module's sync, finish and isPermanent into runSyncJob
```

The API code follows the repo rules: no comments by default, types at the top, `@api/` alias for
its own `src` and `@roxcoach/bff/...` for the domain, tests with fakes instead of module mocks.

#### Enqueue contract

`POST /syncs/:provider` with `provider` in `lyfta | zepp`.

- Auth: `Authorization: Bearer <SYNC_API_TOKEN>`, compared in constant time. Missing or wrong: 401.
- Body (zod, the existing `syncTaskPayloadSchema`): `{ userId, startedAt }`. Invalid: 400. Unknown
  provider: 404.
- Adds a job to the provider queue with `jobId` from `syncJobId` (provider, user and start time
  joined by `_`, with `:` replaced by `_`, for example `zepp_<userId>_<startedAt>`). A duplicate add returns the existing job.
- Answers `202 { jobId }`. Redis unavailable: 503.

In the web, `triggerTask` is replaced by `enqueueSync(provider, payload)` in `packages/bff/src/lib/`,
a `fetch` to `SYNC_API_URL` with the token, returning `{ id: jobId }`. The start services receive
it through the same dependency slot, so their lease, `sync_run_id` write, `runId` log and
enqueue-failure handling do not change. A non-2xx answer or a
network error is the existing `*_SYNC_ENQUEUE` failure. The call has a short timeout (5 s, builder
may tune).

#### Queues and jobs

- One queue per provider: `sync-lyfta` and `sync-zepp`.
- Job options: `attempts: 3`, a custom backoff strategy that matches today (exponential from 1 s,
  factor 2, capped at 10 s, with jitter),
  `removeOnComplete: { count: 1000 }`, `removeOnFail: { age: 7 days }`.
- The worker processes both queues, concurrency 5 per queue (builder may tune).
- `runSyncTask` becomes `runSyncJob` in `packages/bff/src/sync-jobs/` with the same logic, without any
  queue library import: a permanent failure throws a domain `PermanentSyncJobError`, and the API job
  binding converts it to BullMQ's `UnrecoverableError`. A transient failure still throws a plain
  `Error` with only the tag and code. A defect is rethrown.
- Max duration: `runSyncJob` applies `Effect.timeout` of 900 s (`SYNC_TASK_MAX_DURATION_S`) to the
  sync Effect itself, not to a promise around it. The timeout interrupts the fiber, so the run stops
  at its next step and frees its concurrency slot instead of running on behind a `failed` lease.
  In-flight HTTP calls end on their own per-request timeout. A timeout counts as permanent and
  records the provider's `*_SYNC_FAILED` (our call: Trigger.dev kills the process, this is the
  closest in-process equivalent).
- `onFailure` maps to the worker's `failed` event: when the job will not run again (unrecoverable or
  `attemptsMade >= attempts`), it calls `recordFailedSyncJob` with `LYFTA_SYNC_FAILED` /
  `ZEPP_SYNC_FAILED`, which writes only over a `running` lease, as today.
- A worker that dies mid-job: BullMQ's stalled-job check puts the job back once
  (`maxStalledCount: 1`). Past that, the next worker that picks it up fails it as unrecoverable,
  and the `failed` handler records `*_SYNC_FAILED` and logs it. The stale lease only covers the case
  where no worker comes back.
- Overlap with the lease: retries plus a stalled re-run can outlast the 20 min stale lease, after
  which the athlete may start a second sync. Trigger.dev allows the same today, both syncs are
  idempotent (Lyfta checkpoints, Zepp skips known tracks) and the finish write only matches its own
  lease, so this is accepted as is (our call).
- `failedReason` stores only the thrown message (tag and code), never the `cause`.

#### Operations

- `GET /health`: 200 when Redis answers a `PING`, 503 otherwise. No auth.
- Bull Board (`@bull-board/fastify`) at `/admin/queues`, behind HTTP Basic auth with
  `BULL_BOARD_USER` / `BULL_BOARD_PASSWORD`. Unset variables disable the board.
- Graceful shutdown: on `SIGTERM` the worker stops taking jobs and waits for active ones
  (`worker.close()`), the API stops accepting requests and closes the Redis connection.
- Logs: Fastify's pino logger for HTTP, `persistLog` for job outcomes, as the Trigger.dev tasks do
  today.

#### Build and the Next.js guard

- `apps/api` bundles with esbuild into `dist/server.js` and `dist/worker.js`, with `server-only`
  aliased to a no-op module. Neither `next` nor `react` is a dependency of `apps/api`, so a bundle
  that reaches either fails to build. That failure is the guard for the anti-goal.
- One multi-stage Dockerfile builds the API. Railway runs two services from the same image with
  different start commands (`node dist/server.js`, `node dist/worker.js`) plus a Railway Redis.

#### Env

`apps/api` (env-core): `REDIS_URL`, `SYNC_API_TOKEN`, `PORT`, optional `BULL_BOARD_USER` /
`BULL_BOARD_PASSWORD`, and the domain variables the worker already needs (`NEXT_SUPABASE_URL`,
`NEXT_SUPABASE_PUBLISHABLE_KEY`, `NEXT_SUPABASE_SERVICE_ROLE_KEY`, `NEXT_LYFTA_ENCRYPTION_KEY`).

Web: the Vercel `SYNC_BACKEND` flag serves `sync-engine` by default and uses `SYNC_API_URL` and `SYNC_API_TOKEN`.
Its `trigger` variant selects the optional contingency described in the
[Trigger.dev sync fallback initiative](../2026-12-13-trigger-sync-fallback/tech-spec.md), which requires
`TRIGGER_SECRET_KEY`.

Every new variable goes in `.env.example` and the env table in `tech-specs/core/architecture.md`.

#### Local development

- `docker-compose.yml` at the root runs Redis.
- Root `pnpm dev` runs the web, the API and the worker in parallel (`pnpm -r --parallel dev`), the
  API and worker with `tsx watch`.

#### Trigger.dev contingency

The Trigger.dev SDK, task definitions and deploy configuration are retained only for an explicitly selected
contingency backend. See the fallback initiative for task deployment and environment requirements. No automatic
fallback occurs on a BullMQ enqueue error.

### Rollout

The owner chose to ship both phases together, in one cutover:

1. Provision on Railway: Redis, the `api` service and the `worker` service from the Dockerfile, with
   their env. Check `GET /health`.
2. In the Vercel project: set Root Directory to `apps/web`, serve `sync-engine` from the `SYNC_BACKEND` flag, and add
   `SYNC_API_URL` and `SYNC_API_TOKEN`. Keep Trigger.dev configured only if the contingency backend is wanted.
3. Deploy the web. Smoke test one Lyfta and one Zepp sync end to end (start toast, job in Bull
   Board, final toast, `sync_run_id` holds the BullMQ job ID).
4. Do not migrate runs already submitted to either backend. Let existing jobs finish or allow the shared lease to
   become stale before starting a replacement sync.

Rollback: serve `trigger` from the `SYNC_BACKEND` flag after the Trigger.dev tasks have been deployed and configured.
The current fallback contract is documented separately.

### Docs to update

- `tech-specs/core/architecture.md`: layout, "Background tasks" section, env table, persistent logs
  paragraph.
- `CLAUDE.md`: paths (`src/_bff` to `packages/bff/src`), the import alias rule (`@roxcoach/bff/...`
  for domain code), code placement table, the `apps/api` conventions.
- `tech-specs/core/lyfta.md` and `zepp.md` where they name task files.
- `tech-specs/README.md` initiatives table. The background-sync initiative stays as history for the
  sync state design; its Trigger.dev parts are superseded by this one.

## Testing

- Phase 1: the existing suite passes unchanged in behavior, only imports move.
- `runSyncJob` and `recordFailedSyncJob`: the current `run-sync-task` tests, ported.
- Enqueue route: 401 without or with a wrong token, 400 on an invalid body, 404 on an unknown
  provider, 202 with the expected `jobId`, idempotent on a repeated call, 503 when Redis fails. Uses
  Fastify `inject` with a fake queue passed in.
- Job binding: permanent error becomes unrecoverable, transient error rethrown, timeout recorded as
  failed, the `failed` handler records only on the last attempt. Fakes, no Redis.
- `enqueueSync`: maps non-2xx and network errors to a rejection, sends the bearer token. Fake
  `fetch`.
- The start services' tests keep passing with `enqueueSync` in place of `triggerTask`.

## Left to the builder

- The exact split of `server-logger.ts` and the name of the request logger file.
- Tuning concurrency, backoff and the enqueue timeout within the semantics above.
- Workspace-level `tsconfig` and knip details, as long as the root scripts and the pre-commit hook
  keep working.
- Railway service configuration beyond the two start commands and Redis.
