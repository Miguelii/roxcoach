import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

export const createSyncEngineWorkerEnv = (source: NodeJS.ProcessEnv) =>
    createEnv({
        server: {
            REDIS_URL: z.url(),
        },
        runtimeEnv: source,
        // An empty value copied from .env.example reads as unset.
        emptyStringAsUndefined: true,
    })

export const SyncEngineWorkerEnv = createSyncEngineWorkerEnv(process.env)
