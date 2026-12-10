import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { zeppControllerErrorCode } from '@roxcoach/bff/modules/zepp/helpers/controller-errors'
import { getZeppConnectionStatus } from '@roxcoach/bff/modules/zepp/services/zepp-connection.service'

export const GET_ZEPP_CONNECTION_STATUS_PROTECTED_CONTROLLER = protectedProcedure.query(({ ctx }) =>
    runEffect(getZeppConnectionStatus(ctx.user), 'getZeppConnectionStatus', zeppControllerErrorCode)
)
