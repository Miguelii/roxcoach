# Lyfta Integration Implementation Plan

**Goal:** Connect a personal Lyfta account from Settings and manually import its completed gym
workouts as Roxcoach strength activities. Sync is user-triggered, repeatable and has no background
job.

**Architecture:** A protected `lyfta` tRPC module validates and encrypts the personal API key,
stores it in a service-role-only table, calls Lyfta from the server, and delegates activity writes
to the `training` service. The application orchestrates activity upserts and strength-set
replacement through session-bound Supabase writes. Settings provides connection, manual sync and
disconnect actions.

**Tech stack:** Next.js 16, React 19, tRPC, Effect v4, Supabase (`roxcoach` schema), Node
`crypto`, built-in `fetch`, Zod, PGlite, `pnpm test`. No new package is expected.

**Binding specs:** `docs/tech-specs/core/lyfta.md`, `database.md`, `architecture.md`,
`manual-logging.md` and `ux-design.md`. The specs win over this plan; update them in the task that
changes their contracts.

## Global constraints

- Read `AGENTS.md` and the binding specs before implementation. Follow the repo conventions:
  English code and UI copy, `@/` imports under `src/`, Effect v4, `pnpm` only, no dev server, and
  run tests with `pnpm test`, never Vitest directly.
- Never read `.env*` files. Never expose or log API keys, encryption keys, authorization headers,
  raw upstream payloads or database rows containing ciphertext.
- The Lyfta key is accepted only by a protected server mutation. Store it encrypted with
  AES-256-GCM using `NEXT_LYFTA_ENCRYPTION_KEY`; the service-role-only `lyfta_connections`
  repository is the sole database access path for credentials.
- Service-role repository functions always accept `supabase` then `userId`, explicitly filter or
  set `user_id`, and inspect both `Effect.tryPromise` failures and returned Supabase errors.
- Activity data writes run with the authenticated user's session-bound Supabase client. Never use
  the service-role client for activity or strength-set imports.
- Lyfta API requests are read-only and server-side. Do not add OAuth, webhooks, a scheduler, a
  queue, a cron route or automatic sync.
- Use only data returned for the authenticated key owner. Never accept a Lyfta client id or a user
  id from the browser as authority.
- Tests use `data-testid` selectors only. Prefer injected clients and fetch functions over module
  mocks. Run `pnpm fmt`, `pnpm check`, `pnpm knip` and `pnpm test` before handing off.
- Do not commit unless asked. If committing later, include the required Copilot co-author trailer.

## Review focus

1. Authenticated and anonymous clients cannot read or write `lyfta_connections`, including its
   ciphertext; only server-role code with an explicit user filter can access it.
2. A Lyfta API key never reaches browser state after submission, query data, logs, error payloads
   or the client-visible DTO.
3. Replacing a key with an invalid key leaves the old connection usable.
4. An invalid workout or a failed page never advances `last_synced_at`; already imported pages
   remain safe to retry without duplicates.
5. A repeated workout ID upserts the same activity and replaces only its Lyfta-owned strength
   sets. Local notes and perceived effort survive.
6. Every activity and set operation is scoped to the authenticated user; the composite foreign
   key and RLS prevent cross-user writes.
7. Imported sets are the completed ones plus those with reps or weight; malformed dates or malformed non-empty
   numeric values fail explicitly rather than disappearing silently.
8. Disconnect removes credentials but preserves the user's imported activities and sets.
9. No activity or set write can target a different user's row, even if a forged id is supplied.

## File map

