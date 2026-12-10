import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { lyftaControllerErrorCode } from '@roxcoach/bff/modules/lyfta/helpers/controller-errors'
import { getLyftaActivityCount } from '@roxcoach/bff/modules/lyfta/services/clear-lyfta-activities.service'

export const GET_LYFTA_ACTIVITY_COUNT_PROTECTED_CONTROLLER = protectedProcedure.query(({ ctx }) =>
    runEffect(getLyftaActivityCount(ctx.user), 'getLyftaActivityCount', lyftaControllerErrorCode)
)
