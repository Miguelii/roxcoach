# Implementation plan: on-demand sync workers

Spec: [tech-specs/initiatives/2026-12-13-on-demand-sync-workers/tech-spec.md](./tech-spec.md)

## Completed

- [x] Add and validate the shared worker-control environment preset.
- [x] Add Fly Machines API start and stop operations with redacted credentials and explicit failures.
- [x] Start the configured worker machine before a queue add in on-demand mode.
- [x] Serialize on-demand enqueue and idle shutdown with a Redis lock, then inspect both queues before stopping.
- [x] Add `/live` for Fly health checks and preserve `/health` as a Redis readiness check.
- [x] Document deployment configuration, failure behavior and the on-demand lifecycle.
- [x] Add focused tests for machine API requests, idle shutdown, configuration and liveness.
