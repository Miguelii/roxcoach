# Sync engine on Effect, shared env package Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename `apps/api` to `apps/sync-engine`, rewrite it in Effect end to end (HttpApi instead of Fastify, scoped
layers for Redis, queues and workers), and declare every env variable once in a new `packages/env` workspace package.

**Architecture:** `packages/env` holds one t3 `createEnv` preset per theme; every consumer imports the narrowest preset.
The sync engine has two entry points (`main.ts` for HTTP, `worker.ts` for BullMQ workers), each launched with
`NodeRuntime.runMain(Layer.launch(...))`. Services (`HttpConfig`, `WorkerConfig`, `RedisConnection`, `RedisPing`,
`SyncQueues`, `SyncWorkerFactory`) are `Context.Service` classes with live layers and are replaced by `Layer.succeed`
fakes in tests. Bull Board is a Hono app mounted on the Effect router.

**Tech Stack:** effect 4.1.4 (`effect/http`, `effect/http-api`), @effect/platform-node 4.1.4, BullMQ 6.7.13, ioredis 6,
@bull-board/api + @bull-board/hono 9.14.0, hono 4, @hono/node-server 1, @t3-oss/env-core, zod 4, esbuild, vite-plus.

**Spec:** `tech-specs/initiatives/2026-12-10-sync-engine-effect/tech-spec.md` (amends
`tech-specs/initiatives/2026-12-10-sync-api/tech-spec.md`).

## Global Constraints

- Effect stays on `effect@4.1.4`; add `@effect/platform-node@4.1.4` (exact). Do not bump Effect.
- `@bull-board/hono@9.14.0`, `hono@^4` (never 5), `@hono/node-server@^1`.
- Package `@roxcoach/sync-engine`, folder `apps/sync-engine`, alias `@sync-engine/*`. Package `@roxcoach/env`, folder
  `packages/env`, source `packages/env/src`, alias `@roxcoach/env/*`, no `exports` field, no build step.
- Wire contract of `POST /syncs/:provider`: 202 `{ "jobId": "<id>" }` (new or duplicate), 401 bad or missing token,
  404 unknown provider, 400 body that does not decode, 503 when the queue add fails. Order: 401, then 404, then 400.
  `GET /health`: 200 when Redis answers, 503 when not, never needs the token.
- Queue names `sync-lyfta` / `sync-zepp`, job name `sync`, job options, backoff (`syncBackoffDelay`), worker concurrency 5,
  `maxStalledCount` 1, 900 s job timeout: unchanged. Job id is `syncJobId(provider, payload)`.
- Bull Board at `/admin/queues` with Basic auth, registered only when both `BULL_BOARD_USER` and `BULL_BOARD_PASSWORD`
  are set; `/admin/queues/` redirects to `/admin/queues`. Register only `/admin/queues/*` (it already matches
  `/admin/queues`; registering both throws). OpenAPI + Scalar under `/docs`, same Basic auth, same condition.
- HTTP process env: `REDIS_URL`, `SYNC_API_TOKEN` (min 32), `PORT` (default 3001), `BULL_BOARD_USER`,
  `BULL_BOARD_PASSWORD`. Worker process env: `REDIS_URL` plus the domain presets (`runtime`, `supabase`,
  `provider-encryption`). The worker does not read `SYNC_API_TOKEN`.
- Secrets (token, Redis URL, board password) are `Redacted<string>` inside the sync engine and never reach logs or error
  bodies. Token and board credential checks stay constant time (`matchesSecretDigest`).
- Bundle guard: the sync engine build fails on `next`, `next/*`, `react`, `react/*`, `react-dom`; `server-only` is
  stubbed in the bundle, resolved with `--conditions=react-server` in dev, aliased to the mock in vitest.
- Tests: sync engine tests start with `// @vitest-environment node`, never need Redis, never mock modules, drive HTTP
  through `HttpRouter.toWebHandler` with `new Request(...)`. Env preset tests also use the node environment.
