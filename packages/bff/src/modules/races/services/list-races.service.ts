import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { selectRaces } from '@roxcoach/bff/modules/races/repositories/races.repository'
import { createRacesClient } from '@roxcoach/bff/modules/races/services/races-client.service'
import type { RaceFilter } from '@roxcoach/bff/modules/races/types'

export const listRaces = Effect.fn('listRaces')(function* (user: User, filter: RaceFilter) {
    const supabase = yield* createRacesClient()
    return yield* selectRaces(supabase, user.id, filter)
})
