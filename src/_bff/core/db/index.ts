import 'server-only'

import type { GetAllCookies, SetAllCookies } from '@supabase/ssr/dist/main/types'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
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

// A new client per request: Fluid compute requires it.
export async function createDBServerClient(
    useSecretKey?: boolean,
    hooks?: {
        onGetAll?: GetAllCookies
        onSetAll?: SetAllCookies
    }
) {
    const cookieStore = await cookies()

    return createServerClient(
        ServerEnv.NEXT_SUPABASE_URL,
        useSecretKey
            ? ServerEnv.NEXT_SUPABASE_SERVICE_ROLE_KEY
            : ServerEnv.NEXT_SUPABASE_PUBLISHABLE_KEY,
        {
            db: { schema: DB_SCHEMA },
            cookies: {
                getAll() {
                    const result = cookieStore.getAll()
                    hooks?.onGetAll?.()
                    return result
                },
                setAll(cookiesToSet, responseHeaders) {
                    try {
                        cookiesToSet.forEach(({ name, value, options }) =>
                            cookieStore.set(name, value, options)
                        )
                        hooks?.onSetAll?.(cookiesToSet, responseHeaders)
                    } catch {
                        // The `setAll` method was called from a Server Component.
                        // This can be ignored if middleware refreshes user sessions.
                    }
                },
            },
        }
    )
}
