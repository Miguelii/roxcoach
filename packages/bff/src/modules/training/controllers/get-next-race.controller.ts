import { Match } from 'effect'
import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { getNextRace } from '@roxcoach/bff/modules/training/services/get-next-race.service'

export const GET_NEXT_RACE_PROTECTED_CONTROLLER = protectedProcedure.query(({ ctx }) =>
    runEffect(getNextRace(ctx.user), 'getNextRace', (error) =>
        Match.value(error).pipe(
            Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.tag('ProfileQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.tag('RaceQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.exhaustive
        )
    )
)
