import { Match } from 'effect'
import { z } from 'zod'
import { PROGRESS_RANGES } from '@roxcoach/bff/core/constants/progress.constants'
import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { getIronmanProgress } from '@roxcoach/bff/modules/training/services/get-ironman-progress.service'

export const GET_IRONMAN_PROGRESS_PROTECTED_CONTROLLER = protectedProcedure
    .input(z.object({ range: z.enum(PROGRESS_RANGES) }))
    .query(({ ctx, input }) =>
        runEffect(getIronmanProgress(ctx.user, input.range), 'getIronmanProgress', (error) =>
            Match.value(error).pipe(
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('ActivityQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('ProfileQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('RaceQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.exhaustive
            )
        )
    )
