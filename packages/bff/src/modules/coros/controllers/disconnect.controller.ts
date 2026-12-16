import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { corosControllerErrorCode } from '@roxcoach/bff/modules/coros/helpers/controller-errors'
import { disconnectCoros } from '@roxcoach/bff/modules/coros/services/coros-connection.service'

export const DISCONNECT_COROS_PROTECTED_CONTROLLER = protectedProcedure.mutation(({ ctx }) =>
    runEffect(disconnectCoros(ctx.user), 'disconnectCoros', corosControllerErrorCode)
)
