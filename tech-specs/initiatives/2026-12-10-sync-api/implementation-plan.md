# Own sync API with BullMQ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the repo into a pnpm monorepo (`apps/web`, `apps/api`, `packages/bff`) and replace Trigger.dev with our own Fastify API plus BullMQ workers, with no change the athlete can see.

**Architecture:** Phase 1 moves `src/_bff` into the `@roxcoach/bff` source package and the Next.js app into `apps/web`, after splitting the few Next.js-bound files so the domain can run outside Next.js. Phase 2 adds `apps/api`: an HTTP enqueue endpoint that adds jobs to one BullMQ queue per provider, and a worker process that runs the existing sync services through a queue-agnostic `runSyncJob`. The web enqueues over HTTP, then Trigger.dev is deleted.

**Tech Stack:** pnpm workspaces, Next.js 16, Effect v4, Fastify, BullMQ, Redis, `@bull-board/fastify`, `@t3-oss/env-core`, esbuild, Docker, Railway, vite-plus (`vp`) for lint, format and tests.

**Spec:** `tech-specs/initiatives/2026-12-10-sync-api/tech-spec.md`

## Global Constraints

- Every rule in `CLAUDE.md` applies: English everywhere, no em-dashes, no comments by default, types at the top of the file, `pnpm` only, `pnpm test` (never vitest directly), tests locate by `data-testid` only, fakes over module mocks.
- Every commit passes the pre-commit hook (`pnpm fmt`, `pnpm check`, `pnpm knip`). Run `pnpm test` before each commit.
- Every commit message ends with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Nothing is pushed.
- Payload stays `{ userId, startedAt }` (`syncTaskPayloadSchema`). No token, key, password or error `cause` in a payload, a thrown message, a `failedReason`, a log or the stored error.
- Thrown messages on failure carry only `<tag> <error_hash>`.
- Retries: `attempts: 3`, exponential from 1 s, factor 2, capped at 10 s, with jitter.
- Max duration per run: `SYNC_TASK_MAX_DURATION_S` (900 s). A timeout is permanent and records `LYFTA_SYNC_FAILED` / `ZEPP_SYNC_FAILED`.
- Queues: `sync-lyfta`, `sync-zepp`. Job ID: `<provider>_<userId>_<startedAt with ':' replaced by '_'>`.
- `removeOnComplete: { count: 1000 }`, `removeOnFail: { age: 604800 }` (7 days, seconds), `maxStalledCount: 1`, worker concurrency 5 per queue.
- `apps/api` never depends on `next` or `react`. Its esbuild bundle maps `server-only` to a no-op.
- Aliases: `@/` is `apps/web/src` only, `@api/` is `apps/api/src` only, `@roxcoach/bff/...` is `packages/bff/src`, `@db/` is `db/`.
- Env variable names do not change. New ones: `SYNC_API_URL`, `SYNC_API_TOKEN`, `REDIS_URL`, `PORT`, `BULL_BOARD_USER`, `BULL_BOARD_PASSWORD`. `TRIGGER_SECRET_KEY` is removed.
- Phases 1 and 2 ship to production together (spec, Rollout). Every commit still leaves the tree green.

## Review Focus

1. A wrong, empty or differently sized bearer token is refused with 401 without leaking timing (`timingSafeEqual` on equal-length digests). Test in Task 4.
2. The same sync request sent twice (the web retrying after a slow answer) creates one job and answers 202 both times with the same `jobId`. Test in Task 4.
3. A worker killed mid-job: the job comes back once, and a job that fails its last attempt writes `failed` to the row exactly once. Test of the `failed` handler in Task 5.
4. A sync that hangs past 900 s stops running (fiber interrupted) and frees its slot, instead of carrying on behind a `failed` lease. Test in Task 3.
5. The API returns 503, not a crash or a hang, when Redis is down, and the web turns that into the existing `*_SYNC_ENQUEUE` failure. Tests in Task 4 and Task 7.

---

## Phase 1: monorepo, no behavior change

### Task 1: Split the Next.js-bound files inside `src/_bff`

**Files:**

