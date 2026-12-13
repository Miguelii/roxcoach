import { defineConfig } from '@trigger.dev/sdk'

export default defineConfig({
    project: 'proj_etdjhemvydzqfinehimt',
    runtime: 'node-24',
    logLevel: 'log',
    maxDuration: 3600,
    retries: {
        enabledInDev: true,
        default: {
            maxAttempts: 1,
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
    build: { conditions: ['react-server'] },
})
