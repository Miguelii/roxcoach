import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

export const createSyncApiClientEnv = (source: NodeJS.ProcessEnv) =>
    createEnv({
        server: {
            SYNC_API_URL: z.url().optional(),
            SYNC_API_TOKEN: z.string().min(32).optional(),
        },
        runtimeEnv: source,
        // An empty value copied from .env.example reads as unset.
        emptyStringAsUndefined: true,
    })

export const SyncApiClientEnv = createSyncApiClientEnv(process.env)