| File                                                                                             | Responsibility                                                                  |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `db/migrations/0010_lyfta.sql`                                                                   | Activity source, source ID and encrypted connection table                       |
| `db/tests/schema.test.ts`, `rls.test.ts`, `tenant-isolation.test.ts`, `helpers/fixtures.ts`      | Migration, grants, RLS and tenant coverage                                      |
| `db/README.md`                                                                                   | Migration order, rollout and service-only grant checks                          |
| `src/env/server.ts`, `.env.example`                                                              | Optional encryption key validation and example name                             |
| `src/_bff/modules/lyfta/types/index.ts`                                                          | Connection DTO and normalized workout types                                     |
| `src/_bff/modules/lyfta/utils/credentials.utils.ts`                                              | AES-256-GCM encryption and decryption                                           |
| `src/_bff/modules/lyfta/utils/workouts.utils.ts`                                                 | Validates and maps Lyfta workout payloads                                       |
| `src/_bff/modules/lyfta/services/lyfta-api.service.ts`                                           | Authenticated API requests, timeout and status handling                         |
| `src/_bff/modules/lyfta/repositories/lyfta-connections.repository.ts`                            | Service-role-only credential persistence                                        |
| `src/_bff/modules/lyfta/services/*.service.ts`, `controllers/*.controller.ts`, `lyfta.router.ts` | Connection and sync operations                                                  |
| `src/_bff/modules/training/types/index.ts`                                                       | Lyfta activity source and import DTOs                                           |
| `src/_bff/modules/training/repositories/activities.repository.ts`                                | Reads activities with the new source value                                      |
| `src/_bff/modules/training/repositories/strength-sets.repository.ts`                             | Reads imported sets for activity detail and coach tools                         |
| `src/_bff/modules/training/services/import-lyfta-workout.service.ts`                             | Orchestrates the activity upsert and set replacement through the session client |
| `src/_bff/modules/training/services/get-activity.service.ts`                                     | Loads activity, laps and strength sets                                          |
| `src/_bff/trpc/router.ts`                                                                        | Compose the Lyfta namespace                                                     |
| `src/modules/settings/settings-tabs.tsx`, `settings-view.tsx`                                    | Add the Lyfta tab panel                                                         |
| `src/modules/settings/lyfta-tab.tsx`, `use-lyfta-connection.ts`                                  | Connection form, status, manual sync and disconnect                             |
| `src/modules/activity/activity-view.tsx`, `activity-detail.tsx`                                  | Display imported strength sets read-only                                        |
| `src/_bff/modules/coach/tools/get-activity.tool.ts`, `types/index.ts`                            | Include exercise sets in the activity detail tool                               |

Add focused tests beside each service, helper, repository and client component, following the
existing `__tests__` layout.

---

### Task 1: Verify the API sample and add migration 0010

**Files:**

- Create: `db/migrations/0010_lyfta.sql`
- Modify: `db/tests/schema.test.ts`, `rls.test.ts`, `tenant-isolation.test.ts`,
  `helpers/fixtures.ts`, `db/README.md`, `docs/tech-specs/core/database.md`

**Interfaces and decisions:**

- Verify `GET https://my.lyfta.app/api/sandbox/v1/workouts` and the published OpenAPI schema.
  Add a sanitized fixture based on the sandbox response. Do not add a real user's workout or key
  to the repository.
- Add `lyfta` to `activity_source`. The migration test suite requires each migration to be
  transactional and rejects `ALTER TYPE ... ADD VALUE`. Rebuild the enum transactionally through
  a temporary enum containing the existing `strava` and `manual` values plus `lyfta`; cast
  existing `activities.source` values through text, then drop and rename the enum. Preserve any
  historical `strava` rows.
- Add nullable `activities.source_id` and a unique index on `(user_id, source, source_id)`.
  PostgreSQL's default `NULLS DISTINCT` behavior permits multiple null provider IDs.
- Create `lyfta_connections` with `user_id` primary key, encrypted key payload, `last_synced_at`,
  `created_at` and `updated_at`. Enable RLS, create no policies, and explicitly revoke all table
  privileges from `authenticated` and `anon`. The normal service-role grant remains.
- Record `0010_lyfta.sql` last in `roxcoach.schema_migrations`, before the transaction commit.

- [x] **Step 1: Extend PGlite schema and RLS tests first.** Add the connection table and source
      field assertions, the migration record, and test that the new enum contains `lyfta` while
      existing `strava` data remains readable.
- [x] **Step 2: Update fixtures and service-only table lists.** Add a connection fixture to
      `seedUserGraph` and the row builder. Add `lyfta_connections` to `SERVICE_ONLY_TABLES` in
      `schema.test.ts` and `tenant-isolation.test.ts`; ensure generic tests do not treat it as a
      client table but still include its user-owned row in service-side tenant counts.
- [x] **Step 3: Add failing DB tests.** Verify authenticated/anon have no privileges on
      `lyfta_connections`, the service role can access it, RLS is on with no policies, and unique
      source IDs are tenant-scoped.
- [x] **Step 4: Run `pnpm test`.** Confirm the new assertions fail before migration implementation.
- [x] **Step 5: Implement `0010_lyfta.sql`** in migration house style. Keep it fully transactional
      and do not add `ALTER TYPE ... ADD VALUE`.
- [x] **Step 6: Run `pnpm test`.** Expected: migration, schema, RLS and tenant tests pass.
- [x] **Step 7: Update `db/README.md` and `database.md`.** Include migration order, service-only
      privilege verification and the new source ID.

