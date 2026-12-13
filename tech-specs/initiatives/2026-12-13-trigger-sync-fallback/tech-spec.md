# Trigger.dev sync fallback

Amends the [BullMQ sync API](../2026-12-10-sync-api/tech-spec.md) and the
[sync engine architecture](../../core/architecture.md).

## Intent

Keep BullMQ as the normal sync backend while preserving the existing Trigger.dev project as an operational
contingency if the Redis quota is exhausted or the sync engine is unavailable.

## Design

- The Vercel `SYNC_BACKEND` string flag selects `sync-engine` (default) or `trigger`.
- Both backends receive the same `{ userId, startedAt }` payload after the same database lease has been taken.
  Both call the current provider sync services and write outcomes to the same connection row.
- `trigger` calls the existing Trigger.dev project tasks with idempotency keys
  `<provider>:<userId>:<startedAt>`. Task IDs remain `sync-lyfta-workouts` and `sync-zepp-activities`.
- Trigger tasks use the shared `runSyncJob` runner. Permanent errors abort retries; transient errors use three
  attempts with exponential backoff and jitter. Each task has a 900 second maximum duration and records the final
  failure in the database.
- `TRIGGER_SECRET_KEY` is a Vercel server secret used only to submit task runs when the flag serves `trigger`.
  Trigger.dev's runtime environment must contain the Supabase URL, publishable key, service-role key and Lyfta
  encryption key used by the domain code.
- The task definitions live in `packages/bff` and are discovered by `apps/web/trigger.config.ts`, using the existing
  Trigger.dev project ID and `react-server` package condition.
- Switch backends explicitly in Vercel Flags. Flag changes apply to new requests without a redeploy. No enqueue error
  automatically falls through to the other provider because a timeout may happen after a task was accepted. This
  avoids duplicate syncs and ambiguous lease ownership.
- Existing BullMQ jobs stay in Redis and existing Trigger.dev runs continue in Trigger.dev when the flag changes;
  neither is migrated.

## Operations

- `pnpm --filter @roxcoach/web trigger:deploy` deploys the task definitions. Deploy them whenever code used by the
  Trigger tasks changes.
- Set the Vercel flag to `trigger` and configure `TRIGGER_SECRET_KEY` in Vercel to activate fallback routing. Return
  the flag to `sync-engine` after Redis or the sync engine is healthy.
- Trigger.dev tasks are not run by the normal `pnpm dev` command. For local testing, run the web and
  `pnpm --filter @roxcoach/web trigger:dev`.
- The Trigger.dev project must have the database and provider-encryption secrets configured for its runtime. Do not
  copy `FLY_API_TOKEN` or `REDIS_URL` there for this backend.

## Out of scope

- Automatically retrying one sync request through both backends.
- Moving or replaying jobs already in BullMQ or Trigger.dev when the selected backend changes.
- Changing sync lease semantics, provider logic, result storage or UI polling.
