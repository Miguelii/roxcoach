import { Match } from 'effect'
import { z } from 'zod'
import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { deleteRace } from '@roxcoach/bff/modules/races/services/delete-race.service'

export const DELETE_RACE_PROTECTED_CONTROLLER = protectedProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(({ ctx, input }) =>
        runEffect(deleteRace(ctx.user, input.id), 'deleteRace', (error) =>
            Match.value(error).pipe(
                Match.tag('RaceNotFoundError', () => 'NOT_FOUND' as const),
                Match.tag('RaceStateError', () => 'CONFLICT' as const),
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('RaceQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.exhaustive
            )
        )
    )
