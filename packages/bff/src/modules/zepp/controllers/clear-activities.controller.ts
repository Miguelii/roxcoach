import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import {
    zeppControllerErrorCode,
    zeppControllerMessage,
} from '@roxcoach/bff/modules/zepp/helpers/controller-errors'
import { clearZeppActivities } from '@roxcoach/bff/modules/zepp/services/clear-zepp-activities.service'

export const CLEAR_ZEPP_ACTIVITIES_PROTECTED_CONTROLLER = protectedProcedure.mutation(({ ctx }) =>
    runEffect(
        clearZeppActivities(ctx.user),
        'clearZeppActivities',
        zeppControllerErrorCode,
        zeppControllerMessage
    )
)
