import { Match } from 'effect'
import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { deleteAccount } from '@roxcoach/bff/modules/athlete/services/delete-account.service'

export const DELETE_ACCOUNT_PROTECTED_CONTROLLER = protectedProcedure.mutation(({ ctx }) =>
    runEffect(deleteAccount(ctx.user), 'deleteAccount', (error) =>
        Match.value(error).pipe(
            Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.tag('AccountDeletionError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.exhaustive
        )
    )
)
