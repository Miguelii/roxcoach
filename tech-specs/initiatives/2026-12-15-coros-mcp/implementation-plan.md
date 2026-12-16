# Implementation plan: COROS MCP integration

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to carry out this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect a Roxcoach athlete's COROS account through the self-service MCP OAuth flow and let them manually import completed COROS activities into their existing training history.

**Architecture:** Keep provider OAuth, token storage, MCP access, sync logic and Trigger.dev task in `packages/bff`. Add thin Next.js OAuth start and callback routes for browser redirects and server-side state validation. Import FIT files through a new `training` service that reuses the existing parser and persistence patterns. Do not add any COROS code to `apps/sync-engine`.

**Tech Stack:** Next.js App Router, tRPC, Effect v4, Supabase, `@modelcontextprotocol/sdk`, Trigger.dev, existing FIT parser, pnpm and vite-plus.

**Spec:** [tech-specs/initiatives/2026-12-15-coros-mcp/tech-spec.md](./tech-spec.md)

## Global Constraints

- The OAuth part of Task 1 passed on 2026-12-16 with an empty account. Tasks 2 to 7 are built behind the `NEXT_COROS_ENABLED` Vercel flag; the activity list reader and the FIT download are built from formats found in public projects and wait for one real run (see "What waits for a real activity" in the tech spec). If COROS requires client-certificate-bound tokens that the web and Trigger.dev runtimes cannot use, stop and resolve the deployment approach before continuing.
- Discover OAuth and protected-resource metadata from the canonical `https://mcp.coros.com/mcp` resource. Validate HTTPS and COROS hosts on redirects and metadata endpoints; do not hardcode the current regional host.
- Use authorization code with PKCE `S256`, single-use state, minimal scopes, short callback expiry and exact configured redirect URIs. Never accept a return URL from the browser.
- Keep OAuth state, PKCE verifier, access token, refresh token, and FIT content out of browser storage, logs, analytics and error payloads. Raw COROS answers are logged only when they cannot be used (see the decisions in the tech spec), and never reach the browser. Store a hash of the state and an encrypted verifier in a short-lived, service-role-only OAuth state table. The callback atomically deletes and returns the matching row for the signed-in user.
- Store provider tokens encrypted with AES-256-GCM and `NEXT_COROS_ENCRYPTION_KEY`. Persist token rotation atomically and never return credentials to the web client.
- Treat all database access as multi-tenant, including service-role access. Every query filters by `user_id` and every insert sets it. COROS connection data is service-role-only.
- Add `coros` consistently to the database enum, shared source types, source filters and UI. Imported activities use the existing unique `(user_id, source, source_id)` constraint.
- Keep provider data access in the `coros` module. Cross-module imports use `training` services, never its repositories.
- Enforce a per-user rolling 24-hour download limit before each FIT download. Reserve a quota timestamp before the request so retries or worker failures cannot undercount; keep it when clearing activities.
- Import oldest-first in bounded date ranges. Subdivide ranges when the MCP result limit may truncate them. Do not advance the checkpoint over incomplete work, quota exhaustion or a failed import.
- A repeated sync must skip an already imported COROS ID without downloading or rewriting its activity. Detect near-time duplicates from other sources using the existing training duplicate-window rules.
- Use Trigger.dev only for background sync. Do not add a queue, API, worker or provider to `apps/sync-engine`.
- Update the relevant core specs and `.env.example` in the same implementation. Generate database types with `pnpm db:types` for the migration.
- Use aliases for all imports under workspace `src/`. Follow the repository's error-toast, test-ID, Effect, controller, repository and no-em-dash conventions.
- Never start a dev server. Use `pnpm test`, not a direct Vitest invocation.

## Review Focus

1. OAuth callback rejects missing, mismatched, expired, replayed or user-mismatched state, and never persists a token before validation.
2. Token refresh rotation is persisted atomically, and concurrent/retried calls cannot overwrite a newer refresh token.
3. No task downloads a 51st FIT file in any rolling 24-hour period, including after a task retry or partial failure.
4. An incomplete or truncated activity window never advances the checkpoint past unprocessed records.
5. Re-running a sync does not download or rewrite known COROS activities, and imports remain isolated by `user_id`.
6. COROS errors, logs and UI never expose authorization codes, tokens, or FIT contents. Raw answers appear only in the warning of an answer that could not be used.
7. COROS appears in Integrations and the shared Sync action, while an unconnected Sync action links to Integrations.
8. No COROS code or dependency is added to `apps/sync-engine`.

