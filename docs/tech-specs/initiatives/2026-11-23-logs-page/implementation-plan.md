# Logs Page and Persistent Logs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist every server error and the sync info events in the shared `public.logs` table (new `project` column) and add a `/logs` page in the Soft Studio design to read them.

**Architecture:** The existing `Logger` also inserts a row (service-role client on the `public` schema, `project = 'roxcoach'`); an awaitable `persistLog` serves Trigger.dev tasks. New capture points: the sync tasks, the sync start and finish services, and Next's `onRequestError`. A new `logs` module exposes `logs.getAll`; the page ports the personal-wallet explorer (filters, histogram, table, detail) with this app's components.

**Tech Stack:** Next.js (read `node_modules/next/dist/docs` before touching `instrumentation`), tRPC, Effect v4, Supabase, nuqs, recharts, vite-plus tests.

**Spec:** `docs/tech-specs/initiatives/2026-11-23-logs-page/tech-spec.md`. Behavioral reference for the UI and helpers: `/Users/miguel/Desktop/work/personal-wallet/src/modules/logs/*` and `/Users/miguel/Desktop/work/personal-wallet/src/_bff/modules/logs/*` (read only; restyle, do not copy imports or tokens).

## Global Constraints

- English everywhere, no em-dashes anywhere; `@/` imports only; types at the top of the file; named `type Props`; semantic tokens only; no narrating or JSX comments; `cn()` for classes.
- `public.logs` is the only `public` table allowed, reached only with the service-role client on `db: { schema: 'public' }`, by the logger and the logs repository only.
- Persisted rows: `project: 'roxcoach'`; level `log` is stored as `debug`; rows are written only when `NODE_ENV === 'production'` (added to `src/env/server.ts`).
- Redaction: persisted `metadata` and `error` go through the logger's existing serializer; keys containing `password`, `token`, `apikey`, `secret`, `authorization`, `cookie` become `[redacted]`.
- Persisting never throws and never delays a response. Tasks await `persistLog`; request code uses `Logger` (fire and forget, `after()` inside a request scope).
- Reads always filter `project = 'roxcoach'`; limit 1000 rows (`LOGS_FETCH_LIMIT`); ranges `30m`, `1h`, `24h`, `7d`, `30d`; search max 200 chars; not cached.
- Visibility: every signed-in Roxcoach user sees every Roxcoach row (null `user_id` included). This exception to "filter by `user_id`" is documented in `database.md`.
- Level tones: `error` red, `warn` amber, `info` blue, `debug` slate (`-soft` fill, `-deep` text). Dialogs and drawers only through shared `src/components/ui` components.
- Tests: `pnpm test` only; fake dependencies, no module mocks; locate by `data-testid` only. Each commit passes `pnpm fmt`, `pnpm check`, `pnpm knip`. Nothing is pushed.

## Review Focus

1. **A failing insert never breaks the caller:** a rejecting or throwing insert, and a disabled gate, leave `Logger` and `persistLog` silent. Pinned in Task 2.
2. **Secrets in persisted rows:** metadata `{ apiKey }` and an error carrying `token` are stored as `[redacted]`. Pinned in Task 2.
3. **Search injection:** a search containing `%`, `_`, `,`, `"` and `)` matches literally and cannot add filters. Pinned in Task 5.
4. **Another app's rows:** the query always carries `project = 'roxcoach'`. Pinned in Task 5.
5. **Truncation and empty states:** exactly 1000 rows reports `isTruncated`, zero rows shows the empty state and a filter that matches nothing shows "clear filters". Pinned in Tasks 5 and 7.
6. **A retried or failed task logs once per attempt with the right level, and a successful sync logs exactly one info row.** Pinned in Tasks 3 and 4.

---

### Task 1: Migration for the shared logs table

**Files:**

- Create: `db/migrations/0022_shared_logs_project.sql`
- Modify: `db/tests/schema.test.ts`, `docs/tech-specs/core/database.md`
- Include in this commit: the already edited `CLAUDE.md` and `docs/tech-specs/initiatives/2026-11-23-logs-page/tech-spec.md`

