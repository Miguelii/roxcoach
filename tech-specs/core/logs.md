# Logs

Server errors and the sync info events are persisted in the shared `public.logs` table and read on
the `/logs` page. The decision and the reasoning are in
[2026-11-23-logs-page-design.md](../initiatives/2026-11-23-logs-page/tech-spec.md); the table is described in
[database.md](database.md) and the logger in [architecture.md](architecture.md).

## What is logged

- **Errors:** every `Logger({ level: 'error' })` call, including the `runEffect` boundary, the
  failures of the sync jobs run by the sync engine worker in `apps/sync-engine` (one `warn` row per retried attempt, one `error` row for a
  permanent failure or a timeout, or one `error` row when every attempt failed or the job stalled for good) and the errors Next reports through
  `onRequestError` (`apps/web/src/instrumentation.ts`, prefix `request`), except tRPC errors, which `runEffect` already logged. A row
  without a message takes the tag of its error as the message.
- **Info events** (prefix `lyftaSync` or `zeppSync`): `Sync started` when the start service
  enqueues the job (metadata `runId`, the BullMQ job id) and `Sync succeeded` when the job finishes (the stored
  result counts and `durationMs`).
- Rows are written when `NODE_ENV === 'production'`, or when `NEXT_LOGS_PERSIST=true` (set it in
  the root `.env` to log the runs of a local sync engine worker); `NEXT_LOGS_PERSIST=false` stops them in
  production. Every row carries `project: 'roxcoach'`
  and, when known, the athlete's `user_id`. Secrets are redacted by the logger's serializer.

## API

`logs.getAll` (admin query: `adminProcedure`, see [auth-security.md](auth-security.md#admin-flag)). Input `{ range: '30m' | '1h' | '24h' | '7d' | '30d', search?:
string (trimmed, max 200) }`. Output `{ logs: LogEntry[], isTruncated: boolean }`: the 1000 most
recent Roxcoach rows since the start of the range, newest first, filtered by `message` or `prefix`
containing the search (wildcards escaped, value quoted). `isTruncated` is true when the limit was
reached. Each row also carries `display_name`, read in one extra query from `athlete_profiles` for the distinct `user_id`s of the page (null without a profile; a failed read leaves the names empty, never the logs). Not cached. An admin sees every Roxcoach row, including rows without a `user_id`; a signed-in
athlete without the admin flag gets `FORBIDDEN`. Errors: `LogsClientError` (`logs001`) and `LogsQueryError` (`logs002`), both
`INTERNAL_SERVER_ERROR`.

## Page

`/logs` is admin only. The proxy sends a signed-out user to `/login` and a user with access but
without the admin flag to `/dashboard` (`ADMIN_PATHS`); `logs.getAll` refuses them again with the
live user. `/logs` is a server page: it reads `range` and `search` from the URL (nuqs), calls `logs.getAll`
with the server caller and renders `LogsExplorer` with the rows, `isTruncated` and the fetch time
(the end of the histogram window). Level and source filters and the selected row are client state
over the fetched rows. Details and design: [ux-design.md](ux-design.md#logs). The link to `/logs` is
a sidebar item on desktop only, shown only to admins (the layout reads `isAdmin` from
`getCachedClaims()`), with no phone entry point.

Under the title, `SyncEngineLinks` shows two external links built from `SYNC_API_URL` (the `sync-api-client`
preset), trailing slash dropped: "BullMQ Dashboard:" to `<SYNC_API_URL>/admin/queues` and "API docs:" to
`<SYNC_API_URL>/docs`. Both pages sit behind the sync engine's Basic auth. Without `SYNC_API_URL` the line is not
rendered. Only admins reach `/logs`, so the sync engine URL is not shown to other athletes.