---

### Task 1: Verify COROS OAuth, MCP and FIT behavior

**Files:**

- Read: COROS official MCP support article and linked metadata/tool documentation in the tech spec.
- Create or update: focused local probe or contract fixtures only if needed to reproduce the documented protocol.
- Do not commit: OAuth credentials, tokens, FIT files containing personal data, or raw user responses.

**Interfaces:**

- Confirm dynamic client registration, exact redirect URI support, returned client credentials and required scopes.
- Confirm token issuance, refresh rotation and whether certificate-bound access tokens are mandatory.
- Confirm discovery and MCP calls work from the Next.js server and Trigger.dev network/runtime.
- Confirm `querySportRecords` date limits, maximum result count, ordering, stable IDs and truncation behavior.
- Run `tools/coros-mcp-probe.ts` with a real account. It needs the account owner to sign in.
- Confirm whether FIT download tools return embedded content or download URLs, and validate the safe retrieval path and file-size limits.

- [x] Read the live authorization-server and protected-resource metadata through the official endpoint and document the discovered issuer, supported PKCE method, registration URL, scopes and token binding requirements.
- [x] Register a non-production public OAuth client through the probe. No client secret is issued or stored.
- [ ] Complete an authorization-code flow and test a refresh-token rotation. Verify the resulting access token can call the official MCP endpoint from both target runtimes.
- [ ] Query representative activity records and download a FIT file. Verify real result shapes, limits, ordering, stable identifiers and download content without adding personal response data to the repository.
- [x] Record any confirmed contract differences in the tech spec and amend the implementation tasks before proceeding.
- [x] Stop before Task 2 if token binding, registration, callback or runtime support prevents the planned server-side flow. Ask for a decision rather than implementing a speculative workaround.

### Task 2: Add COROS source and connection persistence

**Files:**

- Create: `db/migrations/0038_coros.sql` (0035 to 0037 are taken; use the next unused migration number if the repository has advanced).
- Modify: generated `packages/bff/src/core/db/database.types.ts` via `pnpm db:types`, `packages/bff/src/core/db/tables.ts`, shared activity source types and the activity repository's source-specific insert/count/delete helpers.
- Test: database migration and generated-type tests.
- Update: `tech-specs/core/database.md`.

**Interfaces:**

- Add `coros` to `activity_source` and all shared source unions that govern activity import, counts and clear actions.
- Add `coros_connections`, one row per user, with the regional issuer, the client ID, encrypted access/refresh token fields, token expiry, `last_synced_at`, checkpoint, sync lease/status/result fields and a timestamp array for reserved FIT downloads in the last 24 hours.
- Add `coros_oauth_states` with the initiating user, issuer, client ID, state hash, encrypted PKCE verifier and expiry. Consume a state with one user-scoped atomic delete-and-return operation.
- Add a service-role-only `reserve_coros_fit_download` database function that atomically prunes expired timestamps, rejects a reservation at the 50-download rolling limit, and records the new reservation.
- Enable RLS and revoke all `authenticated` and `anon` access to both COROS tables; grant access only to `service_role`.
- Keep activity idempotency on the existing user-scoped `(user_id, source, source_id)` key. Do not add a second provider-specific activity table.

- [x] Add failing migration/type assertions for the `coros` source and both service-only COROS tables.
- [x] Add database tests for the quota reservation function at the 49/50 boundary, concurrent reservation and 24-hour expiry boundary.
- [x] Run the focused database test and confirm it fails for the missing enum/table/access rules.
- [x] Add the migration with schema-qualified objects, user ownership, constraints, indexes, RLS and explicit grants consistent with `tech-specs/core/database.md`.
- [x] Implement `reserve_coros_fit_download` with an atomic row update, explicit user ownership and execute permission limited to `service_role`.
- [x] Add `DbTables.COROS_CONNECTIONS`, regenerate database types with `pnpm db:types`, and add typed repository row mappings.
- [x] Implement service-role connection repository operations. Each operation takes `supabase` and `userId`, filters by `user_id`, and checks both Supabase error channels.
- [x] Add focused migration and repository tests, then run `pnpm test db` and `pnpm check`.
- [x] Update the database core spec to document the enum value, connection fields, access policy and migration.

