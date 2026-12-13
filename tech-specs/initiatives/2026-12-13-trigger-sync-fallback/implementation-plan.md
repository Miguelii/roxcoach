# Implementation plan: Trigger.dev sync fallback

Spec: [tech-specs/initiatives/2026-12-13-trigger-sync-fallback/tech-spec.md](./tech-spec.md)

## Completed

- [x] Restore Trigger.dev v4 SDK, project configuration and task deployment commands.
- [x] Restore Lyfta and Zepp tasks on the shared sync job runner.
- [x] Add the Vercel `SYNC_BACKEND` flag with `sync-engine` as the default and no automatic fallback.
- [x] Preserve idempotency and sync state semantics across both backends.
- [x] Add focused tests and document Vercel and Trigger.dev configuration.

## Rollout

- [ ] Configure the Trigger.dev runtime environment and `TRIGGER_SECRET_KEY` in Vercel.
- [ ] Deploy the Trigger.dev tasks and test both providers in a non-production-safe window.
- [ ] Keep the Vercel flag on `sync-engine` until the fallback has been verified.
