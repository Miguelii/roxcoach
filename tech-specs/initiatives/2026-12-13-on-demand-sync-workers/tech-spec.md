# On-demand sync workers

Amends the [sync engine architecture](../../core/architecture.md) and the
[sync engine on Effect initiative](../2026-12-10-sync-engine-effect/tech-spec.md).

## Intent

The always-running BullMQ workers generate Redis commands while both queues are idle. Start the existing Fly worker
machine when a sync is requested, then stop it after its queues remain empty for a configurable grace period.

## Design

- Keep the HTTP API machine always on. It owns queue submissions and starts the pre-created worker machine through
  the Fly Machines API.
- Keep one pre-created Fly machine in the `worker` process group. Its ID is configured as `SYNC_WORKER_MACHINE_ID`.
  The worker process continues to consume both provider queues.
- In `on-demand` mode, start the worker machine before adding a job. If the start request fails, return the existing
  queue-unavailable response and do not enqueue a job that cannot be consumed. A Redis lock serializes machine
  start/enqueue with idle queue inspection and machine stop. The always-on path does not acquire the lock.
- Once both queues remain empty for `SYNC_WORKER_IDLE_TIMEOUT_S` (default 120 seconds), the worker asks the Fly
  Machines API to stop its own machine. It checks waiting, active, delayed, waiting-children and prioritized jobs
  before stopping. A new job restarts the machine through the API.
- Keep `always-on` as the default. Local development still starts both processes with `pnpm dev` and requires no
  Fly credentials.
- Use a separate `/live` endpoint for the Fly health check. It checks the HTTP process without a Redis command.
  `/health` remains a Redis readiness check for diagnostics.
- Keep BullMQ's 10 second `drainDelay`. It lowers idle command volume while the machine is in its shutdown grace
  period and does not delay a queue notification.
- The Fly API token is held in `Redacted` configuration and must be provided as a deployment secret. The configured
  machine ID must be refreshed if the worker machine is replaced.

## Failure behavior

- Machine start failures fail the enqueue request before the queue is changed.
- Lock acquisition or release failures fail the enqueue request. The idle worker logs lock or stop failures and retries
  after another idle timeout.
- Machine stop failures are logged and the worker retries after another idle timeout. It remains available to process
  jobs.
- A worker machine failure continues to use BullMQ stalled-job handling and the existing sync lease. The deployed
  machine must use the `on-failure` restart policy so a crash restarts the worker. The queue's current `attempts: 1`
  setting does not retry transient processor errors.
- A worker is only stopped after queue inspection reports no pending work. The idle grace period also keeps a machine
  warm for back-to-back manual syncs.

## Configuration

`SYNC_WORKER_MODE` accepts `always-on` or `on-demand`. On-demand mode requires `SYNC_WORKER_MACHINE_ID`,
`FLY_API_TOKEN` and `FLY_APP_NAME`. `SYNC_WORKER_IDLE_TIMEOUT_S` defaults to 120. The shared
`sync-worker-control` env preset validates this configuration in both processes.

## Out of scope

- Creating or deleting machines for each job.
- Fly Proxy autostart for the worker. Queue writes do not pass through Fly Proxy, and the worker has no HTTP service.
- Combining the Lyfta and Zepp queues or changing job retry semantics.
