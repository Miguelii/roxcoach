// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Effect, Exit, Cause, Option } from 'effect'
import type { User } from '@supabase/supabase-js'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import { getProfile } from '@roxcoach/bff/modules/athlete/services/get-profile.service'
import { setDashboardMode } from '@roxcoach/bff/modules/athlete/services/set-dashboard-mode.service'
import { updateProfile } from '@roxcoach/bff/modules/athlete/services/update-profile.service'
import type { ProfileInput } from '@roxcoach/bff/modules/athlete/types'
import { makeFakeAdminDb, ok } from '@roxcoach/bff/lib/fake-admin-db'

const { createDBServerClientMock } = vi.hoisted(() => ({ createDBServerClientMock: vi.fn() }))

vi.mock('@roxcoach/bff/core/db/server', () => ({ createDBServerClient: createDBServerClientMock }))

// SAFETY: the services only read `user.id`.
const USER = { id: 'user-1' } as User

const INPUT: ProfileInput = {
    displayName: '  Ana ',
    timezone: 'Europe/Madrid',
    maxHr: 190,
    restingHr: 50,
    hyroxDivision: 'open_women',
    weeklyHoursCap: 8,
    notes: null,
}

describe('getProfile', () => {
    beforeEach(() => {
        createDBServerClientMock.mockReset()
    })

    it('returns the defaults when there is no row', async () => {
        const { supabase } = makeFakeAdminDb(() => ok(null))
        createDBServerClientMock.mockResolvedValue(supabase)

        const profile = await Effect.runPromise(getProfile(USER))

        expect(profile).toEqual({
            displayName: '',
            timezone: 'Europe/Lisbon',
            maxHr: null,
            restingHr: null,
            hyroxDivision: null,
            weeklyHoursCap: null,
            notes: null,
            dashboardMode: 'triathlon',
        })
    })

    it('fails with CreateSbClientError when the client cannot be created', async () => {
        createDBServerClientMock.mockRejectedValue(new Error('no cookies'))

        const exit = await Effect.runPromiseExit(getProfile(USER))

        expect(failureTag(exit)).toBe('CreateSbClientError')
    })
})

describe('updateProfile', () => {
    beforeEach(() => {
        createDBServerClientMock.mockReset()
    })

    it('rejects invalid input with the failing field and writes nothing', async () => {
        const { calls, supabase } = makeFakeAdminDb(() => ok())
        createDBServerClientMock.mockResolvedValue(supabase)

        const exit = await Effect.runPromiseExit(updateProfile(USER, { ...INPUT, maxHr: 100 }))

        expect(failureTag(exit)).toBe('ProfileValidationError')
        const failure = Exit.isFailure(exit) ? Cause.findErrorOption(exit.cause) : Option.none()
        // SAFETY: the failure is a ProfileValidationError, which carries `field`.
        expect(Option.isSome(failure) && (failure.value as { field: string }).field).toBe('maxHr')
        expect(calls).toHaveLength(0)
    })

    it('writes then returns the saved profile', async () => {
        const { calls, supabase } = makeFakeAdminDb(() => ok())
        createDBServerClientMock.mockResolvedValue(supabase)

        const saved = await Effect.runPromise(updateProfile(USER, INPUT))

        expect(saved).toEqual({ ...INPUT, displayName: 'Ana' })
        expect(calls).toHaveLength(1)
        expect(calls[0]?.op).toBe('upsert')
        expect(calls[0]?.payload).toMatchObject({ user_id: 'user-1', display_name: 'Ana' })
    })

    it('stores an empty notes string as null', async () => {
        const { calls, supabase } = makeFakeAdminDb(() => ok())
        createDBServerClientMock.mockResolvedValue(supabase)

        const saved = await Effect.runPromise(updateProfile(USER, { ...INPUT, notes: '' }))

        expect(saved.notes).toBeNull()
        expect(calls[0]?.payload).toMatchObject({ notes: null })
    })

    it('fails with ProfileQueryError when the write fails', async () => {
        const { supabase } = makeFakeAdminDb(() => new Error('down'))
        createDBServerClientMock.mockResolvedValue(supabase)

        const exit = await Effect.runPromiseExit(updateProfile(USER, INPUT))

        expect(failureTag(exit)).toBe('ProfileQueryError')
    })
})

describe('setDashboardMode', () => {
    beforeEach(() => {
        createDBServerClientMock.mockReset()
    })

    it('saves only the mode and returns 200', async () => {
        const { calls, supabase } = makeFakeAdminDb(() => ok([{ user_id: 'user-1' }]))
        createDBServerClientMock.mockResolvedValue(supabase)

        await expect(Effect.runPromise(setDashboardMode(USER, 'strength'))).resolves.toEqual({
            status: 200,
        })
        expect(calls).toHaveLength(1)
        expect(calls[0]?.payload).toEqual({ dashboard_mode: 'strength' })
        expect(calls[0]?.filters).toEqual([['user_id', 'user-1']])
    })

    it('fails when the profile row does not exist', async () => {
        const { supabase } = makeFakeAdminDb(() => ok([]))
        createDBServerClientMock.mockResolvedValue(supabase)

        expect(failureTag(await Effect.runPromiseExit(setDashboardMode(USER, 'triathlon')))).toBe(
            'ProfileQueryError'
        )
    })

    it('fails with CreateSbClientError when the client cannot be created', async () => {
        createDBServerClientMock.mockRejectedValue(new Error('cookies unavailable'))

        expect(failureTag(await Effect.runPromiseExit(setDashboardMode(USER, 'triathlon')))).toBe(
            'CreateSbClientError'
        )
    })
})
