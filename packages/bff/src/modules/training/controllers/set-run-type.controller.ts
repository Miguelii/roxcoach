import { Match } from 'effect'
import { z } from 'zod'
import { RUN_TYPES } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { setRunType } from '@roxcoach/bff/modules/training/services/set-run-type.service'

export const SET_RUN_TYPE_PROTECTED_CONTROLLER = protectedProcedure
    .input(z.object({ activityId: z.uuid(), runType: z.enum([...RUN_TYPES, 'none', 'auto']) }))
    .mutation(({ ctx, input }) =>
        runEffect(setRunType(ctx.user, input), 'setRunType', (error) =>
            Match.value(error).pipe(
                Match.tag('ActivityNotFoundError', () => 'NOT_FOUND' as const),
                Match.tag('ActivityQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('ActivityWriteError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('WeeklyGoalsQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.exhaustive
            )
        )
    )
