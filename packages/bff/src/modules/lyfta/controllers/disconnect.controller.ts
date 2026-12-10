import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { lyftaControllerErrorCode } from '@roxcoach/bff/modules/lyfta/helpers/controller-errors'
import { disconnectLyfta } from '@roxcoach/bff/modules/lyfta/services/lyfta-connection.service'

export const DISCONNECT_LYFTA_PROTECTED_CONTROLLER = protectedProcedure.mutation(({ ctx }) =>
    runEffect(disconnectLyfta(ctx.user), 'disconnectLyfta', lyftaControllerErrorCode)
)
