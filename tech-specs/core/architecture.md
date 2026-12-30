# Architecture (`packages/bff`)

Roxcoach reuses BrewStock's backend structure unchanged: a Next.js app whose backend lives in
`packages/bff/src/`, exposed through tRPC, with every service written in Effect v4 and data access in
repositories on top of Supabase.

## Stack

| Concern           | Choice                                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------------------- |
| Framework         | Next.js (App Router), React 19 with the React Compiler                                                          |
| Language          | TypeScript, all code and identifiers in English                                                                 |
| Backend style     | tRPC controllers, Effect v4 services, Supabase repositories                                                     |
| Database and auth | Supabase, an existing project shared with another app, own schema `roxcoach`                                    |
| Background work   | Sync engine in `apps/sync-engine` on Effect: `HttpApi` enqueue API and BullMQ workers on Redis (Lyfta and Zepp) |
| AI                | AI SDK with `@ai-sdk/google` (Gemini), added with the coach chat                                                |
| UI                | Tailwind v4, shadcn on `base-ui` (never Radix), nuqs for URL-backed UI state                                    |
| Env               | `@t3-oss/env-core` presets in `packages/env/src/`, `@t3-oss/env-nextjs` in `apps/web/src/env/client.ts`         |
| Tooling           | pnpm workspaces, vite-plus (`vp lint`, `vp fmt`, `vp test`), knip, husky, anti-slop                             |

## Directory layout

A pnpm monorepo. `packages/bff` is the `@roxcoach/bff` package, consumed as TypeScript source (no
build step) through tsconfig `paths` and bundler aliases, with no `exports` field (with one, knip
would treat every imported file as public API and skip its unused exports): every import of domain code, inside the
package and from the apps, is `@roxcoach/bff/...`. The web keeps `@/` for its own `src`.

```
apps/
  web/           the Next.js app (@roxcoach/web), reads the root .env files through next.config.ts
  sync-engine/   the sync engine, HTTP and worker processes (@roxcoach/sync-engine), reads the root .env files in development
packages/
  bff/           @roxcoach/bff
  env/           @roxcoach/env, one env preset per theme (src/<theme>.env.ts)
db/              migrations, seed, PGlite tests
tools/           scripts and oxlint plugins
```

One root `vite.config.ts` runs lint, format and tests for the whole repo, with aliases `@` (web
`src`), `@roxcoach/bff` and `@roxcoach/env` (package `src`), `@db` and the `server-only` no-op. Each workspace has a
`tsconfig.json` extending the root `tsconfig.base.json` (the root `tsconfig.json` covers `tools/` and
`db/`), with `paths` for `@roxcoach/bff/*` and `@roxcoach/env/*` so `tsc`, Turbopack and the package self-imports resolve
the same folder. `knip.json` runs in workspace mode. The root scripts (`pnpm test`, `pnpm check`,
`pnpm knip`, `pnpm fmt`) work from the root; `pnpm dev` and `pnpm build` run every workspace
(`pnpm -r`): the web, which lists `@roxcoach/bff` and `@roxcoach/env` in `transpilePackages`, and the sync engine. The vite
config also aliases `@sync-engine` to `apps/sync-engine/src`.

```
packages/bff/src/
    core/        constants, helpers, utils importable by frontend and bff; db/ (server only)
    lib/         errors.ts, error-codes.ts, server-logger.ts, request-logger.ts, tests-utils.ts
    trpc/        server.ts, utils.ts, context.ts, router.ts, caller.ts
    sync-jobs/   run-sync-job.ts, the queue-agnostic sync job run shared by the API job bindings
    modules/<module>/
      <module>.router.ts
      controllers/<name>.controller.ts
      services/<name>.service.ts
      repositories/<table>.repository.ts
      processors/<name>.processor.ts
      helpers/<name>.helper.ts
      constants/index.ts
      knowledge/<topic>.knowledge.ts (coach only: the prompt's coaching content, plain text data)
      types/index.ts

apps/web/src/
  app/           routes
  components/ui/ shadcn components
  modules/<feature>/   frontend feature modules, each with only the folders it needs
    components/  <name>.tsx
    hooks/       use-<name>.ts (form hooks hold their zod schema)
    utils/       <theme>.utils.ts (pure functions)
    helpers/     <name>.ts (requests, cache, cookies, browser APIs)
    constants/   <theme>.constants.ts
    __fixtures__/  test data shared by several folders or modules
  lib/           frontend-only utilities and constants
  types/         frontend types shared by several modules, and module augmentations (`.d.ts`)
  env/           client.ts
  styles/
```

`packages/bff` never imports from `apps/web/src/lib`, `apps/web/src/modules`, `apps/web/src/components`, `apps/web/src/hooks` or `apps/web/src/app`.
Anything shared with the frontend lives in `packages/bff/src/core/`, and files there must stay importable
from client components (no `server-only`, except `core/db/server.ts` and constants whose consumers
are all server-side).

## Backend modules