- Create: `src/_bff/core/db/admin.ts` (`createDBAdminClient`, `createDBPublicAdminClient`)
- Create: `src/_bff/core/db/server.ts` (`createDBServerClient`, keeps `import 'server-only'` and `next/headers`)
- Delete: `src/_bff/core/db/index.ts`
- Create: `src/_bff/lib/request-logger.ts` (the `Logger` that defers through `after`)
- Modify: `src/_bff/lib/server-logger.ts` (keeps `persistLog`, no `next/*` import)
- Modify: every importer of `@/_bff/core/db` (about 74 sites) and of `Logger`
- Test: `src/_bff/lib/__tests__/server-logger.test.ts`, new `src/_bff/lib/__tests__/request-logger.test.ts`

**Interfaces:**

- Produces: `@/_bff/core/db/admin` exports `createDBAdminClient()` and `createDBPublicAdminClient()`, unchanged signatures. `@/_bff/core/db/server` exports `createDBServerClient(useSecretKey?, hooks?)`, unchanged. `@/_bff/lib/server-logger` exports `persistLog(props: LogProps): Promise<void>`. `@/_bff/lib/request-logger` exports `Logger`, same API as today.

- [ ] **Step 1:** Move the server-logger tests that cover `Logger` scheduling through `after` into `request-logger.test.ts`, importing from `@/_bff/lib/request-logger`. Leave the `persistLog` tests in place.
- [ ] **Step 2:** Run `pnpm test src/_bff/lib`. Expected: FAIL, `request-logger` does not exist.
- [ ] **Step 3:** Split the files as listed. `admin.ts` imports neither `next/*` nor `server-only`. Rewrite every import (`@/_bff/core/db` to `/admin` or `/server`, `Logger` to `request-logger`). The import graph of `src/_bff/modules/*/tasks/*.task.ts` must no longer reach `next/*` or `react`.
- [ ] **Step 4:** List the files reachable from the two `tasks/*.task.ts` files by following their `@/` imports (a short `node -e` walk is enough) and grep them for `from 'next/` and `from 'react'`. Expected: no hit. Run `pnpm test && pnpm check && pnpm knip`. Expected: all green.
- [ ] **Step 5:** Commit: `refactor(bff): split Next.js-bound db client and request logger`.

### Task 2: Move to a pnpm monorepo

**Files:**

- Move: `src/_bff/**` to `packages/bff/src/**`, `src/env/server.ts` to `packages/bff/src/env/server.ts`
- Move: the rest of `src/`, `public/`, `next.config.ts`, `next-env.d.ts`, `certificates/`, `trigger.config.ts` to `apps/web/`
- Create: `packages/bff/package.json`, `packages/bff/tsconfig.json`, `apps/web/package.json`, `apps/web/tsconfig.json`, `tsconfig.base.json`
- Modify: root `package.json`, `pnpm-workspace.yaml`, `vite.config.ts`, `knip.json`, `tools/generate-db-types.ts`, `tools/*.ts` and `tools/__tests__/*`, `apps/web/next.config.ts`, `apps/web/trigger.config.ts`
- Move: `.env.example` to `apps/web/.env.example`
- Modify: `CLAUDE.md`, `tech-specs/core/architecture.md`, `tech-specs/core/database.md`, `tech-specs/core/lyfta.md`, `tech-specs/core/zepp.md`, `tech-specs/core/logs.md` (paths only)

**Interfaces:**

- Consumes: Task 1 file names.
- Produces: package `@roxcoach/bff` with `"exports": { "./*": "./src/*.ts" }`, peer deps `next` and `react`, deps `effect`, `zod`, `@supabase/supabase-js`, `@supabase/ssr`, `@t3-oss/env-core`, `server-only` and whatever else its code imports. `ServerEnv` at `@roxcoach/bff/env/server`, built with `createEnv` from `@t3-oss/env-core` and `runtimeEnv: process.env` (keep the `NEXT_ZEPP_ENCRYPTION_KEY` mapping from `NEXT_LYFTA_ENCRYPTION_KEY` and the `NEXT_BUILD_ID` fallback). Apps `@roxcoach/web`.