### Task 2: Validate the encryption key and implement credential storage

**Files:**

- Create: `src/_bff/modules/lyfta/utils/credentials.utils.ts`,
  `src/_bff/modules/lyfta/repositories/lyfta-connections.repository.ts`,
  `src/_bff/modules/lyfta/services/lyfta-connection.service.ts`
- Modify: `src/env/server.ts`, `.env.example`, `docs/tech-specs/core/architecture.md`,
  `docs/tech-specs/core/lyfta.md`
- Test: helper, repository and service tests under `__tests__`

**Interfaces:**

- `NEXT_LYFTA_ENCRYPTION_KEY` is optional at startup and when set must be canonical base64 for
  exactly 32 bytes. Lyfta operations fail with a stable configuration error if absent; reject a
  malformed configured value explicitly.
- Encrypt with `node:crypto` AES-256-GCM and a fresh random 12-byte nonce per value. Store a
  versioned payload containing the nonce, ciphertext and authentication tag. Decryption rejects
  unknown versions, malformed payloads and tampering without exposing plaintext or crypto error
  details.
- Repository functions use the service-role client and accept `supabase`, then `userId`.
  `selectLyftaConnection`, `upsertLyftaConnection` and `deleteLyftaConnection` explicitly scope
  every query to that user. Return only encrypted bytes to server code, never to a controller DTO.
- Connection status is `{ connected: boolean; lastSyncedAt: string | null }`.

- [x] **Step 1: Write helper tests.** Cover encryption/decryption round-trip, unique nonce per
      encryption, modified ciphertext/tag rejection, unknown payload version and invalid key length.
      Assert errors contain neither plaintext key nor ciphertext.
- [x] **Step 2: Write repository tests** using a fake admin DB. Verify every query filters by
      `user_id`, inserts include `user_id`, returned and thrown failures become tagged errors, and
      status/select results do not leak the key into public DTOs.
- [x] **Step 3: Write connection service tests.** Missing/malformed encryption configuration
      fails explicitly; valid encrypted values can be saved and read by the service; replacing a key
      changes ciphertext; disconnect deletes only the current user's row.
- [x] **Step 4: Implement env validation, encryption helper and repository.** Use the existing
      `createDBAdminClient()` helper. Never add key values to `.env.example`, snapshots, logs or test
      output.
- [x] **Step 5: Run `pnpm test && pnpm check && pnpm knip`.** Update architecture and Lyfta specs
      to say the credential table is service-role-only and document the migration behavior.

### Task 3: Build the Lyfta API client and workout parser

**Files:**

- Create: `src/_bff/modules/lyfta/types/index.ts`, `utils/workouts.utils.ts`,
  `services/lyfta-api.service.ts` and tests with sanitized inline payloads
- Modify: `docs/tech-specs/core/lyfta.md` only if verified API details require a contract correction

**Interfaces:**

- API client accepts an injected `fetch` for tests, sends `Authorization: Bearer` only in request
  headers, sets a finite timeout, and performs sequential page requests.
- Validate the envelope (`status`, pagination metadata and `workouts`) and each workout. Preserve
  Lyfta's exact `excercise_name` field spelling.
- Parser output is a normalized Lyfta workout with stable decimal-string `sourceId`, title,
  parsed instant, and only completed sets. Missing optional reps/weight become null; malformed
  non-empty values, missing exercise names, invalid IDs and invalid/ambiguous dates return
  explicit parse errors.
- The parser accepts the sandbox's ISO UTC timestamp and the observed live `YYYY-MM-DD HH:mm:ss`
  form, interpreting the latter as UTC to match Lyfta's documented UTC timeline filtering. Add
  tests for both forms and a date near a timezone boundary.
- Map 401 to invalid credentials, 429 to rate-limited, other non-2xx to upstream failure, and
  transport, timeout and JSON/schema failures to distinct internal tagged errors. Error causes
  must not retain headers, key, response body or raw workout data.

- [x] **Step 1: Add sanitized parser test payloads** for ordinary workouts,
      Lyfta's field spelling, multiple exercises, completed and incomplete sets, optional weight/reps,
      malformed numeric values, duplicate or invalid IDs, missing title/exercise name, timestamps and
      invalid dates.
- [x] **Step 2: Add API client tests** with injected fetch: exact URL and query parameters,
      bearer header is not in URL, valid empty result, page metadata validation, 401, 429, 5xx,
      malformed JSON, network failure and abort timeout. Assert key and raw response data never appear
      in errors.
- [x] **Step 3: Implement typed schemas and parser**, keeping parsing pure. Do not silently drop a
      malformed workout or completed set.
