import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { createDBServerClient } from '@roxcoach/bff/core/db/server'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CreateSbClientError, ProfileValidationError } from '@roxcoach/bff/lib/errors'
import { validateProfile } from '@roxcoach/bff/modules/athlete/helpers/profile-validation.helper'
import { upsertProfile } from '@roxcoach/bff/modules/athlete/repositories/athlete-profiles.repository'
import type { ProfileInput } from '@roxcoach/bff/modules/athlete/types'

export const updateProfile = Effect.fn('updateProfile')(function* (
    user: User,
    input: ProfileInput
) {
    const validation = validateProfile(input)
    if (!validation.ok)
        return yield* new ProfileValidationError({
            cause: validation.message,
            error_hash: ErrorCode.ATHLETE_PROFILE_INVALID,
            field: validation.field,
        })

    const supabase = yield* Effect.tryPromise({
        try: () => createDBServerClient(),
        catch: (cause) =>
            new CreateSbClientError({ cause, error_hash: ErrorCode.ATHLETE_SB_CLIENT }),
    })

    // An empty notes string is stored as NULL.
    const saved: ProfileInput = {
        ...input,
        displayName: input.displayName.trim(),
        notes: input.notes === '' ? null : input.notes,
    }
    yield* upsertProfile(supabase, user.id, saved)
    return saved
})
