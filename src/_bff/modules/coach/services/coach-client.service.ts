import 'server-only'

import { Effect } from 'effect'
import { createDBServerClient } from '@/_bff/core/db/server'
import { ErrorCode } from '@/_bff/lib/error-codes'
import { CreateSbClientError } from '@/_bff/lib/errors'

export const createCoachClient = Effect.fn('createCoachClient')(function* () {
    return yield* Effect.tryPromise({
        try: () => createDBServerClient(),
        catch: (cause) => new CreateSbClientError({ cause, error_hash: ErrorCode.COACH_SB_CLIENT }),
    })
})