### Task 3: Implement encrypted credentials and COROS OAuth/MCP client

**Files:**

- Create: `packages/bff/src/modules/coros/{types,constants,helpers,services,repositories}` files as required by the established module layout.
- Modify: `packages/bff/package.json`, `packages/env/src/provider-encryption.env.ts`, `.env.example`, and the BFF error codes and tagged errors.
- Test: focused tests alongside the new COROS helpers and services.

**Interfaces:**

- Add a validated, optional `NEXT_COROS_ENCRYPTION_KEY` environment value with the same canonical Base64 encoding rule as the provider encryption keys. Require it at the point credentials are encrypted or decrypted.
- Add direct BFF dependency on `@modelcontextprotocol/sdk` using pnpm, pinned consistently with the version established by Task 1.
- Provide injectable OAuth and MCP dependencies for unit tests. Validate MCP tool results with schemas before using them.
- Expose Effect services for discovery, authorization URL creation, code exchange, token refresh, MCP calls, connection status and disconnect. Services must not expose raw tokens to controllers.
- Use AES-256-GCM with versioned ciphertext, nonce and authentication tag. Reject malformed, tampered or unsupported ciphertext.

- [x] Write failing tests for encryption round-trip, tampering, malformed ciphertext, absent key, metadata validation, URL host validation and OAuth errors.
- [x] Run the focused tests and confirm they fail before implementation.
- [x] Reuse `encryptSecret` and `decryptSecret` from `packages/bff/src/lib/secret-crypto.ts` (already AES-256-GCM, versioned) and add the env validation. Add `NEXT_COROS_ENCRYPTION_KEY` to the correct process group in `.env.example` and architecture env documentation.
- [x] No MCP SDK was added: the client is a small `fetch` (see the decisions in the tech spec).
- [x] Implement OAuth discovery and MCP transport using the server-discovered URLs. Reject non-HTTPS or non-COROS discovery/redirect hosts and arbitrary download URLs.
- [x] Implement authorization-code exchange and refresh-token rotation with bounded timeouts, safe error conversion and injectable fetch/client dependencies.
- [x] Encrypt access and refresh tokens before persistence. Persist rotated credentials as one repository operation and return only safe connection state.
- [x] Run the focused COROS tests, `pnpm check` and `pnpm knip`.

### Task 4: Add OAuth routes and protected connection lifecycle

**Files:**

- Create: `apps/web/src/app/api/coros/oauth/start/route.ts`, `apps/web/src/app/api/coros/oauth/callback/route.ts`, and COROS connection controllers/services/router.
- Modify: `packages/bff/src/trpc/router.ts`, BFF module error mappings and web callback result handling.
- Test: route handler and controller/service tests using injected dependencies.

**Interfaces:**

- The start route authenticates with `getSession()`, creates a user-bound single-use state and PKCE verifier, stores the state hash and encrypted verifier in `coros_oauth_states`, then redirects to the discovered COROS authorization URL.
- The callback route authenticates again, atomically consumes the unexpired state row for that user, exchanges the code and stores encrypted credentials. It redirects to a fixed Integrations URL with a non-sensitive result code.
- Protected `coros.getConnectionStatus` and `coros.disconnect` controllers return safe state only. Sync enqueue and clear-activities controllers are added with their owning tasks.
- Disconnect removes credentials but does not delete imported activities. No user-controlled callback destination is accepted.

