import { z } from 'zod'
import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { zeppControllerErrorCode } from '@roxcoach/bff/modules/zepp/helpers/controller-errors'
import { connectZepp } from '@roxcoach/bff/modules/zepp/services/zepp-connection.service'

const INPUT = z.object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(512),
})

export const CONNECT_ZEPP_PROTECTED_CONTROLLER = protectedProcedure
    .input(INPUT)
    .mutation(({ ctx, input }) =>
        runEffect(connectZepp(ctx.user, input), 'connectZepp', zeppControllerErrorCode)
    )
