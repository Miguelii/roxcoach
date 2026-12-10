import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

export const ApiEnv = createEnv({
    server: {
        REDIS_URL: z.url(),
        SYNC_API_TOKEN: z.string().min(32),
        PORT: z.coerce.number().int().positive().default(3001),
        BULL_BOARD_USER: z.string().min(1).optional(),
        BULL_BOARD_PASSWORD: z.string().min(1).optional(),
    },
    runtimeEnv: process.env,
    emptyStringAsUndefined: true,
})
