import { createClient } from '@supabase/supabase-js'
import { DB_SCHEMA } from '@/_bff/core/constants/db.constants'
import { ServerEnv } from '@/env/server'

/**
 * Creates a DB client without cookie-based session management and with the SERVICE_ROLE_KEY.
 *
 * For server-side admin work. Bypasses RLS.
 */
export const createDBAdminClient = () =>
    createClient(ServerEnv.NEXT_SUPABASE_URL, ServerEnv.NEXT_SUPABASE_SERVICE_ROLE_KEY, {
        db: { schema: DB_SCHEMA },
    })

export const createDBPublicAdminClient = () =>
    createClient(ServerEnv.NEXT_SUPABASE_URL, ServerEnv.NEXT_SUPABASE_SERVICE_ROLE_KEY, {
        db: { schema: 'public' },
    })