| Module     | Responsibility                                                                                     | Spec                                   |
| ---------- | -------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `auth`     | Login, logout, session and claims                                                                  | [auth-security.md](auth-security.md)   |
| `athlete`  | Profile and weekly goals                                                                           | [athlete-races.md](athlete-races.md)   |
| `races`    | Races and goals                                                                                    | [athlete-races.md](athlete-races.md)   |
| `training` | Activities, laps, manual sessions, calendar feed, file upload (`upload-activity` service, parsers) | [manual-logging.md](manual-logging.md) |
| `lyfta`    | Lyfta API key connection and manual workout import into `training`                                 | [lyfta.md](lyfta.md)                   |
| `coach`    | Chat with the AI coach: context block, read-only tools, Gemini provider, conversations             | [coach-chat.md](coach-chat.md)         |

Dependency direction: controller to service to (repository | processor | helper). Cross-module runtime imports only through `services/`
or `processors/`, never another module's controller or repository. A type-only import between
modules is allowed for shared DTOs (`training` imports `RaceDTO` from `races/types` to build
`RaceSummaryDTO`).

As built: `athlete` has the profile and weekly goals controllers, services, validation helpers and
repositories, plus `getAthleteTimezone`, which `races` calls through its service. `races` has
list, create, update, complete, cancel and delete controllers, the matching services, a
`listRacesInRange` service used by the `training` calendar feed, one repository and a validation
helper. Rules and file lists are in [athlete-races.md](athlete-races.md). `coach` reads the other
modules only through their services (`getProfile`, `getWeeklyGoals`, `getAthleteTimezone`,
`listRaces`, `getCalendar`, `getActivity`); `training.listRuns` gives every live run of the athlete, newest
first, to the Compare runs page (the comparison rules are pure functions of the web, in
`apps/web/src/modules/compare-runs/`); the dashboard progress queries `training.getRunProgress`,
`training.getRideProgress`, `training.getNextRace`, `training.getPersonalBests` and `training.getStrengthProgress` (pure aggregation helpers under `training/helpers`, zones in
`core/constants/hr-zones.constants.ts`, see [dashboard-progress.md](dashboard-progress.md)); the week totals it shares with the
dashboard summary and calendar page live in `packages/bff/src/core/utils/week-stats.utils.ts` and
`week-dates.utils.ts`. The distances and limits of the personal bests per sport are in
`core/constants/best-efforts.constants.ts`, and `tools/backfill-best-efforts.ts` fills the best efforts
of old runs and rides.

## Layer rules

- **Controller**: thin tRPC binding. Zod input, `runEffect(...)`, an exhaustive `Match` that maps
  each error tag to a TRPC code. One file per route exporting exactly one constant named
  `<NAME>_PROTECTED_CONTROLLER` or `<NAME>_PUBLIC_CONTROLLER`.
- **Service**: exported `Effect.fn('name')` function holding business logic. Creates the Supabase
  client and passes it to repositories. Chooses the publishable key or the service-role key.
- **Repository**: exported `Effect.fn` functions, one file per table. First parameters are
  `supabase: SupabaseClient` and `userId: string`. **Every query filters by `user_id` and every
  insert sets it**, even when RLS would also enforce it, because a service-role client
  bypasses RLS (see [database.md](database.md)). Every query checks
  both the `Effect.tryPromise` catch and the returned `error`.
- **Errors**: `Data.TaggedError` classes in `packages/bff/src/lib/errors.ts`, each with
  `cause: unknown` and `error_hash: ErrorCode`. Codes live in `packages/bff/src/lib/error-codes.ts`.
