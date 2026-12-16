import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { todayIn } from '@roxcoach/bff/core/utils/date.utils'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { RaceValidationError } from '@roxcoach/bff/lib/errors'
import { getAthleteTimezone } from '@roxcoach/bff/modules/athlete/services/get-athlete-timezone.service'
import { validateRace } from '@roxcoach/bff/modules/races/helpers/race-validation.helper'
import { insertRace } from '@roxcoach/bff/modules/races/repositories/races.repository'
import { createRacesClient } from '@roxcoach/bff/modules/races/services/races-client.service'
import type { RaceInput } from '@roxcoach/bff/modules/races/types'

// "Today" is the athlete's local date, so a race tomorrow in Lisbon is never rejected because
// UTC already rolled over. Validates first and writes nothing on invalid input.
export const createRace = Effect.fn('createRace')(function* (user: User, input: RaceInput) {
    const timezone = yield* getAthleteTimezone(user)
    const validation = validateRace(input, todayIn(timezone), { kind: 'create' })
    if (!validation.ok)
        return yield* new RaceValidationError({
            cause: validation.message,
            error_hash: ErrorCode.RACES_INVALID,
            field: validation.field,
        })

    const supabase = yield* createRacesClient()
    return yield* insertRace(supabase, user.id, input)
})
