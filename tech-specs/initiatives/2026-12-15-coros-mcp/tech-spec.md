# COROS MCP integration

## Intent

Allow an athlete to connect their COROS account to Roxcoach and import completed activities into
their existing training history. Use COROS's self-service MCP OAuth integration so the project does
not depend on approval for Partner API access.

The provider client, credential handling, activity import and background task live in
`packages/bff`. The web app provides the OAuth entry point, callback route and integration UI.
Trigger.dev runs user-started sync jobs. `apps/sync-engine` is not part of this initiative.

## Goals

- Connect one athlete's COROS account through the official OAuth 2.0 authorization-code flow.
- Store refreshable OAuth credentials encrypted and scoped to the Roxcoach user who completed
  authorization.
- Start sync only when the athlete requests it, and perform the work asynchronously on Trigger.dev.
- Read completed COROS activities through the official MCP endpoint and retrieve their FIT files.
- Parse and persist activities through the existing training domain, preserving the existing FIT
  parser, calendar, activity detail and progress behavior.
- Make imports idempotent, safe to retry, resumable under COROS's file-download quota, and isolated
  per athlete.
- Show connection, sync, disconnect and clear-imported-activities actions alongside the existing
  integrations.

## Non-goals

- The COROS Partner API, partner application, multi-user partner credentials, webhooks or automatic
  synchronization.
- Any code, queue, API or worker in `apps/sync-engine`.
- Reading sleep, HRV, health, recovery, fitness or profile data.
- Writing training plans or workouts to COROS, despite those capabilities being available through
  MCP.
- Importing COROS workouts into Lyfta or Zepp, or changing the existing provider integrations.
- Syncing on page load or on a schedule.

## Approaches

### Official COROS MCP with per-athlete OAuth and Trigger.dev (selected)

Use the public MCP endpoint and its OAuth discovery metadata. The athlete authorizes their own
COROS data; Roxcoach stores that user's tokens and requests activity records and FIT files through
MCP. A protected BFF mutation starts a Trigger.dev task, which imports files through the training
service.

This matches COROS's published self-service path, the requested BFF/Trigger.dev boundary and
Roxcoach's existing provider and activity-import patterns. The MCP is free, but its FIT download
quota and lack of webhooks mean sync remains manual and may span multiple runs.

### COROS Partner API (rejected for this initiative)

The Partner API offers webhooks, two-way sync and a higher rate limit, but requires an established
platform, a registered company and an application review. Those capabilities are not required for
the first read-only activity import.

### Unofficial COROS endpoints or user-supplied exports (rejected)

Private endpoints are not a supported product contract. Requiring athletes to export and upload
files would not provide the requested connected integration or repeatable manual sync.

## COROS MCP contract

Use the official MCP resource `https://mcp.coros.com/mcp`. COROS documents OAuth 2.0 and requires
each user to authorize their own data. The endpoint redirects to a regional service. Discover the
protected-resource and authorization-server metadata rather than hardcoding the current European
host or OAuth endpoint.

At design time, the discovered authorization-server metadata advertises:

- Authorization-code and refresh-token grants.
- PKCE with `S256`.
- A dynamic client registration endpoint.
- `mcp.tools` and `offline_access` scopes, with `openid` also advertised.
- COROS FIT file tools, including `downloadActivityFitFiles` and
  `queryActivityFitFileDownloadUrls`.

The current COROS support article says access tokens last 30 days and refresh tokens last 180 days.
Successful refreshes rotate the refresh token.

### Verified on 2026-12-16 from public sources

Read from the live metadata, the official tool guide and FAQ, and the login script COROS publishes in
its repository (`skill/coros_mcp_login_gateway`). No account was used.

- **Public client.** The official script registers with `token_endpoint_auth_method: none`, gets only a
  `client_id`, and sends no client certificate or secret. `tls_client_certificate_bound_access_tokens`
  is advertised, but the official client does not use it.
- **Scopes.** The official client asks for `openid offline_access mcp.tools` and sends the MCP URL as
  the OAuth `resource`.
- **Regions are separate issuers.** `mcpeu`, `mcpus` and `mcpcn` each have their own issuer,
  registration endpoint and token endpoint. The gateway metadata answers directly with one of them (no
  HTTP redirect), before any athlete is known. The official client pins login, refresh and MCP calls to
  that issuer. Discovery made by our server may therefore pick the region of the server, not of the
  athlete.
