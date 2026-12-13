# Sync engine on Effect, shared env package

Amends the [own sync API initiative](../2026-12-10-sync-api/tech-spec.md), which is implemented on the `sync-api`
branch but not rolled out yet. Both ship to production together.

## Intent

Roxcoach is also a portfolio project. The sync API exists to show that the owner built the background job
infrastructure themselves, so the code has to read as a deliberate, modern Node.js service. Three changes serve that:

1. The app is named for what it does: `apps/sync-engine`, a service that runs a queue of background jobs.
2. It is written in Effect end to end. Fastify goes away, the HTTP layer is Effect's own `HttpApi`, and Redis, the
   queues and the workers are Effect layers with managed lifetimes.
3. Environment variables are declared once, by theme, in a `packages/env` workspace package that every app composes,
   instead of one large `ServerEnv` that the sync engine validates mostly for nothing.

## Goals

- `apps/api` becomes `apps/sync-engine` (`@roxcoach/sync-engine`, alias `@sync-engine/...`).
- The HTTP server is `effect/http-api` on `@effect/platform-node`: a declared API with Schema-validated input, a
  bearer security scheme, typed errors and a generated OpenAPI page.
- Bull Board stays, mounted through its Hono adapter inside the Effect router (proven by a spike, see Approaches).
- The worker is an Effect program: Redis connection, queues and BullMQ workers are scoped layers, and shutdown is
  `NodeRuntime.runMain` interrupting the main fiber, which releases them in reverse order.
- `packages/env` (`@roxcoach/env`) holds one preset per theme. Each consumer imports the narrowest preset it needs.
  The sync engine validates only what its code reaches.
- Behavior seen by the web and by an athlete does not change: same routes, same status codes, same queue names, job
  options, retry policy, timeouts and logging as the sync API initiative defines.

## Non-goals and anti-goals

- No `packages/trpc`. The tRPC code stays in `packages/bff` (decided by the owner).
- No change to the domain (`packages/bff/src/modules`, `sync-jobs/run-sync-job.ts`) beyond env imports. `runSyncJob`
  stays a Promise-returning, queue-agnostic function so the job contract stays testable without BullMQ.
- No new env tooling (Doppler, Infisical, dotenvx). `.env` files stay one per app (see Env).
- Anti-goal: Effect as decoration. Wrapping Fastify-style imperative code in `Effect.promise` at the edges is not the
  goal; lifetimes, configuration, errors and dependencies are expressed with Effect's own tools.
- Anti-goal: a silent behavior change hidden in a rewrite. Every existing test of the API, the queues and the job
  binding keeps its intent; a test is only rewritten for the new harness, never dropped.

## Constraints

- Effect stays on `effect@4.1.4`, the version the monorepo already uses. `@effect/platform-node@4.1.4` matches it.
  Bumping Effect is out of scope.
- `@bull-board/hono@9.14.0` needs `hono@^4` (it is not compatible with hono 5) and `@hono/node-server@^1` for
  `serveStatic`.
- The sync engine bundle still must not reach `next`, `react` or `react-dom` (esbuild guard), and still stubs
  `server-only`. Code the worker runs still uses `createDBAdminClient` and `persistLog`.
- Tests still never need Redis, never mock modules, and drive the HTTP server in memory. Effect's
  `HttpRouter.toWebHandler` gives a `(Request) => Promise<Response>` handler, which replaces Fastify's `inject`.
- Secrets never reach logs or error bodies. In the sync engine every secret is held as `Redacted`.
- CLAUDE.md rules apply: no em-dashes, no comments except the allowed kinds, aliases instead of relative imports.

## Approaches considered

### HTTP layer

- **`effect/http-api` (chosen).** Declarative endpoints with Schema payloads, `HttpApiSecurity.bearer`, typed errors
  with statuses, OpenAPI and a Scalar page for free. Strongest showcase. Cost: the payload schema is an Effect Schema,
  while the domain's `syncTaskPayloadSchema` is zod (see Enqueue contract).
- **`effect/http` `HttpRouter` with hand-written handlers.** Closest to today's code and could reuse the zod schema
  directly. Loses the declared API and the docs page.
- **Keep Fastify.** Rejected by the owner.

### Bull Board

