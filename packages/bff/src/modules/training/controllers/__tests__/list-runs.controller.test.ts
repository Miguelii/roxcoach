// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Effect } from 'effect'
import { appRouter } from '@roxcoach/bff/trpc/router'
import { ActivityQueryError, CreateSbClientError } from '@roxcoach/bff/lib/errors'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'

const { listRunsMock, getSessionMock } = vi.hoisted(() => ({
    listRunsMock: vi.fn(),
    getSessionMock: vi.fn(),
}))

vi.mock('@roxcoach/bff/modules/training/services/list-runs.service', () => ({
    listRuns: listRunsMock,
}))
vi.mock('@roxcoach/bff/modules/auth/services/get-session.service', () => ({
    getSession: getSessionMock,
}))
vi.mock('@roxcoach/bff/modules/auth/services/get-cached-claims.service', () => ({
    getCachedClaims: vi.fn().mockResolvedValue(null),
}))

const USER = { id: 'user-1', app_metadata: { roxcoach: true } }
const caller = appRouter.createCaller({})

const ERRORS = [
    new CreateSbClientError({ cause: 'x', error_hash: ErrorCode.TRAINING_SB_CLIENT }),
    new ActivityQueryError({ cause: 'x', error_hash: ErrorCode.TRAINING_RUN_OPTIONS_SELECT_ERR }),
]

describe('training.listRuns', () => {
    beforeEach(() => {
        listRunsMock.mockReset()
        getSessionMock.mockReset().mockReturnValue(Effect.succeed(USER))
        vi.spyOn(console, 'error').mockImplementation(() => {})
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('returns what the service gives for the signed-in user', async () => {
        listRunsMock.mockReturnValue(Effect.succeed([{ id: 'a1' }]))

        await expect(caller.training.listRuns()).resolves.toEqual([{ id: 'a1' }])
        expect(listRunsMock).toHaveBeenCalledWith(USER)
    })

    it.each(ERRORS.map((error) => [error._tag, error] as const))(
        'maps %s to INTERNAL_SERVER_ERROR',
        async (_tag, error) => {
            listRunsMock.mockReturnValue(Effect.fail(error))

            await expect(caller.training.listRuns()).rejects.toMatchObject({
                code: 'INTERNAL_SERVER_ERROR',
                message: error.error_hash,
            })
        }
    )

    it('rejects a request without a session before the service', async () => {
        getSessionMock.mockReturnValue(Effect.succeed(null))

        await expect(caller.training.listRuns()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
        expect(listRunsMock).not.toHaveBeenCalled()
    })
})