- [x] **Step 4: Implement API requests** with server-only imports, sequential pagination and a
      finite timeout. Use the `from` and `to` inclusive UTC dates only for incremental sync.
- [x] **Step 5: Run focused tests through `pnpm test`, then `pnpm check`.**

### Task 4: Add training service import and activity source support

**Files:**

- Create: `src/_bff/modules/training/services/import-lyfta-workout.service.ts` and tests
- Create: `src/_bff/modules/training/repositories/strength-sets.repository.ts` and tests
- Modify: `src/_bff/modules/training/types/index.ts`,
  `src/_bff/modules/training/repositories/activities.repository.ts`,
  `src/_bff/modules/training/services/get-activity.service.ts`,
  `src/modules/activity/activity-detail.tsx`, `activity-view.tsx`,
  `src/_bff/modules/coach/tools/get-activity.tool.ts`,
  `src/_bff/modules/coach/types/index.ts`, affected activity/calendar/coach fixtures and tests,
  `docs/tech-specs/core/lyfta.md`, `docs/tech-specs/core/manual-logging.md`,
  `docs/tech-specs/core/coach-chat.md`, `docs/tech-specs/core/ux-design.md`

**Interfaces:**

- Extend the activity source type and repository row schema to accept `lyfta`. Preserve the legacy
  `strava` enum value until explicitly removed in a future migration.
- `getActivity` returns `{ activity, laps, strengthSets }`; add a `StrengthSetDTO` and a repository
  query scoped by both `user_id` and `activity_id`. Keep the existing activity detail and coach
  tool contracts consistent with the new field.
- `importLyftaWorkout(user, normalizedWorkout)` resolves the athlete timezone through the existing
  athlete service, computes `local_date` from the parsed instant, then uses a session-bound
  Supabase client to upsert the activity and replace its strength sets. These writes are not
  transactional; a failed write leaves the checkpoint unchanged and the next retry repairs the
  imported state.
- The activity mapping is: `source = 'lyfta'`, `source_id = Lyfta id`, category/sport type
  `strength`, title to name, workout timestamp to `started_at`, athlete-local date to `local_date`,
  unavailable duration/distance/heart-rate/elevation fields null.
- Map each completed set into `strength_sets` with exercise name, per-exercise order starting at
  1, integer reps and numeric kg load; `rpe` null. The importer does not allow the caller to choose
  `user_id`, `source`, or another activity ID.

- [x] **Step 1: Add failing service and repository tests** for timezone conversion, fields mapped
      to null, exercise/set ordering, repeated IDs, imported updates preserving notes/RPE, activity
      detail read scoping, failure during set replacement and recovery on retry.
- [x] **Step 2: Extend activity DTO and repository parsing** to accept `lyfta`; add the
      `strength_sets` read repository and update all typed fixtures across training, calendar and coach
      tests. Keep source IDs out of client DTOs unless an existing use case requires them.
- [x] **Step 3: Implement the training import service** using `createDBServerClient()` and the
      existing activity and strength-set repositories. Use the athlete timezone service through the
      allowed service boundary. Do not write activities or sets from the Lyfta module.
- [x] **Step 4: Extend `getActivity`** to return `strengthSets`; render imported exercise sets as
      read-only in activity detail and include sets in the coach `getActivity` tool result. Existing
      manual activity behavior remains unchanged.
- [x] **Step 5: Verify activity detail behavior.** Imported fields and sets remain read-only.
      Preserve local notes and perceived effort; do not add manual editing paths for Lyfta-owned
      values.
- [x] **Step 6: Run `pnpm test && pnpm check && pnpm knip`.** Update manual logging, coach-chat,
      UX and Lyfta specs for the expanded activity detail contract.

### Task 5: Implement connection, manual sync and tRPC procedures

**Files:**

- Create: `src/_bff/modules/lyfta/controllers/*.controller.ts`,
  `services/lyfta-connection.service.ts`, `sync-lyfta-workouts.service.ts`,
  `lyfta.router.ts`, service and controller tests
- Modify: `src/_bff/trpc/router.ts`, `src/_bff/modules/lyfta/services/lyfta-connection.service.ts`,
  `src/_bff/lib/errors.ts`, `src/_bff/lib/error-codes.ts`

**Procedures:**

- `lyfta.getConnectionStatus` returns only `connected` and `lastSyncedAt`.
- `lyfta.connect` validates the submitted API key with `GET /me` and
  `GET /workouts?limit=1&page=1`, encrypts only after successful validation and atomically
  replaces any previous connection.
