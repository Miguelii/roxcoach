# Sync Engine Layout by Process Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lay out `apps/sync-engine/src` by process (`api/`, `worker/`, `shared/`) with no behavior change.

**Architecture:** Pure file moves plus one merge: the queue contract (`SYNC_QUEUE_NAMES`, `SYNC_JOB_NAME`,
`SYNC_JOB_OPTIONS`, `syncBackoffDelay`) goes into `shared/sync-queue.ts`, and each error class moves into the file of
the service that raises it. Imports follow. Tests move with their code and keep their assertions.

**Tech Stack:** Effect 4.1.4, BullMQ, ioredis, vite-plus tests, esbuild.

**Spec:** `tech-specs/initiatives/2026-12-11-sync-engine-layout/tech-spec.md`

## Global Constraints

- No renamed exports except `SYNC_JOB_NAME`, which becomes exported from `shared/sync-queue.ts`. No new code paths.
- Every test assertion stays as it is; only import paths and file locations change.
- Imports use `@sync-engine/...` only, never relative. Types at the top. No em-dashes. No new comments; the existing
  allowed comments move with their code.
- `build.mjs` entries (`src/main.ts`, `src/worker.ts`), the `dev:*` scripts, the tsconfig and the vite alias stay
  unchanged.
- The worker bundle must not import `api/` and the api bundle must not import `worker/`.
- Use `git mv` so history follows each file.

## Review Focus

1. The worker no longer imports `SyncQueues`: `rg "api/" apps/sync-engine/src/worker apps/sync-engine/src/worker.ts`
   returns nothing, and `rg "worker/" apps/sync-engine/src/api apps/sync-engine/src/main.ts` returns nothing.
2. `shared/` imports nothing from `api/` or `worker/`.
3. The test count of `pnpm test apps/sync-engine` is the same before and after.
4. No leftover folder: `auth/`, `lifecycle/`, `config/`, `http/`, `jobs/`, `queues/`, `redis/` and `errors.ts` are gone.
5. Docs name only paths that exist.

---

### Task 1: Move the source by process and update the docs

**Files (old to new, all under `apps/sync-engine/src/`):**

- `redis/redis.ts` to `shared/redis.ts`, receiving `RedisUnavailableError` from `errors.ts`
- `queues/sync-backoff.ts` merged with the contract part of `queues/sync-queues.ts` into `shared/sync-queue.ts`
- `lifecycle/release-or-log.ts` to `shared/release-or-log.ts`
- `queues/sync-queues.ts` (the `SyncQueues` service, `SyncQueuesLive`, `createSyncQueues`) to `api/sync-queues.ts`,
  receiving `QueueUnavailableError` from `errors.ts`
- `config/http-config.ts` to `api/http-config.ts`; `config/worker-config.ts` to `worker/worker-config.ts`
- `auth/secret-digest.ts` to `api/secret-digest.ts`
- `http/http-live.ts` to `api/routes.ts`
- `http/{sync-api,sync-api-handlers,sync-task-payload.schema,bearer-auth,known-sync-provider}.ts` to `api/sync-api/`
- `http/{bull-board,api-docs,basic-auth}.ts` to `api/admin/`
- `jobs/sync-workers.ts` to `worker/sync-workers.ts`; `jobs/{lyfta.job,zepp.job,sync-job-binding}.ts` to `worker/jobs/`
- Tests: `redis/__tests__/redis.test.ts` and `queues/__tests__/sync-backoff.test.ts` to `shared/__tests__/`;
  `queues/__tests__/sync-queues.test.ts`, `config/__tests__/http-config.test.ts` and
  `http/__tests__/{http-routes-harness,sync-api,api-docs,bull-board,sync-task-payload.schema}*` to `api/__tests__/`;
  `config/__tests__/worker-config.test.ts`, `jobs/__tests__/sync-workers.test.ts` and
  `jobs/__tests__/sync-job-binding.test.ts` to `worker/__tests__/`
- Delete: `errors.ts`, and the emptied folders
- Modify: `main.ts`, `worker.ts` (imports only); `CLAUDE.md` "Sync engine" section; `tech-specs/core/architecture.md`
  (layout block from `apps/sync-engine/src/`, the job bindings bullet); `tech-specs/core/lyfta.md:244`,
  `tech-specs/core/zepp.md:152`; `tech-specs/README.md` row of this initiative

**Interfaces:**

- Produces `shared/sync-queue.ts`: `SYNC_QUEUE_NAMES: Record<SyncProvider, string>`, `SYNC_JOB_NAME = 'sync'`,
  `SYNC_JOB_OPTIONS` (unchanged object), `syncBackoffDelay(attemptsMade, random): number`.
- `api/sync-queues.ts` imports `SYNC_QUEUE_NAMES`, `SYNC_JOB_NAME`, `SYNC_JOB_OPTIONS` from it;
  `worker/sync-workers.ts` imports `SYNC_QUEUE_NAMES` and `syncBackoffDelay` from it.
- Tests that imported `SYNC_QUEUE_NAMES` / `SYNC_JOB_OPTIONS` from `queues/sync-queues` import them from
  `shared/sync-queue`.

- [ ] **Step 1: Record the baseline**

Run: `pnpm test apps/sync-engine 2>&1 | grep -E "Test Files|Tests "`
Expected: all pass; note the file and test counts.

- [ ] **Step 2: Move the files with `git mv`, create `shared/sync-queue.ts`, move the two error classes, delete
      `errors.ts`, and rewrite every `@sync-engine/...` import to the new paths**

- [ ] **Step 3: Check the boundaries and leftovers (Review Focus 1, 2, 4)**

Run:
`rg -n "@sync-engine/api" apps/sync-engine/src/worker apps/sync-engine/src/worker.ts apps/sync-engine/src/shared`,
`rg -n "@sync-engine/worker" apps/sync-engine/src/api apps/sync-engine/src/main.ts apps/sync-engine/src/shared`,
`rg -n "@sync-engine/(http|jobs|queues|redis|config|auth|lifecycle|errors)" apps/sync-engine/src`,
`ls apps/sync-engine/src`
Expected: the three `rg` print nothing; `ls` shows `api main.ts shared worker worker.ts`.

- [ ] **Step 4: Run the sync engine tests and build**

Run: `pnpm test apps/sync-engine 2>&1 | grep -E "Test Files|Tests "` and `pnpm --filter @roxcoach/sync-engine build`
Expected: same counts as Step 1, all pass; build ends with `Done`.

- [ ] **Step 5: Update the docs** to the new paths: the `CLAUDE.md` "Sync engine" section (`http/` becomes
      `api/sync-api/` and `api/admin/`, `http-live.ts` becomes `api/routes.ts`, `jobs/` becomes `worker/jobs/`,
      `jobs/sync-workers.ts` becomes `worker/sync-workers.ts`, `config/` becomes `api/http-config.ts` and
      `worker/worker-config.ts`, and one line naming `shared/` with the queue contract), the architecture layout block and
      job bindings bullet, `lyfta.md`, `zepp.md`, and the README row status `Implemented`.

Run: `rg -n "sync-engine/src/(http|jobs|queues|redis|config|auth|lifecycle)|http-live|errors\.ts" CLAUDE.md tech-specs/core`
Expected: no match that names a sync engine path.

- [ ] **Step 6: Full verification**

Run: `pnpm fmt`, `pnpm check`, `pnpm knip`, `pnpm test`, `pnpm --filter @roxcoach/sync-engine build`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add -A apps/sync-engine CLAUDE.md tech-specs
git commit -m "refactor(sync-engine): lay out the source by process (api, worker, shared)"
```
