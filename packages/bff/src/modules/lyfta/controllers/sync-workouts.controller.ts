import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import {
    lyftaControllerErrorCode,
    lyftaControllerMessage,
} from '@roxcoach/bff/modules/lyfta/helpers/controller-errors'
import { startLyftaSync } from '@roxcoach/bff/modules/lyfta/services/start-lyfta-sync.service'

export const SYNC_LYFTA_WORKOUTS_PROTECTED_CONTROLLER = protectedProcedure.mutation(({ ctx }) =>
    runEffect(
        startLyftaSync(ctx.user.id),
        'startLyftaSync',
        lyftaControllerErrorCode,
        lyftaControllerMessage
    )
)
