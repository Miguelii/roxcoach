import { createClient } from '@supabase/supabase-js'
import { DB_SCHEMA } from '@roxcoach/bff/core/constants/db.constants'
import { SupabaseEnv } from '@roxcoach/env/presets/supabase.env'

/**
 * Creates a DB client without cookie-based session management and with the SERVICE_ROLE_KEY.
 *
 * For server-side admin work. Bypasses RLS.
 */
export const createDBAdminClient = () =>
    createClient(SupabaseEnv.NEXT_SUPABASE_URL, SupabaseEnv.NEXT_SUPABASE_SERVICE_ROLE_KEY, {
        db: { schema: DB_SCHEMA },
    })

export const createDBPublicAdminClient = () =>
    createClient(SupabaseEnv.NEXT_SUPABASE_URL, SupabaseEnv.NEXT_SUPABASE_SERVICE_ROLE_KEY, {
        db: { schema: 'public' },
    })