- [x] Add failing tests for unsigned-in user, OAuth denial, missing state, state mismatch, expired state, replay including concurrent callbacks, different Roxcoach user, provider error and successful callback.
- [x] Run the focused route/service tests and confirm they fail before implementation.
- [x] Implement the protected start and callback route handlers as thin adapters around BFF OAuth services. The callback accepts only the configured COROS authorization response and never a user-controlled return URL.
- [x] Ensure every callback outcome consumes any valid state at most once and returns only a fixed success/failure status to the Integrations page.
- [x] Add protected status and disconnect controllers with exhaustive safe error mappings; register the COROS router in `appRouter`.
- [x] Test that a token is never persisted before successful state validation and code exchange, and that logs and error payloads omit secrets.
- [x] Run focused tests, `pnpm check` and `pnpm knip`.

### Task 5: Implement idempotent COROS FIT import through training

**Files:**

- Create: `packages/bff/src/modules/training/services/import-coros-activity.service.ts` and necessary typed repository helpers.
- Modify: `packages/bff/src/modules/training/types`, activity storage/import helpers and `tech-specs/core/manual-upload.md`.
- Test: focused training import tests using fake Supabase/storage dependencies and validated FIT fixtures.

**Interfaces:**

- `importCorosFitActivity(userId, corosActivityId, fitContent, context)` validates file size and content, parses with the existing FIT parser and persists through training-owned operations.
- Store `source = 'coros'` and the stable COROS activity ID as `source_id`. Reuse existing file hash/storage, track, histograms, heart-rate series, laps and athlete timezone behavior.
- Skip a known COROS source ID before downloading. Skip near-time duplicates from other sources using existing duplicate-window logic.
- Each activity import is durable independently. A later failure does not roll back prior imports or advance the sync checkpoint past incomplete work.

- [x] Write failing tests for a valid supported activity, an unsupported sport mapped to `other`, malformed/oversized FIT, duplicate COROS ID, near-time cross-source duplicate and timezone-derived local date.
- [x] Run the focused training tests and confirm they fail before implementation.
- [x] Add typed COROS source lookup and insert functions to the training repository layer, keeping every query user-scoped.
- [x] Implement the training service by reusing `parseFit` and the existing import/storage helpers. Do not duplicate parser or persistence logic in the COROS module.
- [x] Verify a failed activity write does not advance the caller's checkpoint, and a repeated import does not rewrite user-edited activity data.
- [x] Update `tech-specs/core/manual-upload.md` with the shared provider FIT import behavior and run the focused tests plus `pnpm check`.

### Task 6: Build resumable COROS sync and Trigger.dev task

**Files:**

- Create: COROS sync service, task, task tests and sync result schema under `packages/bff/src/modules/coros/`.
- Modify: `packages/bff/trigger.config.ts`, sync provider/task constants, COROS controllers/router and Trigger.dev environment documentation.
- Test: sync service and task tests with fake MCP, repository, clock, and training service dependencies. No live Redis or Trigger.dev process.

**Interfaces:**

- A protected `coros.syncActivities` mutation takes the per-user lease and starts a Trigger.dev task with `{ userId, startedAt }` and an idempotency key.
- The task refreshes tokens when needed, reads `querySportRecords` in bounded windows oldest-first, skips imported IDs before downloads, reserves quota before each download, and calls the training import service.
- Initial coverage is the prior 360 days; later runs use the stored checkpoint with a one-day overlap. A range that may be truncated is subdivided until complete or a single-day limit is reached.
- Call `triggerTask` directly. Do not add `coros` to `SYNC_PROVIDERS` (the sync engine builds its queues from it) and do not read `SYNC_BACKEND`.
- Set `retry` on the task: the project default is one attempt.
- Treat the "still in progress" text answer as work left for a later run, not as an invalid FIT.
- Persist a timestamp reservation before each FIT request and enforce fewer than 50 reservations in the preceding 24 hours. Honor upstream quota responses and return a partial result without tight retries.
- Advance checkpoints only after every record in a window is handled. Persist successful imports independently. Return aggregate counts only.
- Use the existing Trigger.dev conventions for task registration, retries, bounded duration, error classification and sync result state.

