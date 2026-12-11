import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

export const createRuntimeEnv = (source: NodeJS.ProcessEnv) =>
    createEnv({
        server: {
            // true writes logs to the shared table outside production (for example from a local worker),
            // false stops them in production. Unset: persisted in production only.
            NEXT_LOGS_PERSIST: z.stringbool().optional(),
            NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
        },
        runtimeEnv: source,
        // An empty value copied from .env.example reads as unset.
        emptyStringAsUndefined: true,
    })

export const RuntimeEnv = createRuntimeEnv(process.env)
