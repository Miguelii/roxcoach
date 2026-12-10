import { Match } from 'effect'
import { z } from 'zod'
import { DASHBOARD_MODES } from '@roxcoach/bff/core/constants/athlete.constants'
import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { setDashboardMode } from '@roxcoach/bff/modules/athlete/services/set-dashboard-mode.service'

export const SET_DASHBOARD_MODE_PROTECTED_CONTROLLER = protectedProcedure
    .input(z.object({ mode: z.enum(DASHBOARD_MODES) }))
    .mutation(({ ctx, input }) =>
        runEffect(setDashboardMode(ctx.user, input.mode), 'setDashboardMode', (error) =>
            Match.value(error).pipe(
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('ProfileQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.exhaustive
            )
        )
    )
