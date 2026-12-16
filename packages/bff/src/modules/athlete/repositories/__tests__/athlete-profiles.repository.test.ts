import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import {
    selectProfile,
    selectAthleteUserIds,
    selectTimezone,
    updateDashboardMode,
    upsertProfile,
} from '@roxcoach/bff/modules/athlete/repositories/athlete-profiles.repository'
import type { ProfileInput } from '@roxcoach/bff/modules/athlete/types'
import { makeFakeDb, ok as okRows } from '@roxcoach/bff/lib/fake-bd'
import { makeFakeAdminDb, ok } from '@roxcoach/bff/lib/fake-admin-db'

describe('selectTimezone', () => {
    it('returns the profile timezone, filtered by user_id', async () => {
        const { calls, supabase } = makeFakeAdminDb(() => ok({ timezone: 'America/Sao_Paulo' }))

        const timezone = await Effect.runPromise(selectTimezone(supabase, 'user-1'))

        expect(timezone).toBe('America/Sao_Paulo')
        expect(calls[0]?.table).toBe('athlete_profiles')
        expect(calls[0]?.filters).toEqual([['user_id', 'user-1']])
    })

    it('returns Europe/Lisbon when there is no profile row', async () => {
        const { supabase } = makeFakeAdminDb(() => ok(null))

        const timezone = await Effect.runPromise(selectTimezone(supabase, 'user-1'))

        expect(timezone).toBe('Europe/Lisbon')
    })

    it('fails with ProfileQueryError on a returned error', async () => {
        const { supabase } = makeFakeAdminDb(() => ({
            data: null,
            error: { code: '42501', message: 'denied' },
        }))

        const exit = await Effect.runPromiseExit(selectTimezone(supabase, 'user-1'))

        expect(failureTag(exit)).toBe('ProfileQueryError')
    })

    it('fails with ProfileQueryError when the query rejects', async () => {
        const { supabase } = makeFakeAdminDb(() => new Error('network down'))

        const exit = await Effect.runPromiseExit(selectTimezone(supabase, 'user-1'))

        expect(failureTag(exit)).toBe('ProfileQueryError')
    })

    it('fails with ProfileQueryError on a malformed row', async () => {
        const { supabase } = makeFakeAdminDb(() => ok({ timezone: 42 }))

        const exit = await Effect.runPromiseExit(selectTimezone(supabase, 'user-1'))

        expect(failureTag(exit)).toBe('ProfileQueryError')
    })
})

const ROW = {
    display_name: 'Ana',
    timezone: 'Europe/Madrid',
    max_hr: 190,
    resting_hr: '50',
    hyrox_division: 'pro_women',
    notes: null,
    dashboard_mode: 'strength',
}

describe('selectProfile', () => {
    it('maps the row to camelCase, parsing numeric strings and keeping nulls', async () => {
        const { calls, supabase } = makeFakeAdminDb(() => ok(ROW))

        const profile = await Effect.runPromise(selectProfile(supabase, 'user-1'))

        expect(profile).toEqual({
            displayName: 'Ana',
            timezone: 'Europe/Madrid',
            maxHr: 190,
            restingHr: 50,
            hyroxDivision: 'pro_women',
            notes: null,
            dashboardMode: 'strength',
        })
        expect(calls[0]?.filters).toEqual([['user_id', 'user-1']])
    })

    it('returns null without a row', async () => {
        const { supabase } = makeFakeAdminDb(() => ok(null))

        expect(await Effect.runPromise(selectProfile(supabase, 'user-1'))).toBeNull()
    })

    it('fails with ProfileQueryError on returned, thrown and malformed results', async () => {
        const returned = makeFakeAdminDb(() => ({ data: null, error: { code: '1', message: 'x' } }))
        const thrown = makeFakeAdminDb(() => new Error('down'))
        const malformed = makeFakeAdminDb(() => ok({ ...ROW, dashboard_mode: 'swim' }))

        const exits = await Promise.all(
            [returned, thrown, malformed].map(({ supabase }) =>
                Effect.runPromiseExit(selectProfile(supabase, 'user-1'))
            )
        )

        expect(exits.map((exit) => failureTag(exit))).toEqual([
            'ProfileQueryError',
            'ProfileQueryError',
            'ProfileQueryError',
        ])
    })
})

