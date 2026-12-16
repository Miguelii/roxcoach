import { Match } from 'effect'
import { z } from 'zod'
import { PROGRESS_RANGES } from '@roxcoach/bff/core/constants/progress.constants'
import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { getRideProgress } from '@roxcoach/bff/modules/training/services/get-ride-progress.service'

export const GET_RIDE_PROGRESS_PROTECTED_CONTROLLER = protectedProcedure
    .input(z.object({ range: z.enum(PROGRESS_RANGES) }))
    .query(({ ctx, input }) =>
        runEffect(getRideProgress(ctx.user, input.range), 'getRideProgress', (error) =>
            Match.value(error).pipe(
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('ActivityQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('ProfileQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.exhaustive
            )
        )
    )
