import 'server-only'

import { Effect } from 'effect'
import { DEFAULT_WEEKLY_GOALS } from '@/_bff/core/constants/weekly-goals.constants'
import {
    selectWeeklyGoals,
    type GoalsClient,
} from '@/_bff/modules/athlete/repositories/weekly-goals.repository'

export const getWeeklyGoalsWithClient = Effect.fn('getWeeklyGoalsWithClient')(function* (
    supabase: GoalsClient,
    userId: string
) {
    return (yield* selectWeeklyGoals(supabase, userId)) ?? DEFAULT_WEEKLY_GOALS
})