- [ ] **Step 1:** `git mv` the folders as listed (keeps history). Add `packages/*` and `apps/*` to `pnpm-workspace.yaml`. Move dependencies to the package that uses them. `apps/web` depends on `@roxcoach/bff: workspace:*`. Next.js now reads `.env*` from `apps/web/`: the owner's local `.env.local` (git-ignored) moves there too, so tell them in the task report.
- [ ] **Step 2:** Rewrite imports: `@/_bff/...` to `@roxcoach/bff/...` everywhere (inside the package, in `apps/web`, in `tools/`), `@/env/server` to `@roxcoach/bff/env/server`. `@/` inside `apps/web` keeps pointing at `apps/web/src`.
- [ ] **Step 3:** Tooling. Root `vite.config.ts`: aliases `@` to `apps/web/src`, `@roxcoach/bff` to `packages/bff/src`, `@db` to `db`, `server-only` to the existing no-op mock; test `include` covers `apps/*/src/**/*.test.{ts,tsx}`, `packages/*/src/**/*.test.{ts,tsx}`, `tools/__tests__/*.test.ts`, `db/tests/**/*.test.ts`. `knip.json` in workspace mode. `next.config.ts`: `transpilePackages: ['@roxcoach/bff']`. `trigger.config.ts`: `dirs` point at `../../packages/bff/src/modules/{lyfta,zepp}/tasks`. `pnpm db:types` writes `packages/bff/src/core/db/database.types.ts`. Root scripts: `dev` and `build` filter `@roxcoach/web`, `check` runs lint plus `pnpm -r typecheck`, `test`, `fmt`, `knip` stay at the root.
- [ ] **Step 4:** Update the path mentions in `CLAUDE.md` (the `src/_bff` rules become `packages/bff/src`, the import rule adds `@roxcoach/bff/...` for domain code and `@api/` for the API, the code placement table) and the listed core specs.
- [ ] **Step 5:** Run `pnpm install && pnpm test && pnpm check && pnpm knip && pnpm build`. Expected: all green, the same number of tests as before the move. Run `rg "@/_bff|src/_bff" --glob '!tech-specs/initiatives/**'`. Expected: no hit.
- [ ] **Step 6:** Commit: `refactor: move to a pnpm monorepo with apps/web and packages/bff`.

## Phase 2: the sync API

### Task 3: Queue-agnostic `runSyncJob` with a real timeout

**Files:**

- Create: `packages/bff/src/sync-jobs/run-sync-job.ts`
- Create: `packages/bff/src/sync-jobs/__tests__/run-sync-job.test.ts` (port of `packages/bff/src/trigger/__tests__/run-sync-task.test.ts`)
- Modify: `packages/bff/src/core/constants/sync.constants.ts`, `packages/bff/src/core/helpers/sync-state.helper.ts`

**Interfaces:**

- Produces:
    - `SYNC_PROVIDERS = ['lyfta', 'zepp'] as const`, `type SyncProvider` in `sync.constants.ts`.
    - `syncJobId(provider: SyncProvider, payload: SyncTaskPayload): string` in `sync-state.helper.ts`, replacing `syncIdempotencyKey` (same parts, `_` instead of every `:`).
    - `class PermanentSyncJobError extends Error` (message is the error tag).
    - `runSyncJob<A, E extends SyncTaskError>(rawPayload: unknown, dependencies: SyncJobDependencies<A, E>): Promise<A>` where `SyncJobDependencies` is today's `SyncTaskDependencies` plus `failedErrorCode: string` and `maxDurationMs?: number` (default `SYNC_TASK_MAX_DURATION_S * 1000`).
    - `recordFailedSyncJob<A>(rawPayload: unknown, finish, errorCode: string, logging: SyncLogging & { alreadyLogged: boolean }): Promise<void>`.

`runSyncTask` and the Trigger.dev tasks stay untouched until Task 7, so the tree keeps working.

- [ ] **Step 1: Port the tests.** Copy every case of `run-sync-task.test.ts` to the new file against `runSyncJob` / `recordFailedSyncJob`. `AbortTaskRunError` expectations become `PermanentSyncJobError`. "Does not log again when the run ended with an abort" becomes `alreadyLogged: true`. Add:

