import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import { selectRunOptions } from '@roxcoach/bff/modules/training/repositories/activities.repository'

const USER_ID = 'user-1'

const row = (id: string) => ({
    id,
    name: 'Easy run',
    local_date: '2026-12-13',
    distance_m: 8200,
    moving_time_s: 2657,
    elapsed_time_s: 2762,
    avg_speed_mps: 3.0862,
    avg_hr: 152,
})

describe('selectRunOptions', () => {
    it('reads the live runs of the user, newest first', async () => {
        const { chains, supabase } = makeFakeDb([ok([row('a1')])])
        const result = await Effect.runPromise(selectRunOptions(supabase, USER_ID))

        expect(result).toEqual([
            {
                id: 'a1',
                name: 'Easy run',
                localDate: '2026-12-13',
                distanceM: 8200,
                movingTimeS: 2657,
                elapsedTimeS: 2762,
                avgSpeedMps: 3.0862,
                avgHr: 152,
            },
        ])
        const chain = chains[0]
        expect(chain?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chain?.eq).toHaveBeenCalledWith('category', 'run')
        expect(chain?.is).toHaveBeenCalledWith('deleted_at', null)
        expect(chain?.order).toHaveBeenNthCalledWith(1, 'started_at', { ascending: false })
        expect(chain?.order).toHaveBeenNthCalledWith(2, 'id', { ascending: false })
        expect(chain?.range).toHaveBeenCalledWith(0, 499)
    })

    it('reads every page: 500 then 3 rows are 503 runs from two queries', async () => {
        const full = Array.from({ length: 500 }, (_, index) => row(`a${index}`))
        const rest = Array.from({ length: 3 }, (_, index) => row(`b${index}`))
        const { chains, supabase } = makeFakeDb([ok(full), ok(rest)])
        const result = await Effect.runPromise(selectRunOptions(supabase, USER_ID))

        expect(result).toHaveLength(503)
        expect(chains).toHaveLength(2)
        expect(chains[1]?.range).toHaveBeenCalledWith(500, 999)
    })

    it.each([
        ['a returned error', { error: { code: '42P01', message: 'boom' } }],
        ['a rejected query', new Error('network')],
        ['a malformed row', ok([{ id: 'a1' }])],
    ])('fails with ActivityQueryError on %s', async (_case, item) => {
        const { supabase } = makeFakeDb([item])

        expect(failureTag(await Effect.runPromiseExit(selectRunOptions(supabase, USER_ID)))).toBe(
            'ActivityQueryError'
        )
    })
})
