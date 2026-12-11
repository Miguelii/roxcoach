import { Match } from 'effect'
import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { getProfileView } from '@roxcoach/bff/modules/athlete/services/get-profile-view.service'

export const GET_PROFILE_PROTECTED_CONTROLLER = protectedProcedure.query(({ ctx }) =>
    runEffect(getProfileView(ctx.user), 'getProfile', (error) =>
        Match.value(error).pipe(
            Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.tag('ProfileQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.exhaustive
        )
    )
)