```ts
it('interrupts the sync, records failed with failedErrorCode and throws permanent on timeout', async () => {
    let interrupted = false
    const { run, finishCalls, logs } = setup(
        () =>
            Effect.never.pipe(
                Effect.onInterrupt(() =>
                    Effect.sync(() => {
                        interrupted = true
                    })
                )
            ),
        { maxDurationMs: 10 }
    )
    await expect(run(PAYLOAD)).rejects.toBeInstanceOf(PermanentSyncJobError)
    expect(interrupted).toBe(true)
    expect(finishCalls).toEqual([
        { payload: PAYLOAD, outcome: { status: 'failed', errorCode: ErrorCode.LYFTA_SYNC_FAILED } },
    ])
    expect(logs).toHaveLength(1)
    expect(logs[0]).toMatchObject({ level: 'error' })
})

it('builds the job id without colons', () => {
    expect(syncJobId('zepp', PAYLOAD)).toBe(
        'zepp_6f1c2c1e-6a35-4f1b-9d0e-6a7a3c0f4b21_2026-11-23T10_00_00.000Z'
    )
})
```

- [ ] **Step 2:** Run `pnpm test packages/bff/src/sync-jobs`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement. Same logic as `runSyncTask`, without any Trigger.dev import. The timeout wraps the `sync(payload)` Effect (`Effect.timeoutOption` or equivalent) before `runPromiseExit`, so expiry interrupts the fiber. `syncJobId` replaces `syncIdempotencyKey`; the start services keep calling `syncIdempotencyKey` until Task 7, so leave both until then and delete `syncIdempotencyKey` in Task 7.
- [ ] **Step 4:** Run `pnpm test packages/bff/src/sync-jobs`. Expected: PASS. Run `pnpm check && pnpm knip`. Expected: green.
- [ ] **Step 5:** Commit: `feat(bff): queue-agnostic runSyncJob with an interrupting timeout`.

### Task 4: `apps/api` HTTP server

**Files:**

- Create: `apps/api/package.json` (`@roxcoach/api`; deps `@roxcoach/bff`, `fastify`, `bullmq`, `@bull-board/api`, `@bull-board/fastify`, `@fastify/basic-auth`, `@t3-oss/env-core`, `zod`, `effect`; dev deps `tsx`, `esbuild`; never `next` or `react`)
- Create: `apps/api/tsconfig.json`, `apps/api/.env.example`
- Create: `apps/api/src/env.ts`, `apps/api/src/queues/sync-queues.ts`, `apps/api/src/queues/sync-backoff.ts`, `apps/api/src/routes/enqueue-sync.route.ts`, `apps/api/src/routes/health.route.ts`, `apps/api/src/routes/bull-board.route.ts`, `apps/api/src/build-server.ts`, `apps/api/src/server.ts`
- Test: `apps/api/src/__tests__/build-server.test.ts`, `apps/api/src/queues/__tests__/sync-backoff.test.ts`
- Modify: root `vite.config.ts` (alias `@api` to `apps/api/src`, include `apps/api/src`), `knip.json`

**Interfaces:**

- Consumes: `SyncProvider`, `SYNC_PROVIDERS`, `syncJobId`, `syncTaskPayloadSchema` (Task 3).
- Produces:
    - `ApiEnv` (env-core): `REDIS_URL` (url), `SYNC_API_TOKEN` (min 32 chars), `PORT` (number, default 3001), `BULL_BOARD_USER`, `BULL_BOARD_PASSWORD` (optional).
    - `SYNC_QUEUE_NAMES: Record<SyncProvider, string>` = `{ lyfta: 'sync-lyfta', zepp: 'sync-zepp' }`, `SYNC_JOB_OPTIONS` (attempts, backoff `{ type: 'sync' }`, retention), `createSyncQueues(connection): Record<SyncProvider, Queue>`.
    - `syncBackoffDelay(attemptsMade: number, random: () => number): number` = `Math.min(10_000, 1000 * 2 ** (attemptsMade - 1) * (1 + random()))`.
    - `type SyncQueue = { add: (name: string, data: SyncTaskPayload, options: { jobId: string }) => Promise<{ id?: string }> }`.
    - `buildServer(dependencies: { queues: Record<SyncProvider, SyncQueue>; pingRedis: () => Promise<unknown>; token: string; bullBoard?: { queues: Queue[]; user: string; password: string }; logger?: boolean }): FastifyInstance`.

