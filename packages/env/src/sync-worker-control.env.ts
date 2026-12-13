import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

export const createSyncWorkerControlEnv = (source: NodeJS.ProcessEnv) => {
    const env = createEnv({
        server: {
            SYNC_WORKER_MODE: z.enum(['always-on', 'on-demand']).default('always-on'),
            SYNC_WORKER_MACHINE_ID: z.string().min(1).optional(),
            SYNC_WORKER_IDLE_TIMEOUT_S: z.coerce.number().int().positive().default(120),
            FLY_API_TOKEN: z.string().min(1).optional(),
            FLY_APP_NAME: z.string().min(1).optional(),
        },
        runtimeEnv: source,
        emptyStringAsUndefined: true,
    })

    if (
        env.SYNC_WORKER_MODE === 'on-demand' &&
        (!env.SYNC_WORKER_MACHINE_ID || !env.FLY_API_TOKEN || !env.FLY_APP_NAME)
    ) {
        throw new Error(
            'On-demand sync workers require SYNC_WORKER_MACHINE_ID, FLY_API_TOKEN and FLY_APP_NAME.'
        )
    }

    return env
}
