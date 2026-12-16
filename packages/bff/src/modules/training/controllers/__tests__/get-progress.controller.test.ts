// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Effect } from 'effect'
import { TRPCError } from '@trpc/server'
import { appRouter } from '@roxcoach/bff/trpc/router'
import {
    ActivityQueryError,
    CreateSbClientError,
    ProfileQueryError,
    RaceQueryError,
} from '@roxcoach/bff/lib/errors'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'

const { triathlonMock, rideMock, runMock, strengthMock, bestsMock, getSessionMock } = vi.hoisted(
    () => ({
        bestsMock: vi.fn(),
        triathlonMock: vi.fn(),
        rideMock: vi.fn(),
        runMock: vi.fn(),
        strengthMock: vi.fn(),
        getSessionMock: vi.fn(),
    })
)

vi.mock('@roxcoach/bff/modules/training/services/get-triathlon-progress.service', () => ({
    getTriathlonProgress: triathlonMock,
}))
vi.mock('@roxcoach/bff/modules/training/services/get-ride-progress.service', () => ({
    getRideProgress: rideMock,
}))
vi.mock('@roxcoach/bff/modules/training/services/get-run-progress.service', () => ({
    getRunProgress: runMock,
}))
vi.mock('@roxcoach/bff/modules/training/services/get-strength-progress.service', () => ({
    getStrengthProgress: strengthMock,
}))
vi.mock('@roxcoach/bff/modules/training/services/get-personal-bests.service', () => ({
    getPersonalBests: bestsMock,
}))
vi.mock('@roxcoach/bff/modules/auth/services/get-session.service', () => ({
    getSession: getSessionMock,
}))
vi.mock('@roxcoach/bff/modules/auth/services/get-cached-claims.service', () => ({
    getCachedClaims: vi.fn().mockResolvedValue(null),
}))

const USER = { id: 'user-1', app_metadata: { roxcoach: true } }
const caller = appRouter.createCaller({})

const caught = async (promise: Promise<unknown>): Promise<TRPCError> => {
    try {
        await promise
    } catch (error) {
        if (error instanceof TRPCError) return error
    }
    throw new Error('expected a TRPCError')
}

const ERRORS = [
    new CreateSbClientError({ cause: 'x', error_hash: ErrorCode.TRAINING_SB_CLIENT }),
    new ActivityQueryError({ cause: 'x', error_hash: ErrorCode.TRAINING_RUN_PROGRESS_SELECT_ERR }),
    new ProfileQueryError({ cause: 'x', error_hash: ErrorCode.ATHLETE_PROFILE_SELECT_ERR }),
    new RaceQueryError({ cause: 'x', error_hash: ErrorCode.RACES_SELECT_ERR }),
]

