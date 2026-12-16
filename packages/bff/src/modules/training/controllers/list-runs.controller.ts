import { Match } from 'effect'
import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { listRuns } from '@roxcoach/bff/modules/training/services/list-runs.service'

export const LIST_RUNS_PROTECTED_CONTROLLER = protectedProcedure.query(({ ctx }) =>
    runEffect(listRuns(ctx.user), 'listRuns', (error) =>
        Match.value(error).pipe(
            Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.tag('ActivityQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.exhaustive
        )
    )
)