- [x] Write failing tests for oldest-first ordering, range subdivision, checkpoint overlap, already-imported IDs, quota boundary, quota response, partial progress, permanent errors, lease loss and duplicate task delivery.
- [x] Run the focused tests and confirm they fail before implementation.
- [x] Implement a COROS sync service with injected clock, repository, OAuth/MCP client and training importer. Keep provider orchestration out of controllers and task bindings.
- [x] Call the atomic quota reservation function and record the reservation before requesting a FIT file.
- [ ] Implement bounded date-window subdivision based on Task 1's verified result limit. Built with the documented default of 20; the real maximum and ordering are not verified. Fail safely when one day's records remain truncated rather than checkpointing over them.
- [x] Add a protected enqueue controller that records lease state, marks enqueue failures failed, and never falls through to the sync-engine.
- [x] Add and register the Trigger.dev task. Verify retry/idempotency behavior preserves the lease and per-activity idempotency.
- [x] Run focused tests, `pnpm check` and `pnpm knip`.

### Task 7: Add COROS Integrations and shared Sync UI

**Files:**

- Create: `apps/web/src/modules/coros/` hooks, card and tests.
- Modify: `apps/web/src/modules/settings/integrations-tab.tsx`, `apps/web/src/components/activity-actions.tsx` or shared Sync configuration, and the callback result handling in the Integrations page.
- Update: `tech-specs/core/ux-design.md`.

**Interfaces:**

- Add a COROS integration card with connect/reconnect, connection status, last sync, imported count, sync, disconnect and clear activities.
- Add COROS to Integrations tab status and the shared Sync action. An unconnected account has no Sync row, like Lyfta and Zepp.
- Invalidate the training queries with the shared `invalidateEnduranceQueries` after a sync and after clearing; do not repeat the list. A finished sync also invalidates `athlete.getProfile`. Use the established global query error and mutation toast conventions.
- Render partial/quota state as clear English copy without inline error blocks. Keep all interactive test elements addressable by `data-testid`.

- [x] Add failing UI tests for disconnected, connected, syncing, partial/quota, callback success/failure and action pending/error states. Locate elements by test ID only.
- [x] Run the focused web tests and confirm they fail before implementation.
- [x] Implement `useCorosSync` as a binding of the shared `useProviderSync`, like `useZeppSync`. Implement the remaining COROS hooks and card using existing integration patterns and shared components. Keep OAuth navigation on the server route.
- [x] Add the status dot and COROS tab, and add COROS to the shared Sync action without changing Lyfta or Zepp behavior.
- [x] Ensure clear removes only this user's COROS activities and their `activity-files` objects, and resets checkpoint/result state while preserving quota history; disconnect preserves imported activities.
- [x] Update the UX core spec and run focused tests, `pnpm check` and `pnpm knip`.

### Task 7b: Read activities

- [x] Write the list reader test-first from the formats of public projects, with samples labelled as reconstructed.
- [x] Write the FIT download by link test-first, with host, redirect, time, size and signature checks.
- [x] Leave recent activities for a later sync and add the warning and error logs.
- [x] Make `tools/coros-mcp-probe.ts` follow the same list and link calls and print facts that are safe to share.
- [ ] Run the probe with an account that has an activity. Confirm the text, limit, ordering and that the FIT downloads.
- [ ] Replace the reconstructed samples with an anonymized mock.
- [ ] Connect, sync, disconnect and clear end to end with Trigger.dev, then serve `true` from the `NEXT_COROS_ENABLED` Vercel flag.

### Task 8: Finalize documentation and verify the full change

**Files:**

- Update: `tech-specs/core/{architecture,database,manual-upload,ux-design}.md`, `tech-specs/README.md`, `.env.example`, and the initiative tech spec with any Task 1 contract findings.
- Verify: all changed package scripts and generated types.

- [x] Verify every open implementation check in the tech spec has a recorded outcome or an explicit blocked decision.
- [x] Run `pnpm db:types` and confirm generated database types are current.
- [x] Run the focused test files for COROS, training import, OAuth routes, UI and migration, then run `pnpm test`, `pnpm check`, `pnpm knip` and `pnpm fmt`.
- [x] Confirm `rg` finds no COROS provider, queue or task under `apps/sync-engine`, no raw COROS response logging beyond the decided warning, and no credentials in tracked files.
- [x] Review `git diff --check`, generated migration/types, env docs and every core spec amended by the implementation.
- [ ] Update the initiative row to `Implemented` only after all implementation and validation steps pass.
