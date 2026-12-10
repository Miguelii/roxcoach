import 'server-only'

import type { GetAllCookies, SetAllCookies } from '@supabase/ssr/dist/main/types'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { DB_SCHEMA } from '@roxcoach/bff/core/constants/db.constants'
import { SupabaseEnv } from '@roxcoach/env/presets/supabase.env'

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
        SupabaseEnv.NEXT_SUPABASE_URL,
        useSecretKey
            ? SupabaseEnv.NEXT_SUPABASE_SERVICE_ROLE_KEY
            : SupabaseEnv.NEXT_SUPABASE_PUBLISHABLE_KEY,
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