**Interfaces:**

- Produces: `public.logs` with `id uuid pk default gen_random_uuid()`, `created_at timestamptz not null default now()`, `level text not null check in ('debug','info','warn','error')`, `prefix text not null`, `message text`, `metadata jsonb`, `user_id uuid references auth.users on delete set null`, `project text not null default 'wallet'`; indexes `logs_created_at_idx`, `logs_level_created_at_idx`, `logs_project_created_at_idx (project, created_at desc)`; RLS enabled, no policies.

- [ ] **Step 1: Write the failing tests** in `db/tests/schema.test.ts` (same helpers as the sync-state test there): `it('adds the project column to the shared logs table')` asserts `information_schema.columns` for `public.logs` lists `project` as `text`, not null, default containing `'wallet'`; `it('keeps the logs table without policies')` asserts `pg_policies` has no row for `public.logs`; `it('indexes logs by project and time')` asserts `logs_project_created_at_idx` exists in `pg_indexes`.
- [ ] **Step 2: Run** `pnpm test db/tests/schema.test.ts`. Expected: FAIL, table missing.
- [ ] **Step 3: Write the migration** in the begin/commit and `schema_migrations` style of `0021`: `create table if not exists public.logs (...)` with the wallet definition (so fresh databases and PGlite have it), `add column if not exists project`, the three indexes with `if not exists`, `enable row level security`.
- [ ] **Step 4: Run** `pnpm test db/tests`. Expected: PASS including `migrations.test.ts`.
- [ ] **Step 5: Update `database.md`**: `public.logs` section (shared table, `project`, service-role only, 30-day purge job of the wallet), the visibility exception, and the migration table row.
- [ ] **Step 6: Commit** `feat(db): add the project column to the shared logs table`.

### Task 2: Persisting logger

**Files:**

- Modify: `src/_bff/core/db/index.ts`, `src/_bff/lib/server-logger.ts`, `src/env/server.ts`, `.env.example`, `docs/tech-specs/core/architecture.md`
- Create: `src/_bff/lib/log-writer.ts`, `src/_bff/lib/__tests__/log-writer.test.ts`

**Interfaces:**

- Produces: `createDBPublicAdminClient()` in `core/db/index.ts` (service-role, `db: { schema: 'public' }`).
- Produces: `ServerEnv.NODE_ENV` (`z.enum(['development','test','production']).default('development')`, read from `process.env.NODE_ENV` in `runtimeEnv`).
- Produces, in `log-writer.ts`: `type LogRow = { project: 'roxcoach'; level: 'debug' | 'info' | 'warn' | 'error'; prefix: string; message: string | null; metadata: Record<string, unknown> | null; user_id: string | null }`; `buildLogRow(props: LogProps): LogRow` (pure: maps `log` to `debug`, merges the serialized `error` into `metadata.error`, `null` metadata when empty); `createLogWriter(deps: { enabled: boolean; insert: (row: LogRow) => Promise<void>; schedule: (run: () => Promise<void>) => void; reportFailure: (message: string) => void }): { log(props: LogProps): void; persist(props: LogProps): Promise<void> }`. `LogProps` is the existing `Props` of `server-logger.ts`, exported from there.
- Produces: `Logger(props): void` unchanged in signature, and `persistLog(props): Promise<void>` exported from `server-logger.ts`, both built from `createLogWriter` with the real insert (`createDBPublicAdminClient().from('logs').insert(row)`), `enabled: ServerEnv.NODE_ENV === 'production'`, `schedule` using `after()` and falling back to a direct fire-and-forget call outside a request scope.

