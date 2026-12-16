import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { createDBServerClient } from '@roxcoach/bff/core/db/server'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CreateSbClientError } from '@roxcoach/bff/lib/errors'
import { selectRunOptions } from '@roxcoach/bff/modules/training/repositories/activities.repository'
import type { TrainingClient } from '@roxcoach/bff/modules/training/types'

type ListRunsDeps = {
    createClient: () => Effect.Effect<TrainingClient, CreateSbClientError>
}

const defaultDeps: ListRunsDeps = {
    createClient: () =>
        Effect.tryPromise({
            try: () => createDBServerClient(),
            catch: (cause) =>
                new CreateSbClientError({ cause, error_hash: ErrorCode.TRAINING_SB_CLIENT }),
        }),
}

export const listRuns = Effect.fn('listRuns')(function* (
    user: User,
    deps: ListRunsDeps = defaultDeps
) {
    const supabase = yield* deps.createClient()
    return yield* selectRunOptions(supabase, user.id)
})