- `lyfta.syncWorkouts` requires a connection. Initial sync paginates all workouts with limit 100;
  incremental sync starts on the UTC day before `lastSyncedAt` and ends on the current UTC day.
  It imports each normalized workout sequentially through the training service and advances
  `last_synced_at` only after every page succeeds. Partial activity writes are retained and safe
  to retry.
- `lyfta.disconnect` removes only the connection row. It leaves all training history untouched.
- All are protected tRPC controllers using exhaustive tagged error mapping. No controller returns
  the API key, encrypted payload, raw response or database error details.

- [x] **Step 1: Write service tests** for connect validation, valid empty workout history,
      invalid replacement preserving old credentials, full and incremental pagination, one-day
      overlap, created/updated counts, API 401 and 429, malformed page, later-page failure, database
      failure, checkpoint advancement only on complete success, retry idempotency and disconnect
      preserving imported rows.
- [x] **Step 2: Implement connect/status/disconnect services** through the connection service and
      service-role repository. Keep the existing connection until the candidate key is confirmed and
      encrypted.
- [x] **Step 3: Implement sync orchestration.** Sequentially fetch pages, normalize before writes,
      import through training, and update the checkpoint only after full completion. Return aggregate
      counts and timestamp only.
- [x] **Step 4: Add protected controllers and router**, map validation to `BAD_REQUEST`, missing
      connection to a stable client error, invalid credentials/rate limits to actionable fixed errors,
      and internal API/database failures to generic safe messages. Compose `LYFTA_ROUTER` in
      `appRouter`.
- [x] **Step 5: Test procedures through `appRouter.createCaller`** with fake services.
      Run `pnpm test && pnpm check && pnpm knip`.

### Task 6: Add the Settings tab and client states

**Files:**

- Create: `src/modules/settings/lyfta-tab.tsx`,
  `src/modules/settings/use-lyfta-connection.ts` and tests
- Modify: `src/modules/settings/settings-tabs.tsx`,
  `settings-view.tsx`, `settings-tabs.test.tsx`, `docs/tech-specs/core/ux-design.md`

**Interface and behavior:**

- Add a third tab, `Lyfta`, and keep all tab panels mounted as the existing tabs do.
- Disconnected state has a password input and `Connect Lyfta`. Connected state shows last sync,
  `Sync workouts`, `Replace key` and a confirmed `Disconnect`.
- Clear the password input on successful connect. Never hydrate it from the server or keep it in
  browser storage, query cache, URL or logs.
- Disable duplicate submissions while connecting/syncing. Success shows created and updated
  counts; errors distinguish invalid credentials, rate limit, connection/network, and generic
  server failures using safe fixed UI copy.
- Sync success invalidates `training.getCalendar` and any other activity summary queries consumed
  by the dashboard. No automatic sync on tab load.

- [x] **Step 1: Extend `SettingsTabs` tests** for the Lyfta panel, switching tabs and preserving
      mounted form state. Extend the component with a required `lyfta: ReactNode` prop.
- [x] **Step 2: Add client tests** using `data-testid` selectors for empty and successful key entry,
      invalid key feedback, sync success counts, pending sync, rate limiting, confirmed disconnect
      and clearing the key field after save. Backend tests cover safe key replacement.
- [x] **Step 3: Implement the hook and tab** with `trpcClient.lyfta.*`, existing form and toast
      patterns, semantic tokens and accessible confirmation. Wire the tab through `SettingsView`.
- [x] **Step 4: Update UX and Lyfta specs** to match the actual states and cache
      invalidations. Run `pnpm test && pnpm check && pnpm knip && pnpm fmt`.

### Task 7: Final integration and rollout checks

- [x] Run `pnpm fmt`, `pnpm check`, `pnpm knip` and `pnpm test`.
- [x] Run the PGlite suite after all migration changes and verify only migration `0010` is added;
      no object is created in `public`.
- [x] Check the full diff for secret exposure, unsafe error payloads, unscoped service-role
      queries, direct client access to the connection table, undocumented contracts and em-dashes.
- [x] Update `docs/tech-specs/README.md` to link this plan beside the Lyfta spec and make sure the
      suggested build order does not imply a background job.
- [ ] Provide the human rollout step: apply `0010_lyfta.sql` through the Supabase SQL editor using
      the standard `db/README.md` checklist; verify grants, RLS, and
      unchanged `public` objects. Configure `NEXT_LYFTA_ENCRYPTION_KEY` in the deployment environment
      before users connect an account.