- [ ] **Step 1: Write the failing tests** for `createLogWriter` with a fake `insert` and `schedule`: `log` with `enabled: true` schedules one insert of the row built by `buildLogRow` with `project: 'roxcoach'`; `enabled: false` never schedules or inserts; `persist` awaits the insert; an insert that rejects makes `persist` still resolve and calls `reportFailure` with the message only; an insert that throws synchronously does the same; `buildLogRow({ level: 'log', ... })` has `level: 'debug'`; metadata `{ apiKey: 'k', safe: 1 }` and an error `{ token: 't' }` come out as `[redacted]` for both; empty metadata and no error give `metadata: null`; `userId` maps to `user_id` and absence to `null`.
- [ ] **Step 2: Run** `pnpm test src/_bff/lib`. Expected: FAIL, module missing.
- [ ] **Step 3: Implement** `log-writer.ts` (reuse the serializer from `server-logger.ts` by exporting it as `serializeLogValue`; do not duplicate it), the env variable (also in `.env.example`), `createDBPublicAdminClient`, and wire `Logger` and `persistLog` in `server-logger.ts`. Console output is unchanged.
- [ ] **Step 4: Run** `pnpm test src/_bff/lib src/_bff/core` and `pnpm check`. Expected: PASS.
- [ ] **Step 5: Update `architecture.md`** (env table row for `NODE_ENV`, a "Persistent logs" paragraph: gate, writers, redaction).
- [ ] **Step 6: Commit** `feat(logs): persist logger output in the shared logs table`.

### Task 3: Capture task failures and request errors

**Files:**

- Modify: `src/_bff/trigger/run-sync-task.ts`, `src/_bff/trigger/__tests__/run-sync-task.test.ts`, `src/_bff/modules/lyfta/tasks/sync-lyfta-workouts.task.ts`, `src/_bff/modules/zepp/tasks/sync-zepp-activities.task.ts`
- Create: `src/instrumentation.ts`, `src/__tests__/instrumentation.test.ts`

**Interfaces:**

- Consumes: Task 2 `persistLog`, `Logger`, `LogProps`.
- Produces: `runSyncTask` and `recordFailedSyncTask` take a new dependency `log: (props: LogProps) => Promise<void>` (default `persistLog`) and a `prefix: 'lyftaSync' | 'zeppSync'`.
- Produces: `onRequestError(error: unknown, request: { method: string; path: string }, context: { routePath: string; routeType: string }): void` in `src/instrumentation.ts`, calling `Logger({ level: 'error', prefix: 'request', message: `${request.method} ${request.path}`, error, metadata: { routePath, routeType } })`.

- [ ] **Step 1: Write the failing tests**: in `run-sync-task.test.ts`, with a fake `log`: a permanent error logs once with `level: 'error'`, the prefix and the real tagged error before the abort; a transient error logs once with `level: 'warn'` before the retryable throw; success logs nothing (the finish service logs it, Task 4); `recordFailedSyncTask` logs one `level: 'error'` row with message `Sync failed after all attempts`; a rejecting `log` never changes what `runSyncTask` throws or returns. For `onRequestError`: a fake logger receives one error row with the method, path and route metadata, and the function never throws on a hostile `error` value (a throwing getter).
- [ ] **Step 2: Run** `pnpm test src/_bff/trigger src/__tests__`. Expected: FAIL.
- [ ] **Step 3: Implement** the log calls inside `runSyncTask` and `recordFailedSyncTask` (awaited, errors swallowed), pass `prefix` from both task files, and create `src/instrumentation.ts`. Read the Next.js instrumentation docs under `node_modules/next/dist/docs` first and import the logger only for the Node.js runtime. Check that a tRPC procedure error does not reach `onRequestError` (the route handler returns it); if it does, skip errors the `runEffect` boundary already logged.
- [ ] **Step 4: Run** `pnpm test src/_bff src/__tests__` and `pnpm check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(logs): log sync task failures and request errors`.

### Task 4: Log the sync info events

**Files:**