- CLAUDE.md: no em-dashes, comments only of the allowed kinds, alias imports only, types at the top of the file,
  `pnpm test` (never vitest directly), every commit passes `pnpm fmt`, `pnpm check`, `pnpm knip`. Never start a dev
  server, Redis or Docker. Never push. Commits end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A request with no token and an invalid body answers 401, not 400 (auth runs before decoding).
2. A request with a valid token to `/syncs/garmin` answers 404, not the HttpApi default 400 for a bad path param.
3. Only one of the two board credentials set: neither `/admin/queues` nor `/docs` is served (404).
4. Worker shutdown: every worker is closed before the Redis connection quits.
5. A 401 body or log line never contains the configured token or the received `Authorization` value.

Each item is pinned by a test in the task that owns the code (Task 4: 1, 2, 5; Task 5: 3; Task 6: 4).

---

### Task 1: `packages/env` with one preset per theme

**Files:**

- Create: `packages/env/package.json`, `packages/env/tsconfig.json`
- Create: `packages/env/src/presets/{runtime,supabase,provider-encryption,sync-api-client,web}.env.ts`
- Test: `packages/env/src/presets/__tests__/{runtime,provider-encryption,web}.env.test.ts`
- Modify: the 13 files that import `@roxcoach/bff/env/server` (outside tests): `packages/bff/src/core/db/{admin,server}.ts`,
  `packages/bff/src/lib/{sync-api-client,server-logger}.ts`, `packages/bff/src/modules/auth/services/sb-sign-up.service.ts`,
  `packages/bff/src/modules/{lyfta/services/lyfta-connection,zepp/services/zepp-connection}.service.ts`,
  `apps/web/src/app/layout.tsx`, `apps/web/src/app/(auth)/signup/page.tsx`, `apps/web/src/modules/auth/signup-link.tsx`,
  `apps/web/src/app/api/coach/{chat,transcribe,transcribe/token}/route.ts`, plus any test that imports it
- Delete: `packages/bff/src/env/server.ts`
- Modify: `vite.config.ts` (alias), `tsconfig.json`, `apps/web/tsconfig.json`, `packages/bff/tsconfig.json`,
  `apps/api/tsconfig.json`, `apps/api/build.mjs` (alias `@roxcoach/env`), `apps/web/next.config.ts`
  (`transpilePackages: ['@roxcoach/bff', '@roxcoach/env']`), `apps/web/package.json`, `packages/bff/package.json`,
  `apps/api/package.json` (`@roxcoach/env: workspace:*`), `.github/workflows/pr-checks.yml` comment that names
  `packages/bff/src/env`

**Interfaces:**

- Produces, per preset file `<theme>.env.ts`: `create<Theme>Env(source: NodeJS.ProcessEnv)` returning the t3 env object,
  and `<Theme>Env = create<Theme>Env(process.env)`. Themes and exports: `RuntimeEnv` (`NODE_ENV`, `NEXT_LOGS_PERSIST`),
  `SupabaseEnv` (three `NEXT_SUPABASE_*`), `ProviderEncryptionEnv` (`NEXT_LYFTA_ENCRYPTION_KEY`,
  `NEXT_ZEPP_ENCRYPTION_KEY` read from `source.NEXT_LYFTA_ENCRYPTION_KEY`), `SyncApiClientEnv` (`SYNC_API_URL`,
  `SYNC_API_TOKEN`, both optional), `WebEnv` (`NEXT_GEMINI_API_KEY`, `NEXT_SIGNUP_ACCESS_CODE`, `NEXT_BUILD_ID` from
  `source.NEXT_BUILD_ID || source.VERCEL_GIT_COMMIT_SHA`).
- Zod rules, defaults, `emptyStringAsUndefined: true` and the two kept comments (encryption alias, Vercel fallback, logs
  persist meaning) move verbatim from `packages/bff/src/env/server.ts`.

