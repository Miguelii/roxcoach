import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import {
    corosControllerErrorCode,
    corosControllerMessage,
} from '@roxcoach/bff/modules/coros/helpers/controller-errors'
import { clearCorosActivities } from '@roxcoach/bff/modules/coros/services/clear-coros-activities.service'

export const CLEAR_COROS_ACTIVITIES_PROTECTED_CONTROLLER = protectedProcedure.mutation(({ ctx }) =>
    runEffect(
        clearCorosActivities(ctx.user),
        'clearCorosActivities',
        corosControllerErrorCode,
        corosControllerMessage
    )
)
