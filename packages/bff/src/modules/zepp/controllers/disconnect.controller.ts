import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { zeppControllerErrorCode } from '@roxcoach/bff/modules/zepp/helpers/controller-errors'
import { disconnectZepp } from '@roxcoach/bff/modules/zepp/services/zepp-connection.service'

export const DISCONNECT_ZEPP_PROTECTED_CONTROLLER = protectedProcedure.mutation(({ ctx }) =>
    runEffect(disconnectZepp(ctx.user), 'disconnectZepp', zeppControllerErrorCode)
)
