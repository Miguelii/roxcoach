import { Match } from 'effect'
import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { getWeeklyGoals } from '@roxcoach/bff/modules/athlete/services/get-weekly-goals.service'

export const GET_WEEKLY_GOALS_PROTECTED_CONTROLLER = protectedProcedure.query(({ ctx }) =>
    runEffect(getWeeklyGoals(ctx.user), 'getWeeklyGoals', (error) =>
        Match.value(error).pipe(
            Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.tag('WeeklyGoalsQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.exhaustive
        )
    )
)