describe('progress controllers', () => {
    beforeEach(() => {
        triathlonMock.mockReset()
        rideMock.mockReset()
        runMock.mockReset()
        strengthMock.mockReset()
        bestsMock.mockReset()
        getSessionMock.mockReset().mockReturnValue(Effect.succeed(USER))
        vi.spyOn(console, 'error').mockImplementation(() => {})
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('passes the user and range to the run service and returns its result', async () => {
        runMock.mockReturnValue(Effect.succeed({ range: '3m' }))

        await expect(caller.training.getRunProgress({ range: '3m' })).resolves.toEqual({
            range: '3m',
        })
        expect(runMock).toHaveBeenCalledWith(USER, '3m')
    })

    it('passes the user and range to the ride service and returns its result', async () => {
        rideMock.mockReturnValue(Effect.succeed({ range: '6m' }))

        await expect(caller.training.getRideProgress({ range: '6m' })).resolves.toEqual({
            range: '6m',
        })
        expect(rideMock).toHaveBeenCalledWith(USER, '6m')
    })

    it.each(ERRORS.map((error) => [error._tag, error] as const).slice(0, 3))(
        'maps %s to INTERNAL_SERVER_ERROR on the ride query',
        async (_tag, error) => {
            rideMock.mockReturnValue(Effect.fail(error))

            const failure = await caught(caller.training.getRideProgress({ range: '3m' }))

            expect(failure.code).toBe('INTERNAL_SERVER_ERROR')
            expect(failure.message).toBe(error.error_hash)
        }
    )

    it('passes the user and range to the strength service and returns its result', async () => {
        strengthMock.mockReturnValue(Effect.succeed({ range: '12m' }))

        await expect(caller.training.getStrengthProgress({ range: '12m' })).resolves.toEqual({
            range: '12m',
        })
        expect(strengthMock).toHaveBeenCalledWith(USER, '12m')
    })

    it('passes the user and range to the triathlon service and returns its result', async () => {
        triathlonMock.mockReturnValue(Effect.succeed({ buckets: [], nextRace: null }))

        await expect(caller.training.getTriathlonProgress({ range: '6m' })).resolves.toEqual({
            buckets: [],
            nextRace: null,
        })
        expect(triathlonMock).toHaveBeenCalledWith(USER, '6m')
    })

    it.each(ERRORS.map((error) => [error._tag, error] as const))(
        'maps %s to INTERNAL_SERVER_ERROR on the triathlon query',
        async (_tag, error) => {
            triathlonMock.mockReturnValue(Effect.fail(error))

            const failure = await caught(caller.training.getTriathlonProgress({ range: '3m' }))

            expect(failure.code).toBe('INTERNAL_SERVER_ERROR')
            expect(failure.message).toBe(error.error_hash)
        }
    )

    it('rejects an invalid range before the triathlon service', async () => {
        // SAFETY: deliberately invalid input to exercise the zod enum.
        const input = { range: '1m' } as never
        expect((await caught(caller.training.getTriathlonProgress(input))).code).toBe('BAD_REQUEST')
        expect(triathlonMock).not.toHaveBeenCalled()
    })

    it('requires a signed-in user', async () => {
        getSessionMock.mockReturnValue(Effect.succeed(null))

        expect((await caught(caller.training.getRunProgress({ range: '3m' }))).code).toBe(
            'UNAUTHORIZED'
        )
        expect(runMock).not.toHaveBeenCalled()
    })

    it.each(['1m', '', 'all'])('rejects the invalid range %j before the service', async (range) => {
        // SAFETY: deliberately invalid input to exercise the zod enum.
        const input = { range } as never
        expect((await caught(caller.training.getRunProgress(input))).code).toBe('BAD_REQUEST')
        expect((await caught(caller.training.getStrengthProgress(input))).code).toBe('BAD_REQUEST')
        expect((await caught(caller.training.getRideProgress(input))).code).toBe('BAD_REQUEST')
        expect(rideMock).not.toHaveBeenCalled()
        expect(runMock).not.toHaveBeenCalled()
        expect(strengthMock).not.toHaveBeenCalled()
    })

    it.each(ERRORS.map((error) => [error._tag, error] as const))(
        'maps %s to INTERNAL_SERVER_ERROR on both queries',
        async (_tag, error) => {
            runMock.mockReturnValue(Effect.fail(error))
            strengthMock.mockReturnValue(Effect.fail(error))

            const run = await caught(caller.training.getRunProgress({ range: '3m' }))
            const strength = await caught(caller.training.getStrengthProgress({ range: '3m' }))

            expect(run.code).toBe('INTERNAL_SERVER_ERROR')
            expect(run.message).toBe(error.error_hash)
            expect(strength.code).toBe('INTERNAL_SERVER_ERROR')
        }
    )

    it('passes the user, range and sport to the personal bests service', async () => {
        bestsMock.mockReturnValue(Effect.succeed({ distances: [] }))

        await expect(
            caller.training.getPersonalBests({ range: '6m', sport: 'ride' })
        ).resolves.toEqual({ distances: [] })
        expect(bestsMock).toHaveBeenCalledWith(USER, { range: '6m', sport: 'ride' })
    })

    it.each([{ range: '1m', sport: 'run' }, { range: '3m', sport: 'strength' }, { range: '3m' }])(
        'rejects %j before the personal bests service',
        async (invalid) => {
            // SAFETY: deliberately invalid input to exercise the zod enums.
            const input = invalid as never
            expect((await caught(caller.training.getPersonalBests(input))).code).toBe('BAD_REQUEST')
            expect(bestsMock).not.toHaveBeenCalled()
        }
    )

    it.each(ERRORS.map((error) => [error._tag, error] as const))(
        'maps %s to INTERNAL_SERVER_ERROR on the personal bests query',
        async (_tag, error) => {
            bestsMock.mockReturnValue(Effect.fail(error))

            const failure = await caught(
                caller.training.getPersonalBests({ range: '3m', sport: 'run' })
            )

            expect(failure.code).toBe('INTERNAL_SERVER_ERROR')
            expect(failure.message).toBe(error.error_hash)
        }
    )
})