- [ ] **Step 1: Write the failing preset tests** (node environment):
    - `runtime`: `createRuntimeEnv({})` gives `NODE_ENV === 'development'`, `NEXT_LOGS_PERSIST === undefined`;
      `{ NEXT_LOGS_PERSIST: 'false' }` gives `false`; `{ NEXT_LOGS_PERSIST: '' }` gives `undefined`.
    - `provider-encryption`: a canonical base64 of 32 bytes is accepted and `NEXT_ZEPP_ENCRYPTION_KEY` equals it; a 16-byte
      key throws; a non-canonical base64 of 32 bytes throws; `{ NEXT_ZEPP_ENCRYPTION_KEY: <valid key> }` alone gives
      `NEXT_ZEPP_ENCRYPTION_KEY === undefined` (the Zepp variable is never read).
    - `web`: `{ VERCEL_GIT_COMMIT_SHA: 'abc' }` gives `NEXT_BUILD_ID === 'abc'`; `{ NEXT_BUILD_ID: 'x',
      VERCEL_GIT_COMMIT_SHA: 'abc' }` gives `'x'`.
- [ ] **Step 2:** `pnpm test packages/env` fails (module not found).
- [ ] **Step 3:** Create the package and the five presets; wire aliases, tsconfig paths, `transpilePackages` and the
      workspace dependencies; run `pnpm install`.
- [ ] **Step 4:** Point every importer at the narrowest preset (for example `admin.ts` reads `SupabaseEnv`,
      `server-logger.ts` reads `RuntimeEnv`, `sync-api-client.ts` reads `SyncApiClientEnv`, the coach routes read `WebEnv`)
      and delete `packages/bff/src/env/server.ts`. `rg "env/server" apps packages` returns nothing.
- [ ] **Step 5:** `pnpm test`, `pnpm check`, `pnpm knip`, `pnpm build` (web and api) all pass.
- [ ] **Step 6:** Update `CLAUDE.md` Env section (server variables live in `packages/env/src/presets/`, one preset per
      theme, import the narrowest; client variables stay in `apps/web/src/env/client.ts`) and the env table in
      `tech-specs/core/architecture.md` (add a Preset column).
- [ ] **Step 7: Commit** `refactor(env): one env preset per theme in packages/env`

### Task 2: Rename `apps/api` to `apps/sync-engine`

**Files:**