- **Activity list is text.** The documented `querySportRecords` response is formatted text, not JSON.
  The documented example shows the sport code and the date, but neither the `labelId` nor the start time
  that the guide says are returned. `limit` defaults to 20 and no maximum or ordering is documented.
- **FIT download.** One `labelId` needs its `sportType`. A range call returns 5 files by default and 10
  at most. Direct files and download links share the same quota.
- **Quota window.** The FAQ describes a fixed 24-hour window of 50 files. The rolling limit of this spec
  is stricter, so it never exceeds it.
- **Activity in progress.** The FIT tool answers with a text message instead of a file. It is not a
  malformed FIT: the sync leaves the activity for a later run and does not move the checkpoint past it.

### Verified on 2026-12-16 with a real, empty account

`tools/coros-mcp-probe.ts` ran on a developer machine against a COROS account without activities.

- **OAuth works as planned.** Registration with a local HTTP callback, login, code exchange, refresh with
  rotation, MCP calls and revocation all work without a client certificate or secret. `expires_in` is
  2591999 seconds (30 days). The MCP protocol version is `2025-06-18`.
- **Empty list.** `querySportRecords` answers the JSON string
  `"No sport records found from 2025-12-21 to 2026-12-16."`, also with `limit: 500`.
- **Activity list description.** The live tool description says each record has its date, sport type,
  location, time, distance or sets, pace, `labelId` and `sportType`, and `startTimestamp` /
  `endTimestamp` "when available". The text that carries them was not seen.
- **FIT tools refused.** Both FIT calls answered `isError: true` with a message about "tool call
  anomalies". The empty account does not explain it: see the next section.

### Read from public projects on 2026-12-16 (not verified by us)