A throwaway spike (Effect 4.1.4, `@effect/platform-node` 4.1.4, `@bull-board/hono` 9.14.0, hono 4) mounted the board's
Hono app in an Effect `HttpRouter` with `HttpEffect.fromWebHandler`, behind Basic auth written in Effect. In memory and
on a real Node server: health 200, no credentials 401, entry HTML 200, SPA deep links 200, all 7 static assets 200 with
the right content type, board API routes reached (500 only because no Redis ran). Findings carried into the design:
`/admin/queues/*` already matches `/admin/queues` (registering both throws), and `/admin/queues/` with a trailing slash
is a 404 unless handled. Not verified by the spike: the board API against a live Redis, and rendering in a browser.

Dropping Bull Board for custom queue endpoints was the fallback and is not needed.

### Env

- **`packages/env` with t3 presets composed per consumer (chosen).** One declaration per variable, the same zod
  validation for every app, and each process validates only its themes.
- **Effect `Config` everywhere.** Would need the web and the domain to read config through Effect, a far larger change
  than the goal.
- **One root `.env` loaded by every app.** Next.js reads `.env` from its own app folder, and each deploy (Vercel,
  Railway) has its own variables, so a shared file would not match production.

## Design

### Rename

`apps/api` moves to `apps/sync-engine` with `git mv`. Package name `@roxcoach/sync-engine`, alias `@sync-engine/*` in its
`tsconfig.json`, in `build.mjs` and in the root `vite.config.ts`. Every live reference (root scripts, CI, Dockerfile,
`knip.json` if needed, `CLAUDE.md`, `tech-specs/core/*.md`) is updated. The historical sync API initiative documents are
not rewritten; the README row of that initiative gets a status that points to this one.

### Layout

```
apps/sync-engine/src/
  main.ts                        # HTTP process entry: NodeRuntime.runMain(Layer.launch(HttpLive))
  worker.ts                      # worker process entry: NodeRuntime.runMain(Layer.launch(WorkersLive))
  config/http-config.ts          # HttpConfig service and its layer
  config/worker-config.ts        # WorkerConfig service and its layer
  redis/redis.ts                 # Redis service: scoped ioredis connection
  queues/sync-queues.ts          # SyncQueues service: one BullMQ Queue per provider, closed on release
  queues/sync-backoff.ts         # unchanged
  http/sync-api.ts               # HttpApi declaration: groups, endpoints, schemas, errors, security
  http/sync-api-handlers.ts      # HttpApiBuilder group implementations
  http/bearer-auth.ts            # HttpApiMiddleware for the bearer scheme
  http/bull-board.ts             # Hono board app mounted on the router behind Basic auth
  http/http-live.ts              # composition of the HTTP layers, also used by tests through toWebHandler
  jobs/sync-job-binding.ts       # unchanged contract, BullMQ-aware
  jobs/lyfta.job.ts, zepp.job.ts # unchanged
  jobs/sync-workers.ts           # SyncWorkers layer: scoped BullMQ Workers
  auth/secret-digest.ts          # unchanged
```

`build.mjs` entry points become `main` and `worker` (output `dist/main.js`, `dist/worker.js`). Railway start commands
change accordingly.

### Configuration

Each process validates only its own variables (my call: the HTTP process never needs the Supabase or encryption
secrets, so its Railway service never holds them).

- `HttpConfig` (service, `Context.Service`): the `sync-engine-http` preset, with the sync token, the Redis URL and the
  Bull Board password as `Redacted<string>`. The board is configured only when both the user and the password are set,
  as today.
- `WorkerConfig` (service): the `sync-engine-worker` preset (the Redis URL as `Redacted<string>`). The domain code the
  worker runs reads its own presets (`runtime`, `supabase`, `provider-encryption`) directly, so the worker process
  validates exactly those plus Redis. The worker no longer needs `SYNC_API_TOKEN`.
- Each layer reads its preset once at startup. Tests provide the services with `Layer.succeed`, never through
  `process.env`.
- Railway variables become: `api` service `REDIS_URL`, `SYNC_API_TOKEN`, `PORT`, `BULL_BOARD_USER`,
  `BULL_BOARD_PASSWORD`; `worker` service `REDIS_URL`, the three `NEXT_SUPABASE_*` variables, `NEXT_LYFTA_ENCRYPTION_KEY`
  and optionally `NEXT_LOGS_PERSIST`. Nothing is deployed yet, so this is the first configuration, not a migration.

### Enqueue contract

Unchanged on the wire for everything the web reads:

| Case                                    | Status                    |
| --------------------------------------- | ------------------------- |
| Accepted (new or duplicate job id)      | 202 `{ "jobId": "<id>" }` |
| Missing or wrong bearer token           | 401                       |
| Unknown provider                        | 404                       |
| Body that does not decode               | 400                       |
| Redis rejects the add                   | 503                       |
| `GET /health`, Redis answers / does not | 200 / 503                 |

- `POST /syncs/:provider`. In `effect@4.1.4` a path param that fails its schema answers 400, so `provider` is declared
  as a plain string and the handler fails with a declared 404 error when it is not in `SYNC_PROVIDERS` (my call, to keep
  the contract). The order stays as today: 401 for a bad token first, then 404 for an unknown provider, then 400 for a
  bad body. The endpoint's OpenAPI description lists the providers.
- The payload is an Effect Schema for `{ userId: UUID, startedAt: ISO datetime }`, declared in the sync engine. A
  parity test runs the same valid and invalid samples through it and through the domain's zod `syncTaskPayloadSchema`
  and asserts they agree, so the two cannot drift silently.
- Bearer check: an `HttpApiMiddleware` for `HttpApiSecurity.bearer` that compares with `matchesSecretDigest` (constant
  time, as today) against the `Redacted` token.
- Errors are declared with their statuses on the API, so they appear in the OpenAPI document. The 4xx and 5xx bodies
  are whatever the declared errors encode to; the `{ error: '<code>' }` shape is not kept as a contract because the web
  reads only the status and `jobId`. `CLAUDE.md` is updated to match.
- The job id is still `syncJobId(provider, payload)` and the add uses `SYNC_JOB_NAME`.

### OpenAPI page

The API's OpenAPI document and a Scalar page are served under `/docs`, behind the same Basic auth as the board, and
only when the board credentials are set. Owner's call to override.

### Bull Board

`http/bull-board.ts` builds the board with `HonoAdapter(serveStatic)` and `setBasePath('/admin/queues')`, wraps it in a
Hono app routed at that path and registers one route, `*` on `/admin/queues/*`, whose handler checks Basic auth
(`matchesSecretDigest` on user and password, 401 with a `WWW-Authenticate` header otherwise) and then runs
`HttpEffect.fromWebHandler`. `/admin/queues/` redirects to `/admin/queues`. Not registered at all without credentials.

### Worker

`WorkersLive` provides `WorkerConfig`, `Redis` and the workers. Each worker is created with `Effect.acquireRelease`
(`worker.close()` on release) with concurrency 5, `drainDelay` 10 s, `maxStalledCount` 1 and the `sync` backoff
strategy. The 10 s delay is BullMQ's maximum blocking wait for Redis and reduces idle polling; a new job wakes the
wait immediately. The on-demand lifecycle is defined by
[the on-demand sync worker initiative](../2026-12-13-on-demand-sync-workers/tech-spec.md). The `failed` and `error`
listeners keep their behavior; the `failed` listener runs `handleFailedSyncJob`, and a failure to record is logged,
never thrown. `NodeRuntime.runMain` handles SIGTERM and SIGINT, so the hand-written shutdown guards go away. Closing
a worker still waits for running jobs (up to the 900 s job timeout), so the Railway draining time documented by the
sync API initiative still applies.

`runSyncJob` and `recordFailedSyncJob` stay Promise-based in the domain; the BullMQ processor is still a Promise
function, because that is BullMQ's contract.

### HTTP process

`HttpLive` provides `HttpConfig`, `Redis` (fail fast: `enableOfflineQueue: false`, as today) and `SyncQueues`,
serves the API, `/health`, `/live`, the board and the docs on `::` and `PORT`. `/health` checks Redis with `PING`;
`/live` is used by Fly health checks and does not access Redis. Queues and Redis close on shutdown in reverse order
of acquisition.

### Env

`packages/env` (`@roxcoach/env`, source `packages/env/src`, alias `@roxcoach/env/*`, no build step, no `exports`
field, same mechanism as `@roxcoach/bff`) holds one `createEnv` preset per theme, each in `presets/<theme>.env.ts`:

| Preset                | Variables                                                                                                   | Used by                     |
| --------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------- |
| `runtime`             | `NODE_ENV`, `NEXT_LOGS_PERSIST`                                                                             | logger, db clients          |
| `supabase`            | `NEXT_SUPABASE_URL`, `NEXT_SUPABASE_PUBLISHABLE_KEY`, `NEXT_SUPABASE_SERVICE_ROLE_KEY`                      | db clients                  |
| `provider-encryption` | `NEXT_LYFTA_ENCRYPTION_KEY`, `NEXT_ZEPP_ENCRYPTION_KEY` (read from the Lyfta variable, as today)            | Lyfta and Zepp connections  |
| `sync-api-client`     | `SYNC_API_URL`, `SYNC_API_TOKEN` (optional)                                                                 | `enqueueSync` (web)         |
| `sync-engine-http`    | `REDIS_URL`, `SYNC_API_TOKEN` (required), `PORT`, `BULL_BOARD_USER`, `BULL_BOARD_PASSWORD`                  | sync engine HTTP process    |
| `sync-engine-worker`  | `REDIS_URL`                                                                                                 | sync engine worker process  |
| `sync-worker-control` | `SYNC_WORKER_MODE`, `SYNC_WORKER_MACHINE_ID`, `SYNC_WORKER_IDLE_TIMEOUT_S`, `FLY_API_TOKEN`, `FLY_APP_NAME` | sync engine HTTP and worker |
| `web`                 | `NEXT_GEMINI_API_KEY`, `NEXT_SIGNUP_ACCESS_CODE`, `NEXT_BUILD_ID` (with the Vercel fallback)                | web only                    |

- Validation rules, defaults, `emptyStringAsUndefined` and the runtime quirks move verbatim from today's `ServerEnv`
  and `ApiEnv`.
- `packages/bff/src/env/server.ts` and `apps/api/src/env.ts` are removed. Each of the 13 files that read `ServerEnv` today
  (tests aside) imports the preset it reads instead. The sync engine's two config layers read their own presets (see Configuration).
- `@roxcoach/env` is added to `transpilePackages` in `apps/web/next.config.ts`, next to `@roxcoach/bff`.
- `apps/web/src/env/client.ts` (`ClientEnv`, `@t3-oss/env-nextjs`) stays in the web: only the web uses it and Next.js
  must inline it.
- `.env` files stay one per app (`apps/web/.env*`, `apps/sync-engine/.env`) and each app keeps its `.env.example`,
  because each deploy has its own variables. `packages/env` documents in `tech-specs/core/architecture.md` which
  presets each app needs.
- `server-only` is not imported in `packages/env`: the domain files that import them already carry it, and today only
  server components and server code read the env.

### `server-only` in the sync engine

Unchanged: domain files the worker reaches keep `import 'server-only'`; dev runs with `--conditions=react-server`, the
bundle stubs the module and vitest aliases it to a mock.

### Docs to update

`CLAUDE.md` (Sync API section renamed and rewritten for Effect, Env section pointing to `packages/env`, imports section
with the `@sync-engine` and `@roxcoach/env` aliases), `tech-specs/core/architecture.md` (Background tasks, env table,
deploy steps, local development), `lyfta.md`, `zepp.md`, `logs.md` where they name `apps/api`, the README initiatives
table.

## Testing

- Every behavior covered by today's `build-server.test.ts` keeps a test, driven through `HttpRouter.toWebHandler` with
  fake `SyncQueues`, a fake Redis ping and an `HttpConfig` from `Layer.succeed`: the token cases (missing, wrong
  of another length, wrong of the same length), 400 on bad bodies, 404 on unknown providers, 202 and idempotent job
  ids, 503 on a failing add, health 200 and 503, board 401 / served / wrong password / absent without credentials.
- New: `/admin/queues/` redirect, the docs page behind Basic auth and absent without credentials, the payload parity
  test against the zod schema, the config layer turning secrets into `Redacted`, a worker layer test that the workers
  are closed when the scope closes (with a fake worker factory, no Redis).
- `sync-job-binding`, `sync-backoff` and `sync-queues` tests move with the files and keep their assertions.
- Env presets: a test per preset for its validation rules that moved (for example the encryption key refinement and
  the Zepp alias), using `runtimeEnv` overrides, never `process.env` mutation.
- `pnpm test`, `pnpm check`, `pnpm knip`, `pnpm -r --include-workspace-root typecheck`, the web build and the sync
  engine build (with the guard proof) pass. Docker build and a local run with Redis stay with the owner.

## Left to the builder

- Exact Schema and error class names, and how the HttpApi groups are split.
- Whether `/health` is part of the HttpApi or a plain router route (it must not require the bearer token).
- Logging inside the sync engine: Effect's logger is fine for process messages; domain logs still go through
  `persistLog`.