const INPUT: ProfileInput = {
    displayName: 'Ana',
    timezone: 'Europe/Madrid',
    maxHr: null,
    restingHr: 50,
    hyroxDivision: null,
    notes: null,
}

describe('upsertProfile', () => {
    it('upserts on user_id with snake_case columns and nulls preserved', async () => {
        const { calls, supabase } = makeFakeAdminDb(() => ok())

        await Effect.runPromise(upsertProfile(supabase, 'user-1', INPUT))

        expect(calls[0]?.op).toBe('upsert')
        expect(calls[0]?.options).toEqual({ onConflict: 'user_id' })
        expect(calls[0]?.payload).toEqual({
            user_id: 'user-1',
            display_name: 'Ana',
            timezone: 'Europe/Madrid',
            max_hr: null,
            resting_hr: 50,
            hyrox_division: null,
            notes: null,
        })
    })

    it('fails with ProfileQueryError on a returned error', async () => {
        const { supabase } = makeFakeAdminDb(() => ({
            error: { code: '42501', message: 'denied' },
        }))

        const exit = await Effect.runPromiseExit(upsertProfile(supabase, 'user-1', INPUT))

        expect(failureTag(exit)).toBe('ProfileQueryError')
    })

    it('fails with ProfileQueryError when the query rejects', async () => {
        const { supabase } = makeFakeAdminDb(() => new Error('down'))

        const exit = await Effect.runPromiseExit(upsertProfile(supabase, 'user-1', INPUT))

        expect(failureTag(exit)).toBe('ProfileQueryError')
    })
})

describe('updateDashboardMode', () => {
    it('updates only dashboard_mode of the user row', async () => {
        const { calls, supabase } = makeFakeAdminDb(() => ok([{ user_id: 'user-1' }]))

        await Effect.runPromise(updateDashboardMode(supabase, 'user-1', 'strength'))

        expect(calls[0]?.op).toBe('update')
        expect(calls[0]?.payload).toEqual({ dashboard_mode: 'strength' })
        expect(calls[0]?.filters).toEqual([['user_id', 'user-1']])
    })

    it('fails with ProfileQueryError on returned and thrown errors and when no row matched', async () => {
        const returned = makeFakeAdminDb(() => ({ data: null, error: { code: '1', message: 'x' } }))
        const thrown = makeFakeAdminDb(() => new Error('down'))
        const noRow = makeFakeAdminDb(() => ok([]))

        const exits = await Promise.all(
            [returned, thrown, noRow].map(({ supabase }) =>
                Effect.runPromiseExit(updateDashboardMode(supabase, 'user-1', 'triathlon'))
            )
        )

        expect(exits.map((exit) => failureTag(exit))).toEqual([
            'ProfileQueryError',
            'ProfileQueryError',
            'ProfileQueryError',
        ])
    })
})

describe('selectAthleteUserIds', () => {
    it('reads every page of athlete ids', async () => {
        const page = Array.from({ length: 500 }, (_, index) => ({ user_id: `a${index}` }))
        const { chains, supabase } = makeFakeDb([okRows(page), okRows([{ user_id: 'last' }])])

        const ids = await Effect.runPromise(selectAthleteUserIds(supabase))

        expect(ids).toHaveLength(501)
        expect(chains[1]?.range).toHaveBeenCalledWith(500, 999)
    })

    it('fails on a returned error', async () => {
        const { supabase } = makeFakeDb([{ error: { code: '42501', message: 'denied' } }])

        const result = await Effect.runPromise(Effect.result(selectAthleteUserIds(supabase)))

        expect(result._tag).toBe('Failure')
    })
})