Third-party code and issues, not official documentation and not our own answers:
[openathlete](https://github.com/openathleteorg/openathlete/blob/HEAD/apps/api/src/modules/providers-sync/mapping/coros-text.parser.ts),
[isostride](https://github.com/isostride/isostride/blob/HEAD/packages/core/coros/text.ts) (it says it matches the
text of 2026-11-24), and COROS MCP issues [5](https://github.com/coroslab/COROS-MCP/issues/5),
[8](https://github.com/coroslab/COROS-MCP/issues/8) and [32](https://github.com/coroslab/COROS-MCP/issues/32).

- **List.** A header with `(N records)`, then numbered records: a title line that ends in the local date, a
  `LabelId: <digits> | SportType: <code>` line, and `startTimestamp=` / `endTimestamp=` in seconds when
  available. It can arrive as a quoted JSON string. The id has about 18 digits, so it stays text.
- **FIT.** `queryActivityFitFileDownloadUrls` with `labelId` and `sportType` answers a text with an HTTPS
  link, for example on `s3eu.coros.com`. Links share the quota of 50 files in 24 hours.
- **Refusals.** Issue 5 is open since September: other apps list activities but have their FIT calls refused
  with "tool call anomalies", sometimes as a normal answer without the error mark. No fix is known. The sync
  reports it as `CorosToolRefusedError` and never tries to work around it.
- **Activity in progress.** Issue 32: an activity still being recorded can be listed like a finished one, and
  its FIT can download cut. The records were seen finishing 6 to 76 minutes after their `endTimestamp`.

### What waits for a real activity

The feasibility gate changed: the OAuth part passed, and the list reader and the FIT download are built from
the formats above, tested only with samples reconstructed from those parsers. They fail instead of guessing:
`readSportRecords` needs the announced count, the date and the identifiers of every record, and
`downloadCorosFit` needs a COROS HTTPS link, at most 10 MB and the `.FIT` signature, with no redirect. One
real run must still confirm the text, the limit, the ordering, and **whether COROS lets us download FIT files
at all**. If it refuses them, this initiative cannot import activities. Importing only a summary is not
decided and not built.

Until then COROS is switched off by the boolean Vercel flag `NEXT_COROS_ENABLED`. Unless it serves `true`, the status
answers `available: false` (no tab, no Sync row), and the OAuth routes and the sync refuse to run.

### Decisions taken while building

- **No MCP SDK.** The client is a small `fetch` over the streamable HTTP endpoint, so every redirect and
  host is validated by our code.
- **Quota in its own table.** `coros_fit_quotas` is apart from the connection, so disconnecting and
  connecting again does not reset the count.
- **Oldest first**, confirmed by the product owner on 2026-12-16. Without a start time in the list, a
  duplicate from another source is only found after its download, so newest first could spend the daily
  quota on the same duplicates and never advance. The cost is that recent workouts of a long history take
  days to appear.
- **List limit 20.** It is the documented default. A range that returns 20 records is split; a single day
  that still returns 20 fails instead of skipping records.
- **Recent activities wait two hours.** An imported activity is never downloaded again, so a cut FIT would
  stay cut. An activity is left for a later sync until two hours after its `endTimestamp`, or, without one,
  until two hours after its day ended. It spends no quota. A recording that stays open for longer after its
  `endTimestamp` can still be imported cut. The status line of `getActivityDetail` was not used: it would add
  one more call for each activity on another unverified format.
- **Full page.** A list with 20 records may announce more: its range is split. Any other difference between
  the announced and the read count fails the sync.
- **Logs.** Every failure of a sync is logged as an error by the job runner, with its code and a fixed reason
  (unreadable list, count mismatch with both counts, invalid link host). The sync adds an error for each
  unreadable FIT, and warnings with counts for the quota, the COROS refusal and the activities in progress.
- **The answer is logged when it cannot be used.** Decided by the product owner on 2026-12-16, so that the
  readers can be fixed from the logs table. A warning "COROS answer that could not be used" (prefix
  `corosSync`) holds `step`, the HTTP status when relevant and, in `received`, exactly what COROS sent: the tool
  text, the body of a failed MCP or file request (up to 256 KB), or the first 1 KB of a file that is not a FIT
  (base64 when binary). It can hold personal data, such as activity names and dates, and download links.
  Answers that are used, files with a FIT signature, OAuth answers and tokens are never logged. An expired
  token (401) has nothing worth keeping.
- **Malformed FIT.** The other activities are imported, then the sync fails with `CorosInvalidFitError` and
  the checkpoint stays on the malformed one. It is downloaded again, at the cost of quota, in every sync.
- **Reconnecting** resets the checkpoint. Known activities are skipped before their download.
- **Disconnecting** deletes the credentials first, then revokes them at COROS on a best-effort basis.

Official references:

- [Build on COROS MCP](https://support.coros.com/hc/en-us/articles/53181619102996-Build-on-COROS-MCP)
- [COROS MCP repository](https://github.com/coroslab/COROS-MCP)
- [COROS MCP setup guide](https://github.com/coroslab/COROS-MCP/blob/main/docs/en/getting-started.md)
- [COROS MCP tool guide](https://github.com/coroslab/COROS-MCP/blob/main/docs/en/tools.md)
- [COROS Partner API access](https://support.coros.com/hc/en-us/articles/53181766856724-Partner-API-Access)

## User experience

Add COROS to the existing Integrations settings tab and its status indicators. The card has:

- **Not connected:** a `Connect COROS` action that starts OAuth and returns to Integrations after
  authorization.
- **Connected:** connection status, last successful sync, imported activity count, `Sync activities`,
  `Disconnect` and `Clear activities`.
- **Sync running:** a disabled action and the existing integration sync progress behavior.
- **Partial sync:** imported counts and a clear notice that more activities remain because the
  download quota or the task's work limit was reached.
- **Authorization expired or revoked:** a recoverable disconnected state with a `Reconnect COROS`
  action.

The Dashboard and Calendar shared Sync action also lists COROS when it is connected. Like Lyfta and Zepp,
an unconnected account has no row; with nothing connected the list links to Integrations.

The callback route returns to the Integrations tab with a non-sensitive success or failure result.
Errors are shown through the existing toast conventions, not inline error blocks.

All UI copy is English. No COROS credential or provider response is sent to browser storage,
analytics or error payloads, and no credential to the logs.

## OAuth and credential handling

- Register a public OAuth client (no secret) at the registration endpoint of the discovered regional
  issuer when an athlete starts a connection, with the exact callback of the running environment.
  Store the issuer and the `client_id` with the pending state and then with the connection, and use
  them for every later refresh and MCP call. A client ID of one region is not valid in another, so it
  is not an environment variable.
- Start authorization only for a protected Roxcoach user. Use `authorization_code` with PKCE
  `S256`, an unpredictable single-use state, and the least scopes that support MCP reads and token
  refresh. Request `openid` only if COROS requires it for this flow.
- Bind the pending state and PKCE verifier to the initiating Roxcoach user, expire them quickly,
  consume them once, and reject mismatched, expired or replayed callbacks. Store the state hash and
  encrypted verifier in a short-lived, service-role-only `coros_oauth_states` table. Consume the
  matching row with an atomic user-scoped delete-and-return operation. Do not accept a user-controlled
  return URL.
- The callback validates the current Roxcoach session and OAuth state before exchanging the code.
  Persist credentials only for the user bound to that state.
- Encrypt access and refresh tokens at rest with AES-256-GCM and `NEXT_COROS_ENCRYPTION_KEY`, which, like
  the Zepp key, is read from the `NEXT_LYFTA_ENCRYPTION_KEY` variable. Persist the nonce, authentication tag and format version. The
  `coros_connections` table is service-role-only, has RLS enabled with no user policies, and stores
  no plaintext token.
- Refresh tokens server-side before they are needed for MCP calls. Persist the rotated token pair
  atomically. A revoked or expired refresh token moves the connection to a reconnect-required state.
- Redact authorization codes, state, PKCE verifiers, tokens and valid FIT contents from logs and error
  payloads. Raw COROS answers never reach error payloads or the client. They are logged only when they cannot be
  used (see "Decisions taken while building").
- Validate metadata endpoints and redirects as HTTPS COROS hosts. Do not fetch arbitrary URLs
  returned by an MCP tool. If download links are required instead of direct FIT content, validate
  their host against COROS's documented domains before fetching.

## Sync and import behavior

1. A protected `coros.syncActivities` mutation takes the per-user sync lease, then starts the
   Trigger.dev task with `{ userId, startedAt }` and an idempotency key containing the provider,
   user and start time. A failed enqueue marks that run failed; it does not fall through to the
   sync-engine.
2. The task decrypts the connection tokens, refreshes them when needed and uses an MCP client over
   the official streamable HTTP endpoint. All MCP calls are server-side.
3. Use `querySportRecords` to find completed activities in bounded date ranges. The initial import
   covers the last 360 days. Later syncs use the stored checkpoint with a one-day overlap. Work
   oldest-first so a partial run can resume without skipping an older activity.
4. Before downloading a FIT file, check whether its stable COROS activity ID is already imported
   for this user. Existing activities are not downloaded or rewritten. This saves the COROS quota
   and preserves athlete-owned notes and perceived effort.
5. Retrieve FIT content through the link of `queryActivityFitFileDownloadUrls`. Parse
   each file with the existing FIT parser. Import every completed activity returned by COROS whose
   FIT file is valid; use the parser's existing sport-to-category mapping, including `other` for
   unsupported sport names. Derive `local_date` using the athlete's saved timezone.
6. Store the activity as `source = 'coros'` and `source_id` as the stable COROS activity ID. Reuse
   the activity file storage, hash, track, heart-rate histogram, pace histogram, heart-rate series
   and laps produced by the existing import path. Provider writes go through a `training` service,
   never directly to training repositories from the COROS module.
7. An activity already present from another source within the existing duplicate window is counted
   as skipped instead of being imported twice. A unique `(user_id, source, source_id)` constraint
   remains the final idempotency guard.
8. Each successful activity import is durable independently. If a later MCP or database operation
   fails, keep earlier imports, do not advance the checkpoint past incomplete work, and allow a
   retry to continue safely.
9. COROS limits FIT retrieval to 50 files per platform user in a 24-hour window. Enforce a
   conservative per-connection rolling counter before each download, and also honor explicit
   upstream rate-limit responses because the athlete may have used COROS through another client.
   When the limit is reached, finish with a partial result and retain the current checkpoint. A
   later manual sync resumes after the quota window; do not retry quota failures in a tight loop.
10. Bound MCP tool calls and task duration using the existing Trigger.dev conventions. Validate
    MCP tool results and FIT sizes before parsing. A malformed activity is reported as a failed
    sync with a safe error code; do not silently treat an invalid file as a successful import.
11. Return aggregate counts only, such as imported, skipped and remaining. Never return FIT bytes,
    MCP tool results or credentials to tRPC clients.

The exact COROS activity-list result limit, ordering, date-range maximum and behavior when a FIT
download tool returns links instead of file content must be verified against live MCP responses
before implementation. Date windows must be subdivided as needed so a result set is not silently
truncated by the MCP tool limit.

## Persistence and ownership

- Add `coros` to `activity_source` and the shared source types.
- Add `coros_connections`, one row per user, with the issuer, client ID, encrypted OAuth tokens, token expiry, last
  successful sync, sync lease/state/result/error fields and checkpoint. The FIT-download quota is in
  `coros_fit_quotas`. Revoke `authenticated` and `anon` access; only service-role repositories may access it.
- Add `coros_oauth_states` for short-lived OAuth state hashes and encrypted PKCE verifiers. Revoke
  `authenticated` and `anon` access; consume each matching user-scoped row atomically.
- Reserve each FIT download through a service-role-only `reserve_coros_fit_download` database
  function. It atomically prunes timestamps older than 24 hours, rejects reservations at 50, and
  records each reservation before the external download request.
- Keep imported activities in the existing `activities` table with the existing user-scoped
  provider idempotency constraint.
- Deleting a COROS connection does not delete imported activities. `Clear activities` deletes only
  that user's COROS activities and their files in the `activity-files` bucket, and resets the sync
  checkpoint and result state. The existing `clearSourceActivities` deletes rows only, because Lyfta
  and Zepp store no files.
- Every repository query filters by `user_id`, and every insert sets `user_id`, including every
  service-role write.
- Generate database types with `pnpm db:types` in the same change as the migration.

## BFF and Trigger.dev boundaries

- Add a `coros` BFF module with a router, protected tRPC controllers, Effect v4 services, a
  service-role connection repository, OAuth/MCP helpers and focused tests.
- Add thin OAuth start and callback routes under the web app's `/api` route tree. They delegate to
  BFF OAuth services and do not implement provider logic themselves.
- Add a Trigger.dev task under `packages/bff/src/modules/coros/tasks/`, register the directory in
  `packages/bff/trigger.config.ts`, and deploy it using the existing Trigger.dev workflow.
- The task uses the existing Trigger.dev job runner, sync lease and status conventions. It calls
  the COROS sync service with explicit `userId` and `startedAt`.
- The web client only starts OAuth, reads status, starts sync, disconnects, clears imported
  activities and invalidates the existing training queries after sync completion. It never calls
  COROS directly.
- Do not add a COROS provider, queue or API to `apps/sync-engine`. `SYNC_PROVIDERS` is the provider
  list of the sync engine, so `coros` is not added to it. COROS calls `triggerTask` directly and ignores
  the `SYNC_BACKEND` flag.

## Errors and operational behavior

Map failures to stable COROS error codes for OAuth state/denial, token exchange/refresh, missing
connection, invalid connection data, MCP transport/protocol, COROS rate limit/quota, invalid FIT,
database operations and Trigger.dev enqueue. Controllers map them exhaustively to safe tRPC errors.
The client copy must not expose upstream response bodies.

Retry transient network, timeout, 5xx and database failures through Trigger.dev with bounded
backoff. The task sets its own `retry` (three attempts): the project default in `trigger.config.ts` is
one attempt. Treat invalid/revoked credentials, OAuth denial, invalid MCP responses and malformed FIT
files as permanent for that attempt. Never automatically start a second backend after an enqueue
timeout, because the task may already have been accepted.

## Core specs amended by implementation

- `tech-specs/core/architecture.md`: COROS module, Trigger.dev task and no sync-engine ownership.
- `tech-specs/core/database.md`: source enum, connection table, access and migration.
- `tech-specs/core/manual-upload.md`: provider FIT import and shared training import behavior.
- `tech-specs/core/ux-design.md`: COROS Integrations card and shared manual Sync action.

## Open implementation checks

These need a COROS account with at least one activity. `tools/coros-mcp-probe.ts` collects the answers.

- Confirm COROS lets us download FIT files instead of answering the "tool call anomalies" refusal.
- Confirm which region serves an account that belongs to another region, and so whether the athlete
  must choose the region before connecting.
- Confirm registration accepts the production HTTPS callback.
- Confirm the real `querySportRecords` text: `labelId`, start time, ordering and the highest `limit`.
- Confirm the FIT link, its host and size, and that the existing parser reads the file.
- Confirm an activity already imported by another source can be detected before its FIT is downloaded.
  This needs the start time in the list; with only a date, the duplicate is found after the download and
  costs quota.
- Confirm the calls work from the deployed Trigger.dev runtime when the task is first deployed.