- Modify: `src/_bff/modules/lyfta/services/start-lyfta-sync.service.ts`, `src/_bff/modules/zepp/services/start-zepp-sync.service.ts`, `src/_bff/modules/lyfta/services/finish-lyfta-sync.service.ts`, `src/_bff/modules/zepp/services/finish-zepp-sync.service.ts` and their tests

**Interfaces:**

- Consumes: Task 2 `Logger`, `persistLog`.
- Produces: the start services and finish services take a `log` dependency (`Logger` for start, `persistLog` for finish, both defaults) and write: start, after the run ID is stored (or the store failed and was ignored), `{ level: 'info', prefix: 'lyftaSync' | 'zeppSync', message: 'Sync started', userId, metadata: { runId } }` (`runId` omitted when unknown); finish with a `succeeded` outcome, awaited, `{ level: 'info', prefix, message: 'Sync succeeded', userId, metadata: { ...result counts, durationMs } }` where `durationMs = now - startedAt` and the counts are exactly the stored result (`created`, `updated`, `hasMore` for Lyfta; `imported`, `skipped`, `updated`, `remaining` for Zepp). A `failed` outcome writes nothing here (the error is logged by the capture point that produced it).

- [ ] **Step 1: Write the failing tests** with fake `log`s: a started sync logs exactly one `Sync started` row with the run ID; a lease refusal or a missing connection logs no start row; a succeeded finish logs exactly one `Sync succeeded` row with the counts and a `durationMs` computed from the fake clock; a failed finish logs none; a rejecting `log` never fails the start or the finish.
- [ ] **Step 2: Run** `pnpm test src/_bff/modules/lyfta src/_bff/modules/zepp`. Expected: FAIL.
- [ ] **Step 3: Implement** the four changes; logging errors are swallowed, never failing the effect.
- [ ] **Step 4: Run** the same command and `pnpm check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(logs): log sync started and succeeded events`.

### Task 5: Logs backend module

**Files:**

- Create: `src/_bff/core/constants/logs.constants.ts`, `src/_bff/modules/logs/logs.router.ts`, `controllers/get-logs.controller.ts`, `services/get-logs.service.ts`, `repositories/logs.repository.ts`, `helpers/log-search-filter.helper.ts`, tests under each `__tests__/`, `docs/tech-specs/core/logs.md`
- Modify: `src/_bff/trpc/router.ts`, `src/_bff/lib/errors.ts`, `src/_bff/lib/error-codes.ts`, `docs/tech-specs/README.md`

**Interfaces:**

- Produces, in `core/constants/logs.constants.ts` (client-importable): `LOG_RANGES = ['30m','1h','24h','7d','30d'] as const`, `type LogRange`, `DEFAULT_LOG_RANGE = '1h'`, `LOG_RANGE_MS: Record<LogRange, number>`, `LOG_RANGE_LABEL: Record<LogRange, string>` ("Last 30 minutes", "Last hour", "Last 24 hours", "Last 7 days", "Last 30 days"), `LOGS_FETCH_LIMIT = 1000`, `LOG_LEVELS = ['debug','info','warn','error'] as const`, `type LogEntry = { id: string; created_at: string; level: LogLevel; prefix: string; message: string | null; metadata: Record<string, unknown> | null; user_id: string | null }`.
- Produces: `buildLogSearchFilter(search: string): string` returning `message.ilike."<pattern>",prefix.ilike."<pattern>"` with `\`, `%`, `_` escaped in the pattern and `"` and `\` escaped inside the quotes.
- Produces: `selectLogs(supabase, { since, search }): query` filtering `project = 'roxcoach'`, `created_at >= since`, newest first, limit `LOGS_FETCH_LIMIT`, `.or(buildLogSearchFilter(search))` when searching.
- Produces: `getLogs(input: { range: LogRange; search?: string }, dependencies?): Effect<{ logs: LogEntry[]; isTruncated: boolean }, LogsClientError | LogsQueryError>`; `isTruncated` is `logs.length >= LOGS_FETCH_LIMIT`. Errors `LogsClientError`, `LogsQueryError` with codes `LOGS_CLIENT = 'logs001'`, `LOGS_QUERY = 'logs002'`. `logs.getAll` protected query with zod input `{ range: z.enum(LOG_RANGES), search: z.string().trim().max(200).optional() }`, exhaustive `Match`, both errors `INTERNAL_SERVER_ERROR`.

