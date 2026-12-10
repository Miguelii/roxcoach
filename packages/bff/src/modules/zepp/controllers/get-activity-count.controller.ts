import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { zeppControllerErrorCode } from '@roxcoach/bff/modules/zepp/helpers/controller-errors'
import { getZeppActivityCount } from '@roxcoach/bff/modules/zepp/services/clear-zepp-activities.service'

export const GET_ZEPP_ACTIVITY_COUNT_PROTECTED_CONTROLLER = protectedProcedure.query(({ ctx }) =>
    runEffect(getZeppActivityCount(ctx.user), 'getZeppActivityCount', zeppControllerErrorCode)
)
