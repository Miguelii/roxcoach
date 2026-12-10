import { defineConfig } from '@trigger.dev/sdk'

export default defineConfig({
    project: 'proj_etdjhemvydzqfinehimt',
    runtime: 'node-24',
    logLevel: 'log',
    // The max compute seconds a task is allowed to run. If the task run exceeds this duration, it will be stopped.
    // You can override this on an individual task.
    // See https://trigger.dev/docs/runs/max-duration
    maxDuration: 3600,
    retries: {
        enabledInDev: true,
        default: {
            maxAttempts: 3,
            minTimeoutInMs: 1000,
            maxTimeoutInMs: 10000,
            factor: 2,
            randomize: true,
        },
    },
    dirs: [
        '../../packages/bff/src/modules/lyfta/tasks',
        '../../packages/bff/src/modules/zepp/tasks',
    ],
    // Resolve packages the way Next.js server code does (`server-only` to its no-op export).
    build: { conditions: ['react-server'] },
})
