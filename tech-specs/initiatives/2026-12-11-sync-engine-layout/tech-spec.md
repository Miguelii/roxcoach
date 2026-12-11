# Sync engine layout by process

Amends the [sync engine on Effect initiative](../2026-12-10-sync-engine-effect/tech-spec.md). A move only: no
behavior, contract, dependency or env change.

## Intent

`apps/sync-engine` runs two processes, the HTTP API (`main.ts`) and the BullMQ worker (`worker.ts`), deployed as the
`api` and `worker` process groups of the root `fly.toml`. Its `src/` is split by technical kind today (`http/`,
`jobs/`, `queues/`, `redis/`, `config/`, `auth/`, `lifecycle/`, a root `errors.ts`), so a reader cannot see which code
runs where, and what the two processes share is scattered. The folders should say it, for the owner and for anyone
reading the project as a portfolio piece.

## Goals

- One folder per process, `api/` and `worker/`, plus `shared/` for what both import.
- The queue contract both sides depend on (queue names, job name, job options, the `sync` backoff strategy) lives in
  one file, so the worker no longer imports the `SyncQueues` service only to read the queue names.
- No single-file folders left over (`auth/`, `lifecycle/`), no root `errors.ts`.

## Non-goals and anti-goals

- No renamed exports, no new abstractions, no behavior change. The existing tests pass unchanged apart from their
  import paths and location.
- Not a split by provider: a provider is one small binding file.

## Approaches

- **A. Tidy inside the technical folders.** Fold the one-file folders, merge the queue contract, split `http/` into
  `api/` and `admin/`. Small diff, but the two processes still do not show.
- **B. Layout by process (chosen by the owner).** Mirrors what runs in production and makes the shared contract
  explicit. Touches nearly every file and its imports; the tests are the safety net.
- Rejected: by provider (`lyfta/`, `zepp/`), too little per provider to hold a folder.

## Layout

```
src/
  main.ts                        api entry, composes layers only
  worker.ts                      worker entry, composes layers only
  api/
    http-config.ts               HttpConfig (was config/http-config.ts)
    secret-digest.ts             used by both bearer and Basic auth (was auth/)
    sync-queues.ts               SyncQueues service and QueueUnavailableError (was queues/sync-queues.ts)
    routes.ts                    HttpRoutesLive (was http/http-live.ts)
    sync-api/                    sync-api.ts, sync-api-handlers.ts, sync-task-payload.schema.ts,
                                 bearer-auth.ts, known-sync-provider.ts
    admin/                       bull-board.ts, api-docs.ts, basic-auth.ts
  worker/
    worker-config.ts             WorkerConfig (was config/worker-config.ts)
    sync-workers.ts              SyncWorkerFactory, SyncWorkersLive, composeSyncWorkers
    jobs/                        lyfta.job.ts, zepp.job.ts, sync-job-binding.ts
  shared/
    redis.ts                     RedisConnection, RedisPing and RedisUnavailableError
    sync-queue.ts                SYNC_QUEUE_NAMES, SYNC_JOB_NAME, SYNC_JOB_OPTIONS, syncBackoffDelay
    release-or-log.ts
```

Every `__tests__/` folder moves with the code it tests (the HTTP harness goes to `api/__tests__/`).

## Calls made by Claude

- `RedisPing` stays in `shared/redis.ts` next to the connection, though only the api uses it: it is three lines on top
  of the connection and splitting them adds a file for nothing.
- `SyncQueues` moves to `api/`: only the api adds jobs; the worker reads only the contract in `shared/sync-queue.ts`.
- Each error class moves into the file of the one service that raises it, so `errors.ts` goes away.
- `secret-digest.ts` sits at `api/` level because both `sync-api/bearer-auth.ts` and `admin/basic-auth.ts` use it.
- Config files keep the names `http-config.ts` and `worker-config.ts`, so imports read clearly.
- The same change updates the "Sync engine" section of `CLAUDE.md` and the layout in `tech-specs/core/architecture.md`.
