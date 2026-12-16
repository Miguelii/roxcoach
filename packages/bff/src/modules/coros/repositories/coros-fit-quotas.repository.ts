import 'server-only'

import { Effect } from 'effect'
import { z } from 'zod'
import type { createDBAdminClient } from '@roxcoach/bff/core/db/admin'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CorosConnectionWriteError } from '@roxcoach/bff/lib/errors'

const quotaError = (cause: string) =>
    new CorosConnectionWriteError({ cause, error_hash: ErrorCode.COROS_FIT_QUOTA })

// True when one of the 50 downloads of the last 24 hours was still free and is now taken.
export const reserveCorosFitDownload = Effect.fn('reserveCorosFitDownload')(function* (
    supabase: ReturnType<typeof createDBAdminClient>,
    userId: string
) {
    const { data, error } = yield* Effect.tryPromise({
        try: async () => supabase.rpc('reserve_coros_fit_download', { p_user_id: userId }),
        catch: (cause) => quotaError(String(cause)),
    })
    if (error) return yield* quotaError(`${error.code}: ${error.message}`)
    const reserved = z.boolean().safeParse(data)
    if (!reserved.success) return yield* quotaError('The reservation answered no boolean')
    return reserved.data
})
