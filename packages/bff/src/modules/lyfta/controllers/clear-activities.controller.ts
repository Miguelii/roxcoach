import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import {
    lyftaControllerErrorCode,
    lyftaControllerMessage,
} from '@roxcoach/bff/modules/lyfta/helpers/controller-errors'
import { clearLyftaActivities } from '@roxcoach/bff/modules/lyfta/services/clear-lyfta-activities.service'

export const CLEAR_LYFTA_ACTIVITIES_PROTECTED_CONTROLLER = protectedProcedure.mutation(({ ctx }) =>
    runEffect(
        clearLyftaActivities(ctx.user),
        'clearLyftaActivities',
        lyftaControllerErrorCode,
        lyftaControllerMessage
    )
)