- [ ] **Step 1: Write the failing tests** with Fastify `inject` and fake queues (`add` records its calls, returns `{ id: options.jobId }`; a second add with the same `jobId` returns the same id):
    - `refuses a missing token with 401`, `refuses a wrong token of another length with 401`, `refuses a wrong token of the same length with 401`. No `add` call.
    - `answers 400 on a body without userId` and `answers 400 on a startedAt that is not an ISO datetime`.
    - `answers 404 on an unknown provider` (`POST /syncs/strava`).
    - `enqueues on the provider queue and answers 202 with the job id`: `expect(body).toEqual({ jobId: syncJobId('zepp', PAYLOAD) })`, `add` called once on `zepp` with `('sync', PAYLOAD, { jobId })`.
    - `answers 202 with the same job id when the same request comes twice`.
    - `answers 503 when adding the job fails` (fake `add` rejects).
    - `health answers 200 when Redis answers` and `health answers 503 when the ping fails`.
    - `bull board answers 401 without credentials` (only when `bullBoard` is passed; build the queues on a connection with `lazyConnect: true` so no Redis is needed).
    - `syncBackoffDelay`: `(1, () => 0)` is 1000, `(1, () => 1)` is 2000, `(3, () => 0)` is 4000, `(5, () => 0)` is 10000, `(5, () => 1)` is 10000.
- [ ] **Step 2:** Run `pnpm test apps/api`. Expected: FAIL, modules not found.
- [ ] **Step 3:** Implement. Token check: sha256 both values, `crypto.timingSafeEqual`. Body parsed with `syncTaskPayloadSchema`. Bull Board at `/admin/queues` behind `@fastify/basic-auth`, registered only when both credentials are set. `server.ts` reads `ApiEnv`, creates the Redis connection and queues, calls `buildServer`, listens on `PORT`, and on `SIGTERM` / `SIGINT` closes the server, then the queues and the connection.
- [ ] **Step 4:** Run `pnpm test apps/api && pnpm check && pnpm knip`. Expected: green.
- [ ] **Step 5:** Commit: `feat(api): Fastify sync enqueue API with health and Bull Board`.

### Task 5: Workers

**Files:**

- Create: `apps/api/src/jobs/sync-job-binding.ts`, `apps/api/src/jobs/lyfta.job.ts`, `apps/api/src/jobs/zepp.job.ts`, `apps/api/src/worker.ts`
- Test: `apps/api/src/jobs/__tests__/sync-job-binding.test.ts`

**Interfaces:**

- Consumes: `runSyncJob`, `recordFailedSyncJob`, `PermanentSyncJobError` (Task 3), `SYNC_QUEUE_NAMES`, `syncBackoffDelay` (Task 4). From the package: `syncLyftaWorkouts`, `finishLyftaSyncRun`, `isPermanentLyftaSyncError`, `syncZeppActivities`, `finishZeppSyncRun`, `isPermanentZeppSyncError`, `ErrorCode.LYFTA_SYNC_FAILED`, `ErrorCode.ZEPP_SYNC_FAILED`.
- Produces:
    - `type SyncJobBinding<A, E> = Omit<SyncJobDependencies<A, E>, 'log' | 'maxDurationMs'>`.
    - `createSyncJobProcessor(binding, options?: { log?; maxDurationMs? }): (job: { data: unknown }) => Promise<unknown>`: runs `runSyncJob`, rethrows `PermanentSyncJobError` as BullMQ `UnrecoverableError` (same message), anything else unchanged.
    - `handleFailedSyncJob(binding, job: { data: unknown; attemptsMade: number; opts: { attempts?: number } } | undefined, error: Error, options?: { log? }): Promise<void>`: no-op when `job` is undefined or the job will run again; otherwise `recordFailedSyncJob` with `binding.failedErrorCode` and `alreadyLogged: error instanceof UnrecoverableError`.
    - `LYFTA_SYNC_JOB`, `ZEPP_SYNC_JOB`: the two bindings (prefix `lyftaSync` / `zeppSync`).

