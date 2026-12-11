import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Effect } from 'effect'
import { sbLogout } from '@roxcoach/bff/modules/auth/services/sb-logout.service'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'

const { createDBServerClientMock, revalidatePathMock } = vi.hoisted(() => ({
    createDBServerClientMock: vi.fn(),
    revalidatePathMock: vi.fn(),
}))

vi.mock('@roxcoach/bff/core/db/server', () => ({
    createDBServerClient: createDBServerClientMock,
}))
vi.mock('next/cache', () => ({ revalidatePath: revalidatePathMock }))

const signOut = vi.fn()

describe('sbLogout', () => {
    beforeEach(() => {
        signOut.mockReset().mockResolvedValue({ error: null })
        createDBServerClientMock.mockReset().mockResolvedValue({ auth: { signOut } })
        revalidatePathMock.mockReset()
    })

    it('signs out with local scope (shared project) and revalidates the home layout', async () => {
        const result = await Effect.runPromise(sbLogout())

        expect(result).toEqual({ status: 200 })
        expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
        expect(revalidatePathMock).toHaveBeenCalledWith('/', 'layout')
    })

    it('fails with LogoutError and skips revalidation when sign-out returns an error', async () => {
        signOut.mockResolvedValue({ error: { message: 'boom' } })

        const exit = await Effect.runPromiseExit(sbLogout())
        expect(failureTag(exit)).toBe('LogoutError')
        expect(revalidatePathMock).not.toHaveBeenCalled()
    })

    it('fails with LogoutError when sign-out rejects', async () => {
        signOut.mockRejectedValue(new Error('network down'))

        const exit = await Effect.runPromiseExit(sbLogout())
        expect(failureTag(exit)).toBe('LogoutError')
    })

    it('fails with CreateSbClientError when the Supabase client cannot be created', async () => {
        createDBServerClientMock.mockRejectedValue(new Error('no env'))

        const exit = await Effect.runPromiseExit(sbLogout())
        expect(failureTag(exit)).toBe('CreateSbClientError')
    })
})
