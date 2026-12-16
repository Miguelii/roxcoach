import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import {
    corosControllerErrorCode,
    corosControllerMessage,
} from '@roxcoach/bff/modules/coros/helpers/controller-errors'
import { startCorosSync } from '@roxcoach/bff/modules/coros/services/start-coros-sync.service'

export const SYNC_COROS_ACTIVITIES_PROTECTED_CONTROLLER = protectedProcedure.mutation(({ ctx }) =>
    runEffect(
        startCorosSync(ctx.user.id),
        'startCorosSync',
        corosControllerErrorCode,
        corosControllerMessage
    )
)