- [ ] **Step 1: Write the failing tests** with fake sync and finish Effects:
    - `turns a permanent sync error into UnrecoverableError with only the tag as message`.
    - `rethrows a transient error as is`.
    - `returns the sync result on success`.
    - `does not record when the job will be retried` (`attemptsMade: 1`, `attempts: 3`, plain `Error`).
    - `records failed once when the last attempt fails` (`attemptsMade: 3`, `attempts: 3`): one finish call with `failedErrorCode`, one error log.
    - `records failed without logging again on UnrecoverableError` (`attemptsMade: 1`).
    - `does nothing when the job is undefined`.
- [ ] **Step 2:** Run `pnpm test apps/api/src/jobs`. Expected: FAIL.
- [ ] **Step 3:** Implement. `worker.ts` reads `ApiEnv`, creates one `Worker` per queue with `concurrency: 5`, `maxStalledCount: 1`, `settings: { backoffStrategy: (attemptsMade) => syncBackoffDelay(attemptsMade, Math.random) }`, wires `processor` and the `failed` event, and on `SIGTERM` / `SIGINT` awaits `worker.close()` for both, then closes the connection.
- [ ] **Step 4:** Run `pnpm test apps/api && pnpm check && pnpm knip`. Expected: green.
- [ ] **Step 5:** Commit: `feat(api): BullMQ workers for the Lyfta and Zepp syncs`.

### Task 6: Build, Docker and local development

**Files:**

- Create: `apps/api/build.mjs` (esbuild), `apps/api/Dockerfile`, `docker-compose.yml`, `.dockerignore`
- Modify: `apps/api/package.json` scripts (`dev:api`: `tsx watch --env-file=.env src/server.ts`, `dev:worker`: same for `src/worker.ts`, `dev` runs both, `build`, `start:api`: `node dist/server.js`, `start:worker`: `node dist/worker.js`), root `package.json` (`dev`: `pnpm -r --parallel dev`, `build`: `pnpm -r build`)

**Interfaces:**

- Consumes: `server.ts` and `worker.ts` (Tasks 4 and 5).
- Produces: `apps/api/dist/server.js`, `apps/api/dist/worker.js`; image with both start commands.

- [ ] **Step 1:** Write `build.mjs`: two entry points, `platform: 'node'`, `format: 'esm'`, `bundle: true`, `packages: 'bundle'` for `@roxcoach/bff` with npm deps external, an alias of `server-only` to an empty module, and **no** `next` or `react` installed in `apps/api`.
- [ ] **Step 2:** Run `pnpm --filter @roxcoach/api build`. Expected: both files built.
- [ ] **Step 3: Guard check.** Temporarily add `import '@roxcoach/bff/modules/auth/services/get-session.service'` to `worker.ts`, run the build. Expected: FAIL resolving `react` (or `next`). Revert.
- [ ] **Step 4:** Multi-stage `Dockerfile` (pnpm fetch, install with filter `@roxcoach/api...`, build, slim runtime stage with `dist/` and production deps, default `CMD ["node", "dist/server.js"]`). `docker-compose.yml`: `redis:7-alpine` on 6379. Run `docker compose up -d redis`, then `pnpm --filter @roxcoach/api dev` with a local `.env`, and `curl localhost:3001/health`. Expected: 200.
- [ ] **Step 5:** Run `docker build -f apps/api/Dockerfile .`. Expected: success.
- [ ] **Step 6:** Commit: `build(api): esbuild bundle, Dockerfile and local Redis`.

### Task 7: Switch the web to the API and remove Trigger.dev

**Files:**

