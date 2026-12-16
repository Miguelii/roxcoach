import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { corosControllerErrorCode } from '@roxcoach/bff/modules/coros/helpers/controller-errors'
import { getCorosConnectionStatus } from '@roxcoach/bff/modules/coros/services/get-coros-connection-status.service'

export const GET_COROS_CONNECTION_STATUS_PROTECTED_CONTROLLER = protectedProcedure.query(
    ({ ctx }) =>
        runEffect(
            getCorosConnectionStatus(ctx.user),
            'getCorosConnectionStatus',
            corosControllerErrorCode
        )
)