- Move: `git mv apps/api apps/sync-engine` (drop the tracked `tsconfig.tsbuildinfo` if it is tracked; it is build output)
- Modify: `apps/sync-engine/package.json` (name `@roxcoach/sync-engine`), every `@api/` import to `@sync-engine/`,
  `apps/sync-engine/tsconfig.json`, `apps/sync-engine/build.mjs` (alias and the error text "reached the sync engine
  bundle"), `apps/sync-engine/Dockerfile` (`--filter "@roxcoach/sync-engine..."`, `/repo/apps/sync-engine/dist`),
  `vite.config.ts` alias, `knip.json` if it names the folder, `pnpm-lock.yaml` via `pnpm install`
- Modify docs: `CLAUDE.md` (section title "Sync engine (`apps/sync-engine`)", the `@sync-engine/...` alias line),
  `tech-specs/core/{architecture,lyfta,zepp,logs}.md` (folder, package and alias names, `RAILWAY_DOCKERFILE_PATH=apps/sync-engine/Dockerfile`)
- Do not touch: `tech-specs/initiatives/2026-12-10-sync-api/*` (history)

**Interfaces:**

- Produces: alias `@sync-engine/*` resolving to `apps/sync-engine/src/*` in tsconfig, esbuild and vitest.

- [ ] **Step 1:** Move and rename; `rg "apps/api|@roxcoach/api|@api/" --glob '!tech-specs/initiatives/2026-12-10-sync-api/**' --glob '!pnpm-lock.yaml'` returns nothing.
- [ ] **Step 2:** `pnpm install`, then `pnpm test`, `pnpm check`, `pnpm knip`, `pnpm --filter @roxcoach/sync-engine build`
      pass. Guard proof: add `import 'next/headers'` to `apps/sync-engine/src/server.ts`, the build fails with the guard
      message, revert.
- [ ] **Step 3: Commit** `refactor: rename the sync API app to apps/sync-engine`

### Task 3: Config, Redis and queue services as Effect layers

**Files:**

- Create: `packages/env/src/presets/{sync-engine-http,sync-engine-worker}.env.ts`
- Create: `apps/sync-engine/src/config/{http-config,worker-config}.ts`, `apps/sync-engine/src/redis/redis.ts`
- Modify: `apps/sync-engine/src/queues/sync-queues.ts`
- Test: `apps/sync-engine/src/config/__tests__/http-config.test.ts`, `apps/sync-engine/src/queues/__tests__/sync-queues.test.ts` (keep its assertions, add the new ones)
- Modify: `apps/sync-engine/package.json` (add `@effect/platform-node@4.1.4`)
- Keep for now: `src/env.ts`, `server.ts`, `worker.ts` and the Fastify routes still compile and pass (removed in Tasks 5 and 6)

**Interfaces:**

- Presets: `createSyncEngineHttpEnv(source)` / `SyncEngineHttpEnv` (`REDIS_URL` url, `SYNC_API_TOKEN` min 32, `PORT`
  coerce int positive default 3001, `BULL_BOARD_USER`, `BULL_BOARD_PASSWORD` min 1 optional);
  `createSyncEngineWorkerEnv(source)` / `SyncEngineWorkerEnv` (`REDIS_URL`). Same rules as today's `ApiEnv`.
- `class HttpConfig extends Context.Service<HttpConfig, { redisUrl: Redacted<string>; syncApiToken: Redacted<string>; port: number; bullBoard: Option<{ user: string; password: Redacted<string> }> }>()('sync-engine/HttpConfig')`
  with `httpConfigFromEnv(env: ReturnType<typeof createSyncEngineHttpEnv>): HttpConfig['Service']` (pure) and
  `HttpConfigLive: Layer<HttpConfig>` built from `SyncEngineHttpEnv`.
- `class WorkerConfig extends Context.Service<WorkerConfig, { redisUrl: Redacted<string> }>()('sync-engine/WorkerConfig')`
  with `WorkerConfigLive`.
- `class RedisConnection extends Context.Service<RedisConnection, IORedis>()('sync-engine/RedisConnection')` and
  `redisConnectionLayer(url: Redacted<string>, failFast: boolean): Layer<RedisConnection>`: scoped, `new Redis(url,
  { maxRetriesPerRequest: null, enableOfflineQueue: !failFast })` acquired, `quit()` on release. The existing comment
  about failing fast moves with it.
- `class RedisPing extends Context.Service<RedisPing, { ping: Effect<void, RedisUnavailableError> }>()('sync-engine/RedisPing')`
  with `RedisPingLive: Layer<RedisPing, never, RedisConnection>`.
- `class SyncQueues extends Context.Service<SyncQueues, { add: (provider: SyncProvider, payload: SyncTaskPayload, jobId: string) => Effect<{ jobId: string }, QueueUnavailableError>; boardQueues: ReadonlyArray<Queue> }>()('sync-engine/SyncQueues')`
  with `SyncQueuesLive: Layer<SyncQueues, never, RedisConnection>` (one `Queue` per provider with `SYNC_JOB_OPTIONS`,
  closed on release; `add` uses `SYNC_JOB_NAME` and answers `job.id ?? jobId`).
- `RedisUnavailableError`, `QueueUnavailableError`: `Data.TaggedError` with `cause: unknown`, in
  `apps/sync-engine/src/errors.ts`.

- [ ] **Step 1: Write the failing tests:**
    - `httpConfigFromEnv`: token and Redis URL come back `Redacted` (`String(config.syncApiToken)` does not contain the
      token, `Redacted.value` does); `bullBoard` is `Option.none()` when only the user or only the password is set, and
      `Option.some` with a `Redacted` password when both are.
    - `SyncQueuesLive` with a `RedisConnection` from `Layer.succeed` of a lazily connecting ioredis (no server): the two
      queue names are `sync-lyfta` and `sync-zepp`, default job options equal `SYNC_JOB_OPTIONS`, and both queues are
      closed after the scope closes (check the queue's closing state). Keep every assertion of the old
      `sync-queues.test.ts`.
- [ ] **Step 2:** `pnpm test apps/sync-engine packages/env` fails.
- [ ] **Step 3:** Implement the presets, services and layers.
- [ ] **Step 4:** Tests pass; `pnpm check`, `pnpm knip` pass (the new presets are used by the config layers).
- [ ] **Step 5: Commit** `feat(sync-engine): config, Redis and queue services as Effect layers`

### Task 4: The sync API on `effect/http-api`

**Files:**

- Create: `apps/sync-engine/src/http/{sync-api,sync-api-handlers,bearer-auth,http-live}.ts`, `apps/sync-engine/src/http/sync-task-payload.schema.ts`
- Test: `apps/sync-engine/src/http/__tests__/sync-api.test.ts`, `apps/sync-engine/src/http/__tests__/sync-task-payload.schema.test.ts`

**Interfaces:**

- Consumes: `HttpConfig`, `RedisPing`, `SyncQueues` (Task 3); `SYNC_PROVIDERS`, `syncJobId`, `syncTaskPayloadSchema`
  (bff); `matchesSecretDigest`, `secretDigest` (`@sync-engine/auth/secret-digest`).
- `SyncTaskPayloadSchema`: Effect Schema of `{ userId, startedAt }` accepting exactly what the zod schema accepts on
  the parity samples.
- `SyncApi`: `HttpApi.make('SyncApi')` with a `health` group (`GET /health`, success 200, error `RedisUnavailable`
  503, no middleware) and a `syncs` group (`POST /syncs/:provider`, `provider` a plain string param, payload
  `SyncTaskPayloadSchema`, success 202 `{ jobId: string }`, errors `UnknownProvider` 404 and `QueueUnavailable` 503,
  middleware `SyncApiAuth`). The OpenAPI description of the endpoint lists `SYNC_PROVIDERS`.
- `class SyncApiAuth extends HttpApiMiddleware.Service<SyncApiAuth>()('sync-engine/SyncApiAuth', { error: Unauthorized, security: { bearer: HttpApiSecurity.bearer } })`
  and `SyncApiAuthLive: Layer<SyncApiAuth, never, HttpConfig>`: compares `Bearer <received>` against the digest of
  `Bearer <token>` with `matchesSecretDigest`, computed once when the layer is built.
- `SyncApiLive: Layer<never, never, HttpRouter | HttpConfig | RedisPing | SyncQueues | ...>`: `HttpApiBuilder.layer(SyncApi)`
  plus both group layers and `SyncApiAuthLive`. `http-live.ts` exports `HttpRoutesLive` (the composition the tests and
  `main.ts` share; Task 5 adds the board and docs to it).

- [ ] **Step 1: Write the failing tests** (handler from `HttpRouter.toWebHandler(HttpRoutesLive.pipe(Layer.provide(fakes)), { disableLogger: true })`,
      fakes: `HttpConfig` via `httpConfigFromEnv` with a 32+ char token, `RedisPing` and `SyncQueues` via `Layer.succeed`
      recording calls). Port every enqueue and health case of the old `build-server.test.ts`:
    - missing token 401; wrong token of another length 401; wrong token of the same length 401;
    - body without `userId` 400; `startedAt` not an ISO datetime 400;
    - unknown provider `garmin` with a valid token 404, and the queue fake was not called;
    - valid request 202 `{ jobId: syncJobId('lyfta', payload) }`, fake called with `('lyfta', payload, jobId)`;
      the same request twice answers the same job id;
    - fake `add` failing with `QueueUnavailableError` answers 503;
    - health 200 when the fake ping succeeds, 503 when it fails, without any `Authorization` header.
    - Review Focus 1: no token and body `{}` answers 401.
    - Review Focus 5: a 401 body does not contain the configured token or the sent header value.
- [ ] **Step 2: Write the payload parity test:** for each sample, `Schema.decodeUnknownResult(SyncTaskPayloadSchema)`
      succeeds exactly when `syncTaskPayloadSchema.safeParse` does. Samples: a valid v4 UUID with
      `'2026-12-10T10:00:00.000Z'`; the same with `'2026-12-10T10:00:00Z'`; with `'2026-12-10T10:00:00+01:00'`; with
      `'2026-12-10'`; `userId: 'not-a-uuid'`; missing `userId`; missing `startedAt`; numbers instead of strings; an extra
      field `foo: 1` with valid fields.
- [ ] **Step 3:** `pnpm test apps/sync-engine/src/http` fails.
- [ ] **Step 4:** Implement the schema, API, middleware, handlers and `HttpRoutesLive`. The old Fastify server keeps
      compiling; it is removed in Task 5.
- [ ] **Step 5:** Tests pass; `pnpm check`, `pnpm knip` pass.
- [ ] **Step 6: Commit** `feat(sync-engine): declare the sync API with effect/http-api`

### Task 5: Bull Board, docs page and the Effect HTTP entry point; Fastify removed

**Files:**

- Create: `apps/sync-engine/src/http/{bull-board,api-docs}.ts`, `apps/sync-engine/src/main.ts`
- Modify: `apps/sync-engine/src/http/http-live.ts`, `apps/sync-engine/package.json` (scripts `dev:api` runs
  `src/main.ts`, `start:api` runs `node dist/main.js`; dependencies add `@bull-board/hono@9.14.0`, `hono@^4`,
  `@hono/node-server@^1`, remove `fastify`, `@fastify/basic-auth`, `@bull-board/fastify`), `apps/sync-engine/build.mjs`
  (entry `main` instead of `server`), `apps/sync-engine/Dockerfile` (`CMD ["node", "dist/main.js"]`)
- Delete: `apps/sync-engine/src/{server,build-server}.ts`, `apps/sync-engine/src/routes/`, `apps/sync-engine/src/__tests__/build-server.test.ts`
- Test: `apps/sync-engine/src/http/__tests__/bull-board.test.ts`, `apps/sync-engine/src/http/__tests__/api-docs.test.ts`

**Interfaces:**

- `BullBoardLive: Layer<never, never, HttpRouter | HttpConfig | SyncQueues>`: when `HttpConfig.bullBoard` is
  `Option.some`, builds the board with `HonoAdapter(serveStatic).setBasePath('/admin/queues')` over
  `SyncQueues.boardQueues`, routes the Hono app at `/admin/queues`, and registers `*` on `/admin/queues/*` with a
  handler that checks Basic auth (`matchesSecretDigest` on user and password, 401 with
  `WWW-Authenticate: Basic realm="Bull Board"` otherwise) and then runs `HttpEffect.fromWebHandler`. A request to
  exactly `/admin/queues/` answers a redirect to `/admin/queues`. Registers nothing when `Option.none`.
- `ApiDocsLive`: OpenAPI JSON and `HttpApiScalar` page under `/docs`, same Basic auth and same condition.
- `main.ts`: `HttpRoutesLive` plus `BullBoardLive` and `ApiDocsLive`, served with `HttpRouter.serve` on
  `NodeHttpServer.layer(createServer, { port, host: '::' })`, providing `HttpConfigLive`, `RedisPingLive`,
  `SyncQueuesLive` and `redisConnectionLayer(config.redisUrl, true)`; launched with
  `NodeRuntime.runMain(Layer.launch(...))`.

- [ ] **Step 1: Write the failing tests** (same in-memory harness; `SyncQueues.boardQueues` holds BullMQ queues on a
      lazily connecting ioredis):
    - board without credentials 401 with a `WWW-Authenticate` header; right credentials serve HTML at `/admin/queues`;
      wrong password 401; `/admin/queues/` redirects to `/admin/queues`; one static asset referenced by the HTML (resolved
      against its `<base href>`) answers 200.
    - Review Focus 3: with only the user set, and with only the password set, `/admin/queues` and `/docs` answer 404.
    - `/docs` 401 without credentials, 200 with them; the OpenAPI document lists `POST /syncs/{provider}` with 202, 401,
      404, 400 and 503.
- [ ] **Step 2:** Tests fail. **Step 3:** Implement, write `main.ts`, delete the Fastify files and dependencies, run
      `pnpm install`.
- [ ] **Step 4:** `pnpm test`, `pnpm check`, `pnpm knip`, `pnpm --filter @roxcoach/sync-engine build` pass; `rg fastify
  apps packages --glob '!**/node_modules/**'` returns nothing; guard proof as in Task 2 on `src/main.ts`; `rg
  "react|next/|server-only" apps/sync-engine/dist` finds no import of them.
- [ ] **Step 5: Commit** `feat(sync-engine): serve the API, Bull Board and docs on Effect, drop Fastify`

### Task 6: Workers as an Effect program

**Files:**

- Create: `apps/sync-engine/src/jobs/sync-workers.ts`
- Modify: `apps/sync-engine/src/worker.ts`, `apps/sync-engine/package.json` (`dev:worker` unchanged path)
- Delete: `apps/sync-engine/src/env.ts` (no importer left)
- Test: `apps/sync-engine/src/jobs/__tests__/sync-workers.test.ts`; `sync-job-binding.test.ts` stays as is

**Interfaces:**

- `class SyncWorkerFactory extends Context.Service<SyncWorkerFactory, { create: <A, E extends SyncTaskError>(provider: SyncProvider, binding: SyncJobBinding<A, E>) => SyncWorkerHandle }>()('sync-engine/SyncWorkerFactory')`
  where `SyncWorkerHandle = { close: () => Promise<void> }`. `SyncWorkerFactoryLive: Layer<SyncWorkerFactory, never, RedisConnection>`
  builds the BullMQ `Worker` exactly as today's `worker.ts` (queue name, `createSyncJobProcessor`, concurrency 5,
  `maxStalledCount` 1, `syncBackoffDelay` strategy, the `failed` listener running `handleFailedSyncJob` and logging a
  record failure, the `error` listener logging).
- `SyncWorkersLive: Layer<never, never, SyncWorkerFactory>`: for `lyfta` and `zepp`, `Effect.acquireRelease` of
  `factory.create(provider, binding)` with `close()` on release.
- `worker.ts`: `NodeRuntime.runMain(Layer.launch(...))` of `SyncWorkersLive`, provided with `SyncWorkerFactoryLive`,
  then a `RedisConnection` layer built from `WorkerConfig.redisUrl` with `failFast` false (`Layer.unwrap` over
  `WorkerConfig`), then `WorkerConfigLive`.
  The hand-written SIGTERM/SIGINT guard goes away.

- [ ] **Step 1: Write the failing tests** with a fake `SyncWorkerFactory` and a fake `RedisConnection` layer that both
      record events into one array:
    - building `SyncWorkersLive` creates exactly one worker per provider with the Lyfta and Zepp bindings;
    - Review Focus 4: after the scope closes, both `close` events come before the connection's `quit` event.
- [ ] **Step 2:** Tests fail. **Step 3:** Implement; delete `src/env.ts`.
- [ ] **Step 4:** `pnpm test`, `pnpm check`, `pnpm knip`, sync engine build and guard proof (on `src/worker.ts`) pass.
- [ ] **Step 5: Commit** `feat(sync-engine): run the BullMQ workers as scoped Effect layers`

### Task 7: Docs and env examples

**Files:**

- Modify: `CLAUDE.md` (Sync engine section: Effect `HttpApi` endpoints in `http/`, services and layers, tests through
  `toWebHandler` with `Layer.succeed` fakes, error bodies are the declared HttpApi errors instead of
  `{ error: '<code>' }`; Imports section: `@sync-engine/...`, `@roxcoach/env/...`)
- Modify: `tech-specs/core/architecture.md` (Background tasks layout and stack, deploy: start commands
  `node dist/main.js` / `node dist/worker.js`, Railway variables per service as the spec lists, local development),
  `tech-specs/core/{lyfta,zepp,logs}.md` where they describe the API or the worker
- Modify: `apps/sync-engine/.env.example` (all HTTP and worker variables, grouped), `apps/web/.env.example` unchanged
  names
- Modify: `tech-specs/README.md` row of this initiative: status `Implemented, rollout pending`

- [ ] **Step 1:** Update the docs; `rg "Fastify|fastify|ApiEnv|ServerEnv|apps/api" CLAUDE.md tech-specs/core` returns
      nothing.
- [ ] **Step 2:** `pnpm fmt`, `pnpm check`, `pnpm knip`, `pnpm test`, `pnpm build` pass.
- [ ] **Step 3: Commit** `docs: describe the sync engine on Effect and the env presets`
