import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { lyftaControllerErrorCode } from '@roxcoach/bff/modules/lyfta/helpers/controller-errors'
import { getLyftaConnectionStatus } from '@roxcoach/bff/modules/lyfta/services/lyfta-connection.service'

export const GET_LYFTA_CONNECTION_STATUS_PROTECTED_CONTROLLER = protectedProcedure.query(
    ({ ctx }) =>
        runEffect(
            getLyftaConnectionStatus(ctx.user),
            'getLyftaConnectionStatus',
            lyftaControllerErrorCode
        )
)
