import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import {
    corosControllerErrorCode,
    corosControllerMessage,
} from '@roxcoach/bff/modules/coros/helpers/controller-errors'
import { getCorosActivityCount } from '@roxcoach/bff/modules/coros/services/clear-coros-activities.service'

export const GET_COROS_ACTIVITY_COUNT_PROTECTED_CONTROLLER = protectedProcedure.query(({ ctx }) =>
    runEffect(
        getCorosActivityCount(ctx.user),
        'getCorosActivityCount',
        corosControllerErrorCode,
        corosControllerMessage
    )
)
