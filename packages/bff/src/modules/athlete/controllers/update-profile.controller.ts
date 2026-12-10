import { Match } from 'effect'
import { z } from 'zod'
import { PROFILE_LIMITS } from '@roxcoach/bff/core/constants/athlete.constants'
import { HYROX_DIVISION_KEYS } from '@roxcoach/bff/core/constants/hyrox.constants'
import { protectedProcedure } from '@roxcoach/bff/trpc/server'
import { runEffect } from '@roxcoach/bff/trpc/utils'
import { updateProfile } from '@roxcoach/bff/modules/athlete/services/update-profile.service'

// Same ranges as validateProfile (which also checks the timezone and resting < max).
const PROFILE_INPUT = z.object({
    displayName: z.string().trim().min(1).max(PROFILE_LIMITS.nameMaxLength),
    timezone: z.string().min(1),
    maxHr: z.number().int().min(PROFILE_LIMITS.minMaxHr).max(PROFILE_LIMITS.maxMaxHr).nullable(),
    restingHr: z
        .number()
        .int()
        .min(PROFILE_LIMITS.minRestingHr)
        .max(PROFILE_LIMITS.maxRestingHr)
        .nullable(),
    hyroxDivision: z.enum(HYROX_DIVISION_KEYS).nullable(),
    weeklyHoursCap: z.number().gt(0).max(PROFILE_LIMITS.weeklyHoursCapMax).nullable(),
    notes: z.string().max(PROFILE_LIMITS.notesMaxLength).nullable(),
})

export const UPDATE_PROFILE_PROTECTED_CONTROLLER = protectedProcedure
    .input(PROFILE_INPUT)
    .mutation(({ ctx, input }) =>
        runEffect(updateProfile(ctx.user, input), 'updateProfile', (error) =>
            Match.value(error).pipe(
                Match.tag('ProfileValidationError', () => 'BAD_REQUEST' as const),
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('ProfileQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.exhaustive
            )
        )
    )
