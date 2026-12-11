import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

export const createSupabaseEnv = (source: NodeJS.ProcessEnv) =>
    createEnv({
        server: {
            NEXT_SUPABASE_URL: z.string().min(1),
            NEXT_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
            NEXT_SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
        },
        runtimeEnv: source,
        // An empty value copied from .env.example reads as unset.
        emptyStringAsUndefined: true,
    })

export const SupabaseEnv = createSupabaseEnv(process.env)