- **Auth**: `protectedProcedure` guarantees `ctx.user`. Never map `UnauthenticatedError` or
  `GetUserError` in a controller `Match`. `adminProcedure` is a `protectedProcedure` that also
  requires the admin flag (403 otherwise, see [auth-security.md](auth-security.md#admin-flag)); its
  controllers keep the `_PROTECTED_CONTROLLER` suffix.
- **Router files** are the only place that import `server-only` alongside the controllers they
  compose. `packages/bff/src/trpc/router.ts` composes the module routers by namespace.

## tRPC namespaces

`auth`, `athlete`, `races`, `training`, `lyfta` and `coach` (composed in
`packages/bff/src/trpc/router.ts`). The `lyfta` namespace handles connection status, credential
management and manual workout sync (see [lyfta.md](lyfta.md)). The `coach` namespace has
`listConversations`, `getConversationMessages` and `deleteConversation`; the chat itself is a route
handler (below).

### Client

The frontend uses `@trpc/tanstack-react-query` (not the deprecated `@trpc/react-query`).
`apps/web/src/lib/trpc.ts` exports `TRPCProvider` and `useTRPC` from `createTRPCContext<AppRouter>()`;
`apps/web/src/providers/trpc-provider.tsx` mounts `QueryClientProvider` and `TRPCProvider` with a
`createTRPCClient` over `httpBatchLink` at `/api/trpc` (no transformer). Components call TanStack
Query directly with the options the proxy builds:

```tsx
const trpc = useTRPC()
const queryClient = useQueryClient()
const races = useQuery(trpc.races.list.queryOptions(input, { staleTime }))
const create = useMutation(trpc.races.create.mutationOptions())
await queryClient.invalidateQueries(trpc.races.list.queryFilter())
```

The `QueryClient` defaults every query to `staleTime` 30 s (`QUERY_STALE_TIME_MS`) and retries failures at most twice, never a 4xx answer (an expired session fails at once instead of showing skeletons while it retries).

Cache reads and writes (optimistic updates) go through `queryClient` with
`trpc.x.queryKey(input)`; `queryFilter()` without input matches every input of a procedure.

Server Components use the server-side caller (`createCaller()` from `trpc/caller.ts`,
server-only), which builds the context and calls `appRouter.createCaller`. To prefetch data that
client hooks then read, a Server Component uses `getServerTrpc()` from `apps/web/src/lib/trpc-server.ts`
(server-only): a request-scoped `QueryClient` plus `createTRPCOptionsProxy({ router, ctx,
queryClient })`, which calls the router in process (no HTTP). It reads with
`queryClient.query(trpc.x.queryOptions(input))` (TanStack Query 5.108 deprecates `fetchQuery` and
`prefetchQuery`; a prefetch adds `.catch(() => null)`), so the cache keys
match the client hooks, and passes `dehydrate(queryClient)` to a `HydrationBoundary` (used by the
dashboard and Compare runs pages).

The activity page is the one page whose server data is kept in the browser's router cache:
`loadActivity` is a `'use cache: private'` function with `cacheLife({ stale: 300 })`, so a
`<Link prefetch={true}>` (through `ActivityLink`) prefetches the whole page, and nothing is cached
on the server. `router.refresh()` drops that cache, and with it the whole router cache (Next 16.4
has no per-page invalidation), so client code calls it through `useRefreshActivityPages()`
(`apps/web/src/hooks/use-refresh-activity-pages.ts`), next to its query invalidations, only when its change
reaches an activity page. The rules are in [ux-design.md](ux-design.md) (Activity detail).

Component tests replace `@/lib/trpc` with `apps/web/src/lib/__mocks__/trpc.ts` (the real options proxy over
a client with no links) and route `useQuery` / `useMutation` / `useQueryClient` by procedure path
with `routeTrpc` from `apps/web/src/lib/__mocks__/trpc-path.ts`.

## Non-tRPC entry points

| Route                                                  | Purpose                                                                                               |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `apps/web/src/app/api/activities/upload/route.ts`      | multipart activity upload, authenticates itself, delegates to the training upload service             |
| `apps/web/src/app/api/coach/chat/route.ts`             | streaming coach chat (NDJSON), authenticates itself, delegates to the coach chat handler              |
| `apps/web/src/app/api/coach/transcribe/route.ts`       | coach voice input (multipart clip to text), authenticates itself, delegates to the transcribe handler |
| `apps/web/src/app/api/coach/transcribe/token/route.ts` | one-use Gemini Live token for live voice input, authenticates itself, delegates to the token handler  |

These are plain route handlers because tRPC carries neither multipart bodies nor a streaming response. The proxy matcher excludes `api/`, so each route authenticates itself. There is no cron route. See [manual-upload.md](manual-upload.md) and [coach-chat.md](coach-chat.md).

## Background tasks

The Lyfta and Zepp syncs run as BullMQ jobs in the sync engine, `apps/sync-engine` (see
[2026-12-10-sync-api](../initiatives/2026-12-10-sync-api/tech-spec.md), which replaced the hosted
task runner of
[2026-11-23-background-sync](../initiatives/2026-11-23-background-sync/tech-spec.md), amended by
[2026-12-10-sync-engine-effect](../initiatives/2026-12-10-sync-engine-effect/tech-spec.md) and the
[on-demand worker initiative](../initiatives/2026-12-13-on-demand-sync-workers/tech-spec.md)). There is
still no cron or scheduled job: a job only runs when a sync mutation enqueues it. The web can explicitly
select the Trigger.dev contingency backend with the Vercel `SYNC_BACKEND` flag; see the
[Trigger.dev sync fallback](../initiatives/2026-12-13-trigger-sync-fallback/tech-spec.md).

Stack: Effect (`effect/http`, `effect/http-api`) on `@effect/platform-node`, BullMQ on ioredis, Bull Board through
`@bull-board/hono` (Hono 4, `@hono/node-server` for its static assets). Two processes share one bundle build:

```
apps/sync-engine/src/
  main.ts            HTTP process entry (start:api): NodeRuntime.runMain(Layer.launch(HttpLive))
  worker.ts          worker process entry (start:worker): NodeRuntime.runMain(Layer.launch(WorkersLive))
  api/               only the HTTP process
    http-config.ts   HttpConfig service, built from the sync-engine-http preset
    sync-queues.ts   SyncQueues service (one BullMQ Queue per provider), QueueUnavailableError
    secret-digest.ts constant time secret comparison (bearer and Basic auth)
    routes.ts        HttpRoutesLive: the API, Bull Board and the docs (also used by tests)
    sync-api/        sync-api.ts (HttpApi declaration), sync-api-handlers.ts, sync-task-payload.schema.ts,
                     bearer-auth.ts and known-sync-provider.ts (HttpApiMiddleware)
    admin/           bull-board.ts, api-docs.ts, basic-auth.ts
  worker/            only the worker process
    worker-config.ts WorkerConfig service, built from the sync-engine-worker preset
    sync-workers.ts  SyncWorkerFactory service and the scoped workers
    jobs/            one binding per provider (lyfta.job.ts, zepp.job.ts) and sync-job-binding.ts
  shared/            imported by both, imports neither
    redis.ts         RedisConnection (scoped ioredis connection), RedisPing, RedisUnavailableError
    sync-queue.ts    the queue contract: queue names, job name, job options, the sync backoff
    fly-machines.ts  Fly Machines API start and stop for the pre-created worker machine
    worker-machine-lock.ts Redis lock serializing on-demand enqueue and worker shutdown
    release-or-log.ts  releaseOrLog: a failed close is logged, never thrown
```

Every dependency is a `Context.Service` with a live layer, and tests replace it with a fake layer
(`HttpRouter.toWebHandler` drives the HTTP routes in memory). Secrets (the sync token, the Redis URL, the board
password) are held as `Redacted<string>`.

- **Enqueue contract.** The web's start services take the sync lease and call `enqueueSync`
  (`packages/bff/src/lib/sync-api-client.ts`, web only), which posts `{ userId, startedAt }` to
  `POST <SYNC_API_URL>/syncs/<provider>` (`lyfta` or `zepp`) with
  `Authorization: Bearer <SYNC_API_TOKEN>` and a 5 s timeout. The order of the checks is fixed: the
  `SyncApiAuth` middleware compares the bearer token in constant time (401 when missing or wrong), then the
  `KnownSyncProvider` middleware answers 404 for another provider (the `provider` path param is a plain string,
  because a failed param schema would answer 400), then the body is decoded with `SyncTaskPayloadSchema` (400 when
  it does not decode; a parity test keeps it in step with the domain's zod `syncTaskPayloadSchema`). The handler
  in on-demand mode, the API starts the pre-created worker machine, then adds the job with `jobId` from
  `syncJobId` (`<provider>_<userId>_<startedAt>` with `:` replaced by `_`) and answers `202 { jobId }`.
  A duplicate add returns the existing job. A failed start or add: 503. The status codes are
  the contract; error bodies are whatever the declared HttpApi errors encode to (the web reads only the status
  and `jobId`). `enqueueSync` returns `{ id: jobId }`, stored in `sync_run_id` and logged as
  `runId` in `Sync started`. The Vercel `SYNC_BACKEND` flag is evaluated per enqueue and defaults to `sync-engine`.
  That value uses this HTTP contract; the `trigger` variant triggers the matching task with the same payload and
  idempotency key. A non-2xx answer, a network error, a timeout, or missing backend configuration rejects (the
  message carries at most the status code, never the token or URL), and the start service records the provider's
  `*_SYNC_ENQUEUE` failure. The Trigger.dev task definitions live in `packages/bff/src/modules/{lyfta,zepp}/tasks/`
  and use the same runner, outcome writer and sync lease.
- **Queues.** One queue per provider, `sync-lyfta` and `sync-zepp`, job name `sync`. Job options:
  `attempts: 1`, the custom `sync` backoff (exponential from 1 s, factor 2, with jitter, capped at
  10 s), `removeOnComplete: { count: 1000 }`, `removeOnFail: { age: 7 days }`. The worker runs
  concurrency 5 per queue. With one attempt, transient processor errors fail without a retry.
- **Job bindings.** `apps/sync-engine/src/worker/jobs/<provider>.job.ts` are thin bindings, like controllers: they
  wire the module's sync service, its `finish*SyncRun` service, its permanent error classifier, its
  `*_SYNC_FAILED` code and log prefix into `runSyncJob`. No business logic and no Supabase calls in
  a job file. `sync-job-binding.ts` turns a binding into the BullMQ processor and the `failed`
  handler, and `sync-workers.ts` creates one worker per queue with `Effect.acquireRelease` (`worker.close()` on
  release). Workers use a 10 s `drainDelay`, the maximum Redis blocking wait BullMQ supports. In on-demand mode,
  the worker machine stops itself after both queues stay empty for `SYNC_WORKER_IDLE_TIMEOUT_S`; each enqueue starts
  the pre-created machine through the Fly Machines API. A Redis lock serializes enqueue/start against idle
  inspection/stop; it is only acquired in on-demand mode. A new job wakes the blocking wait immediately.
- **Run.** `packages/bff/src/sync-jobs/run-sync-job.ts` imports no queue library. It validates the
  payload (`syncTaskPayloadSchema`, an invalid one is permanent), runs the sync, records `succeeded`
  with the result, records `failed` with the `error_hash` on a permanent error and throws
  `PermanentSyncJobError`, which the binding converts to BullMQ's `UnrecoverableError` (no retry). A
  transient error throws a plain `Error` with only the tag and code; with `attempts: 1`, BullMQ records
  it as failed without retrying. Messages never carry the error `cause` (BullMQ stores the
  `failedReason` of every attempt). A defect is rethrown.
- **Timeout.** `runSyncJob` applies `Effect.timeoutOption` of `SYNC_TASK_MAX_DURATION_S` (900 s) to
  the sync Effect itself, so the fiber is interrupted at its next step and frees its slot. A timeout
  logs `Sync timed out`, records `*_SYNC_FAILED` and is permanent.
- **Trigger.dev fallback.** The `SYNC_BACKEND` flag is declared with `flags/next` in
  `packages/bff/src/lib/sync-backend.flag.ts` and discovered through `/.well-known/vercel/flags` in the web app. Its
  `sync-engine` default and `trigger` variant select between the Sync Engine and Trigger.dev. `packages/bff/trigger.config.ts`
  points to the existing project and discovers the task files in the BFF package.
  shared runner; transient errors receive three attempts, while permanent errors are converted to
  `AbortTaskRunError`. Deploy task changes with `pnpm trigger:deploy`. Run the local Trigger.dev development worker
  with `pnpm trigger:dev`. Changing the served flag value in Vercel takes effect without a web redeploy. The Vercel
  adapter uses project OIDC credentials, supplied
  automatically in deployments and pulled into the repository-root `.env.local` for local evaluation. The Vercel
  Toolbar plugin and development toolbar expose the flag to Flags Explorer.
- **COROS.** Runs only on Trigger.dev: `packages/bff/src/modules/coros/tasks/sync-coros-activities.task.ts`, three
  attempts. Its start service calls `triggerTask` directly, ignores `SYNC_BACKEND`, and `coros` is not in
  `SYNC_PROVIDERS`, so the sync engine has no COROS queue. The boolean Vercel flag `NEXT_COROS_ENABLED`
  (`packages/bff/src/lib/coros-enabled.flag.ts`, off by default and when it cannot be evaluated) shows the
  integration and allows connecting and syncing. Only web requests read it, never the task. The OAuth redirects are the two web routes
  `apps/web/src/app/api/coros/oauth/{start,callback}/route.ts`, thin bindings over the `coros` module. See the
  [COROS MCP integration](../initiatives/2026-12-15-coros-mcp/tech-spec.md).
- **Failed handler.** The worker's `failed` event calls `handleFailedSyncJob`: when the job will not
  run again (unrecoverable, or `attemptsMade >= attempts`) it calls `recordFailedSyncJob`, which
  writes `failed` with `LYFTA_SYNC_FAILED` / `ZEPP_SYNC_FAILED` only over a `running` lease, so it
  never overwrites a code already written, and logs it unless the run already did. A worker that
  dies mid-job leaves a stalled job: BullMQ puts it back once (`maxStalledCount: 1`), and past that
  fails it as unrecoverable, which reaches the same handler. The stale lease only covers the case
  where no worker comes back.
- **Operations.** `GET /health` answers 200 `{ status: 'ok' }` when Redis answers a `PING`, 503
  otherwise, without auth. `GET /live` answers 200 without accessing Redis and is used by the Fly machine check.
  Bull Board is served at `/admin/queues` (`/admin/queues/` redirects there) and the
  OpenAPI document and a Scalar page under `/docs`, both behind HTTP Basic auth with `BULL_BOARD_USER` /
  `BULL_BOARD_PASSWORD` (constant time comparison). Both are registered only when both variables are set;
  otherwise they answer 404. The HTTP process connects to Redis with `enableOfflineQueue: false`, so an enqueue
  answers 503 at once while Redis is down.
- **Shutdown.** `NodeRuntime.runMain` handles `SIGTERM` and `SIGINT` by interrupting the main fiber, which
  releases the layers in reverse order of acquisition: the HTTP process stops serving and closes the queues
  before the Redis connection; the worker closes every worker (`worker.close()` waits for active jobs, up to the
  900 s run limit), then the Redis connection. Redis `quit()` is bounded to 5 s, after which the connection is
  dropped. A failed close is logged and does not stop the other releases. Process messages go to Effect's
  logger, job outcomes to `persistLog`.
- **Build guard.** `apps/sync-engine/build.mjs` bundles the entries `main` (`src/main.ts`) and `worker`
  (`src/worker.ts`) with esbuild into `dist/main.js` and `dist/worker.js`, `@roxcoach/bff` and `@roxcoach/env`
  resolved from source, runtime dependencies external, and `server-only` replaced by a no-op module (dev runs
  with `--conditions=react-server`). The build fails when the bundle reaches `next`,
  `react` or `react-dom`, so the domain code the worker runs never imports them: it uses
  `createDBAdminClient` (`packages/bff/src/core/db/admin.ts`) and `persistLog`
  (`packages/bff/src/lib/server-logger.ts`), never `createDBServerClient` (`core/db/server.ts`,
  which reads `next/headers`) or `Logger` (`lib/request-logger.ts`, which uses `after`). The
  services a job shares with request code keep their Next.js-free part in its own file (for
  example `getAthleteTimezoneWithClient` and `getWeeklyGoalsWithClient`).
- **Deploy.** `apps/sync-engine/Dockerfile` is one multi-stage image. Fly.io runs it as one app, configured by
  the root `fly.toml`, with two process groups: `api` (`node dist/main.js`) and `worker` (`node dist/worker.js`).
  Redis is an Upstash database. The web stays on Vercel with Root Directory `apps/web`, and its `SYNC_API_URL` is
  `https://<app>.fly.dev`.
    - The build context is the repo root (Working directory `./`, Config path `fly.toml`): the Dockerfile
      installs the sync engine from the pnpm workspace.
    - `api` serves `http_service` on port 3001 with a `/live` check. It never stops (`auto_stop_machines =
      "off"`, one machine minimum), because the web gives up on an enqueue after 5 s, less than a stopped
      machine takes to start. In `always-on` mode the worker runs continuously. In `on-demand` mode, set
      `SYNC_WORKER_MACHINE_ID` to the pre-created worker machine ID and provide `FLY_API_TOKEN`; the API starts it
      on enqueue and the worker stops it after the idle timeout. Deployed worker machines use the `on-failure`
      restart policy so a crash restarts the consumer, while a clean stop leaves the machine stopped. Fly Proxy
      autostart is not used for the worker, because queue writes are not requests routed through Fly Proxy.
    - Secrets are set on the app (`fly secrets set`) and every process group gets all of them: `REDIS_URL`,
      `SYNC_API_TOKEN`, `BULL_BOARD_USER`, `BULL_BOARD_PASSWORD`, the three `NEXT_SUPABASE_*` variables,
      `NEXT_LYFTA_ENCRYPTION_KEY` and optionally `NEXT_LOGS_PERSIST`. Each process still validates and reads only
      its own preset, so the HTTP process holds the Supabase and encryption secrets in its environment without
      reading them (separating them would take a second Fly app). `NODE_ENV=production` comes from the image.
    - `primary_region` sits next to the Upstash database's region: the worker talks to Redis far more than
      anything talks to the sync engine.
    - `kill_signal = "SIGTERM"` and `kill_timeout = 300`, the most Fly allows. `worker.close()` waits for active
      jobs up to the 900 s run limit, so a deploy during a job longer than 300 s stops it, and BullMQ re-runs the
      stalled job once.

On-demand mode requires `SYNC_WORKER_MODE=on-demand`, `SYNC_WORKER_MACHINE_ID`, `FLY_API_TOKEN` and `FLY_APP_NAME`;
the API token is held as a secret by both process groups and should be restricted to the Fly app. The idle timeout
defaults to 120 seconds. Replace the machine ID if the worker machine is recreated. The platform liveness check
uses `/live` rather than `/health` so it does not issue a Redis `PING` every 30 seconds.

Local development uses its own Upstash Redis database, never the production one: the queues live in Redis, so a local
worker on the production database would run production jobs with local code. Copy the root `.env.example` to `.env` and
fill it (`REDIS_URL` of the development database, `SYNC_API_URL=http://localhost:3001`,
one `SYNC_API_TOKEN` shared by the web and the sync engine, the Supabase and Lyfta variables). Root `pnpm dev` starts the web and the sync
engine's `dev:api` (`src/main.ts`, port 3001) and `dev:worker` (`src/worker.ts`), both with `tsx watch
--conditions=react-server --env-file-if-exists=../../.env --env-file-if-exists=../../.env.local` (the second file wins);
they need Redis and the root `.env`. The default `SYNC_WORKER_MODE=always-on` keeps the local worker running.
`pnpm dev:web` runs the
web alone. Without the worker a sync stays `running` until its lease goes stale.

## Persistent logs

`Logger` (`packages/bff/src/lib/request-logger.ts`) always prints to the console and, when
`NODE_ENV === 'production'` (or `NEXT_LOGS_PERSIST=true`; `false` turns it off), also inserts a row into `public.logs` with `project: 'roxcoach'`
(`packages/bff/src/lib/log-writer.ts`). Request code uses `Logger` (fire and forget, `after()` inside a
request scope); the sync jobs in the sync engine worker use `persistLog` (`packages/bff/src/lib/server-logger.ts`, no Next.js import), which awaits the insert so the row
is written before the job settles and before the worker shuts down. Metadata and the error pass through the logger's serializer
(`log-serializer.ts`), so keys such as `password`, `token`, `apiKey` or `cookie` are stored as
`[redacted]`. Persisting never throws: a failed insert only prints its message. The `public` schema
client is `createDBPublicAdminClient()` in `core/db/admin.ts`, used by the logger and the logs repository only.
Database side: [database.md](database.md).

## Environment variables

Server variables are declared in `packages/env` (`@roxcoach/env`, source `packages/env/src`, alias
`@roxcoach/env/*`, no build step, no `exports` field, resolved like `@roxcoach/bff`), one `@t3-oss/env-core` preset per
theme in `src/<theme>.env.ts`. Each preset exports `create<Theme>Env(source)` and `<Theme>Env`, built from
`process.env`; every consumer imports the narrowest preset it reads. The two sync engine presets are factory-only
(`createSyncEngineHttpEnv`, `createSyncEngineWorkerEnv`, no eager instance): `HttpConfigLive` and `WorkerConfigLive`
call them with `process.env` when the layer is built, so importing the config modules never validates the sync
engine presets and tests provide the config with `Layer.succeed`. Every other preset still validates eagerly, when
its module is first imported. The Preset column names the file.

| Name                             | Scope  | Preset                | Used by                                                                                                 |
| -------------------------------- | ------ | --------------------- | ------------------------------------------------------------------------------------------------------- |
| `NEXT_SUPABASE_URL`              | server | `supabase`            | all Supabase clients                                                                                    |
| `NEXT_SUPABASE_PUBLISHABLE_KEY`  | server | `supabase`            | session-bound client                                                                                    |
| `NEXT_SUPABASE_SERVICE_ROLE_KEY` | server | `supabase`            | admin work                                                                                              |
| `NEXT_GEMINI_API_KEY`            | server | `web`                 | coach (Gemini)                                                                                          |
| `NEXT_SIGNUP_ACCESS_CODE`        | server | `web`                 | `/signup` switch, optional (unset closes sign-up); the code itself is not checked for now               |
| `NEXT_LYFTA_ENCRYPTION_KEY`      | server | `provider-encryption` | Lyfta API key encryption                                                                                |
| `NEXT_ZEPP_ENCRYPTION_KEY`       | server | `provider-encryption` | Zepp app token encryption                                                                               |
| `NEXT_COROS_ENCRYPTION_KEY`      | server | `provider-encryption` | COROS OAuth token and PKCE verifier encryption                                                          |
| `NEXT_BUILD_ID`                  | server | `web`                 | install prompt build check, optional (falls back to `VERCEL_GIT_COMMIT_SHA`)                            |
| `SYNC_API_URL`                   | server | `sync-api-client`     | base URL of the sync engine API, required by the BullMQ backend                                         |
| `SYNC_API_TOKEN`                 | server | `sync-api-client`     | bearer token of the sync engine API, required by the BullMQ backend, at least 32 characters             |
| `TRIGGER_SECRET_KEY`             | server | `sync-api-client`     | required when the Vercel `SYNC_BACKEND` flag serves `trigger`; Trigger.dev project secret               |
| `SYNC_WORKER_MODE`               | server | `sync-worker-control` | `always-on` by default, or `on-demand` to start and stop the worker machine                             |
| `SYNC_WORKER_MACHINE_ID`         | server | `sync-worker-control` | required in on-demand mode; Fly worker machine ID                                                       |
| `SYNC_WORKER_IDLE_TIMEOUT_S`     | server | `sync-worker-control` | optional, defaults to 120 seconds                                                                       |
| `FLY_API_TOKEN`                  | server | `sync-worker-control` | required in on-demand mode; Fly Machines API token, secret                                              |
| `FLY_APP_NAME`                   | server | `sync-worker-control` | required in on-demand mode; Fly app name                                                                |
| `NODE_ENV`                       | server | `runtime`             | set by Next.js and the sync engine image; logs are persisted in `production` by default                 |
| `NEXT_LOGS_PERSIST`              | server | `runtime`             | optional `true` or `false`: persist logs outside production (a local worker) or stop them in production |
| `NEXT_PUBLIC_WEBSITE_URL`        | client | none (`ClientEnv`)    | absolute URLs, OAuth redirect                                                                           |

Only the three Supabase variables are required. The Gemini
variables are optional at startup (the chat route answers 503 when the key is missing), and an empty value reads as unset (`emptyStringAsUndefined`).
`NEXT_LYFTA_ENCRYPTION_KEY` and `NEXT_ZEPP_ENCRYPTION_KEY` are also optional at startup, but must
be a valid base64-encoded 32-byte key when set. Lyfta and Zepp connection and sync operations fail
explicitly when their key is absent. COROS reads the Lyfta key too, so the web and
the Trigger.dev project need `NEXT_LYFTA_ENCRYPTION_KEY`.
`NEXT_BUILD_ID` identifies the deployed build and defaults to Vercel's `VERCEL_GIT_COMMIT_SHA`; when
both are unset the install prompt only uses its 72 hour expiry.
The `SYNC_BACKEND` Vercel Flag defaults to `sync-engine`. That value uses `SYNC_API_URL` and `SYNC_API_TOKEN` to
reach the sync engine API; the token is the same value as the sync engine HTTP process's. The `trigger` value
submits the same Lyfta or Zepp task directly and requires `TRIGGER_SECRET_KEY`; the Trigger.dev project also needs
the Supabase and provider-encryption variables used by the sync services. Backend selection is explicit, never an
automatic retry to the other backend, because a timeout could happen after a job was accepted and cause duplicate
execution. Updating the flag's served value in Vercel does not require a web redeployment.
`NEXT_PUBLIC_WEBSITE_URL` is validated as an absolute URL in `apps/web/src/env/client.ts` and defaults to
`http://localhost:3000` when unset or empty. The root `.env.example` lists every variable of the table above
with an empty value (`NEXT_ZEPP_ENCRYPTION_KEY` and `NEXT_COROS_ENCRYPTION_KEY` are read from `NEXT_LYFTA_ENCRYPTION_KEY`). Every app
reads the same local files at the repository root, `.env` then `.env.local` (which overrides it): Next.js through
`process.loadEnvFile` in `apps/web/next.config.ts` (it only reads its own folder otherwise, and its cached
`loadEnvConfig` ignores a second folder), the sync engine through the
`--env-file-if-exists` flags of its `dev:*` scripts, and the `tools/` scripts through `loadEnvConfig`. Production reads
no file: each service gets its own variables. The presets are built on `@t3-oss/env-core`: each
factory passes its `source` as `runtimeEnv` (the provider encryption preset adds the Zepp and COROS keys read from the Lyfta
variable) and the module-level instance is built from `process.env`, so they do not depend on Next.js.

Each sync engine process validates only the presets its code reaches, listed in the root `.env.example`
grouped by process. The HTTP process validates `sync-engine-http` when `HttpConfigLive` is built and imports no
other preset. The worker validates `sync-engine-worker` when `WorkerConfigLive` is built, while the domain code its
job bindings import (`core/db/admin.ts`, `lib/server-logger.ts`, the Lyfta and Zepp connections) validates the
`supabase`, `runtime` and `provider-encryption` presets eagerly at module load, before any layer is built:

| Name                                                                                                                | Process | Preset                                   | Notes                                                      |
| ------------------------------------------------------------------------------------------------------------------- | ------- | ---------------------------------------- | ---------------------------------------------------------- |
| `REDIS_URL`                                                                                                         | both    | `sync-engine-http`, `sync-engine-worker` | required                                                   |
| `SYNC_API_TOKEN`                                                                                                    | HTTP    | `sync-engine-http`                       | required, at least 32 characters                           |
| `PORT`                                                                                                              | HTTP    | `sync-engine-http`                       | optional, defaults to 3001                                 |
| `BULL_BOARD_USER`, `BULL_BOARD_PASSWORD`                                                                            | HTTP    | `sync-engine-http`                       | optional; both set enables Bull Board and `/docs`          |
| `SYNC_WORKER_MODE`, `SYNC_WORKER_MACHINE_ID`, `FLY_API_TOKEN`, `FLY_APP_NAME`                                       | both    | `sync-worker-control`                    | on-demand mode starts and stops the pre-created Fly worker |
| `SYNC_WORKER_IDLE_TIMEOUT_S`                                                                                        | worker  | `sync-worker-control`                    | optional, defaults to 120 seconds                          |
| `NEXT_SUPABASE_URL`, `NEXT_SUPABASE_PUBLISHABLE_KEY`, `NEXT_SUPABASE_SERVICE_ROLE_KEY`, `NEXT_LYFTA_ENCRYPTION_KEY` | worker  | `supabase`, `provider-encryption`        | read by the domain code (the Lyfta key also decrypts Zepp) |
| `NEXT_LOGS_PERSIST`                                                                                                 | worker  | `runtime`                                | optional, `true` persists the logs of a local worker       |

## Code placement

Follow BrewStock's rule: ownership follows usage.

| Consumers                   | Where it lives                                                      |
| --------------------------- | ------------------------------------------------------------------- |
| Frontend and `packages/bff` | `packages/bff/src/core/{constants,helpers,utils}/<theme>.<kind>.ts` |
| 2+ frontend modules         | `apps/web/src/lib/constants.ts`, `apps/web/src/lib/formatters.ts`   |
| A single module             | Its own `utils/`, `helpers/` or `constants/` folder                 |

Pace, duration, distance and load formatters are used by both the calendar and the coach prompt,
so they live in `packages/bff/src/core/utils/formatters.utils.ts`.

## Project conventions to port

The new project has no `CLAUDE.md` yet. Port BrewStock's conventions, dropping what does not apply
(analysis flow, pages SEO format, MCP). The rules that must come across: English-only code, `@/`
imports, named `type Props` with types at the top of the file, `cn()` for class merging, semantic
color tokens, no em-dashes, `PageProps<'...'>` and `LayoutProps<'...'>` helpers, forms in a
`use-<form>.ts` hook plus a shadcn `Form` component, Effect v4 translation notes, and the
`data-testid` rule for smoke tests.

## Testing

Unit tests with `vp test run` for pure logic: pace and load math, the
coach context builder and tools. Services are tested with a fake Supabase client. Smoke
tests (Playwright) are added once the login and dashboard exist; read the e2e conventions ported
from BrewStock first.
