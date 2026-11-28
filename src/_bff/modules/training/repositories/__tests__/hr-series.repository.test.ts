/* oxlint-disable unicorn/consistent-function-scoping -- test helpers stay next to the cases that use them */
import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { failureTag } from '@/_bff/lib/tests-utils'
import { makeFakeDb, ok } from '@/_bff/lib/fake-bd'
import {
    selectHrHistogram,
    selectHrSeries,
} from '@/_bff/modules/training/repositories/activities.repository'

const USER_ID = 'user-1'

describe('selectHrSeries', () => {
    it('reads the series of the user activity that is not deleted', async () => {
        const series = { v: 1, step_s: 5, points: [[0, 120]] }
        const { chains, supabase } = makeFakeDb([ok({ hr_series: series })])

        expect(await Effect.runPromise(selectHrSeries(supabase, USER_ID, 'a1'))).toEqual(series)
        expect(chains[0]?.select).toHaveBeenCalledWith('hr_series')
        expect(chains[0]?.eq).toHaveBeenCalledWith('id', 'a1')
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chains[0]?.is).toHaveBeenCalledWith('deleted_at', null)
    })

    it('reads a malformed, missing or absent series as null', async () => {
        const run = (queue: Parameters<typeof makeFakeDb>[0]) =>
            Effect.runPromise(selectHrSeries(makeFakeDb(queue).supabase, USER_ID, 'a1'))

        expect(await run([ok({ hr_series: { v: 2, step_s: 5, points: [] } })])).toBeNull()
        expect(await run([ok({ hr_series: null })])).toBeNull()
        expect(await run([ok(null)])).toBeNull()
    })

    it('tags thrown and returned errors as ActivityQueryError', async () => {
        const run = (queue: Parameters<typeof makeFakeDb>[0]) =>
            Effect.runPromiseExit(selectHrSeries(makeFakeDb(queue).supabase, USER_ID, 'a1'))

        expect(failureTag(await run([new Error('x')]))).toBe('ActivityQueryError')
        expect(
            failureTag(await run([{ data: null, error: { code: '42501', message: 'denied' } }]))
        ).toBe('ActivityQueryError')
    })
})

describe('selectHrHistogram', () => {
    it('reads the histogram of the user activity that is not deleted', async () => {
        const histogram = { v: 1, bins: [[150, 60, 200]] }
        const { chains, supabase } = makeFakeDb([ok({ hr_histogram: histogram })])

        expect(await Effect.runPromise(selectHrHistogram(supabase, USER_ID, 'a1'))).toEqual(
            histogram
        )
        expect(chains[0]?.select).toHaveBeenCalledWith('hr_histogram')
        expect(chains[0]?.eq).toHaveBeenCalledWith('id', 'a1')
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chains[0]?.is).toHaveBeenCalledWith('deleted_at', null)
    })

    it('reads a malformed, missing or absent histogram as null', async () => {
        const run = (queue: Parameters<typeof makeFakeDb>[0]) =>
            Effect.runPromise(selectHrHistogram(makeFakeDb(queue).supabase, USER_ID, 'a1'))

        expect(await run([ok({ hr_histogram: { v: 2, bins: [] } })])).toBeNull()
        expect(await run([ok({ hr_histogram: null })])).toBeNull()
        expect(await run([ok(null)])).toBeNull()
    })

    it('tags thrown and returned errors as ActivityQueryError', async () => {
        const run = (queue: Parameters<typeof makeFakeDb>[0]) =>
            Effect.runPromiseExit(selectHrHistogram(makeFakeDb(queue).supabase, USER_ID, 'a1'))

        expect(failureTag(await run([new Error('x')]))).toBe('ActivityQueryError')
        expect(
            failureTag(await run([{ data: null, error: { code: '42501', message: 'denied' } }]))
        ).toBe('ActivityQueryError')
    })
})
