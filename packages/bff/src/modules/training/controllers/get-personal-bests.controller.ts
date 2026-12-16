import { Match } from 'effect'
import { z } from 'zod'
import { ENDURANCE_SPORTS, PROGRESS_RANGES } from '@roxcoach/bff/core/constants/progress.constants'
import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { getPersonalBests } from '@roxcoach/bff/modules/training/services/get-personal-bests.service'

export const GET_PERSONAL_BESTS_PROTECTED_CONTROLLER = protectedProcedure
    .input(z.object({ range: z.enum(PROGRESS_RANGES), sport: z.enum(ENDURANCE_SPORTS) }))
    .query(({ ctx, input }) =>
        runEffect(getPersonalBests(ctx.user, input), 'getPersonalBests', (error) =>
            Match.value(error).pipe(
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('ActivityQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('ProfileQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('RaceQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.exhaustive
            )
        )
    )
