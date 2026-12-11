import { Match } from 'effect'
import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { listConversations } from '@roxcoach/bff/modules/coach/services/list-conversations.service'

export const LIST_CONVERSATIONS_PROTECTED_CONTROLLER = protectedProcedure.query(({ ctx }) =>
    runEffect(listConversations(ctx.user), 'listConversations', (error) =>
        Match.value(error).pipe(
            Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.tag('CoachQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.exhaustive
        )
    )
)