- [ ] **Step 1: Write the failing tests**: helper: `a%b_c,d"e)f` is escaped so no extra filter can be injected (assert the exact output string); repository with the fake client in `src/_bff/lib/fake-admin-db.ts`: records `eq('project','roxcoach')`, `gte('created_at', since)`, descending order, the limit, and the `or` only when a search is given; service: `since = now - LOG_RANGE_MS[range]` with an injected clock, 999 rows give `isTruncated: false` and 1000 give `true`, a returned DB error fails with `LogsQueryError` carrying `LOGS_QUERY`, a client creation failure fails with `LogsClientError`; controller input rejects a range outside the list and a 201 char search.
- [ ] **Step 2: Run** `pnpm test src/_bff/modules/logs src/_bff/core`. Expected: FAIL.
- [ ] **Step 3: Implement** the files following the lyfta/zepp module layout (`createDBPublicAdminClient`, `Effect.fn`, check both the `tryPromise` catch and the returned `error`), register `logs: LOGS_ROUTER` in `src/_bff/trpc/router.ts`. The repository intentionally has no `userId` parameter (documented exception).
- [ ] **Step 4: Run** `pnpm test src/_bff` and `pnpm check`. Expected: PASS.
- [ ] **Step 5: Write `docs/tech-specs/core/logs.md`** (table, logger, capture points, API, page) and add it to the README module index.
- [ ] **Step 6: Commit** `feat(logs): add the logs query module`.

### Task 6: Explorer state and helpers

**Files:**

- Create: `src/modules/logs/logs.utils.ts`, `src/modules/logs/use-logs-url-state.ts`, `src/modules/logs/use-logs-explorer.ts`, tests under `src/modules/logs/__tests__/`

**Interfaces:**

- Consumes: Task 5 constants and `LogEntry`.
- Produces: `buildFacets(logs: LogEntry[], key: 'level' | 'prefix'): { value: string; count: number }[]` (count desc, then value); `filterLogs(logs, { levels: LogLevel[]; sources: string[] }): LogEntry[]` (empty selection means no filter); `buildHistogram(logs: LogEntry[], range: LogRange, now: number): { start: number; debug: number; info: number; warn: number; error: number }[]` with exactly 30 buckets of `LOG_RANGE_MS[range] / 30` ending at `now`, rows outside the window ignored; `formatLogTime(iso: string, range: LogRange): string` (time only up to `24h`, date and time beyond); `useLogsUrlState(): { range: LogRange; search: string; setRange(range): void; setSearch(search: string): void }` with nuqs, `history: 'replace'`, defaults `1h` and empty; `useLogsExplorer({ logs, range, fetchedAt })` returning `{ levels, sources, filteredLogs, levelFacets, sourceFacets, histogram, selectedLog, hasFilters, toggleLevel, toggleSource, clearFilters, selectLog, closeDetails }`. Follow the wallet's `logs.helpers.ts` and `use-logs-explorer.ts`.

- [ ] **Step 1: Write the failing tests**: facets ordering and counts; `filterLogs` with levels only, sources only, both, and none; `buildHistogram` gives 30 buckets, puts a row at `now - 1ms` in the last bucket and one older than the range in none, and counts by level; `formatLogTime` for `1h` and `7d`; `useLogsExplorer` (renderHook): toggling a level filters, `clearFilters` resets, `selectLog` and `closeDetails` set and clear the selection.
- [ ] **Step 2: Run** `pnpm test src/modules/logs`. Expected: FAIL.
- [ ] **Step 3: Implement** the three files.
- [ ] **Step 4: Run** `pnpm test src/modules/logs` and `pnpm check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(logs): add the logs explorer state and helpers`.

