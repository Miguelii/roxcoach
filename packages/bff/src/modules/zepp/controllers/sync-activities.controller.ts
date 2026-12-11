import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import {
    zeppControllerErrorCode,
    zeppControllerMessage,
} from '@roxcoach/bff/modules/zepp/helpers/controller-errors'
import { startZeppSync } from '@roxcoach/bff/modules/zepp/services/start-zepp-sync.service'

export const SYNC_ZEPP_ACTIVITIES_PROTECTED_CONTROLLER = protectedProcedure.mutation(({ ctx }) =>
    runEffect(
        startZeppSync(ctx.user.id),
        'startZeppSync',
        zeppControllerErrorCode,
        zeppControllerMessage
    )
)