- Create: `packages/bff/src/lib/sync-api-client.ts`, `packages/bff/src/lib/__tests__/sync-api-client.test.ts`
- Modify: `packages/bff/src/modules/{lyfta,zepp}/services/start-*-sync.service.ts` and their tests, `packages/bff/src/env/server.ts`, `packages/bff/src/core/helpers/sync-state.helper.ts` (drop `syncIdempotencyKey`), `apps/web/.env.example`
- Delete: `apps/web/trigger.config.ts`, `packages/bff/src/lib/trigger-client.ts` and its test, `packages/bff/src/trigger/`, `packages/bff/src/modules/{lyfta,zepp}/tasks/`, `@trigger.dev/sdk`, `@trigger.dev/build`, the `trigger:*` scripts, the knip entries, `TRIGGER_SECRET_KEY`
- Modify: `tech-specs/core/architecture.md` (Background tasks section rewritten for the API, the env table, the persistent logs paragraph), `tech-specs/core/lyfta.md`, `tech-specs/core/zepp.md`, `CLAUDE.md` (an `apps/api` section: routes thin, jobs as bindings like controllers, `@api/` alias), `tech-specs/README.md` (status of this initiative)

**Interfaces:**

- Consumes: `SyncProvider` (Task 3), the API contract (Task 4).
- Produces: `enqueueSync(provider: SyncProvider, payload: SyncTaskPayload, dependencies?: { fetch?: typeof fetch; url?: string; token?: string; timeoutMs?: number }): Promise<{ id: string }>`, defaults from `ServerEnv.SYNC_API_URL`, `ServerEnv.SYNC_API_TOKEN`, 5000 ms. The start services' dependency `triggerTask` becomes `enqueueSync: typeof enqueueSync`, called as `enqueueSync('lyfta' | 'zepp', payload)`.

- [ ] **Step 1: Write the failing tests** with a fake `fetch`:
    - `posts the payload to /syncs/<provider> with the bearer token and returns the job id as id`.
    - `rejects on a non-2xx answer` (503).
    - `rejects on a network error`.
    - `rejects without calling fetch when SYNC_API_URL is unset`.
    - In the start service tests, rename the fake to `enqueueSync` and expect `toHaveBeenCalledWith('zepp', { userId, startedAt })`. The run id test still expects `sync_run_id` to hold the returned id. "Marks the sync failed when triggering fails" keeps its `*_SYNC_ENQUEUE` expectation.
- [ ] **Step 2:** Run `pnpm test packages/bff`. Expected: FAIL.
- [ ] **Step 3:** Implement `enqueueSync` (`fetch` with `AbortSignal.timeout(timeoutMs)`; a rejection message never contains the token). Add `SYNC_API_URL` (url, optional) and `SYNC_API_TOKEN` (optional) to `ServerEnv`, remove `TRIGGER_SECRET_KEY`. Swap the dependency in both start services. Delete everything Trigger.dev listed above. Update the docs listed above.
- [ ] **Step 4:** Run `pnpm install && pnpm test && pnpm check && pnpm knip && pnpm build`. Expected: green. Run `rg -i "trigger\.dev|triggerTask|TRIGGER_SECRET_KEY|AbortTaskRunError" --glob '!tech-specs/initiatives/**'`. Expected: no hit.
- [ ] **Step 5: End to end locally.** `docker compose up -d redis`, `pnpm dev`, press Sync on Lyfta and on Zepp in the app. Expected: start toast, the job visible in Bull Board at `localhost:3001/admin/queues`, the final toast, `sync_run_id` holding the BullMQ job id.
- [ ] **Step 6:** Commit: `feat: enqueue syncs through the sync API and remove Trigger.dev`.

## Rollout (the owner, after the branch is merged)

Follow the spec's Rollout section: provision Railway (Redis, `api` with `node dist/server.js`, `worker` with `node dist/worker.js`, env from `apps/api/.env.example`), check `/health`; set the Vercel Root Directory to `apps/web`, add `SYNC_API_URL` and `SYNC_API_TOKEN`, remove `TRIGGER_SECRET_KEY`; deploy and smoke test one sync per provider; archive the Trigger.dev project afterwards. Rollback is redeploying the previous Vercel deployment.