### Task 7: The `/logs` page

**Files:**

- Create: `src/app/(app)/logs/page.tsx`, `src/modules/logs/logs-explorer.tsx`, `logs-toolbar.tsx`, `logs-filters.tsx`, `logs-histogram.tsx`, `logs-table.tsx`, `log-details.tsx`, `src/components/ui/detail-drawer.tsx`, tests under `__tests__/`
- Modify: `src/components/app-shell.tsx` (and its test), `src/modules/settings` (the link), `docs/tech-specs/core/ux-design.md`, `docs/tech-specs/core/logs.md`

**Interfaces:**

- Consumes: Tasks 5 and 6.
- Produces: `DetailDrawer({ open, onOpenChange, title, description, testId, children })` in `src/components/ui`, a read-only sibling of `DrawerFormLayout` built on the shared drawer (a bottom drawer on phone, a side panel on desktop); `LogsExplorer({ logs, isTruncated, range, fetchedAt })`; the page reads `searchParams` with the nuqs server cache (range, search), calls `caller.logs.getAll({ range, search })` and renders the explorer. Test ids: `logs-explorer`, `logs-range`, `logs-search`, `logs-histogram`, `logs-filter-level-<level>`, `logs-filter-source-<prefix>`, `logs-clear-filters`, `logs-row-<id>`, `logs-details`, `logs-truncated`, `logs-empty`, `nav-logs`, `settings-logs-link`.
- UI: toolbar (range select with `LOG_RANGE_LABEL`, search input), histogram card (recharts stacked bars, level tones), level and source facet pills (mobile: inside `PopoverDrawer`), table of time, level badge, source and message (one list row per entry on phone), details with message, level, source, user, time and `metadata` as formatted JSON, banner when `isTruncated`, empty states ("No logs in this time range" and "No logs match these filters" with a clear button). Single-layer `bg-card` cards with `shadow-soft`, pill controls, level tones per Global Constraints.
- Navigation: `Logs` (`IconListDetails`) in the desktop sidebar after Settings only (a `SECONDARY_NAV_ITEMS` list; the phone bottom bar keeps its four items), and a "Logs" link at the bottom of Settings.

- [ ] **Step 1: Write the failing tests** (test ids only, fake data through props): the explorer shows the rows; clicking `logs-filter-level-error` hides non-error rows and `logs-clear-filters` restores them; a click on `logs-row-<id>` opens `logs-details` with the message and the formatted metadata and secrets already redacted in the data are shown as they come; `isTruncated` shows `logs-truncated`; zero logs shows `logs-empty` with the wider-range text; logs that match no filter show the clear action; `DetailDrawer` renders its children when open; the app shell shows `nav-logs` on the desktop list and not in the phone bar; Settings shows `settings-logs-link` pointing to `/logs`.
- [ ] **Step 2: Run** `pnpm test src/modules/logs src/components src/modules/settings`. Expected: FAIL.
- [ ] **Step 3: Implement** the components and the page, porting the wallet's structure and behavior with this app's components; every changed or new piece uses semantic tokens.
- [ ] **Step 4: Run** `pnpm test`, `pnpm check`, `pnpm knip`. Expected: PASS (a `db/tests` timeout under load passes when run alone).
- [ ] **Step 5: Update `ux-design.md`** (logs screen, tones, navigation) and `logs.md` (UI section).
- [ ] **Step 6: Commit** `feat(logs): add the logs page`.

### Task 8: Verification

- [ ] **Step 1:** With the user's go-ahead to run servers, start `pnpm dev` and `pnpm trigger:dev`, open `/logs`, check the empty state in development (nothing persists outside production), and check mobile and desktop layouts and the detail view.
- [ ] **Step 2:** State what could not be verified: rows actually written in production, whether deployed Trigger.dev workers run with `NODE_ENV=production` (if not, switch the gate to an explicit flag as the spec says), and the migration against the real database.
